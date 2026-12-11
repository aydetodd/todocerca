import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type AttendanceShift, shiftScheduleRows, ATTENDANCE_DAYS } from '@/lib/attendance';
import { coverageEstimate, effectiveAttendanceWeeklyLimit, scheduledMinutes } from '@/lib/attendanceProtocol';

export default function AttendanceCoverage({ shifts }: { shifts: AttendanceShift[] }) {
  const [hours, setHours] = useState('168');
  const [selected, setSelected] = useState('');
  const shift = shifts.find(item => item.id === selected) ?? shifts[0];
  const [day, setDay] = useState('');
  const schedules = shift ? shiftScheduleRows(shift) : [];
  const schedule = schedules.find(item => String(item.day) === day) ?? schedules[0];
  const presence = schedule ? scheduledMinutes(schedule.start_time, schedule.end_time) / 60 : 0;
  const rest = schedule?.break_start && schedule.break_end ? scheduledMinutes(schedule.break_start, schedule.break_end) / 60 : 0;
  const effective = presence - (shift?.free_rest === true ? rest : 0);
  const weeklyLimit = effectiveAttendanceWeeklyLimit(shift?.weekly_limit_hours);
  let result: ReturnType<typeof coverageEstimate> | undefined;
  try { result = coverageEstimate(Number(hours), presence, effective, weeklyLimit); } catch { /* Incomplete input has no estimate. */ }
  return <section aria-label="Calculadora de Cobertura" className="mt-8 space-y-3">
    <h2 className="text-xl font-bold">Calculadora de Cobertura</h2>
    <div><Label htmlFor="coverage-hours">Horas a cubrir por semana</Label><Input id="coverage-hours" type="number" min="1" step="1" value={hours} onChange={event => setHours(event.target.value)} /></div>
    <div><Label htmlFor="coverage-shift">Turno</Label><select id="coverage-shift" className="h-11 w-full rounded-md border border-input bg-background px-3 text-base" value={shift?.id ?? ''} onChange={event => { setSelected(event.target.value); setDay(''); }}><option value="" disabled>Selecciona un turno guardado</option>{shifts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
    {schedule && <div><Label htmlFor="coverage-day">Horario del día</Label><select id="coverage-day" className="h-11 w-full rounded-md border border-input bg-background px-3 text-base" value={String(schedule.day)} onChange={event => setDay(event.target.value)}>{schedules.map(item => <option key={item.day} value={item.day}>{ATTENDANCE_DAYS[item.day]} · {item.start_time.slice(0,5)} – {item.end_time.slice(0,5)}</option>)}</select></div>}
    {result ? <div aria-live="polite" className="space-y-2"><p>{presence} h de presencia · {effective} h efectivas · Máximo {weeklyLimit} h efectivas por persona por semana.</p><p className="font-semibold">Necesitas {result.presencePeople} personas para cubrir presencia con este reposo; {result.continuousPeople} si toda la presencia cuenta como trabajo.</p><p className="text-sm text-muted-foreground">Para mantener el puesto atendido durante los reposos necesitas al menos {result.continuousPeople} personas trabajando y organizar relevos. La estimación de presencia no garantiza cobertura continua ni autoriza exceder la jornada legal.</p></div> : <p className="text-sm text-muted-foreground">{shift ? 'Completa las horas a cubrir y revisa el reposo del turno.' : 'Guarda un turno para calcular la cobertura.'}</p>}
  </section>;
}