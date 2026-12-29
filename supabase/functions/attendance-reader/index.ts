import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { allowedReaderOrigin, hashPassword, hashToken, newToken, readReaderCookie, readerCookie, verifyPassword } from './security.ts';

const password = z.string().min(8).max(128);
const commandPayload = z.record(z.unknown()).refine(value => JSON.stringify(value).length <= 8000);
const input = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('activate'), code: z.string().regex(/^[a-f0-9]{64}$/), password }).strict(),
  z.object({ kind: z.literal('login'), id: z.string().uuid(), password }).strict(),
  z.object({ kind: z.literal('call'), operation: z.enum(['bootstrap','logout','position','presence','anomalies','scan','verify_presence','resolve_anomaly']), payload: commandPayload.default({}), key: z.string().uuid().optional() }).strict(),
]);

Deno.serve(async req => {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = allowedReaderOrigin(origin);
  const headers = { ...corsHeaders, 'Access-Control-Allow-Origin': allowed ? origin : 'null', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const reply = (data: unknown, status = 200, cookie?: string) => new Response(JSON.stringify(data), { status, headers: { ...headers, ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
  if (!allowed) return reply({ error: 'Origen no permitido.', code: '42501' }, 403);
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({ error: 'Método no permitido.' }, 405);
  const url = Deno.env.get('SUPABASE_URL'); const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply({ error: 'No está disponible el servicio de terminales.' }, 503);
  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const raw = await req.text();
    if (raw.length > 16000) return reply({ error: 'Datos demasiado largos.' }, 400);
    let json: unknown; try { json = JSON.parse(raw); } catch { return reply({ error: 'Datos inválidos.' }, 400); }
    const parsed = input.safeParse(json);
    if (!parsed.success) return reply({ error: 'Revisa los datos de acceso.', code: '22023' }, 400);
    const body = parsed.data;
    if (body.kind === 'call') {
      const token = readReaderCookie(req.headers.get('Cookie'));
      if (!token) return reply({ error: 'Inicia sesión de terminal.', code: '42501' }, 401);
      const { data, error } = await service.rpc('attendance_reader_call', { _session_hash: hashToken(token), _operation: body.operation, _payload: body.payload, _key: body.key ?? crypto.randomUUID() });
      if (error) return reply({ error: error.code === '42501' ? 'Tu acceso de terminal terminó. Pide a tu empresa revisar la autorización.' : error.message, code: error.code }, error.code === '42501' ? 401 : 400, error.code === '42501' ? readerCookie('', true) : undefined);
      return reply(data, 200, body.operation === 'logout' ? readerCookie('', true) : undefined);
    }
    const identifier = body.kind === 'activate' ? hashToken(body.code) : body.id;
    const address = hashToken(req.headers.get('cf-connecting-ip') ?? 'none');
    const keys = [`reader:${identifier}:${address}`, `reader:${identifier}`];
    for (const [index, key] of keys.entries()) {
      const { data, error } = await service.rpc('attendance_reader_take_attempt', { _key: key, _limit: index === 0 ? 5 : 50, _seconds: index === 0 ? 900 : 3600 });
      if (error || data !== true) return reply({ error: 'Demasiados intentos. Espera unos minutos.', code: 'READER_ATTEMPTS' }, 429);
    }
    const query = service.from('attendance_reader_access').select('id,password_hash');
    const { data: access, error: lookupError } = await (body.kind === 'activate' ? query.eq('invitation_hash', identifier) : query.eq('id', body.id)).maybeSingle();
    if (lookupError) return reply({ error: 'No se pudo consultar el acceso. Reintenta.' }, 503);
    if (!access || (body.kind === 'login' && (!access.password_hash || !verifyPassword(body.password, access.password_hash)))) return reply({ error: 'Invitación o clave incorrecta.', code: '42501' }, 401);
    const token = newToken();
    const { data, error } = await service.rpc('attendance_reader_auth', { _kind: body.kind, _id: access.id, _code_hash: body.kind === 'activate' ? identifier : null, _password_hash: body.kind === 'activate' ? hashPassword(body.password) : access.password_hash, _session_hash: hashToken(token) });
    if (error) return reply({ error: 'Invitación o clave incorrecta, vencida o sin autorización.', code: '42501' }, 401);
    await service.from('attendance_reader_attempts').delete().in('key', keys);
    return reply(data, 200, readerCookie(token));
  } catch {
    return reply({ error: 'No se pudo completar el acceso. Reintenta.' }, 503);
  }
});