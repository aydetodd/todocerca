import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { marketplacePlanForSubscription } from "./subscription.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function verifiedSubscription(stripe: Stripe, admin: any, user: any) {
  const customers = await stripe.customers.list({ email: user.email, limit: 1 });
  if (!customers.data.length) return null;
  const subscriptions = await stripe.subscriptions.list({
    customer: customers.data[0].id,
    status: "all",
    limit: 30,
  });
  const match = subscriptions.data.map(marketplacePlanForSubscription).find(Boolean);
  if (!match) return null;
  const { subscription, plan } = match;
  const periodEnd = Number(subscription.current_period_end ?? 0);
  const subscriptionEnd = periodEnd > 0
    ? new Date(periodEnd * 1000).toISOString()
    : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await admin.from("profiles").update({
    suscripcion_activa: true,
    suscripcion_expira_en: subscriptionEnd,
  }).eq("user_id", user.id);
  if (error) throw error;

  return {
    subscription_id: subscription.id,
    subscription_end: subscriptionEnd,
    plan_type: plan.type,
    max_products: plan.maxProducts,
    amount: plan.amount,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "No autenticado" }, 401);
    const { data: userData, error: userError } = await admin.auth.getUser(auth.replace("Bearer ", ""));
    const user = userData.user;
    if (userError || !user?.email) return json({ error: "Sesión inválida" }, 401);
    if (user.is_anonymous) return json({ error: "Necesitas una cuenta registrada" }, 403);

    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > 150_000) return json({ error: "La solicitud es demasiado grande" }, 413);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "estado");
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "El servicio de suscripciones no está configurado" }, 500);
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const subscription = await verifiedSubscription(stripe, admin, user);

    if (action === "estado") {
      const [{ data: identity }, { data: efirma }] = await Promise.all([
        admin.from("qard_identidad")
          .select("verification_level,nombre_completo,verificamex_curp_validated,verificamex_ine_validated")
          .eq("user_id", user.id).maybeSingle(),
        admin.from("marketplace_provider_verifications")
          .select("tipo_persona,efirma_rfc,efirma_nombre,efirma_vence,razon_social,verified_at")
          .eq("user_id", user.id).maybeSingle(),
      ]);
      const efirmaValida = Boolean(efirma && new Date(efirma.efirma_vence).getTime() >= Date.now() - 60 * 86400000);
      return json({
        subscribed: Boolean(subscription),
        subscription,
        identity_level: Number(identity?.verification_level ?? 0),
        identity_name: identity?.nombre_completo ?? null,
        curp_confirmed: identity?.verificamex_curp_validated === true,
        ine_confirmed: identity?.verificamex_ine_validated === true,
        efirma: efirmaValida ? efirma : null,
      });
    }

    if (!subscription) {
      return json({ error: "Primero necesitas una suscripción activa confirmada por Stripe" }, 403);
    }

    if (action === "registrar_efirma") {
      const { error } = await admin.rpc("marketplace_registrar_efirma", {
        _user_id: user.id,
        _rfc: String(body?.rfc ?? ""),
        _tipo: String(body?.tipo ?? ""),
        _razon_social: String(body?.razon_social ?? ""),
        _representante: String(body?.representante ?? ""),
        _vence: String(body?.vence ?? ""),
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "registrar_proveedor") {
      const { data, error } = await admin.rpc("marketplace_registrar_proveedor", {
        _user_id: user.id,
        _apodo: String(body?.apodo ?? ""),
        _nombre: String(body?.nombre ?? ""),
        _telefono: String(body?.telefono ?? ""),
        _direccion: String(body?.direccion ?? ""),
        _descripcion: String(body?.descripcion ?? ""),
        _latitud: Number(body?.latitud),
        _longitud: Number(body?.longitud),
        _productos: Array.isArray(body?.productos) ? body.productos : [],
        _plan_type: subscription.plan_type,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, proveedor_id: data });
    }

    return json({ error: "Acción no válida" }, 400);
  } catch (error) {
    console.error("marketplace-registration", error);
    return json({ error: "No se pudo completar el registro. Inténtalo de nuevo." }, 500);
  }
});
