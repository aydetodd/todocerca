import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

export type TerminalGeofence = { member_id: string; latitude: number | null; longitude: number | null; radius_m: number | null; kind: string | null };
export const geofenceKinds = [
  { id: 'office', label: 'Oficina', radius: 50 },
  { id: 'packing', label: 'Empaque', radius: 150 },
  { id: 'field', label: 'Campo', radius: 500 },
] as const;
export const geofenceKindLabel = (kind: string | null | undefined) => geofenceKinds.find(k => k.id === kind)?.label ?? 'Sin geocerca';

/** Mapa con cruz fija al centro: mueves el mapa y el centro es el punto de la geocerca. */
export default function TerminalGeofenceDialog({ company, terminal, current, onClose, onSaved }: { company: string; terminal: { id: string; name: string } | null; current?: TerminalGeofence; onClose: () => void; onSaved: () => void }) {
  const box = useRef<HTMLDivElement>(null); const map = useRef<L.Map | null>(null); const circle = useRef<L.Circle | null>(null);
  const [kind, setKind] = useState<string>(current?.kind ?? 'office');
  const [radius, setRadius] = useState<number>(current?.radius_m ?? 50);
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(current?.latitude != null && current.longitude != null ? { lat: current.latitude, lng: current.longitude } : null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const radiusRef = useRef(radius); radiusRef.current = radius;

  useEffect(() => {
    if (!terminal) return;
    const timer = setTimeout(() => {
      if (!box.current || map.current) return;
      const start: L.LatLngExpression = center ? [center.lat, center.lng] : [29.0729, -110.9559];
      const m = L.map(box.current, { center: start, zoom: center ? 17 : 13, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(m);
      circle.current = L.circle(m.getCenter(), { radius: radiusRef.current, color: '#2563eb', weight: 2, fillOpacity: .15 }).addTo(m);
      const sync = () => { const c = m.getCenter(); circle.current?.setLatLng(c); setCenter({ lat: c.lat, lng: c.lng }); };
      m.on('move', sync); sync(); map.current = m;
      if (!current?.latitude && navigator.geolocation) navigator.geolocation.getCurrentPosition(p => map.current?.setView([p.coords.latitude, p.coords.longitude], 17), () => {}, { enableHighAccuracy: true, timeout: 8000 });
    }, 150);
    return () => { clearTimeout(timer); map.current?.remove(); map.current = null; circle.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminal?.id]);
  useEffect(() => { circle.current?.setRadius(radius); }, [radius]);

  const locate = () => navigator.geolocation?.getCurrentPosition(p => map.current?.setView([p.coords.latitude, p.coords.longitude], 18), () => setError('Permite la ubicación para usar tu posición.'), { enableHighAccuracy: true, timeout: 10000 });
  const save = async (clear = false) => {
    if (!terminal) return; setBusy(true); setError('');
    const { error: e } = await supabase.rpc('attendance_set_terminal_geofence' as never, { _company: company, _member: terminal.id, _lat: clear ? null : center?.lat ?? null, _lng: clear ? null : center?.lng ?? null, _radius: radius, _kind: kind } as never);
    setBusy(false); if (e) { setError(e.message); return; } onSaved(); onClose();
  };

  return <Dialog open={Boolean(terminal)} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="at-modal max-w-lg">
      <DialogHeader><DialogTitle>Geocerca · {terminal?.name}</DialogTitle><DialogDescription>Mueve el mapa hasta que la cruz quede en el lugar de la terminal. Fuera del círculo no se registran marcas.</DialogDescription></DialogHeader>
      <div className="grid grid-cols-3 gap-2">{geofenceKinds.map(k => <Button key={k.id} type="button" variant={kind === k.id ? 'default' : 'outline'} data-active={kind === k.id} onClick={() => { setKind(k.id); setRadius(k.radius); }}>{k.label}</Button>)}</div>
      <div className="relative h-72 rounded-md border border-border overflow-hidden" style={{ isolation: 'isolate' }}>
        <div ref={box} className="absolute inset-0" />
        <Crosshair aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[500] h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-destructive" strokeWidth={2.5} />
        <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-2 z-[500]" title="Ir a mi ubicación" aria-label="Ir a mi ubicación" onClick={locate}><LocateFixed className="h-4 w-4" /></Button>
      </div>
      <div><Label htmlFor="geo-radius">Radio: <strong>{radius} m</strong></Label>
        <input id="geo-radius" type="range" min={20} max={2000} step={10} value={radius} onChange={e => setRadius(Number(e.target.value))} className="w-full" /></div>
      {center && <p className="text-xs text-muted-foreground">Centro: {center.lat.toFixed(6)}, {center.lng.toFixed(6)}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2 justify-end">
        {current?.latitude != null && <Button variant="outline" disabled={busy} onClick={() => void save(true)}>Quitar geocerca</Button>}
        <Button className="at-save w-full" disabled={busy || !center} onClick={() => void save()}>Guardar geocerca</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
