import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { escapeEmailText, sendFormalEmail } from '../_shared/formalEmail.ts';
const schema = z.object({ company: z.string().uuid(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
Deno.serve(async req => {
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return reply({ error: 'No autenticado.' }, 401);
  try {
    const scoped = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authorization } } });
    const { data: { user } } = await scoped.auth.getUser();
    if (!user) return reply({ error: 'No autenticado.' }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return reply({ error: 'Periodo inválido.' }, 400);
    const { company, from, to } = parsed.data;
    const days = (Date.parse(to) - Date.parse(from)) / 86400000;
    if (!Number.isFinite(days) || days < 0 || days > 31) return reply({ error: 'Elige hasta 31 días.' }, 400);
    const { data: business } = await scoped.from('attendance_companies').select('owner_id,name').eq('id', company).maybeSingle();
    if (!business || business.owner_id !== user.id) return reply({ error: 'Solo el dueño puede enviar su reporte ejecutivo.' }, 403);
    if (!user.email || !user.email_confirmed_at || user.email.endsWith('@todocerca.app')) return reply({ error: 'El dueño necesita un correo verificado.' }, 409);
    let pages = 0, more = true, employees = 0, events = 0;
    const actions = new Map<string, number>();
    while (more) {
      const { data, error } = await scoped.rpc('attendance_report_page', { _company: company, _from: from, _to: to, _page: ++pages });
      if (error) throw error;
      const page = data as { employees: unknown[]; events: { action: string }[]; has_more: boolean };
      employees += page.employees.length; events += page.events.length;
      for (const event of page.events) actions.set(event.action, (actions.get(event.action) ?? 0) + 1);
      more = page.has_more;
      if (more && pages >= 1000) throw new Error('Acorta el periodo del reporte.');
    }
    const labels: Record<string, string> = { entry: 'Entrada', exit: 'Salida', break: 'Descanso', return: 'Regreso', break_start: 'Descanso', break_end: 'Regreso', rest_start: 'Inicio de Reposo', rest_end: 'Fin de Reposo', extra_exit: 'Salida extra', remote_start: 'Inicio remoto', remote_end: 'Fin remoto' };
    const html = `<h1>Reporte ejecutivo de asistencia</h1><p>${escapeEmailText(business.name)} · ${from} al ${to}</p><p>Empleados incluidos: ${employees}<br>Marcas registradas: ${events}</p><ul>${[...actions].map(([action, count]) => `<li>${escapeEmailText(labels[action] ?? 'Otra marca')}: ${count}</li>`).join('')}</ul><p>El horario automático no prueba presencia ni regreso. Consulta el detalle de horas y nómina en <a href="https://todocerca.mx/asistencia">TodoCerca</a>.</p>`;
    const receipt = await sendFormalEmail(user.email, `Reporte ejecutivo · ${business.name} · ${from} al ${to}`, html, `attendance-report-${company}-${from}-${to}-${events}`);
    return reply({ success: true, accepted: true, receipt: receipt.id });
  } catch (error) { return reply({ error: error instanceof Error ? error.message : 'No se envió el reporte.' }, 502); }
});