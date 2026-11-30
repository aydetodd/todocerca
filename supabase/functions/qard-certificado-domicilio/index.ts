import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { jsPDF } from 'npm:jspdf@4.2.1';
import QRCode from 'npm:qrcode@1.5.4';
import { z } from 'npm:zod@3.25.76';
import { describeCertificateLevel, type AddressCertificateSource } from '../_shared/addressCertificate.ts';
import { renderAddressCertificatePdf } from '../_shared/addressCertificatePdf.ts';

const inputSchema = z.object({
  qard: z.string().regex(/^\d{16}$/),
});

const sha256Hex = async (bytes: Uint8Array) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

const jsonError = (message: string, status: number) =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonError('Método no permitido', 405);

  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return jsonError('Inicia sesión', 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return jsonError('El emisor de certificados no está disponible', 503);

  const client = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: userData, error: authError } = await client.auth.getUser(auth.slice(7));
  if (authError || !userData.user || userData.user.is_anonymous) return jsonError('Inicia sesión', 401);

  try {
    const parsed = inputSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError('Tarjeta inválida', 400);

    const { data, error } = await client.rpc('qard_certificado_domicilio_fuente', {
      _qard: parsed.data.qard,
    });
    if (error) return jsonError(error.message, 400);

    const source = data as AddressCertificateSource;
    if (!source || !source.address) return jsonError('Registra tu domicilio primero', 400);

    const info = describeCertificateLevel(source.address, source.is_principal);
    if (info.level < 1) return jsonError('Registra tu domicilio primero', 400);

    const nonce = await sha256Hex(crypto.getRandomValues(new Uint8Array(32)));
    const verificationToken = await sha256Hex(
      new TextEncoder().encode(
        JSON.stringify({
          domicilio_id: source.address.id,
          version: source.address.version,
          level: info.level,
          issued_at: source.issued_at,
          nonce,
        }),
      ),
    );

    const verifyUrl = `https://todocerca.mx/verificar/domicilio/${verificationToken}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 280,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1E3A8A', light: '#FFFFFF' },
    });

    const doc = new jsPDF({ format: 'a4', unit: 'mm', orientation: 'portrait' });
    renderAddressCertificatePdf(doc, source, verificationToken, qrDataUrl);
    doc.setProperties({
      title: 'Certificado de Domicilio TodoCerca',
      subject: 'Certificado de domicilio registrado en el Libro Inmutable de TodoCerca',
      author: 'TodoCerca',
      keywords: verificationToken,
    });

    const bytes = new Uint8Array(doc.output('arraybuffer'));
    const pdfHash = await sha256Hex(bytes);

    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: insertError } = await admin.from('address_certificates').insert({
      card_id: source.card_id,
      qard_number: source.qard_number,
      user_id: userData.user.id,
      domicilio_id: source.address.id,
      domicilio_version: source.address.version,
      holder_name: source.holder_name,
      municipio: source.address.municipio,
      estado: source.address.estado,
      verification_token: verificationToken,
      hash_sha256: pdfHash,
      verification_level: info.level,
      inheritance_source: source.address.inheritance_source_card_id ?? null,
      is_30x30_protocol: info.is30x30,
      days_remaining_30x30: info.is30x30 ? info.daysRemaining : null,
      days_completed_30x30: info.daysCompleted,
      witnesses_validated_30x30: info.witnessesValidated,
      issued_at: source.issued_at,
    });

    if (insertError) {
      return jsonError('No se pudo sellar el certificado en el Libro Inmutable; intenta de nuevo', 503);
    }

    return new Response(bytes, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="TodoCerca-Certificado-Domicilio.pdf"',
        'Cache-Control': 'no-store',
        'X-Certificate-Token': verificationToken,
        'X-Certificate-Hash': pdfHash,
        'X-Certificate-Level': String(info.level),
        'X-Certificate-Issued-At': source.issued_at,
        'X-Certificate-Holder': encodeURIComponent(source.holder_name),
        'Access-Control-Expose-Headers':
          'X-Certificate-Token, X-Certificate-Hash, X-Certificate-Level, X-Certificate-Issued-At, X-Certificate-Holder',
      },
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : 'No se pudo generar el certificado', 400);
  }
});