import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { attendanceWeeklyLimitCap, scheduledMinutes } from '@/lib/attendanceProtocol';
import { type AttendanceShiftDraft } from '@/lib/attendance';

const timeAt = (minutes: number) => `${String(Math.floor((minutes % 1440) / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export function applyShiftTemplate(value: AttendanceShiftDraft, hours: 8 | 12 | 24): AttendanceShiftDraft {
  return { ...value, template_hours: hours, free_rest: hours === 8 ? true : value.free_rest ?? true, weekly_limit_hours: value.weekly_limit_hours ?? attendanceWeeklyLimitCap(), days: value.days.map(day => {
    const start = day.start_time || '08:00';
    const at = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
    return { ...day, start_time: start, end_time: timeAt(at + hours * 60), break_start: hours === 24 ? timeAt(at + 16 * 60) : '', break_end: hours === 24 ? timeAt(at + 22 * 60) : '', verification_times: [] };
  }) };
}
export default function AttendanceProtocolConfig({ value, onChange }: { value: AttendanceShiftDraft; onChange: (value: AttendanceShiftDraft) => void }) {
  const weeklyCap = attendanceWeeklyLimitCap();
  return <div className="space-y-3">
    <Label>Plantilla de turno</Label>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Plantilla de turno">{([8, 12, 24] as const).map(hours => <Button type="button" key={hours} variant={value.template_hours === hours ? 'default' : 'outline'} aria-pressed={value.template_hours === hours} onClick={() => onChange(applyShiftTemplate(value, hours))}>{hours} horas</Button>)}<Button type="button" variant={!value.template_hours ? 'default' : 'outline'} onClick={() => onChange({ ...value, template_hours: null, free_rest: null })}>Personalizado</Button></div>
    {(value.template_hours === 12 || value.template_hours === 24) && <>
      <div className="flex items-center gap-3"><Switch id="free-rest" checked={value.free_rest === true} onCheckedChange={free_rest => onChange({ ...value, free_rest })} /><Label htmlFor="free-rest">¿El trabajador puede salir libremente de las instalaciones durante su reposo?</Label></div>
      <p className="text-sm text-muted-foreground">{value.free_rest ? 'Sí · Protocolo TodoCerca: el descanso/reposo configurado se descuenta de las horas efectivas.' : 'No · Toda la presencia cuenta como horas efectivas.'}</p>
      {!value.free_rest && <p role="alert" className="text-sm text-destructive">Riesgo legal: el reposo sin libertad de salir cuenta como trabajo. Revisa jornada, descansos y horas extra con asesoría laboral; esta configuración no garantiza cumplimiento.</p>}
      {value.free_rest && value.days.filter(day => day.enabled).map(day => {
        const presence = scheduledMinutes(day.start_time, day.end_time);
        const rest = day.break_start && day.break_end ? scheduledMinutes(day.break_start, day.break_end) : 0;
        return <p key={day.day} className="text-sm text-muted-foreground">{['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][day.day]}: {presence / 60} h de presencia − {rest / 60} h de reposo = {(presence - rest) / 60} h efectivas</p>;
      })}
    </>}
    {value.template_hours && <div><Label htmlFor="weekly-limit">Máximo de horas efectivas por semana</Label><Input id="weekly-limit" type="number" min="1" max={weeklyCap} step="0.5" value={value.weekly_limit_hours ?? weeklyCap} onChange={event => onChange({ ...value, weekly_limit_hours: Number(event.target.value) })} /><p className="text-sm text-muted-foreground">Ahora puedes configurar hasta {weeklyCap} horas o una cantidad menor. El tope es 48 hasta el 31 de diciembre de 2026 y 46 del 1 de enero al 31 de diciembre de 2027. No sustituye la revisión legal de la jornada.</p></div>}
  </div>;
}