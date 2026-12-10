import { safeOrigin, safePath } from "../_shared/safeOrigin.ts";
// QaRd — Stripe Checkout; comisión $15 y activación principal $150 pendiente.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const MIN_RECARGA = 300;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseAnon = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) throw new Error("No autenticado");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabaseAnon.auth.getUser(token);
    const user = userData.user;
    if (!user) throw new Error("No autenticado");

    const body = await req.json();
    const monto = Number(body.monto_mxn);
    if (!Number.isFinite(monto) || Math.abs(monto * 100 - Math.round(monto * 100)) > 0.00001 || monto < MIN_RECARGA) {
      throw new Error(`El mínimo de recarga es de ${MIN_RECARGA} pesos por ${MIN_RECARGA} QaRd pesos`);
    }

    // La tarjeta debe estar activada (identidad financiera verificada)
    const { data: ident } = await admin
      .from("qard_identidad")
      .select("estado, account_opening_fee_pending")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!ident || ident.estado === "inactive") {
      throw new Error("Primero activa tu QaRd para poder recargar.");
    }
    const opening = ident.account_opening_fee_pending ? 150 : 0;
    const net = monto - opening - 15;

    // Tope de $10,000 por mes calendario (sin tope para persona moral aprobada)
    const { data: limRaw } = await admin.rpc("qard_limite_recarga", { _user_id: user.id });
    const lim = Array.isArray(limRaw) ? limRaw[0] : limRaw;
    if (lim && lim.tope !== null && net > Number(lim.disponible)) {
      throw new Error(
        `Este mes solo te quedan $${Number(lim.disponible).toFixed(2)} de recarga. El día 1 se reinicia tu tope.`,
      );
    }

    // Asegurar wallet + qard_number
    await admin.rpc("qard_ensure_wallet", { _user_id: user.id });


    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    const customerId = customers.data[0]?.id;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [{
        price_data: {
          currency: "mxn",
          product_data: {
            name: `Recarga QaRd`,
            description: `Comisión de recarga: $15 MXN. Activación pendiente: $${opening} MXN. Saldo a acreditar: $${net.toFixed(2)} MXN.`,
          },
          unit_amount: Math.round(monto * 100),
        },
        quantity: 1,
      }],
      mode: "payment",
      allow_promotion_codes: false,
      success_url: `${safeOrigin(req)}/qard?recarga=success&monto=${monto}`,
      cancel_url: `${safeOrigin(req)}/qard?recarga=cancelled`,
      metadata: {
        type: "qard_recarga",
        user_id: user.id,
        monto_mxn: String(monto),
      },
    });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[QARD-RECARGAR]", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
