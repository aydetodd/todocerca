import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { ATTENDANCE_DAYS, attendanceTime, shiftScheduleRows, validateVerificationTimes, type AttendanceDaySchedule, type AttendanceShift } from '@/lib/attendance';
import { presenceRoundKey, presenceRoundState, type PresencePerson, type PresenceRound } from '@/lib/attendancePresence';
import { getHermosilloToday } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { pendingAnomalies } from '@/lib/attendanceAnomalies';
import { attendanceCommand } from './useAttendance';
import { useAttendancePresence } from './useAttendancePresence';
import { useAttendanceAnomalies } from './useAttendanceAnomalies';
import AttendanceAnomaliesPanel from './AttendanceAnomaliesPanel';
import VerificationTimes from './VerificationTimes';

export default function AttendancePresencePanel({ company, shifts, onSaved }: { company: string; shifts: AttendanceShift[]; onSaved: () => Promise<void> }) {
  const [day, setDay] = useState(getHermosilloToday);
  const state = useAttendancePresence(company, day);
  const anomalies = useAttendanceAnomalies(company, day);
  const [editing, setEditing] = useState<AttendanceShift | null>(null);
  const [schedules, setSchedules] = useState<AttendanceDaySchedule[]>([]);
  const [selected, setSelected] = useState<PresenceRound | null>(null);
  const [people, setPeople] = useState<PresencePerson[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setPeople([]); setMore(false);
    if (!selected) return;
    let cancelled = false;
    void supabase.rpc('attendance_presence_page', { _company: company, _shift: selected.shift_id, _scheduled: selected.scheduled_at, _page: page }).then(({ data, error: failure }) => {
      if (cancelled) return;
      if (failure) { setError('No se pudieron consultar los empleados.'); return; }
      const result = data as { rows: PresencePerson[]; has_more: boolean }; setPeople(result.rows); setMore(result.has_more);
    });
    return () => { cancelled = true; };
  }, [company, selected, page, state.rounds]);
  const save = async () => {
    if (!editing) return;
    setBusy(true); setError(''); setNotice('');
    try {
      schedules.forEach(validateVerificationTimes);
      await attendanceCommand(company, 'save_presence_times', { shift_id: editing.id, days: schedules.map(schedule => ({ day: schedule.day, verification_times: schedule.verification_times ?? [] })) });
      await onSaved(); await state.refresh(); setEditing(null); setNotice('Horas de revisión guardadas.');
    } catch (failure) { setError((failure as Error).message ?? 'No se guardaron las revisiones.'); }
    finally { setBusy(false); }
  };
  const pendingIds = new Set(pendingAnomalies(anomalies.anomalies).flatMap(anomaly => [anomaly.employee.id, anomaly.other.id]));
  const orderedPeople = [...people].sort((a, b) => Number(pendingIds.has(b.id)) - Number(pendingIds.has(a.id)));
  return <section>
    <h2 className="text-xl font-bold mb-4">Verificación de presencia</h2>
    <Tabs defaultValue="scheduled">
      <TabsList className="mb-4"><TabsTrigger value="scheduled">Programada</TabsTrigger><TabsTrigger value="anomalies">Por Anomalías</TabsTrigger></TabsList>
      <TabsContent value="scheduled">
    <div className="divide-y divide-border mb-6">{shifts.map(shift => <div key={shift.id} className="py-3 flex items-center justify-between gap-3"><span>{shift.name}{shift.archived_at && <span className="text-sm text-muted-foreground"> · Archivado</span>}</span>{!shift.archived_at && <Button variant="outline" size="icon" title="Configurar horas de revisión" aria-label={`Configurar revisiones de ${shift.name}`} onClick={() => { setEditing(shift); setSchedules(shiftScheduleRows(shift).map(schedule => ({ ...schedule, verification_times: [...(schedule.verification_times ?? [])] }))); setError(''); }}><Settings2 className="h-4 w-4" /></Button>}</div>)}</div>
    {notice && <p role="status" className="text-success mb-3">{notice}</p>}
    {(error || state.error) && <p role="alert" className="text-destructive mb-3">{error || state.error}</p>}
    <div className="max-w-xs mb-4"><Label htmlFor="presence-date">Fecha de revisión</Label><Input id="presence-date" type="date" value={day} onChange={event => { setDay(event.target.value); setSelected(null); setPeople([]); }} /></div>
    {!state.rounds.length ? <p className="text-muted-foreground">Sin revisiones programadas para esta fecha.</p> : <div className="attendance-table"><table><thead><tr><th>Turno</th><th>Hora programada</th><th>Revisados</th><th>Estado</th><th>Empleados</th></tr></thead><tbody>{state.rounds.map(round => <tr key={presenceRoundKey(round)}><td>{round.shift_name}</td><td>{attendanceTime(round.scheduled_at)}</td><td>{round.verified}</td><td>{presenceRoundState(round, state.now) === 'scheduled' ? 'Programada' : presenceRoundState(round, state.now) === 'closed' ? 'Cerrada' : 'En revisión'}</td><td><Button variant="ghost" size="icon" title="Ver empleados de esta revisión" aria-label={`Ver revisión ${round.shift_name} ${attendanceTime(round.scheduled_at)}`} onClick={() => { setSelected(round); setPage(1); }}><Eye className="h-4 w-4" /></Button></td></tr>)}</tbody></table></div>}
    {selected && <section className="border-t border-border mt-6 pt-4"><h3 className="font-semibold mb-3">{selected.shift_name} · {attendanceTime(selected.scheduled_at)}</h3>{!people.length ? <p className="text-muted-foreground">Sin empleados para esta revisión.</p> : <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Departamento</th><th>Verificación</th></tr></thead><tbody>{orderedPeople.map(person => <tr key={person.id}><td>{person.name}</td><td>{person.department}</td><td>{pendingIds.has(person.id) && !person.occurred_at ? 'Pendiente de comprobar' : person.occurred_at ? `Verificado · ${attendanceTime(person.occurred_at)}` : 'Sin verificar'}</td></tr>)}</tbody></table></div>}<div className="flex items-center justify-between mt-3"><Button variant="outline" size="icon" aria-label="Página anterior de revisiones" disabled={page === 1} onClick={() => setPage(current => current - 1)}><ChevronLeft /></Button><span>Página {page}</span><Button variant="outline" size="icon" aria-label="Página siguiente de revisiones" disabled={!more} onClick={() => setPage(current => current + 1)}><ChevronRight /></Button></div></section>}
      </TabsContent>
      <TabsContent value="anomalies"><AttendanceAnomaliesPanel company={company} state={anomalies} /></TabsContent>
    </Tabs>
    <Dialog open={Boolean(editing)} onOpenChange={open => { if (!open && !busy) setEditing(null); }}><DialogContent className="at-modal max-w-lg max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Revisiones · {editing?.name}</DialogTitle></DialogHeader><form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>{schedules.map(schedule => <div key={schedule.day} className="border rounded-lg p-3"><div className="font-medium">{ATTENDANCE_DAYS[schedule.day]}</div><span className="text-xs text-muted-foreground">{schedule.start_time.slice(0, 5)} a {schedule.end_time.slice(0, 5)}</span><VerificationTimes dayName={ATTENDANCE_DAYS[schedule.day] ?? ''} value={schedule.verification_times ?? []} onChange={verification_times => setSchedules(current => current.map(item => item.day === schedule.day ? { ...item, verification_times } : item))} /></div>)}{error && <p role="alert" className="text-destructive">{error}</p>}<Button type="submit" disabled={busy} className="w-full">{busy ? 'Guardando…' : 'Guardar revisiones'}</Button></form></DialogContent></Dialog>
  </section>;
}