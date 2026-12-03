import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Map, QrCode, Loader2, RefreshCw, ArrowLeftRight } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { Toaster } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import todoCercaLogo from '@/assets/todocerca-logo.jpeg.asset.json';
import { PhoneInput } from '@/components/ui/phone-input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { DriverMiniMap } from '@/components/DriverMiniMap';
import TerminalScanner from '@/components/driver-terminal/TerminalScanner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { CLAVE_LENGTH, esClaveUniversal, passwordVariants } from '@/lib/claveUniversal';
import { getTransportLabel } from '@/lib/transportRouteTypes';
import { useTerminalAutoUpdate } from '@/components/driver-terminal/useTerminalAutoUpdate';
import { terminalDefaultView, terminalNavOrder, terminalViewOnVisibility, terminalLoginEmails, terminalDirectionLabel, terminalOptionKey, terminalUnitDescription, terminalUnitEconomicNumber, terminalEndpointKm, terminalTripDuration, terminalTripPoints, terminalSelectedOption, terminalOperationError, terminalJournalRows, type TerminalView, type TerminalDirection, type TerminalPause, type TerminalStopReason } from '@/lib/driverTerminal';

type Assignment = {
  assignment_id: string; chofer_id: string; driver_name: string; transport_type: string;
  producto_id: string; route_name: string; route_type: string; unidad_id: string;
  marca: string | null; modelo: string | null; placas: string | null;
  business_name: string | null; descripcion: string | null; unit_name: string | null; numero_economico?: string | null; is_assigned: boolean;
  route_origin_lat: number | null; route_origin_lng: number | null;
  route_destination_lat: number | null; route_destination_lng: number | null;
};
type TerminalSession = { id: string; chofer_id: string; producto_id: string; unidad_id: string; direccion: TerminalDirection };
type Trip = { id: string; numero_viaje: number; estado: string; inicio_at: string | null; fin_at: string | null; direccion: TerminalDirection | null; route_name: string; route_type: string; digital_count: number; pasajeros_a_bordo: number | null; session_id: string | null };
type Snapshot = { options: Assignment[]; session: TerminalSession | null; trips: Trip[]; pauses?: TerminalPause[]; jornada_date: string; assignment_notice?: string | null };
type Position = { lat: number; lng: number; at: number };
const time = (value: string | null) => value ? new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)) : '—';

function TerminalLogin() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [legacyPassword, setLegacyPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!legacyPassword && !esClaveUniversal(password)) {
      setError('Ingresa tu clave de 5 dígitos');
      return;
    }
    setBusy(true); setError('');
    try {
      let resolvedEmail: string | null = null;
      const { data: found } = await supabase.rpc('find_user_by_phone', { phone_param: phone });
      const profile = found?.[0];
      if (profile) {
        const { data: email } = await supabase.rpc('get_user_email_by_id', { p_user_id: profile.user_id });
        if (typeof email === 'string' && email) resolvedEmail = email;
      }
      const emails = terminalLoginEmails(phone, resolvedEmail);
      let signedIn = false;
      for (const email of emails) {
        for (const variant of passwordVariants(password)) {
          const { error: loginError } = await supabase.auth.signInWithPassword({ email, password: variant });
          if (!loginError) { signedIn = true; break; }
        }
        if (signedIn) break;
      }
      if (!signedIn) setError('Teléfono o clave incorrectos');
    } catch { setError('No se pudo conectar. Intenta de nuevo.'); }
    finally { setBusy(false); setPassword(''); }
  };
  return <main className="terminal-login">
    <div className="terminal-brand"><img className="terminal-logo" src={todoCercaLogo.url} alt=""/><strong>TodoCerca</strong></div>
    <h2>Terminal de chofer</h2>
    <form onSubmit={event => void submit(event)}>
      <PhoneInput value={phone} onChange={setPhone} label="Teléfono del chofer" required/>
      <Label htmlFor="terminal-password">{legacyPassword ? 'Contraseña anterior' : 'Clave de 5 dígitos'}</Label>
      {legacyPassword ? (
        <Input id="terminal-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required/>
      ) : (
        <div className="flex justify-center py-2">
          <InputOTP id="terminal-password" maxLength={CLAVE_LENGTH} inputMode="numeric" value={password} onChange={value => setPassword(value.replace(/\D/g, '').slice(0, CLAVE_LENGTH))}>
            <InputOTPGroup>
              <InputOTPSlot index={0} className="w-12 h-14 text-xl"/>
              <InputOTPSlot index={1} className="w-12 h-14 text-xl"/>
              <InputOTPSlot index={2} className="w-12 h-14 text-xl"/>
              <InputOTPSlot index={3} className="w-12 h-14 text-xl"/>
              <InputOTPSlot index={4} className="w-12 h-14 text-xl"/>
            </InputOTPGroup>
          </InputOTP>
        </div>
      )}
      <button type="button" className="text-xs text-muted-foreground underline self-start" onClick={() => { setLegacyPassword(v => !v); setPassword(''); setError(''); }}>
        {legacyPassword ? 'Usar clave de 5 dígitos' : 'Tengo contraseña anterior'}
      </button>
      {error && <p role="alert" className="terminal-error">{error}</p>}
      <Button type="submit" className="terminal-start" disabled={busy || !phone || (!legacyPassword ? !esClaveUniversal(password) : !password)}>{busy ? <Loader2 className="animate-spin"/> : 'ENTRAR'}</Button>
    </form>
  </main>;
}

function TerminalWorkspace({ userId }: { userId: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selection, setSelection] = useState('');
  const [direction, setDirection] = useState<TerminalDirection>('AB');
  const [view, setView] = useState<TerminalView>(terminalDefaultView);
  const [busy, setBusy] = useState(false);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [position, setPosition] = useState<Position | null>(null);
  const latestRequest = useRef(0);
  const busyRef = useRef(false);
  const readRef = useRef(false);
  const pendingReadRef = useRef(false);
  const sessionRef = useRef<TerminalSession | null>(null);
  const positionRef = useRef<Position | null>(null);
  const mountedRef = useRef(true);
  sessionRef.current = snapshot?.session ?? null; positionRef.current = position;
  const stopDialogRef = useRef(false);
  stopDialogRef.current = stopDialogOpen;
  useTerminalAutoUpdate(() => !busyRef.current && !readRef.current && !stopDialogRef.current);
  useEffect(() => {
    const visible = () => setView(previous => terminalViewOnVisibility(previous, document.visibilityState));
    const resume = () => setView(terminalDefaultView);
    document.addEventListener('visibilitychange', visible);
    document.addEventListener('resume', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      document.removeEventListener('resume', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, []);
  const accept = useCallback((data: unknown) => {
    const state = data as Snapshot;
    if (!state || !Array.isArray(state.options) || !Array.isArray(state.trips)) throw new Error('No se pudo cargar la terminal');
    if (mountedRef.current) { setSnapshot(state); if (!state.session) setSelection(''); setError(''); }
  }, []);
  const refresh = useCallback(async function load() {
    if (busyRef.current || readRef.current) { pendingReadRef.current = true; return; }
    pendingReadRef.current = false;
    readRef.current = true;
    const request = ++latestRequest.current;
    try {
      const { data, error: loadError } = await supabase.rpc('terminal_chofer_snapshot');
      if (loadError) throw loadError;
      if (request === latestRequest.current) accept(data);
    } catch { if (mountedRef.current) setError('Sin conexión. No se pudieron actualizar los viajes.'); }
    finally {
      readRef.current = false;
      if (pendingReadRef.current && mountedRef.current && !busyRef.current) window.setTimeout(() => void load(), 0);
    }
  }, [accept]);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    const channel = supabase.channel(`terminal-${userId}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'terminal_chofer_sesiones', filter: `owner_id=eq.${userId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'terminal_chofer_pausas', filter: `owner_id=eq.${userId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viajes_realizados' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'asignaciones_chofer' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'choferes_empresa', filter: `user_id=eq.${userId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unidades_empresa' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'proveedores' }, () => void refresh())
      .subscribe(status => { if (status === 'SUBSCRIBED') void refresh(); });
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 10000);
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', visible);
    const online = () => void refresh();
    window.addEventListener('online', online);
    return () => { mountedRef.current = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', visible); window.removeEventListener('online', online); void supabase.removeChannel(channel); };
  }, [refresh, userId]);

  useEffect(() => {
    if (!navigator.geolocation) { setGpsError('GPS no disponible'); return; }
    const watch = navigator.geolocation.watchPosition(loc => {
      setPosition({ lat: loc.coords.latitude, lng: loc.coords.longitude, at: Date.now() }); setGpsError('');
    }, () => setGpsError('Sin señal GPS'), { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(async () => {
      const pos = positionRef.current; const session = sessionRef.current;
      if (!pos || !session || busyRef.current || readRef.current || Date.now() - pos.at > 30000) return;
      busyRef.current = true;
      const request = ++latestRequest.current;
      try {
        const { data, error: tickError } = await supabase.rpc('terminal_chofer_action', { _action: 'tick', _session: session.id, _lat: pos.lat, _lng: pos.lng });
        if (tickError) throw tickError;
        if (request === latestRequest.current) accept(data);
      } catch { if (mountedRef.current) setError('Sin conexión. No se confirmó el recorrido.'); }
      finally { busyRef.current = false; if (pendingReadRef.current) void refresh(); }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [accept, refresh]);

  const active = snapshot?.session ?? null;
  const options = snapshot?.options ?? [];
  const pauses = snapshot?.pauses ?? [];
  const selected = terminalSelectedOption(options, active, selection);
  const current = snapshot?.trips.find(trip => trip.session_id === active?.id && trip.estado === 'en_curso');
  const pausedTrip = !active ? snapshot?.trips.find(trip => trip.estado === 'en_curso') : undefined;
  const activeDirection = current?.direccion ?? active?.direccion ?? pausedTrip?.direccion ?? direction;
  const endpoint = activeDirection === 'BA' ? 'A' : 'B';
  const remainingKm = selected ? terminalEndpointKm(position && Date.now() - position.at <= 30000 ? position : null,
    activeDirection === 'BA' ? selected.route_origin_lat : selected.route_destination_lat,
    activeDirection === 'BA' ? selected.route_origin_lng : selected.route_destination_lng) : null;
  const operate = async (turnOn: boolean, reason: TerminalStopReason = 'end_of_shift') => {
    if (busyRef.current || (!selected && turnOn)) return;
    setStopDialogOpen(false);
    busyRef.current = true; setBusy(true); setError('');
    ++latestRequest.current;
    try {
      const pos = positionRef.current;
      const fresh = pos && Date.now() - pos.at <= 30000 ? pos : null;
      const result = turnOn && selected
        ? await supabase.rpc('terminal_chofer_start_route', { _assignment: selected.assignment_id, _producto: selected.producto_id, _direction: activeDirection, _lat: fresh?.lat, _lng: fresh?.lng })
        : await supabase.rpc('terminal_chofer_action' as never, { _action: 'stop', _session: active?.id, _lat: fresh?.lat, _lng: fresh?.lng, _reason: reason } as never);
      const { data, error: operationError } = result;
      if (operationError) throw operationError;
      accept(data);
    } catch (operationError) {
      setError(terminalOperationError(operationError));
    } finally { busyRef.current = false; setBusy(false); if (pendingReadRef.current) void refresh(); }
  };

  const handleDirection = async () => {
    const nextDir: TerminalDirection = activeDirection === 'AB' ? 'BA' : 'AB';
    if (!active) { setDirection(nextDir); return; }
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    ++latestRequest.current;
    try {
      const { data, error: dirError } = await supabase.rpc('terminal_chofer_action', { _action: 'direction', _session: active.id, _direction: nextDir });
      if (dirError) throw dirError;
      setDirection(nextDir);
      accept(data);
    } catch (dirError) {
      setError(terminalOperationError(dirError));
    } finally { busyRef.current = false; setBusy(false); if (pendingReadRef.current) void refresh(); }
  };

  const handleRouteSelect = async (key: string) => {
    setSelection(key);
    if (!active) return;
    const nextOption = options.find(option => terminalOptionKey(option) === key);
    if (!nextOption || nextOption.producto_id === active.producto_id || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    ++latestRequest.current;
    try {
      const pos = positionRef.current;
      const fresh = pos && Date.now() - pos.at <= 30000 ? pos : null;
      const { data, error: routeError } = await supabase.rpc('terminal_chofer_switch_route' as never, { _session: active.id, _producto: nextOption.producto_id, _direction: activeDirection, _lat: fresh?.lat, _lng: fresh?.lng } as never);
      if (routeError) throw routeError;
      accept(data);
    } catch (routeError) {
      setError(terminalOperationError(routeError));
    } finally { busyRef.current = false; setBusy(false); if (pendingReadRef.current) void refresh(); }
  };

  const handleToggle = (checked: boolean) => {
    if (checked) { void operate(true); return; }
    setStopDialogOpen(true);
  };
  const toggle = <div className="terminal-power"><Switch aria-label="Terminal activa" checked={Boolean(active)} disabled={busy || (!selected && !active)} onCheckedChange={handleToggle}/><span className={active ? 'text-primary' : 'text-muted-foreground'}>{busy ? 'Guardando…' : active ? 'Activa' : 'Inactiva'}</span></div>;

  if (!snapshot) return <main className="terminal-loading"><img className="terminal-logo" src={todoCercaLogo.url} alt="TodoCerca"/><h1>Terminal de chofer</h1>{error ? <><p role="alert">{error}</p><Button variant="outline" onClick={() => void refresh()}><RefreshCw/> Reintentar</Button></> : <Loader2 className="animate-spin"/>}</main>;

  const mapBadge = !active
    ? <div className="terminal-map-badge is-offline" aria-label="Terminal inactiva, unidad oculta en el mapa"><span>Inactiva</span><strong>Oculta en mapa</strong></div>
    : <div className="terminal-map-badge" aria-label={`Recorrido ${terminalDirectionLabel(activeDirection)}, destino punto ${endpoint}, ${remainingKm === null ? 'distancia no disponible' : `${remainingKm.toFixed(1)} km en línea recta`}`}>
    <span>{activeDirection === 'BA' ? 'B → A' : 'A → B'}</span>
    <strong>{remainingKm === null ? '— km' : `${remainingKm.toFixed(1)} km`}</strong>
  </div>;

  return <main className="driver-terminal">
    {view === 'panel' && <header className="terminal-header"><div className="terminal-brand"><img className="terminal-logo" src={todoCercaLogo.url} alt=""/><strong>TodoCerca</strong></div></header>}
    {error && <p role="alert" className="terminal-alert">{error}</p>}
    {snapshot.assignment_notice && <p role="status" className="terminal-gps">{snapshot.assignment_notice}</p>}
    {gpsError && <p role="status" className="terminal-gps">{gpsError}</p>}
    <div className="terminal-body">
      {view === 'panel' && <TerminalHome selected={selected} options={options} trips={snapshot.trips} pauses={pauses} activeSessionId={active?.id ?? null} jornadaDate={snapshot.jornada_date} toggle={toggle} busy={busy} direction={activeDirection} onSelect={key => void handleRouteSelect(key)} onDirection={() => void handleDirection()}/>}
      {view === 'mapa' && (selected ? <section className="terminal-map" aria-label="Mapa del recorrido"><div className="terminal-map-canvas"><DriverMiniMap key={selected.producto_id} kiosk showVehicle={Boolean(active)} routeProductId={selected.producto_id} initialRouteType={selected.route_type} origenLat={selected.route_origin_lat} origenLng={selected.route_origin_lng} destinoLat={selected.route_destination_lat} destinoLng={selected.route_destination_lng} topRightBadge={mapBadge}/></div></section> : <p className="terminal-empty-center">El concesionario debe asignarte una ruta para ver el mapa.</p>)}
      {view === 'lector' && <section className="terminal-reader" aria-label="Lector QR"><TerminalScanner tripId={active && current ? current.id : null} position={position} onRecorded={() => void refresh()}/></section>}
    </div>
    {stopDialogOpen && <div className="terminal-stop-modal" role="dialog" aria-modal="true" aria-labelledby="terminal-stop-title">
      <div className="terminal-stop-sheet">
        <h2 id="terminal-stop-title">¿Motivo de apagado?</h2>
        <p className="terminal-stop-hint">Al apagar, la unidad desaparece del mapa de pasajeros.</p>
        <div className="terminal-stop-actions">
          <Button type="button" variant="outline" className="terminal-stop-option" disabled={busy} onClick={() => void operate(false, 'break')}>
            <strong>Descanso</strong><span>Registra el tiempo y retoma el viaje al encender.</span>
          </Button>
          <Button type="button" variant="outline" className="terminal-stop-option" disabled={busy} onClick={() => void operate(false, 'mechanical')}>
            <strong>Problemas mecánicos</strong><span>Pausa la unidad sin cerrar el viaje como terminado.</span>
          </Button>
          <Button type="button" variant="destructive" className="terminal-stop-option is-end" disabled={busy} onClick={() => void operate(false, 'end_of_shift')}>
            <strong>Fin de jornada</strong><span>Cierra el viaje actual y guarda el reporte del día.</span>
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setStopDialogOpen(false)}>Cancelar</Button>
        </div>
      </div>
    </div>}
    <nav className="terminal-nav" aria-label="Terminal">
      {terminalNavOrder.map(key => {
        const { label, Icon } = key === 'lector' ? { label: 'Lector QR', Icon: QrCode } : key === 'panel' ? { label: 'Panel', Icon: LayoutDashboard } : { label: 'Mapa', Icon: Map };
        return <Button key={key} variant="ghost" aria-current={view === key ? 'page' : undefined} className={view === key ? 'is-current' : ''} onClick={() => setView(key)}><Icon aria-hidden="true"/><span>{label}</span></Button>;
      })}
    </nav>
  </main>;
}

export function TerminalHome({ selected, options, trips, pauses = [], activeSessionId = null, jornadaDate, toggle, busy, direction, onSelect, onDirection }: {
  selected?: Assignment; options: Assignment[]; trips: Trip[]; pauses?: TerminalPause[]; activeSessionId?: string | null; jornadaDate: string; toggle: React.ReactNode; busy: boolean; direction: TerminalDirection;
  onSelect: (value: string) => void; onDirection: () => void;
}) {
  const rows = terminalJournalRows(trips, pauses, activeSessionId);
  return <section className="terminal-home">
    <div className="terminal-identity"><div><h1>{selected?.business_name || 'Terminal de chofer'}</h1><p className="terminal-family">{selected ? getTransportLabel(selected.transport_type) : 'Sin asignación'}</p></div>{toggle}</div>
    <p className="terminal-driver-name">Chofer: {selected?.driver_name ?? 'Sin asignación'}</p>
    {selected && <><p className="terminal-eco">No. Eco: {terminalUnitEconomicNumber(selected)}</p><p className="terminal-unit">{terminalUnitDescription(selected)} · {selected.placas || 'Sin placas registradas'}</p></>}
    {options.length ? <>
      <Label htmlFor="terminal-route">Ruta</Label>
      <select id="terminal-route" value={selected ? terminalOptionKey(selected) : ''} disabled={busy} onChange={event => onSelect(event.target.value)}>
        {options.map(option => <option key={terminalOptionKey(option)} value={terminalOptionKey(option)}>{option.route_name}</option>)}
      </select>
      <p className="terminal-date">{jornadaDate.split('-').reverse().join('/')}</p>
      <button type="button" className="terminal-direction" aria-label={`Sentido ${terminalDirectionLabel(direction)}. Toca para cambiar`} disabled={busy} onClick={onDirection}>
        <span>{direction === 'BA' ? 'B' : 'A'}</span>
        <ArrowLeftRight aria-hidden="true"/>
        <span>{direction === 'BA' ? 'A' : 'B'}</span>
      </button>
    </> : <p className="terminal-empty">El concesionario debe asignarte una ruta y una unidad para operar.</p>}
    <div className="terminal-trips-wrap">
      <table className="terminal-trips-table" aria-label="Viajes de la jornada">
        <thead><tr><th>Viaje</th><th>Inicio</th><th>Final</th><th>Recorrido</th></tr></thead>
        <tbody>
          {rows.length ? rows.map(row => {
            if (row.kind === 'pause') {
              return <tr key={`pause-${row.id}`} className={row.isOpen ? 'is-pause is-open' : 'is-pause'}>
                <td>{row.label}</td>
                <td>{time(row.started_at)}</td>
                <td>{row.ended_at ? time(row.ended_at) : ''}</td>
                <td>{terminalTripDuration(row.started_at, row.ended_at)}</td>
              </tr>;
            }
            const points = terminalTripPoints(row.direccion);
            return <tr key={row.id} className={row.isCurrent ? 'is-current' : row.isPaused ? 'is-paused-trip' : ''}>
              <td>{row.numero_viaje}</td>
              <td>{points.start}-{time(row.inicio_at)}</td>
              <td>{points.end}-{row.fin_at ? time(row.fin_at) : ''}</td>
              <td>{terminalTripDuration(row.inicio_at, row.fin_at)}</td>
            </tr>;
          }) : <tr><td colSpan={4} className="terminal-trips-empty">Sin viajes registrados hoy.</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}

export default function DriverTerminal() {
  const { user, loading } = useAuth();
  return <div className="terminal-theme"><Sonner/><Toaster/>{loading ? <div className="terminal-loading"><Loader2 className="animate-spin"/></div> : !user ? <TerminalLogin/> : <TerminalWorkspace key={user.id} userId={user.id}/>}</div>;
}