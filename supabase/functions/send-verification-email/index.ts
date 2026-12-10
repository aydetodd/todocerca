// Envía una clave de 6 dígitos por correo electrónico para verificar un nuevo registro
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const REMITENTE = Deno.env.get("RESEND_FROM") || "TodoCerca <hola@todocerca.mx>";
const LOGO_URL = "https://todocerca.mx/icon-192.png";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function enmascararCorreo(email: string) {
  const [u, d] = email.split("@");
  if (!d) return email;
  const visible = u.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(u.length - 2, 2))}@${d}`;
}

function generarCodigo6(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

function plantilla(titulo: string, cuerpoHtml: string) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#F8F9FA;font-family:Helvetica,Arial,sans-serif;color:#1a1a1a">
    <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
      <tr><td align="center" style="padding-bottom:16px">
        <img src="${LOGO_URL}" width="64" height="64" alt="TodoCerca" style="border-radius:16px;display:block" />
        <div style="font-size:18px;font-weight:700;margin-top:10px">TodoCerca</div>
      </td></tr>
      <tr><td>
        <h1 style="font-size:18px;margin:0 0 12px">${titulo}</h1>
        ${cuerpoHtml}
      </td></tr>
      <tr><td style="padding-top:20px;border-top:1px solid #eee;color:#888;font-size:12px" align="center">
        TodoCerca · todocerca.mx · Si no solicitaste esta clave, ignora este correo.
      </td></tr>
    </table>
  </body></html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const requestedUserId = String(body.userId || "").trim();

    if (!email || !EMAIL_REGEX.test(email) || email.endsWith("@todocerca.app")) {
      return json({ error: "Escribe un correo electrónico válido." }, 400);
    }

    let targetUserId: string | null = null;
    const authHeader = req.headers.get("Authorization");

    if (authHeader?.startsWith("Bearer ")) {
      const anon = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } },
      );
      const { data: { user } } = await anon.auth.getUser();
      if (user) {
        targetUserId = user.id;
        const { data: existingOwner } = await supabase.rpc("auth_user_id_by_email", { _email: email });
        if (existingOwner && existingOwner !== user.id) {
          return json({ error: "Ese correo ya pertenece a otra cuenta. Usa otro correo." }, 400);
        }
      }
    }

    const sesionPropia = !!targetUserId;
    // Reenvío después de cerrar sesión temporal en el registro
    if (!targetUserId) {
      if (!requestedUserId) return json({ error: "No se pudo identificar tu registro." }, 400);
      const { data: userRes, error: userErr } = await supabase.auth.admin.getUserById(requestedUserId);
      if (userErr || !userRes?.user) {
        return json({ error: "No encontramos tu registro pendiente." }, 404);
      }
      const userEmail = String(userRes.user.email || "").trim().toLowerCase();
      if (userEmail !== email) {
        return json({ error: "El correo no coincide con el registro." }, 403);
      }
      const { data: prof } = await supabase
        .from("profiles")
        .select("verified")
        .eq("user_id", requestedUserId)
        .maybeSingle();
      if (prof?.verified === true) {
        return json({ error: "Este correo ya fue verificado. Ya puedes iniciar sesión." }, 400);
      }
      targetUserId = requestedUserId;
    }

    // Límite de reenvío: máximo 1 código cada 30 segundos por usuario
    const hace30s = new Date(Date.now() - 30 * 1000).toISOString();
    const { data: recent } = await supabase
      .from("device_verification_codes")
      .select("id")
      .eq("user_id", targetUserId)
      .eq("device_fingerprint", "registro_email")
      .gte("created_at", hace30s)
      .limit(1)
      .maybeSingle();
    if (recent) {
      return json({ error: "Espera unos segundos antes de pedir otra clave." }, 429);
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      return json({ error: "El envío de correos no está configurado. Contacta a soporte@todocerca.mx" }, 500);
    }

    const code = generarCodigo6();

    // Only a signed-in owner can retire earlier codes; an anonymous resend must not cancel a code the person already has.
    if (sesionPropia) {
      await supabase
        .from("device_verification_codes")
        .update({ used: true })
        .eq("user_id", targetUserId)
        .eq("device_fingerprint", "registro_email")
        .eq("used", false);
    }

    const { error: insertErr } = await supabase
      .from("device_verification_codes")
      .insert({
        user_id: targetUserId,
        device_fingerprint: "registro_email",
        code,
        phone: phone || email,
        destination_email: email,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        used: false,
        attempts: 0,
      });

    if (insertErr) {
      console.error("[SEND-VERIFICATION-EMAIL] insert error:", insertErr.message);
      return json({ error: "No se pudo generar tu clave de verificación." }, 500);
    }

    const html = plantilla(
      "Verifica tu correo electrónico",
      `<p style="color:#444;margin:0 0 12px">Usa esta clave de 6 dígitos para confirmar tu correo y activar tu cuenta TodoCerca:</p>
       <p style="font-size:34px;font-weight:800;letter-spacing:6px;margin:8px 0">${code}</p>
       <p style="color:#666">Vence en 10 minutos. Ahí llegarán tus futuras claves de acceso y recuperación.</p>`,
    );

    const enviar = (from: string) =>
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [email],
          reply_to: "soporte@todocerca.mx",
          subject: `Tu clave de verificación TodoCerca: ${code}`,
          html,
        }),
      });

    let res = await enviar(REMITENTE);
    if (!res.ok) {
      console.error("[SEND-VERIFICATION-EMAIL] Resend err (remitente propio):", await res.text());
      res = await enviar("TodoCerca <onboarding@resend.dev>");
      if (!res.ok) {
        const errText = await res.text();
        console.error("[SEND-VERIFICATION-EMAIL] Resend err (fallback):", errText);
        return json({ error: "No se pudo enviar el correo de verificación. Intenta de nuevo." }, 502);
      }
    }

    return json({ success: true, email_masked: enmascararCorreo(email) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error inesperado";
    console.error("[SEND-VERIFICATION-EMAIL] err:", msg);
    return json({ error: msg }, 500);
  }
});