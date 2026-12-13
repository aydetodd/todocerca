import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ATTENDANCE_MAX_GRACE_MINUTES, MAX_MIN_EXIT_AFTER_ENTRY_MINUTES, attendanceCompanyPolicy, validateAttendanceCompanyPolicy, type AttendanceCompanyPolicy } from '@/lib/attendanceProtocol';

export default function AttendanceCompanyPolicyConfig({ value, busy, onError, onSave }: { value: AttendanceCompanyPolicy; busy: boolean; onError: (message: string) => void; onSave: (value: Required<AttendanceCompanyPolicy>) => Promise<boolean> }) {
  const [draft, setDraft] = useState(() => attendanceCompanyPolicy(value));
  const [limitHours, setLimitHours] = useState(9);
  useEffect(() => { const next = attendanceCompanyPolicy(value); setDraft(next); setLimitHours(next.weekly_double_overtime_limit_minutes / 60); }, [value]);
  const setGrace = (key: keyof typeof draft, minutes: number) => setDraft(current => ({ ...current, [key]: minutes }));
  return <section className="mb-8 rounded-lg border border-border p-4" aria-labelledby="company-policy-title">
    <h2 id="company-policy-title" className="text-xl font-bold">Política global de la empresa</h2>
    <p className="text-sm text-muted-foreground mt-1 mb-5">Los turnos pueden usar estos valores o definir tolerancias propias. Los cambios aplican a las checadas nuevas; el historial no se recalcula.</p>
    <form className="space-y-5" onSubmit={event => {
      event.preventDefault();
      try {
        const payload = validateAttendanceCompanyPolicy({ ...draft, weekly_double_overtime_limit_minutes: Math.round(limitHours * 60) });
        void onSave(payload);
      } catch (error) { onError((error as Error).message); }
    }}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {([['entry_grace_minutes','Entrada'],['break_grace_minutes','Descanso'],['return_grace_minutes','Regreso'],['exit_grace_minutes','Salida']] as const).map(([key,label]) => <div key={key}>
          <Label htmlFor={`global-${key}`}>Tolerancia de {label.toLowerCase()} (min)</Label>
          <Input id={`global-${key}`} type="number" min={0} max={ATTENDANCE_MAX_GRACE_MINUTES} step={1} value={draft[key]} onChange={event => setGrace(key, Number(event.target.value))} />
        </div>)}
      </div>
      <p className="text-sm text-muted-foreground">Dentro de la tolerancia no se contabilizan minutos. Al rebasarla se cuenta toda la diferencia.</p>
      <div className="border-t border-border pt-5 space-y-3">
        <div>
          <h3 className="font-semibold">Tempocerca entre Entrada y Salida</h3>
          <p className="text-sm text-muted-foreground mt-1">Evita que alguien registre Salida apenas después de entrar. El servidor revisa la Entrada real; el intento prematuro no se guarda.</p>
        </div>
        <div className="max-w-sm">
          <Label htmlFor="global-min-exit-after-entry">Tiempo mínimo después de Entrada (min)</Label>
          <Input id="global-min-exit-after-entry" type="number" min={0} max={MAX_MIN_EXIT_AFTER_ENTRY_MINUTES} step={1} value={draft.min_exit_after_entry_minutes} onChange={event => setGrace('min_exit_after_entry_minutes', Number(event.target.value))} />
        </div>
        <p className="text-sm text-muted-foreground">Con 15 minutos, una Entrada a las 08:30 permite checar Salida desde las 08:45. Antes de esa hora, la terminal avisa cuánto falta.</p>
        <p className="text-sm text-muted-foreground">Escribe 0 para desactivar esta regla. No cambia las horas trabajadas ni las checadas anteriores.</p>
      </div>
      <div className="border-t border-border pt-5">
        <h3 className="font-semibold mb-3">Regla propia de tiempo extra</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="global-overtime-limit">Horas semanales antes del excedente</Label><Input id="global-overtime-limit" type="number" min={0} max={168} step={0.5} value={limitHours} onChange={event => setLimitHours(Number(event.target.value))} /></div>
          <div><Label htmlFor="global-double-factor">Factor del primer tramo</Label><Input id="global-double-factor" type="number" min={1} max={10} step={0.5} value={draft.overtime_double_factor} onChange={event => setGrace('overtime_double_factor', Number(event.target.value))} /></div>
          <div><Label htmlFor="global-triple-factor">Factor del excedente</Label><Input id="global-triple-factor" type="number" min={1} max={10} step={0.5} value={draft.overtime_triple_factor} onChange={event => setGrace('overtime_triple_factor', Number(event.target.value))} /></div>
        </div>
        <p className="text-sm text-muted-foreground mt-3">Ejemplo con 9 horas, factor 2 y factor 3: los primeros 540 minutos semanales se clasifican al doble y el minuto 541 comienza el excedente al triple.</p>
        <p className="text-sm mt-3"><strong>Referencia legal mexicana:</strong> los artículos 67 y 68 de la Ley Federal del Trabajo establecen, en términos generales, hasta 9 horas extra semanales al doble y el excedente al triple. Tu regla interna puede ser distinta; esta herramienta no certifica cumplimiento ni sustituye asesoría laboral.</p>
      </div>
      <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar política global'}</Button>
    </form>
  </section>;
}
