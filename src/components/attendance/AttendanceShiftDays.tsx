import { Coffee, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ATTENDANCE_DAYS, type AttendanceShiftDraft, type AttendanceShiftDayDraft } from '@/lib/attendance';
import VerificationTimes from './VerificationTimes';
import { scheduledMinutes } from '@/lib/attendanceProtocol';

export default function AttendanceShiftDays({ value, onChange }: { value: AttendanceShiftDraft; onChange: (value: AttendanceShiftDraft) => void }) {
  return <fieldset className="space-y-3">
    <legend className="font-medium mb-3">Días de trabajo</legend>
    {value.days.map((day) => {
      const name = ATTENDANCE_DAYS[day.day];
      const update = (changes: Partial<AttendanceShiftDayDraft>) => onChange({ ...value, days: value.days.map(item => item.day === day.day ? { ...item, ...changes } : item) });
      const hasBreak = Boolean(day.break_start || day.break_end);
      const removeBreak = () => update({ break_start: '', break_end: '' });
      const range = (start: 'start_time' | 'break_start' | 'break_end', end: 'end_time' | 'break_start' | 'break_end', startLabel: string, endLabel: string, rest = false) => <div className={`flex items-center gap-2 rounded p-2 ${rest ? 'bg-accent' : 'bg-primary/10'}`}>
        {rest && <Coffee className="h-4 w-4 shrink-0 text-primary" />}
        <Input type="time" required value={day[start]} aria-label={`${startLabel} de ${name}`} onChange={event => update({ [start]: event.target.value })} className="min-w-0 flex-1 px-1 text-sm h-11" />
        <span className="text-xs text-muted-foreground shrink-0">a</span>
        <Input type="time" required value={day[end]} aria-label={`${endLabel} de ${name}`} onChange={event => update({ [end]: event.target.value })} className="min-w-0 flex-1 px-1 text-sm h-11" />
        {rest && <Button type="button" variant="ghost" size="icon" aria-label={`Quitar descanso de ${name}`} title="Quitar descanso" onClick={removeBreak} className="shrink-0 h-8 w-8"><Trash2 className="h-4 w-4 text-destructive" /></Button>}
      </div>;
      return <div key={day.day} className="border rounded-lg p-2.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2"><Switch id={`workday-${day.day}`} checked={day.enabled} onCheckedChange={enabled => update({ enabled })} /><Label htmlFor={`workday-${day.day}`} className="text-sm sm:text-base">{name}</Label></div>
          {day.enabled ? <Button type="button" variant="outline" size="sm" disabled={hasBreak} onClick={() => update({ break_start: '13:00', break_end: '14:00' })}><Coffee className="h-4 w-4 mr-1" />Descanso</Button> : <span className="text-sm text-muted-foreground">No se trabaja</span>}
        </div>
        {day.enabled && <div className="space-y-2 mt-2">
          {range('start_time', hasBreak ? 'break_start' : 'end_time', 'Entrada', hasBreak ? 'Inicio de descanso' : 'Salida')}
          {hasBreak && <>{range('break_start', 'break_end', 'Inicio de descanso', 'Fin de descanso', true)}{range('break_end', 'end_time', 'Regreso', 'Salida')}</>}
          {value.free_rest===true && <div><Label htmlFor={`rest-hours-${day.day}`} className="text-sm">Descanso/Reposo (horas)</Label><Input id={`rest-hours-${day.day}`} type="number" min="0" max={(value.template_hours??24)-0.25} step="0.25" value={hasBreak ? scheduledMinutes(day.break_start,day.break_end)/60 : 0} onChange={event=>{const hours=Number(event.target.value);if(!Number.isFinite(hours)||hours<0)return;if(hours===0){removeBreak();return;}const start=day.break_start||day.start_time;const at=Number(start.slice(0,2))*60+Number(start.slice(3,5))+hours*60;update({break_start:start,break_end:`${String(Math.floor(at%1440/60)).padStart(2,'0')}:${String(Math.round(at%60)).padStart(2,'0')}`});}} /></div>}
          <VerificationTimes dayName={name ?? ''} value={day.verification_times ?? []} onChange={verification_times => update({ verification_times })} />
        </div>}
      </div>;
    })}
  </fieldset>;
}