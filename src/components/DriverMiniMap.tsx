import { useEffect, useRef, useState, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '@/integrations/supabase/client';
import { useRouteOverlay, routeNameToId } from '@/hooks/useRouteOverlay';
import { Button } from '@/components/ui/button';
import { Maximize2, Minimize2 } from 'lucide-react';
import { terminalVehicleStyle } from '@/lib/driverTerminal';

// Fix Leaflet icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface DriverMiniMapProps {
  routeProductId?: string | null;
  initialRouteType?: string | null;
  origenLat?: number | null;
  origenLng?: number | null;
  destinoLat?: number | null;
  destinoLng?: number | null;
  kiosk?: boolean;
  showVehicle?: boolean;
  topRightBadge?: ReactNode;
}

function abMarkerIcon(letter: 'A' | 'B') {
  const color = letter === 'A' ? '#16A34A' : '#DC2626';
  return L.divIcon({
    className: '',
    html: `
      <div style="filter: drop-shadow(0 3px 4px rgba(0,0,0,0.35));">
        <svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 2 C8 2 2 8 2 17 C2 28 17 42 17 42 C17 42 32 28 32 17 C32 8 26 2 17 2 Z"
                fill="${color}" stroke="#ffffff" stroke-width="2"/>
          <text x="17" y="22" font-family="Arial, sans-serif" font-size="14" font-weight="bold"
                fill="#ffffff" text-anchor="middle">${letter}</text>
        </svg>
      </div>`,
    iconSize: [34, 44],
    iconAnchor: [17, 42],
  });
}

const CAR_HTML = `
  <div style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
    <svg width="26" height="39" viewBox="0 0 36 60" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="7.5" cy="15" rx="3" ry="4.5" fill="#1a1a1a"/><ellipse cx="28.5" cy="15" rx="3" ry="4.5" fill="#1a1a1a"/>
      <ellipse cx="7.5" cy="43" rx="3" ry="4.5" fill="#1a1a1a"/><ellipse cx="28.5" cy="43" rx="3" ry="4.5" fill="#1a1a1a"/>
      <path d="M 10.5 7 Q 18 3 25.5 7 L 26.5 14 L 27 22 L 27 38 Q 27 47 26 51 Q 18 56.5 10 51 Q 9 47 9 38 L 9 22 L 9.5 14 Z" fill="#FFFFFF" stroke="#4B5563" stroke-width="1"/>
      <path d="M 12.5 12 Q 18 9.5 23.5 12 L 23.5 19 L 12.5 19 Z" fill="#87CEEB" opacity="0.85"/>
      <path d="M 12.5 47 L 23.5 47 L 23.5 42 Q 18 44 12.5 42 Z" fill="#87CEEB" opacity="0.75"/>
    </svg>
  </div>`;

function vehicleIcon(routeType: string | null): L.DivIcon {
  const style = terminalVehicleStyle(routeType);
  if (style === 'taxi_blanco') {
    return L.divIcon({ className: '', html: CAR_HTML, iconSize: [26, 39], iconAnchor: [13, 20] });
  }
  const isPriv = style === 'camion_amarillo';
  const isForaneo = style === 'camion_azul';
  const busBodyColor = isPriv ? '#FDB813' : isForaneo ? '#3B82F6' : '#FFFFFF';
  const busStrokeColor = isPriv ? '#D4960A' : isForaneo ? '#2563EB' : '#999999';
  const labelTruncated = isPriv ? 'PRIV' : 'RUTA';
  const textColor = isPriv || isForaneo ? '#FFFFFF' : '#111827';
  const busHtml = `
    <div style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
      <svg width="32" height="52" viewBox="0 0 36 80" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="18" cy="76" rx="14" ry="3" fill="rgba(0,0,0,0.25)"/>
        <ellipse cx="7" cy="66" rx="4" ry="5" fill="#1a1a1a" stroke="#333" stroke-width="0.6"/>
        <ellipse cx="7" cy="66" rx="2" ry="3" fill="#4a4a4a"/>
        <ellipse cx="29" cy="66" rx="4" ry="5" fill="#1a1a1a" stroke="#333" stroke-width="0.6"/>
        <ellipse cx="29" cy="66" rx="2" ry="3" fill="#4a4a4a"/>
        <rect x="5" y="8" width="26" height="64" rx="4" fill="#1a1a1a" stroke="#333" stroke-width="1"/>
        <ellipse cx="7" cy="18" rx="4" ry="5" fill="#1a1a1a" stroke="#333" stroke-width="0.6"/>
        <ellipse cx="7" cy="18" rx="2" ry="3" fill="#4a4a4a"/>
        <ellipse cx="29" cy="18" rx="4" ry="5" fill="#1a1a1a" stroke="#333" stroke-width="0.6"/>
        <ellipse cx="29" cy="18" rx="2" ry="3" fill="#4a4a4a"/>
        <rect x="9" y="10" width="18" height="56" rx="2" fill="${busBodyColor}" stroke="${busStrokeColor}" stroke-width="0.5"/>
        <rect x="5" y="16" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="5" y="26" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="5" y="36" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="5" y="46" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="5" y="56" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="27" y="16" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="27" y="26" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="27" y="36" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="27" y="46" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <rect x="27" y="56" width="4" height="8" rx="1" fill="#87CEEB" stroke="#666" stroke-width="0.5"/>
        <path d="M 9 10 L 9 14 L 27 14 L 27 10 Q 18 8 9 10 Z" fill="#87CEEB" opacity="0.9" stroke="#666" stroke-width="0.5"/>
        <rect x="11" y="66" width="14" height="4" rx="1" fill="#87CEEB" opacity="0.7" stroke="#666" stroke-width="0.5"/>
        <circle cx="11" cy="9" r="1.5" fill="#FFFF99" stroke="#666" stroke-width="0.4"/>
        <circle cx="25" cy="9" r="1.5" fill="#FFFF99" stroke="#666" stroke-width="0.4"/>
        <rect x="10" y="70" width="3" height="2" rx="0.5" fill="#FF4444" stroke="#333" stroke-width="0.3"/>
        <rect x="23" y="70" width="3" height="2" rx="0.5" fill="#FF4444" stroke="#333" stroke-width="0.3"/>
        <text x="18" y="42" font-family="Arial" font-size="7" font-weight="bold" fill="${textColor}" text-anchor="middle">${labelTruncated}</text>
      </svg>
    </div>`;
  return L.divIcon({ className: '', html: busHtml, iconSize: [32, 52], iconAnchor: [16, 26] });
}

export function DriverMiniMap({ routeProductId, initialRouteType = null, origenLat, origenLng, destinoLat, destinoLng, kiosk = false, showVehicle: showVehicleProp, topRightBadge }: DriverMiniMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const posMarkerRef = useRef<L.Marker | null>(null);
  const lastLatLngRef = useRef<L.LatLngExpression | null>(null);
  const initRef = useRef(false);
  const [routeName, setRouteName] = useState<string | null>(null);
  const [inlineGeoJSON, setInlineGeoJSON] = useState<any | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [routeType, setRouteType] = useState<string | null>(initialRouteType);
  const routeTypeRef = useRef<string | null>(initialRouteType);
  // Sin prop explícita (app normal del chofer): el semáforo propio decide; rojo = camión fuera del mapa.
  const [ownOffline, setOwnOffline] = useState(false);
  useEffect(() => {
    if (showVehicleProp !== undefined) return;
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid || cancelled) return;
      const { data: profile } = await supabase.from('profiles').select('estado').eq('user_id', uid).maybeSingle();
      if (!cancelled) setOwnOffline(profile?.estado === 'offline');
      if (cancelled) return;
      channel = supabase.channel(`mini-map-estado-${uid}-${crypto.randomUUID()}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `user_id=eq.${uid}` }, payload => {
          setOwnOffline((payload.new as { estado?: string })?.estado === 'offline');
        })
        .subscribe();
    });
    return () => { cancelled = true; if (channel) void supabase.removeChannel(channel); };
  }, [showVehicleProp]);
  const showVehicle = showVehicleProp ?? !ownOffline;
  const showVehicleRef = useRef(showVehicle);
  const gpsCenteredRef = useRef(false);
  routeTypeRef.current = routeType;
  showVehicleRef.current = showVehicle;
  useEffect(() => {
    if (initialRouteType) setRouteType(initialRouteType);
  }, [initialRouteType]);

  // Load route info (name + uploaded geojson trace)
  useEffect(() => {
    if (!routeProductId) {
      setRouteName(null);
      setInlineGeoJSON(null);
      return;
    }
    supabase
      .from('productos')
      .select('nombre, route_geojson, route_type')
      .eq('id', routeProductId)
      .single()
      .then(({ data }) => {
        if (data) {
          setRouteName(data.nombre);
          setRouteType((data as any).route_type || null);
          setInlineGeoJSON((data as any).route_geojson || null);
        }
      });
  }, [routeProductId]);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || initRef.current) return;
    initRef.current = true;

    const map = L.map(containerRef.current, {
      center: kiosk ? [origenLat ?? destinoLat ?? 0, origenLng ?? destinoLng ?? 0] : [29.0729, -110.9559],
      zoom: kiosk && origenLat == null && destinoLat == null ? 2 : 12,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    mapRef.current = map;

    // Add current position
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const latlng: L.LatLngExpression = [pos.coords.latitude, pos.coords.longitude];
        lastLatLngRef.current = latlng;
        if (showVehicleRef.current) {
          if (posMarkerRef.current) {
            posMarkerRef.current.setLatLng(latlng);
            posMarkerRef.current.setIcon(vehicleIcon(routeTypeRef.current));
          } else {
            posMarkerRef.current = L.marker(latlng, {
              icon: vehicleIcon(routeTypeRef.current),
            }).addTo(map);
          }
        } else if (posMarkerRef.current) {
          map.removeLayer(posMarkerRef.current);
          posMarkerRef.current = null;
        }
        if (kiosk) {
          if (!gpsCenteredRef.current) { map.setView(latlng, 15); gpsCenteredRef.current = true; }
          else map.panTo(latlng, { animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches });
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      map.remove();
      mapRef.current = null;
      posMarkerRef.current = null;
      initRef.current = false;
      gpsCenteredRef.current = false;
    };
  }, [kiosk]);

  useEffect(() => {
    posMarkerRef.current?.setIcon(vehicleIcon(routeType));
  }, [routeType]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!showVehicle) {
      if (posMarkerRef.current) { map.removeLayer(posMarkerRef.current); posMarkerRef.current = null; }
    } else if (!posMarkerRef.current && lastLatLngRef.current) {
      posMarkerRef.current = L.marker(lastLatLngRef.current, { icon: vehicleIcon(routeTypeRef.current) }).addTo(map);
    }
  }, [showVehicle]);

  // Encajar la vista al trazado de la ruta
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !inlineGeoJSON) return;
    try {
      const b = L.geoJSON(inlineGeoJSON).getBounds();
      if (b.isValid() && !(kiosk && gpsCenteredRef.current)) setTimeout(() => { if (!(kiosk && gpsCenteredRef.current)) map.fitBounds(b, { padding: [30, 30], maxZoom: 15 }); }, 300);
    } catch { /* ignore */ }
  }, [inlineGeoJSON, kiosk]);

  // Recalcular tamaño cuando cambia fullscreen
  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 250);
    }
  }, [isFullscreen]);

  // Renderizar trazado de la ruta (uploaded o catálogo conocido)
  const knownRouteId = kiosk ? null : routeNameToId(routeName);
  useRouteOverlay(mapRef, inlineGeoJSON ? null : knownRouteId, inlineGeoJSON);

  // Marcadores A (recoger) y B (dejar)
  const markerARef = useRef<L.Marker | null>(null);
  const markerBRef = useRef<L.Marker | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (markerARef.current) { map.removeLayer(markerARef.current); markerARef.current = null; }
    if (markerBRef.current) { map.removeLayer(markerBRef.current); markerBRef.current = null; }
    if (origenLat != null && origenLng != null) {
      markerARef.current = L.marker([origenLat, origenLng], { icon: abMarkerIcon('A') })
        .addTo(map)
        .bindTooltip('A', { direction: 'top', offset: [0, -38] });
    }
    if (destinoLat != null && destinoLng != null) {
      markerBRef.current = L.marker([destinoLat, destinoLng], { icon: abMarkerIcon('B') })
        .addTo(map)
        .bindTooltip('B', { direction: 'top', offset: [0, -38] });
    }
    // Encajar la vista si hay ambos
    if (!(kiosk && gpsCenteredRef.current) && origenLat != null && origenLng != null && destinoLat != null && destinoLng != null) {
      const bounds = L.latLngBounds([[origenLat, origenLng], [destinoLat, destinoLng]]);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [origenLat, origenLng, destinoLat, destinoLng, kiosk]);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] bg-background'
          : 'relative w-full h-full'
      }
    >
      <div ref={containerRef} className="w-full h-full" />
      {(routeName || topRightBadge) && (
        <div className={`absolute top-2 left-2 z-[1000] flex items-center justify-between gap-2 pointer-events-none ${!kiosk ? 'right-12' : 'right-2'}`}>
          {routeName ? (
            <div className="bg-card/95 backdrop-blur-sm rounded-lg px-3 py-1.5 shadow-md min-w-0 max-w-[58%]">
              <span className="text-xs font-semibold text-foreground truncate block">🚌 {routeName}</span>
            </div>
          ) : <span />}
          {topRightBadge}
        </div>
      )}
      {!kiosk && <Button
        size="icon"
        variant="secondary"
        className="absolute top-2 right-2 z-[1000] h-9 w-9 shadow-md bg-card/95 backdrop-blur-sm"
        onClick={() => setIsFullscreen((v) => !v)}
        aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </Button>}
    </div>
  );
}
