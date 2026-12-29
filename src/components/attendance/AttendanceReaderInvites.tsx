import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Copy, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import TerminalGeofenceDialog, { type TerminalGeofence } from './TerminalGeofenceDialog';

type ReaderInvite = { id: string; member_id: string; label: string; status: string; enabled: boolean; activated: boolean; invitation_expires_at: string };
async function manage(company: string, operation: string, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase.rpc('attendance_reader_manage', { _company: company, _operation: operation, _payload: payload as import('@/integrations/supabase/types').Json });
  if (error) throw error;
  return data;
}
function Invites({ company, onMembers, onChanged }: { company: string; onMembers: (ids: string[]) => void; onChanged: () => void }) {
  const client = useQueryClient(); const [label, setLabel] = useState('');
  const [created, setCreated] = useState<{ code: string; id: string } | null>(null); const [notice, setNotice] = useState('');
  const [revoke, setRevoke] = useState<ReaderInvite | null>(null); const [reason, setReason] = useState('');
  const [geofence, setGeofence] = useState<{ invite: ReaderInvite; current?: TerminalGeofence } | null>(null);
  const queryKey = ['attendance-reader-invites', company];
  const query = useQuery({ queryKey, queryFn: async () => (await manage(company, 'list')) as ReaderInvite[], retry: false });
  useEffect(() => { if (query.data) onMembers(query.data.map(invite => invite.member_id)); }, [query.data, onMembers]);
  useEffect(() => {
    const channel = supabase.channel(`reader-invites-${company}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'attendance_members', filter: `company_id=eq.${company}` }, () => void client.invalidateQueries({ queryKey: ['attendance-reader-invites', company] }))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'attendance_members', filter: `company_id=eq.${company}` }, () => void client.invalidateQueries({ queryKey: ['attendance-reader-invites', company] })).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [company, client]);
  const mutation = useMutation({ mutationFn: ({ operation, payload }: { operation: string; payload: Record<string, unknown> }) => manage(company, operation, payload), onSuccess: async (data, request) => {
    if (request.operation === 'create') { setCreated(data as { code: string; id: string }); setLabel(''); }
    if (request.operation === 'revoke') { setRevoke(null); setReason(''); }
    await client.invalidateQueries({ queryKey }); onChanged();
  } });
  const copy = async (value: string) => { try { await navigator.clipboard.writeText(value); setNotice('Copiado. Entrégalo solo a la terminal autorizada.'); } catch { setNotice('Selecciona el código y cópialo manualmente.'); } };
  return <section className="border border-primary/40 rounded-xl p-4 mb-7" aria-labelledby="reader-invites-title">
    <h2 id="reader-invites-title" className="font-bold text-xl flex gap-2 items-center"><KeyRound className="h-5 w-5 text-primary" />Terminales sin registro</h2>
    <p className="text-sm text-muted-foreground mt-2 mb-4">Invita un lector exclusivo de esta empresa. No crea una cuenta personal ni permite administrar empleados. La invitación vence en 7 días y se usa una sola vez.</p>
    <form className="space-y-3 max-w-md" onSubmit={event => { event.preventDefault(); setCreated(null); setNotice(''); mutation.mutate({ operation: 'create', payload: { label: label.trim() } }); }}>
      <Label htmlFor="reader-label">Nombre de la terminal</Label><Input id="reader-label" value={label} maxLength={120} onChange={event => setLabel(event.target.value)} required />
      <Button type="submit" disabled={mutation.isPending || !label.trim()}>Crear invitación sin registro</Button>
    </form>
    {created && <div className="mt-4 p-4 rounded-lg border bg-muted space-y-3" role="status">
      <p className="font-semibold">Invitación creada · Copia el código ahora</p>
      <p className="text-sm">Entrégalo directamente a la persona autorizada. En la portada debe elegir «Tengo invitación sin registro» y crear su propia contraseña. No publiques este código.</p>
      <code className="block break-all select-all text-sm">{created.code}</code>
      <Button variant="outline" onClick={() => void copy(created.code)}><Copy className="h-4 w-4 mr-2" />Copiar invitación</Button>
      <p className="text-xs text-muted-foreground">El código se muestra solo en esta pantalla. Si lo pierdes, revoca esta invitación y crea otra.</p>
    </div>}
    {notice && <p role="status" className="text-sm mt-3">{notice}</p>}
    {(query.error || mutation.error) && <p role="alert" className="text-destructive text-sm mt-3">{(query.error ?? mutation.error)?.message}</p>}
    {query.isPending && <p role="status" className="mt-4">Consultando invitaciones…</p>}
    <div className="mt-5 space-y-3">{query.data?.map(invite => <div key={invite.id} className="rounded-lg border p-3">
      <h3 className="font-bold">{invite.label}</h3>
      <p className="text-sm text-muted-foreground">{invite.status === 'revoked' ? 'Revocada' : invite.activated ? (invite.enabled ? 'Activa' : 'Apagada') : Date.parse(invite.invitation_expires_at) <= Date.now() ? 'Invitación vencida' : 'Pendiente de activar'}</p>
      <p className="text-xs mt-2 break-all">Identificador: {invite.id}</p>
      {invite.status !== 'revoked' && <div className="flex flex-wrap gap-2 mt-3">
        {invite.activated && <Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ operation: 'set_enabled', payload: { id: invite.id, enabled: !invite.enabled } })}>{invite.enabled ? 'Apagar terminal' : 'Encender terminal'}</Button>}
        <Button variant="outline" size="sm" onClick={() => { void supabase.rpc('attendance_terminal_geofences', { _company: company }).then(({ data, error }) => { if (error) { setNotice('No se pudo consultar la geocerca.'); return; } setGeofence({ invite, current: data?.find(item => item.member_id === invite.member_id) }); }); }}><MapPin className="h-4 w-4 mr-1" />Geocerca</Button>
        <Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => { setRevoke(invite); setReason(''); }}>Revocar invitación</Button>
      </div>}
    </div>)}</div>
    {revoke && <form className="mt-4 border border-destructive rounded-lg p-4 space-y-3" onSubmit={event => { event.preventDefault(); mutation.mutate({ operation: 'revoke', payload: { id: revoke.id, reason: reason.trim() } }); }}>
      <h3 className="font-bold">Revocar · {revoke.label}</h3><Label htmlFor="reader-revoke-reason">Motivo de revocación</Label><Input id="reader-revoke-reason" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} required />
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setRevoke(null)}>Cancelar</Button><Button type="submit" variant="destructive" disabled={mutation.isPending || !reason.trim()}>Confirmar revocación</Button></div>
    </form>}
    {geofence && <TerminalGeofenceDialog company={company} terminal={{ id: geofence.invite.member_id, name: geofence.invite.label }} current={geofence.current} onClose={() => setGeofence(null)} onSaved={onChanged} />}
  </section>;
}
export default function AttendanceReaderInvites(props: { company: string; onMembers: (ids: string[]) => void; onChanged: () => void }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}><Invites key={props.company} {...props} /></QueryClientProvider>;
}