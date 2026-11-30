// Verifica el código enviado por correo y registra el dispositivo como confiable
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Usuario no encontrado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const deviceFingerprint: string = body.device_fingerprint;
    const deviceName: string = body.device_name || "Móvil";
    const deviceType: string = body.device_type || "mobile";
    const userAgent: string = body.user_agent || "";
    const code: string = (body.code || "").toString().trim();

    if (!deviceFingerprint || !code || code.length !== 6) {
      return new Response(JSON.stringify({ error: "Datos inválidos" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Buscar código activo
    const { data: codeRow } = await supabase
      .from("device_verification_codes")
      .select("*")
      .eq("user_id", user.id)
      .eq("device_fingerprint", deviceFingerprint)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!codeRow) {
      return new Response(JSON.stringify({ error: "Código expirado o no solicitado" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (codeRow.attempts >= 5) {
      await supabase
        .from("device_verification_codes")
        .update({ used: true })
        .eq("id", codeRow.id);
      return new Response(JSON.stringify({ error: "Demasiados intentos. Solicita un nuevo código." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (codeRow.code !== code) {
      await supabase
        .from("device_verification_codes")
        .update({ attempts: codeRow.attempts + 1 })
        .eq("id", codeRow.id);
      return new Response(JSON.stringify({ error: "Código incorrecto" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const destino = String(codeRow.destination_email || "").trim().toLowerCase();
    if (destino && !destino.endsWith("@todocerca.app")) {
      const { data: existingOwner } = await supabase.rpc("auth_user_id_by_email", { _email: destino });
      if (existingOwner && existingOwner !== user.id) {
        return new Response(JSON.stringify({
          error: "Ese correo ya pertenece a otra cuenta. Usa otro correo.",
        }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: authEmailError } = await supabase.auth.admin.updateUserById(user.id, {
        email: destino,
        email_confirm: true,
      });
      if (authEmailError) {
        const errMsg = authEmailError.message.toLowerCase();
        const ocupado = errMsg.includes("already") || errMsg.includes("registered") || errMsg.includes("exists") || errMsg.includes("duplicate") || errMsg.includes("unique");
        return new Response(JSON.stringify({
          error: ocupado ? "Ese correo ya pertenece a otra cuenta. Usa otro correo." : "No se pudo guardar tu correo de acceso.",
        }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error: profileEmailError } = await supabase
        .from("profiles")
        .update({ email: destino, recovery_email: destino, verified: true })
        .eq("user_id", user.id);
      if (profileEmailError) {
        console.error("profile email sync err", profileEmailError);
        return new Response(JSON.stringify({ error: "No se pudo guardar tu correo en el perfil" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await supabase.from("qard_identidad").upsert(
        { user_id: user.id, estado: "inactive", email_verified: true },
        { onConflict: "user_id" },
      );
    }

    // Marcar código como usado
    await supabase
      .from("device_verification_codes")
      .update({ used: true })
      .eq("id", codeRow.id);

    // Registrar dispositivo de confianza (upsert)
    const { error: upsertErr } = await supabase
      .from("trusted_devices")
      .upsert({
        user_id: user.id,
        device_fingerprint: deviceFingerprint,
        device_name: deviceName,
        device_type: deviceType,
        user_agent: userAgent,
        is_active: true,
        last_seen_at: new Date().toISOString(),
      }, { onConflict: "user_id,device_fingerprint" });

    if (upsertErr) {
      console.error("upsert err", upsertErr);
      return new Response(JSON.stringify({ error: "No se pudo registrar el dispositivo" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tomar la sesión única en este dispositivo (libera cualquier otro)
    await supabase.from("active_sessions").delete().eq("user_id", user.id);
    const { error: sessErr } = await supabase.from("active_sessions").insert({
      user_id: user.id,
      device_fingerprint: deviceFingerprint,
      device_name: deviceName,
      device_type: deviceType,
      user_agent: userAgent,
    });
    if (sessErr) console.error("session claim err", sessErr);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    console.error("verify-device err", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
