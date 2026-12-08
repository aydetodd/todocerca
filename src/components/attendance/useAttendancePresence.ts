import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { PresenceRound } from '@/lib/attendancePresence';

export function useAttendancePresence(company: string, day: string) {
  const [rounds, setRounds] = useState<PresenceRound[]>([]);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const origin = useRef({ server: Date.now(), local: Date.now() });
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    const { data, error: failure } = await supabase.rpc('attendance_presence_snapshot', { _company: company, _day: day });
    if (current !== generation.current) return;
    if (failure) { setRounds([]); setError('No se pudieron leer las revisiones.'); return; }
    const result = data as { now: string; rounds: PresenceRound[] };
    origin.current = { server: Date.parse(result.now), local: Date.now() };
    setNow(origin.current.server); setRounds(result.rounds); setError('');
  }, [company, day]);
  useEffect(() => {
    setRounds([]); void refresh();
    const channel = supabase.channel(`presence-${company}-${Math.random().toString(36).slice(2)}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'attendance_companies', filter: `id=eq.${company}` }, () => void refresh()).subscribe();
    const resume = () => { if (document.visibilityState === 'visible') void refresh(); };
    const offline = () => { generation.current++; setRounds([]); setError('Sin conexión. No se confirmó la revisión.'); };
    document.addEventListener('visibilitychange', resume); window.addEventListener('online', resume); window.addEventListener('offline', offline);
    return () => { generation.current++; void supabase.removeChannel(channel); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); window.removeEventListener('offline', offline); };
  }, [company, refresh]);
  useEffect(() => { const timer = setInterval(() => setNow(origin.current.server + Math.max(0, Date.now() - origin.current.local)), 1000); return () => clearInterval(timer); }, []);
  return { rounds, error, now, refresh };
}