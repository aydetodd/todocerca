import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
const schema = z.object({ phoneNumber: z.string().min(10).max(25), nickname: z.string().min(1).max(100), groupId: z.string().uuid(), groupName: z.string().max(200).optional() });
Deno.serve(async req => {
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const client = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const authorization = req.headers.get('Authorization') ?? '';
    const { data: { user } } = await client.auth.getUser(authorization.replace('Bearer ', ''));
    if (!user) return reply({ error: 'No autenticado' }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return reply({ error: 'Datos de invitación inválidos.' }, 400);
    const { phoneNumber, nickname, groupId } = parsed.data;
    // Owner is checked before any elevated write or recipient lookup.
    const { data: group } = await client.from('tracking_groups').select('id,owner_id,name').eq('id', groupId).maybeSingle();
    if (!group || group.owner_id !== user.id) return reply({ error: 'Solo el dueño puede invitar a este grupo.' }, 403);
    const { data: recipients, error: lookupError } = await client.rpc('find_user_by_phone', { phone_param: phoneNumber });
    if (lookupError) throw lookupError;
    if (!recipients?.[0]) return reply({ error: 'Este teléfono debe tener cuenta en TodoCerca.' }, 409);
    const scoped = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authorization } } });
    const { data: invitation, error } = await scoped.rpc('create_internal_tracking_invite', { _group: groupId, _phone: phoneNumber, _nickname: nickname });
    if (error) throw error;
    return reply({ success: true, message: 'Invitación guardada en TodoCerca.', invitation });
  } catch (error) { return reply({ error: error instanceof Error ? error.message : 'No se guardó la invitación.' }, 400); }
});
