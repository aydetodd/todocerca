import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppLoading } from '@/components/AppLoading';
import { readerActivationError, readerCall, readerRequest, type AttendanceReaderSession } from '@/lib/attendanceReader';
import './attendance.css';
const AttendanceGuard = lazy(() => import('./AttendanceGuard'));

function Access({ redirectToReader }: { redirectToReader: boolean }) {
  const client = useQueryClient(); const [mode, setMode] = useState<'activate' | 'login'>('activate');
  const [code, setCode] = useState(''); const [id, setId] = useState(''); const [password, setPassword] = useState(''); const [confirmation, setConfirmation] = useState(''); const [error, setError] = useState('');
  const session = useQuery({ queryKey: ['reader-session'], queryFn: async () => {
    try { return await readerCall('bootstrap') as AttendanceReaderSession; }
    catch (failure) { if ((failure as { code?: string }).code === '42501') return null; throw failure; }
  }, retry: false, refetchInterval: query => query.state.data ? 45000 : false, refetchIntervalInBackground: false });
  const revoked = useCallback(() => { client.setQueryData(['reader-session'], null); setError('Tu acceso de terminal terminó. Pide a tu empresa revisar la autorización.'); }, [client]);
  useEffect(() => { if (redirectToReader && session.data && !session.error) window.location.assign('/terminal-asistencia?acceso=invitacion'); }, [redirectToReader, session.data, session.error]);
  const activation = useMutation({ mutationFn: async () => {
    const invalid = mode === 'activate' ? readerActivationError(code, password, confirmation) : !/^[a-f0-9-]{36}$/i.test(id.trim()) ? 'Revisa tu identificador de terminal.' : '';
    if (invalid) throw new Error(invalid);
    const authorized = await readerRequest(mode === 'activate' ? { kind: 'activate', code: code.trim(), password } : { kind: 'login', id: id.trim(), password });
    setId(authorized.id);
    try { return await readerCall('bootstrap') as AttendanceReaderSession; }
    catch { setMode('login'); throw new Error('El navegador no conservó la sesión. Copia el identificador mostrado, abre TodoCerca en una pestaña propia y entra con ese identificador y tu contraseña.'); }
  }, onSuccess: data => { setCode(''); setPassword(''); setConfirmation(''); setId(data.id); setError(''); client.setQueryData(['reader-session'], data); }, onError: failure => setError(failure.message) });
  if (session.isPending) return <p role="status" className="mt-5">Consultando acceso de terminal…</p>;
  if (redirectToReader && session.data && !session.error) return <p role="status">Abriendo el lector autorizado…</p>;
  if (session.data && !session.error) return <div className="fixed inset-0 z-50 bg-background overflow-auto">
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b bg-card text-sm"><details className="min-w-0 flex-1"><summary className="cursor-pointer font-semibold">{session.data.label} · Identificador de terminal</summary><p className="break-all mt-2">Guarda este identificador para entrar de nuevo: {session.data.id}</p><p className="mt-1 text-muted-foreground">Sesión de hasta 12 horas. Usa tu contraseña para volver a entrar.</p></details><Button variant="outline" size="sm" onClick={() => { void readerCall('logout').then(() => client.setQueryData(['reader-session'], null)).catch(failure => setError(failure.message)); }}>Cerrar terminal</Button></div>
    {error && <p role="alert" className="text-destructive p-3">{error}</p>}
    <Suspense fallback={<AppLoading />}><AttendanceGuard key={`${session.data.company}-${session.data.test_epoch}`} company={session.data.company} companyName={session.data.name} testEpoch={session.data.test_epoch} onRevoked={revoked} transport={readerCall} /></Suspense>
  </div>;
  return <section className="mt-5 rounded-2xl border border-primary/40 bg-card p-5" aria-labelledby="reader-access-title">
    <h2 id="reader-access-title" className="font-bold text-lg">Acceso exclusivo por invitación</h2>
    {!redirectToReader && <Button asChild variant="link" className="mt-2 px-0"><a href="/acceso-terminal-asistencia">Volver al acceso de terminal</a></Button>}
    <div className="flex flex-wrap gap-2 my-4"><Button type="button" variant={mode === 'activate' ? 'default' : 'outline'} onClick={() => { setMode('activate'); setError(''); setPassword(''); }}>Primera activación</Button><Button type="button" variant={mode === 'login' ? 'default' : 'outline'} onClick={() => { setMode('login'); setError(''); setPassword(''); }}>Ya activé mi terminal</Button></div>
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); setError(''); activation.mutate(); }}>
      {mode === 'activate' ? <><p className="text-sm text-muted-foreground">Pega la invitación de tu empresa y elige una contraseña propia. La invitación solo puede activarse una vez.</p><Label htmlFor="reader-code">Código de invitación</Label><Input id="reader-code" value={code} onChange={event => setCode(event.target.value)} maxLength={64} autoComplete="off" spellCheck={false} required /></> : <><Label htmlFor="reader-id">Identificador de terminal</Label><Input id="reader-id" value={id} onChange={event => setId(event.target.value)} maxLength={36} autoComplete="username" required /></>}
      <Label htmlFor="reader-password">{mode === 'activate' ? 'Crea tu contraseña' : 'Contraseña'}</Label><Input id="reader-password" type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} autoComplete={mode === 'activate' ? 'new-password' : 'current-password'} required />
      {mode === 'activate' && <><p className="text-xs text-muted-foreground">Mínimo 8 caracteres. No compartas tu contraseña.</p><Label htmlFor="reader-confirm">Confirma tu contraseña</Label><Input id="reader-confirm" type="password" value={confirmation} onChange={event => setConfirmation(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></>}
      {(error || session.error) && <p role="alert" className="text-sm text-destructive">{error || 'No se pudo consultar el acceso. Reintenta con conexión.'}</p>}
      <Button type="submit" className="w-full h-auto py-3" disabled={activation.isPending}>{activation.isPending ? 'Comprobando autorización…' : mode === 'activate' ? 'Activar y abrir lector' : 'Abrir lector autorizado'}</Button>
    </form>
    <p className="text-xs text-muted-foreground mt-4">Solo abre el lector de la empresa que te autorizó. Si alguien más recibió la invitación o perdiste la contraseña, pide a la empresa revocar el acceso y crear otro. No crea un perfil general.</p>
  </section>;
}
export default function AttendanceReaderAccess({ redirectToReader = true }: { redirectToReader?: boolean }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}><Access redirectToReader={redirectToReader} /></QueryClientProvider>;
}