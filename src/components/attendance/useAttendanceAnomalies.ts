import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AttendanceAnomaly } from '@/lib/attendanceAnomalies';

export function useAttendanceAnomalies(company: string, day: string) {
  const [anomalies, setAnomalies] = useState<AttendanceAnomaly[]>([]);
  const [gapSeconds, setGapSeconds] = useState(2);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const origin = useRef({ server: Date.now(), local: Date.now() });
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    const { data, error: failure } = await supabase.rpc('attendance_anomalies_snapshot', { _company: company, _day: day });
    if (current !== generation.current) return;
    if (failure) { setAnomalies([]); setError('No se pudieron leer las alertas de escaneo.'); return; }
    const result = data as { now: string; anomalies: AttendanceAnomaly[]; gap_seconds?: number };
    origin.current = { server: Date.parse(result.now), local: Date.now() };
    setNow(origin.current.server); setAnomalies(result.anomalies); setGapSeconds(Number(result.gap_seconds ?? 2)); setError('');
  }, [company, day]);
  useEffect(() => {
    setAnomalies([]); void refresh();
    const channel = supabase.channel(`anomalies-${company}-${Math.random().toString(36).slice(2)}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'attendance_companies', filter: `id=eq.${company}` }, () => void refresh()).subscribe();
    const resume = () => { if (document.visibilityState === 'visible') void refresh(); };
    const offline = () => { generation.current++; setAnomalies([]); setError('Sin conexión. No se confirmaron las alertas.'); };
    document.addEventListener('visibilitychange', resume); window.addEventListener('online', resume); window.addEventListener('offline', offline);
    return () => { generation.current++; void supabase.removeChannel(channel); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); window.removeEventListener('offline', offline); };
  }, [company, refresh]);
  useEffect(() => { const timer = setInterval(() => setNow(origin.current.server + Math.max(0, Date.now() - origin.current.local)), 1000); return () => clearInterval(timer); }, []);
  return { anomalies, gapSeconds, error, now, refresh };
}
