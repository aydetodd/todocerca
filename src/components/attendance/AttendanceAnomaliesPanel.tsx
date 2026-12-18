import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { attendanceTime } from '@/lib/attendance';
import { anomalyPost, anomalyStatus, isRepeatAnomaly, type AttendanceAnomaly } from '@/lib/attendanceAnomalies';
import { attendanceCommand } from './useAttendance';
import type { useAttendanceAnomalies } from './useAttendanceAnomalies';

export default function AttendanceAnomaliesPanel({ company, state }: { company: string; state: ReturnType<typeof useAttendanceAnomalies> }) {
  const [seconds, setSeconds] = useState(String(state.gapSeconds));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { setSeconds(String(state.gapSeconds)); }, [state.gapSeconds]);
  const saveSeconds = async () => {
    setBusy('rules'); setError(''); setNotice('');
    try {
      await attendanceCommand(company, 'save_anomaly_rules', { gap_seconds: Number(seconds) });
      await state.refresh();
      setNotice('Segundos de alerta actualizados.');
    } catch (failure) { setError((failure as Error).message ?? 'No se guardaron los segundos.'); }
    finally { setBusy(''); }
  };
  const markAbsent = async (anomaly: AttendanceAnomaly) => {
    setBusy(anomaly.id); setError(''); setNotice('');
    try {
      await attendanceCommand(company, 'resolve_anomaly', { anomaly_id: anomaly.id, result: 'absent' });
      await state.refresh();
      setNotice('Ausente en puesto registrado como incidencia.');
    } catch (failure) { setError((failure as Error).message ?? 'No se registró la ausencia.'); }
    finally { setBusy(''); }
  };
  return <section>
    <p className="text-sm text-muted-foreground mb-3">Alertas guardadas en silencio cuando dos tarjetas distintas se escanean casi al mismo tiempo. Ninguna frena la fila de entrada.</p>
    <div className="flex flex-wrap items-end gap-3 mb-4">
      <div className="w-40">
        <Label htmlFor="anomaly-gap">Segundos de alerta</Label>
        <Input id="anomaly-gap" type="number" min={1} max={10} step={0.5} value={seconds} onChange={event => setSeconds(event.target.value)} />
      </div>
      <Button disabled={busy === 'rules' || seconds.trim() === ''} onClick={() => void saveSeconds()}>{busy === 'rules' ? 'Guardando…' : 'Guardar'}</Button>
      <span className="text-sm text-muted-foreground">Se avisa cuando dos tarjetas se escanean con {state.gapSeconds} segundos o menos.</span>
    </div>
    {notice && <p role="status" className="text-success mb-3">{notice}</p>}
    {(error || state.error) && <p role="alert" className="text-destructive mb-3">{error || state.error}</p>}
    {!state.anomalies.length ? <p className="text-muted-foreground">Sin alertas de escaneo para esta fecha.</p> : <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Puesto</th><th>Compañero escaneado justo antes</th><th>Diferencia</th><th>Veces en la semana</th><th>Estado</th><th>Comprobación</th></tr></thead><tbody>{state.anomalies.map(anomaly => <tr key={anomaly.id}><td>{anomaly.employee.name}</td><td>{anomalyPost(anomaly.employee) || '—'}</td><td>{anomaly.other.name}{anomalyPost(anomaly.other) ? ` · ${anomalyPost(anomaly.other)}` : ''}</td><td>{Number(anomaly.gap_seconds).toFixed(1)} s</td><td>{anomaly.occurrences}{isRepeatAnomaly(anomaly) ? ' · Reincidencia' : ''}</td><td>{anomalyStatus(anomaly.status)}</td><td>{anomaly.status === 'pending' ? <Button variant="outline" size="sm" disabled={busy === anomaly.id} onClick={() => void markAbsent(anomaly)}>Ausente en puesto</Button> : attendanceTime(anomaly.resolved_at ?? anomaly.occurred_at)}</td></tr>)}</tbody></table></div>}
  </section>;
}
