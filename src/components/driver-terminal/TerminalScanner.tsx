import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, XCircle, Keyboard, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { terminalVerdict, type TerminalScanResult } from '@/lib/driverTerminal';

type Position = { lat: number; lng: number; at: number };
type Feedback = ReturnType<typeof terminalVerdict> & { id: number };
function chime(tone: Feedback['tone']) {
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = tone === 'error' ? 'triangle' : 'sine';
    oscillator.frequency.value = tone === 'error' ? 180 : tone === 'standby' ? 660 : 1040;
    volume.gain.setValueAtTime(0.18, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);
    oscillator.connect(volume); volume.connect(audio.destination);
    oscillator.start(); oscillator.stop(audio.currentTime + 0.23);
    oscillator.onended = () => { void audio.close(); };
  } catch { /* Audio requires a user gesture on some devices. */ }
}

export default function TerminalScanner({ tripId, position, onRecorded }: { tripId: string; position: Position | null; onRecorded: () => void }) {
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [cameraError, setCameraError] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const positionRef = useRef(position);
  const recordedRef = useRef(onRecorded);
  const lastRef = useRef<{ value: string; at: number } | null>(null);
  const feedbackId = useRef(0);
  const tripRef = useRef(tripId);
  const mountedRef = useRef(true);
  positionRef.current = position; recordedRef.current = onRecorded; tripRef.current = tripId;

  const scan = useCallback(async (raw: string) => {
    const value = raw.trim();
    if (!value || busyRef.current) return;
    const now = Date.now();
    if (lastRef.current?.value === value && now - lastRef.current.at < 3000) return;
    busyRef.current = true; setBusy(true);
    let result: TerminalScanResult;
    try {
      const pos = positionRef.current;
      if (!pos || now - pos.at > 30000) result = { ok: false, error: 'Esperando GPS' };
      else {
        const { data, error } = await supabase.rpc('terminal_chofer_scan', { _qard: value, _viaje: tripRef.current, _lat: pos.lat, _lng: pos.lng });
        if (error) throw error;
        result = data && typeof data === 'object' && 'ok' in data ? data as TerminalScanResult : { ok: false, error: 'Error de red' };
        if (result.ok) recordedRef.current();
      }
    } catch { result = { ok: false, error: 'Error de red' }; }
    if (!mountedRef.current) { busyRef.current = false; return; }
    const verdict = terminalVerdict(result);
    chime(verdict.tone);
    setFeedback(previous => [...previous.slice(-3), { ...verdict, id: ++feedbackId.current }]);
    lastRef.current = { value, at: Date.now() };
    busyRef.current = false; setBusy(false); setNumber('');
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    let reader: Html5Qrcode | null = null;
    const start = async () => {
      try {
        reader = new Html5Qrcode('terminal-qr-reader', { verbose: false });
        await reader.start({ facingMode: 'environment' }, { fps: 12, qrbox: (width, height) => { const size = Math.floor(Math.min(width, height) * 0.65); return { width: size, height: size }; } }, text => { if (!cancelled) void scan(text); }, () => {});
        if (cancelled && reader.isScanning) await reader.stop();
      } catch { if (!cancelled) setCameraError('Cámara no disponible. Revisa el permiso de cámara.'); }
    };
    const timer = window.setTimeout(() => void start(), 200);
    return () => {
      mountedRef.current = false;
      cancelled = true; window.clearTimeout(timer);
      if (reader?.isScanning) void reader.stop().then(() => reader?.clear()).catch(() => {});
    };
  }, [scan]);

  const last = feedback[feedback.length - 1];
  return <section className="terminal-scanner" aria-label="Lector QR">
    <div id="terminal-qr-reader" />
    <div className="terminal-scan-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    {last && <div key={last.id} className={`terminal-flash terminal-flash-${last.tone}`} aria-hidden="true"/>}
    <div className="terminal-feedback-stack" aria-live="polite" aria-atomic="false">
      {feedback.map(item => <div key={item.id} className={`terminal-feedback terminal-feedback-${item.tone}`}>
        {item.tone === 'error' ? <XCircle aria-hidden="true"/> : <CheckCircle2 aria-hidden="true"/>}
        <div><strong>{item.title}</strong><span>{item.detail}</span></div>
      </div>)}
    </div>
    {cameraError && <p role="alert" className="terminal-camera-error">{cameraError}</p>}
    <div className="terminal-manual">
      <Button variant="secondary" size="icon" aria-label="Ingresar QaRd con teclado" title="Ingresar QaRd con teclado" onClick={() => setManualOpen(open => !open)}><Keyboard/></Button>
      {manualOpen && <form onSubmit={event => { event.preventDefault(); void scan(number); }}>
        <Input aria-label="Número QaRd" inputMode="numeric" autoComplete="off" value={number} maxLength={16} onChange={event => setNumber(event.target.value.replace(/\D/g, ''))}/>
        <Button type="submit" disabled={busy || number.length !== 16}>{busy ? <Loader2 className="animate-spin"/> : 'Validar'}</Button>
      </form>}
      {busy && <span role="status"><Loader2 className="animate-spin"/> Validando…</span>}
    </div>
  </section>;
}