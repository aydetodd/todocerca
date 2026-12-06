// Verifica la clave de 6 dígitos enviada al correo electrónico durante el registro
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendFormalEmail } from '../_shared/formalEmail.ts';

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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    const userId = String(body.userId || "").trim();
    const deviceFingerprint = String(body.device_fingerprint || "").trim();
    const deviceName = String(body.device_name || "Este dispositivo").slice(0, 120);
    const deviceType = String(body.device_type || "mobile").slice(0, 32);
    const userAgent = String(body.user_agent || "").slice(0, 300);

    if (!email || !/^\d{6}$/.test(code) || !userId) {
      return json({ error: "Ingresa la clave de 6 dígitos enviada a tu correo." }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: codeRow } = await supabase
      .from("device_verification_codes")
      .select("*")
      .eq("user_id", userId)
      .eq("device_fingerprint", "registro_email")
      .eq("destination_email", email)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!codeRow) {
      return json({ error: "Clave expirada o no solicitada. Pide una clave nueva." }, 400);
    }

    if (codeRow.attempts >= 5) {
      await supabase.from("device_verification_codes").update({ used: true }).eq("id", codeRow.id);
      return json({ error: "Demasiados intentos. Solicita una nueva clave." }, 429);
    }

    if (codeRow.code !== code) {
      await supabase
        .from("device_verification_codes")
        .update({ attempts: codeRow.attempts + 1 })
        .eq("id", codeRow.id);
      return json({ error: "Clave incorrecta" }, 400);
    }

    const { data: existingOwner } = await supabase.rpc("auth_user_id_by_email", { _email: email });
    if (existingOwner && existingOwner !== userId) {
      return json({ error: "Ese correo ya pertenece a otra cuenta. Usa otro correo." }, 400);
    }

    const { error: authErr } = await supabase.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true,
    });
    if (authErr) {
      const msg = authErr.message.toLowerCase();
      const ocupado = msg.includes("already") || msg.includes("registered") || msg.includes("exists") || msg.includes("duplicate");
      return json({
        error: ocupado ? "Ese correo ya pertenece a otra cuenta." : "No se pudo confirmar tu correo.",
      }, 400);
    }

    await supabase.from("device_verification_codes").update({ used: true }).eq("id", codeRow.id);

    await supabase
      .from("profiles")
      .update({ email, recovery_email: email, verified: true })
      .eq("user_id", userId);

    await supabase.from("qard_identidad").upsert(
      { user_id: userId, estado: "inactive", email_verified: true },
      { onConflict: "user_id" },
    );

    if (deviceFingerprint.length >= 10) {
      await supabase.from("trusted_devices").upsert(
        {
          user_id: userId,
          device_fingerprint: deviceFingerprint,
          device_name: deviceName,
          device_type: deviceType,
          user_agent: userAgent,
          is_active: true,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "user_id,device_fingerprint" },
      );
    }

    let welcomeAccepted = false;
    try {
      await sendFormalEmail(email, 'Bienvenido a TodoCerca', '<h1>Bienvenido a TodoCerca</h1><p>Tu correo quedó verificado. Los avisos operativos estarán en tu bandeja de TodoCerca.</p><p><a href="https://todocerca.mx/home">Abrir TodoCerca</a></p>', `welcome-${userId}`);
      welcomeAccepted = true;
    } catch (error) { console.error('Welcome email was not accepted:', error instanceof Error ? error.message : 'Unknown error'); }
    return json({ success: true, message: "Correo verificado", welcomeAccepted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error inesperado";
    console.error("[VERIFY-EMAIL-CODE] err:", msg);
    return json({ error: msg }, 500);
  }
});