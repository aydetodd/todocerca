import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { terminalVerdict, type TerminalScanResult } from '@/lib/driverTerminal';

type Position = { lat: number; lng: number; at: number };
type Feedback = ReturnType<typeof terminalVerdict> & { id: number };

function playTone(audio: AudioContext, freq: number, start: number, duration: number, type: OscillatorType, gainPeak: number) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainPeak, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

function chime(tone: Feedback['tone'], audioRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const audio = audioRef.current ?? new AudioContext();
    audioRef.current = audio;
    if (audio.state === 'suspended') void audio.resume();
    const t = audio.currentTime;
    if (tone === 'success') {
      playTone(audio, 1046.5, t, 0.12, 'sine', 0.24);
      playTone(audio, 1318.5, t + 0.11, 0.2, 'sine', 0.24);
    } else if (tone === 'standby') {
      playTone(audio, 660, t, 0.2, 'sine', 0.2);
    } else {
      playTone(audio, 220, t, 0.14, 'triangle', 0.26);
      playTone(audio, 155, t + 0.16, 0.22, 'triangle', 0.26);
    }
  } catch { /* Audio requires a user gesture on some devices. */ }
}

export default function TerminalScanner({ tripId, position, onRecorded }: { tripId: string | null; position: Position | null; onRecorded: () => void }) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [cameraError, setCameraError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const positionRef = useRef(position);
  const recordedRef = useRef(onRecorded);
  const lastRef = useRef<{ value: string; at: number } | null>(null);
  const feedbackId = useRef(0);
  const tripRef = useRef(tripId);
  const mountedRef = useRef(true);
  const audioRef = useRef<AudioContext | null>(null);
  positionRef.current = position; recordedRef.current = onRecorded; tripRef.current = tripId;

  const scan = useCallback(async (raw: string) => {
    const value = raw.trim();
    const currentTrip = tripRef.current;
    if (!value || busyRef.current || !currentTrip) return;
    const now = Date.now();
    if (lastRef.current?.value === value && now - lastRef.current.at < 3000) return;
    busyRef.current = true; setBusy(true);
    let result: TerminalScanResult;
    try {
      const pos = positionRef.current;
      if (!pos || now - pos.at > 30000) result = { ok: false, error: 'Esperando GPS' };
      else {
        const { data, error } = await supabase.rpc('terminal_chofer_scan', { _qard: value, _viaje: currentTrip, _lat: pos.lat, _lng: pos.lng });
        if (error) throw error;
        result = data && typeof data === 'object' && 'ok' in data ? data as TerminalScanResult : { ok: false, error: 'Error de red' };
        if (result.ok) recordedRef.current();
      }
    } catch { result = { ok: false, error: 'Error de red' }; }
    if (!mountedRef.current) { busyRef.current = false; return; }
    const verdict = terminalVerdict(result);
    chime(verdict.tone, audioRef);
    setFeedback({ ...verdict, id: ++feedbackId.current });
    lastRef.current = { value, at: Date.now() };
    busyRef.current = false; setBusy(false);
  }, []);

  useEffect(() => {
    const unlock = () => {
      try {
        const audio = audioRef.current ?? new AudioContext();
        audioRef.current = audio;
        if (audio.state === 'suspended') void audio.resume();
      } catch { /* ignore */ }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    mountedRef.current = true;
    let cancelled = false;
    let reader: Html5Qrcode | null = null;
    const start = async () => {
      try {
        reader = new Html5Qrcode('terminal-qr-reader', { verbose: false });
        // Decode the full camera view; only our four-corner frame is drawn.
        await reader.start({ facingMode: 'environment' }, { fps: 12 }, text => { if (!cancelled) void scan(text); }, () => {});
        if (cancelled && reader.isScanning) await reader.stop();
      } catch { if (!cancelled) setCameraError('Cámara no disponible. Revisa el permiso de cámara.'); }
    };
    const timer = window.setTimeout(() => void start(), 200);
    return () => {
      mountedRef.current = false;
      cancelled = true; window.clearTimeout(timer);
      window.removeEventListener('pointerdown', unlock);
      if (reader?.isScanning) void reader.stop().then(() => reader?.clear()).catch(() => {});
      if (audioRef.current) { void audioRef.current.close().catch(() => {}); audioRef.current = null; }
    };
  }, [scan]);

  const last = tripId ? feedback : null;
  return <section className="terminal-scanner" aria-label="Lector QR">
    <div className="terminal-camera-view">
      <div id="terminal-qr-reader" />
      <div className="terminal-scan-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    </div>
    <div className="terminal-feedback-slot" aria-live="polite" aria-atomic="true">
      {cameraError ? <p role="alert" className="terminal-camera-error">{cameraError}</p> : last ? <div key={last.id} className={`terminal-feedback terminal-feedback-${last.tone}`}>
        {last.tone === 'error' ? <XCircle aria-hidden="true"/> : <CheckCircle2 aria-hidden="true"/>}
        <div><strong>{last.title}</strong><span>{last.detail}</span></div>
      </div> : <p className="terminal-reader-status">{tripId ? 'Esperando QR' : 'Activa la terminal en Panel para cobrar con QR.'}</p>}
      {busy && <span role="status" className="terminal-scan-busy"><Loader2 className="animate-spin"/> Validando…</span>}
    </div>
  </section>;
}