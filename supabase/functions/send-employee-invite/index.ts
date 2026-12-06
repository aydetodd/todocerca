import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
const schema = z.object({ empleado_id: z.string().uuid(), phone_number: z.string().min(10).max(25) });
Deno.serve(async req => {
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data: { user } } = await client.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (!user) return reply({ error: 'No autenticado' }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return reply({ error: 'Datos de invitación inválidos.' }, 400);
    const { empleado_id, phone_number } = parsed.data;
    const { data: employee } = await client.from('empleados_empresa').select('id,nombre,invite_token,empresa_id').eq('id', empleado_id).maybeSingle();
    if (!employee) return reply({ error: 'Empleado no encontrado.' }, 404);
    const { data: company } = await client.from('empresas_transporte').select('id,nombre,user_id').eq('id', employee.empresa_id).maybeSingle();
    if (!company || company.user_id !== user.id) return reply({ error: 'Sin permiso para esta empresa.' }, 403);
    const { data: recipients, error: lookupError } = await client.rpc('find_user_by_phone', { phone_param: phone_number });
    if (lookupError) throw lookupError;
    const recipient = recipients?.[0];
    if (!recipient) return reply({ error: 'El empleado debe registrarse en TodoCerca antes de recibir la invitación.' }, 409);
    const { error } = await client.from('messages').insert({ sender_id: '00000000-0000-0000-0000-000000000001', receiver_id: recipient.user_id, message: `${company.nombre} te invita a vincular tu transporte.\nHola ${employee.nombre}.\nhttps://todocerca.mx/empleado-invitacion?token=${employee.invite_token}` });
    if (error) throw error;
    return reply({ success: true, message: 'Invitación guardada en la bandeja interna.' });
  } catch (error) { return reply({ error: error instanceof Error ? error.message : 'No se guardó la invitación.' }, 400); }
});
