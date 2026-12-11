import Stripe from 'https://esm.sh/stripe@18.5.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { ATTENDANCE_PRICE_ID, ATTENDANCE_PROMO_PRICE_ID, ATTENDANCE_PRODUCT_ID, attendanceCheckoutPrice, attendanceCheckoutExpiry, verifyAttendanceAmount } from './payment.ts';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), company: z.string().uuid(), quantity: z.number().int().min(1).max(89000), key: z.string().uuid() }).strict(),
  z.object({ action: z.literal('verify'), company: z.string().uuid(), session: z.string().regex(/^cs_[A-Za-z0-9_]+$/).max(255) }).strict(),
]);
Deno.serve(async req => {
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  try {
    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return json({ error: 'Inicia sesión.' }, 401);
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await caller.auth.getUser(authorization.slice(7));
    if (authError || !user?.email || user.is_anonymous) return json({ error: 'Inicia sesión.' }, 401);
    const input = schema.safeParse(await req.json());
    if (!input.success) return json({ error: 'Datos de compra inválidos.' }, 400);
    const body = input.data;
    const { data: company, error: companyError } = await caller.from('attendance_companies').select('id,owner_id').eq('id', body.company).maybeSingle();
    if (companyError || company?.owner_id !== user.id) return json({ error: 'Solo el dueño puede comprar espacios para esta empresa.' }, 403);
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2025-08-27.basil' });
    if (body.action === 'create') {
      const { data: snapshot, error } = await caller.rpc('attendance_snapshot', { _company: body.company });
      if (error) throw error;
      if (Number(snapshot?.capacity ?? 0) + body.quantity > 89000) return json({ error: 'La empresa admite hasta 89,000 espacios.' }, 400);
      const now = Date.now();
      const pricing = attendanceCheckoutPrice(now);
      const price = await stripe.prices.retrieve(pricing.priceId);
      if (!price.active || price.currency !== 'mxn' || price.unit_amount !== pricing.unitPrice * 100 || price.type !== 'one_time' || price.product !== ATTENDANCE_PRODUCT_ID) throw new Error('El precio de Stripe no coincide con el precio vigente de pago único.');
      const origin = req.headers.get('origin') ?? 'https://todocerca.mx';
      const allowed = origin === 'https://todocerca.mx' || origin === 'https://www.todocerca.mx' || origin === 'http://localhost:8080' || /^https:\/\/id-preview--85760625-b6da-43c8-90e2-846dd01fbbe3(?:\.[a-z0-9-]+)?\.lovable\.app$/.test(origin);
      const base = allowed ? origin : 'https://todocerca.mx';
      const session = await stripe.checkout.sessions.create({
        mode: 'payment', customer_email: user.email, client_reference_id: user.id, allow_promotion_codes: true,
        line_items: [{ price: pricing.priceId, quantity: body.quantity }],
        expires_at: attendanceCheckoutExpiry(now),
        custom_text: { submit: { message: pricing.promotional ? 'Precio normal: $150 MXN por QaRd. Oferta 50% del 8 al 31 de diciembre de 2026: $75 MXN por QaRd. Pago único.' : 'Precio normal: $150 MXN por QaRd de asistencia. Pago único, sin renovación.' } },
        success_url: `${base}/asistencia?attendance_company=${body.company}&attendance_session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/asistencia?attendance_company=${body.company}&attendance_payment=canceled`,
        metadata: { type: 'attendance_slots', company_id: body.company, owner_id: user.id, quantity: String(body.quantity) },
      }, { idempotencyKey: `attendance-${user.id}-${body.key}-${pricing.priceId}` });
      return json({ url: session.url });
    }
    const session = await stripe.checkout.sessions.retrieve(body.session, { expand: ['total_details.breakdown'] });
    if (session.metadata?.type !== 'attendance_slots' || session.metadata.company_id !== body.company || session.metadata.owner_id !== user.id || session.client_reference_id !== user.id || session.mode !== 'payment') return json({ error: 'El pago no corresponde a esta empresa.' }, 403);
    if (session.status !== 'complete' || !['paid', 'no_payment_required'].includes(session.payment_status)) return json({ pending: true });
    const quantity = Number(session.metadata.quantity);
    const lines = await stripe.checkout.sessions.listLineItems(session.id, { limit: 2 });
    const line = lines.data[0];
    if (!line || session.currency !== 'mxn' || lines.data.length !== 1 || lines.has_more || !line.price || ![ATTENDANCE_PRICE_ID, ATTENDANCE_PROMO_PRICE_ID].includes(line.price.id) || line.price.product !== ATTENDANCE_PRODUCT_ID || line.quantity !== quantity) throw new Error('El importe o la cantidad del pago no coincide.');
    const discounts = session.total_details?.breakdown?.discounts ?? [];
    // Basil API: the discount names its coupon in source.coupon (an ID); fetch it for percent and eligible products.
    const rawCoupon = discounts.length === 1 ? ((discounts[0]?.discount as any)?.source?.coupon ?? (discounts[0]?.discount as any)?.coupon) : undefined;
    const couponId = typeof rawCoupon === 'string' ? rawCoupon : rawCoupon?.id;
    const coupon = couponId ? await stripe.coupons.retrieve(couponId, { expand: ['applies_to'] }) : undefined;
    const amount = verifyAttendanceAmount({ quantity, priceId: line.price.id, created: session.created, subtotal: session.amount_subtotal, total: session.amount_total, discount: session.total_details?.amount_discount ?? 0, lineSubtotal: line.amount_subtotal, lineTotal: line.amount_total, couponId: coupon?.id, percentOff: coupon?.percent_off, productEligible: coupon?.applies_to?.products?.includes(ATTENDANCE_PRODUCT_ID) });
    const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data, error } = await service.rpc('attendance_credit_slots', { _company: body.company, _owner: user.id, _session: session.id, _quantity: quantity, _amount: amount });
    if (error) throw error;
    return json(data);
  } catch (error) {
    console.error('Attendance checkout failed', error instanceof Error ? error.name : 'error');
    return json({ error: error instanceof Error ? error.message : 'No se pudo confirmar la compra. Reintenta.' }, 400);
  }
});