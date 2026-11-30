import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Map, QrCode, Loader2, RefreshCw, ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { Toaster } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import todoCercaLogo from '@/assets/todocerca-logo.jpeg.asset.json';
import { PhoneInput } from '@/components/ui/phone-input';
import { AccessGate } from '@/components/AccessGate';
import { DriverMiniMap } from '@/components/DriverMiniMap';
import TerminalScanner from '@/components/driver-terminal/TerminalScanner';
import CoinChallenge from '@/components/CoinChallenge';
import { useAuth } from '@/hooks/useAuth';
import { useSingleSession } from '@/hooks/useSingleSession';
import { useDeviceVerification } from '@/hooks/useDeviceVerification';
import { supabase } from '@/integrations/supabase/client';
import { passwordVariants } from '@/lib/claveUniversal';
import { getTransportLabel } from '@/lib/transportRouteTypes';
import { terminalDirectionLabel, terminalOptionKey, terminalUnitDescription, terminalEndpointKm, terminalPassengerCounts, type TerminalDirection } from '@/lib/driverTerminal';

type Assignment = {
  assignment_id: string; chofer_id: string; driver_name: string; transport_type: string;
  producto_id: string; route_name: string; route_type: string; unidad_id: string;
  marca: string | null; modelo: string | null; placas: string | null;
  business_name: string | null; descripcion: string | null; unit_name: string | null; is_assigned: boolean;
  route_origin_lat: number | null; route_origin_lng: number | null;
  route_destination_lat: number | null; route_destination_lng: number | null;
};
type TerminalSession = { id: string; chofer_id: string; producto_id: string; unidad_id: string; direccion: TerminalDirection };
type Trip = { id: string; numero_viaje: number; estado: string; inicio_at: string | null; fin_at: string | null; direccion: TerminalDirection | null; route_name: string; route_type: string; digital_count: number; pasajeros_a_bordo: number | null; session_id: string | null };
type Snapshot = { options: Assignment[]; session: TerminalSession | null; trips: Trip[]; jornada_date: string };
type Position = { lat: number; lng: number; at: number };
type View = 'home' | 'panel' | 'mapa' | 'lector';
const time = (value: string | null) => value ? new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)) : '—';

function TerminalLogin() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!verified || busy) return;
    setBusy(true); setError('');
    try {
      const digits = phone.replace(/\D/g, '');
      const emails = new Set([`${digits}@todocerca.app`]);
      if (digits.startsWith('52') && digits.length > 10) emails.add(`${digits.slice(2)}@todocerca.app`);
      let signedIn = false;
      for (const email of emails) {
        for (const variant of passwordVariants(password)) {
          const { error: loginError } = await supabase.auth.signInWithPassword({ email, password: variant });
          if (!loginError) { signedIn = true; break; }
        }
        if (signedIn) break;
      }
      if (!signedIn) {
        const { data: found } = await supabase.rpc('find_user_by_phone', { phone_param: phone });
        const profile = found?.[0];
        if (profile) {
          const { data: email } = await supabase.rpc('get_user_email_by_id', { p_user_id: profile.user_id });
          if (email) for (const variant of passwordVariants(password)) {
            const { error: loginError } = await supabase.auth.signInWithPassword({ email, password: variant });
            if (!loginError) { signedIn = true; break; }
          }
        }
      }
      if (!signedIn) setError('Teléfono o contraseña incorrectos');
    } catch { setError('No se pudo conectar. Intenta de nuevo.'); }
    finally { setBusy(false); setPassword(''); }
  };
  return <main className="terminal-login">
    <div className="terminal-brand"><img className="terminal-logo" src={todoCercaLogo.url} alt=""/><strong>TodoCerca</strong></div>
    <h2>Terminal de chofer</h2>
    {!verified ? <CoinChallenge onVerified={() => setVerified(true)}/> : <form onSubmit={event => void submit(event)}>
      <PhoneInput value={phone} onChange={setPhone} label="Teléfono del chofer" required/>
      <Label htmlFor="terminal-password">Contraseña</Label>
      <Input id="terminal-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required/>
      {error && <p role="alert" className="terminal-error">{error}</p>}
      <Button type="submit" className="terminal-start" disabled={busy || !phone || !password}>{busy ? <Loader2 className="animate-spin"/> : 'ENTRAR'}</Button>
    </form>}
  </main>;
}

function TerminalWorkspace({ userId }: { userId: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selection, setSelection] = useState('');
  const [direction, setDirection] = useState<TerminalDirection>('AB');
  const [view, setView] = useState<View>('home');
  const [busy, setBusy] = useState(false);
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
  const accept = useCallback((data: unknown) => {
    const state = data as Snapshot;
    if (!state || !Array.isArray(state.options) || !Array.isArray(state.trips)) throw new Error('No se pudo cargar la terminal');
    if (mountedRef.current) { setSnapshot(state); setError(''); }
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viajes_realizados' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'asignaciones_chofer' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'choferes_empresa', filter: `user_id=eq.${userId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unidades_empresa' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'proveedores' }, () => void refresh())
      .subscribe();
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 10000);
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', visible);
    return () => { mountedRef.current = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', visible); void supabase.removeChannel(channel); };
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
  const selected = active
    ? options.find(option => option.chofer_id === active.chofer_id && option.producto_id === active.producto_id && option.unidad_id === active.unidad_id)
    : options.find(option => terminalOptionKey(option) === selection) ?? options.find(option => option.is_assigned) ?? options[0];
  const current = snapshot?.trips.find(trip => trip.session_id === active?.id && trip.estado === 'en_curso');
  const activeDirection = current?.direccion ?? active?.direccion ?? direction;
  const endpoint = activeDirection === 'BA' ? 'A' : 'B';
  const remainingKm = selected ? terminalEndpointKm(position && Date.now() - position.at <= 30000 ? position : null,
    activeDirection === 'BA' ? selected.route_origin_lat : selected.route_destination_lat,
    activeDirection === 'BA' ? selected.route_origin_lng : selected.route_destination_lng) : null;
  const operate = async (turnOn: boolean) => {
    if (busyRef.current || (!selected && turnOn)) return;
    busyRef.current = true; setBusy(true); setError('');
    ++latestRequest.current;
    try {
      const pos = positionRef.current;
      const fresh = pos && Date.now() - pos.at <= 30000 ? pos : null;
      const result = turnOn && selected
        ? await supabase.rpc('terminal_chofer_start_route', { _assignment: selected.assignment_id, _producto: selected.producto_id, _direction: direction, _lat: fresh?.lat, _lng: fresh?.lng })
        : await supabase.rpc('terminal_chofer_action', { _action: 'stop', _session: active?.id, _lat: fresh?.lat, _lng: fresh?.lng });
      const { data, error: operationError } = result;
      if (operationError) throw operationError;
      accept(data); setView('home');
    } catch (operationError) {
      const message = (operationError as { message?: string }).message ?? '';
      setError(message.includes('pendientes de bajada') ? 'Hay pasajeros pendientes de bajada. Registra su salida antes de continuar.' : message.includes('viaje abierto') ? 'Hay un viaje en otra ruta o unidad. Selecciona su ruta para continuarlo antes de cambiar.' : message.includes('otro chofer') ? 'Esta unidad está operando con otro chofer.' : 'No se confirmó el cambio. Revisa tu conexión y asignación.');
    } finally { busyRef.current = false; setBusy(false); if (pendingReadRef.current) void refresh(); }
  };
  const toggle = <div className="terminal-power"><Switch aria-label="Terminal activa" checked={Boolean(active)} disabled={busy || (!selected && !active)} onCheckedChange={checked => void operate(checked)}/><span className={active ? 'text-primary' : 'text-muted-foreground'}>{busy ? 'Guardando…' : active ? 'Activa' : 'Inactiva'}</span></div>;

  if (!snapshot) return <main className="terminal-loading"><img className="terminal-logo" src={todoCercaLogo.url} alt="TodoCerca"/><h1>Terminal de chofer</h1>{error ? <><p role="alert">{error}</p><Button variant="outline" onClick={() => void refresh()}><RefreshCw/> Reintentar</Button></> : <Loader2 className="animate-spin"/>}</main>;

  return <main className="driver-terminal">
    <header className="terminal-header"><div className="terminal-brand"><img className="terminal-logo" src={todoCercaLogo.url} alt=""/><strong>TodoCerca</strong></div>{view !== 'home' && active && <div className="terminal-heading-identity"><div><strong>{selected?.business_name || 'Terminal de chofer'}</strong><span>{selected?.driver_name}</span></div>{toggle}</div>}</header>
    {error && <p role="alert" className="terminal-alert">{error}</p>}
    {gpsError && <p role="status" className="terminal-gps">{gpsError}</p>}
    {view === 'home' || !active ? <TerminalHome selected={selected} options={options} trips={snapshot.trips} toggle={toggle} active={Boolean(active)} busy={busy} direction={activeDirection} onSelect={setSelection} onDirection={() => setDirection(previous => previous === 'AB' ? 'BA' : 'AB')} onStart={() => active ? setView('lector') : void operate(true)} onPanel={() => setView('panel')} onMap={() => setView('mapa')}/> : <>
      <div className="terminal-body">
        {view === 'panel' && <section className="terminal-panel" aria-label="Panel operativo">
          <h1>Jornada · {snapshot.jornada_date.split('-').reverse().join('/')}</h1>
          {current && <TripCard trip={current} current endpoint={endpoint} remainingKm={remainingKm}/>}
          <h2>Recorridos del día</h2>
          {snapshot.trips.filter(trip => trip.estado === 'completado').map(trip => <TripCard key={trip.id} trip={trip}/>)}
          {!snapshot.trips.some(trip => trip.estado === 'completado') && <p className="terminal-empty">Todavía no hay recorridos finalizados hoy.</p>}
        </section>}
        {view === 'mapa' && selected && <section className="terminal-map" aria-label="Mapa del recorrido"><div className="terminal-view-heading"><Button variant="ghost" size="icon" aria-label="Regresar al panel" onClick={() => setView('panel')}><ArrowLeft/></Button><div><strong>{selected.route_name}</strong><span>{terminalDirectionLabel(activeDirection)} · {remainingKm === null ? 'Distancia no disponible' : `${remainingKm.toFixed(1)} km al punto ${endpoint} · línea recta`}</span></div></div><div className="terminal-map-canvas"><DriverMiniMap key={selected.producto_id} kiosk routeProductId={selected.producto_id} origenLat={selected.route_origin_lat} origenLng={selected.route_origin_lng} destinoLat={selected.route_destination_lat} destinoLng={selected.route_destination_lng}/></div></section>}
        {view === 'lector' && (current ? <div className="terminal-reader"><div className="terminal-view-heading"><Button variant="ghost" size="icon" aria-label="Regresar al panel" onClick={() => setView('panel')}><ArrowLeft/></Button><div><strong>{selected?.route_name}</strong><span>Viaje #{current.numero_viaje} · {terminalDirectionLabel(activeDirection)}</span></div></div><div className="terminal-reader-camera"><TerminalScanner tripId={current.id} position={position} onRecorded={() => void refresh()}/></div></div> : <p className="terminal-empty">No hay un viaje en curso para validar.</p>)}
      </div>
      <nav className="terminal-nav" aria-label="Terminal">
        {([{ key: 'home', label: 'Inicio', Icon: LayoutDashboard }, { key: 'mapa', label: 'Mapa', Icon: Map }, { key: 'lector', label: 'Lector QR', Icon: QrCode }] as const).map(({ key, label, Icon }) => <Button key={key} variant="ghost" aria-current={view === key ? 'page' : undefined} className={view === key ? 'is-current' : ''} onClick={() => setView(key)}><Icon aria-hidden="true"/><span>{label}</span></Button>)}
      </nav>
    </>}
  </main>;
}

export function TerminalHome({ selected, options, trips, toggle, active, busy, direction, onSelect, onDirection, onStart, onPanel, onMap }: {
  selected?: Assignment; options: Assignment[]; trips: Trip[]; toggle: React.ReactNode; active: boolean; busy: boolean; direction: TerminalDirection;
  onSelect: (value: string) => void; onDirection: () => void; onStart: () => void; onPanel: () => void; onMap: () => void;
}) {
  const counts = terminalPassengerCounts(trips);
  return <section className="terminal-home">
    <div className="terminal-identity"><div><h1>{selected?.business_name || 'Terminal de chofer'}</h1><p className="terminal-family">{selected ? getTransportLabel(selected.transport_type) : 'Sin asignación'}</p></div>{toggle}</div>
    <p className="terminal-driver-name">Chofer: {selected?.driver_name ?? 'Sin asignación'}</p>
    {selected && <><p className="terminal-route-name">Ruta: {selected.route_name}</p><p className="terminal-unit">{terminalUnitDescription(selected)} · {selected.placas || 'Sin placas registradas'}</p></>}
    {options.length ? <>
      <Label htmlFor="terminal-route">Ruta</Label>
      <select id="terminal-route" value={selected ? terminalOptionKey(selected) : ''} disabled={active || busy} onChange={event => onSelect(event.target.value)}>
        {options.map(option => <option key={terminalOptionKey(option)} value={terminalOptionKey(option)}>{option.route_name}</option>)}
      </select>
      <div className="terminal-recorrido"><Label>Recorrido</Label><Button variant="outline" size="icon" aria-label="Cambiar sentido del recorrido" title="Cambiar sentido del recorrido" disabled={active || busy} onClick={onDirection}><RefreshCw aria-hidden="true"/></Button></div>
      <div className="terminal-direction" aria-label={terminalDirectionLabel(direction)}><span>{direction === 'BA' ? 'B' : 'A'}</span><ArrowLeftRight aria-hidden="true"/><span>{direction === 'BA' ? 'A' : 'B'}</span></div>
      <Button className={`terminal-start ${active ? 'terminal-collect' : ''}`} disabled={busy} onClick={onStart}>{busy ? <Loader2 className="animate-spin"/> : active ? <><QrCode/> COBRAR</> : 'INICIAR'}</Button>
      {active && <div className="terminal-home-actions"><Button variant="secondary" onClick={onPanel}><Map/> Ver viajes</Button><Button onClick={onMap}><Map/> Mapa</Button></div>}
    </> : <p className="terminal-empty">El concesionario debe asignarte una ruta y una unidad para operar.</p>}
    <div className="terminal-day-count" aria-label="Totales de hoy"><div><strong>{trips.filter(trip => trip.estado === 'completado').length}</strong><span>Total viajes</span></div><div><strong>{counts.total}</strong><span>Total pasajeros</span></div></div>
    <PassengerBreakdown counts={counts}/>
  </section>;
}

function PassengerBreakdown({ counts }: { counts: ReturnType<typeof terminalPassengerCounts> }) {
  return <div className="terminal-count-grid" aria-label="Pasajeros de hoy por categoría">{[{ label: 'Directos', value: counts.directos }, { label: 'Estudiantes', value: counts.estudiantes }, { label: '3ra. edad', value: counts.terceraEdad }, { label: 'Sin categoría 1', value: counts.sinCategoria1 }, { label: 'Sin categoría 2', value: counts.sinCategoria2 }].map(({ label, value }) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>;
}

function TripCard({ trip, current = false, endpoint, remainingKm }: { trip: Trip; current?: boolean; endpoint?: string; remainingKm?: number | null }) {
  return <article className={`terminal-trip ${current ? 'terminal-trip-current' : ''}`}>
    <h2>{current ? 'Viaje en curso' : 'Recorrido'} #{trip.numero_viaje}</h2>
    <p>{trip.route_name} · {terminalDirectionLabel(trip.direccion)}</p>
    <p>{trip.route_type === 'foranea' ? 'Cobro por tramos' : 'Cobro directo'} · {time(trip.inicio_at)}{trip.fin_at ? ` – ${time(trip.fin_at)}` : ''}</p>
    {current && <div className="terminal-distance"><span>Punto {endpoint}</span><strong>{remainingKm == null ? '—' : `${remainingKm.toFixed(1)} km`}</strong><span>{remainingKm == null ? 'Distancia no disponible' : 'Distancia en línea recta'}</span></div>}
    <div className="terminal-count-total"><strong>{Number(trip.digital_count)}</strong><span>Pasajeros QaRd registrados</span></div>
    <PassengerBreakdown counts={terminalPassengerCounts([trip])}/>
  </article>;
}

export default function DriverTerminal() {
  const { user, loading } = useAuth();
  const device = useDeviceVerification();
  const session = useSingleSession();
  return <div className="terminal-theme"><Sonner/><Toaster/>{loading ? <div className="terminal-loading"><Loader2 className="animate-spin"/></div> : !user ? <TerminalLogin/> : device.status === 'loading' || session.status === 'loading' ? <div className="terminal-loading"><Loader2 className="animate-spin"/></div> : device.status === 'needs_verification' || session.status === 'blocked' ? <AccessGate exitPath="/terminal-chofer" motivo={device.status === 'needs_verification' ? 'dispositivo' : 'sesion'} sesionEn={session.blockedInfo} onVerified={() => { void device.recheck(); void session.recheck(); }}/> : <TerminalWorkspace key={user.id} userId={user.id}/>}</div>;
}