import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ATTENDANCE_MAX_GRACE_MINUTES } from '@/lib/attendanceProtocol';
import { Switch } from '@/components/ui/switch';
import type { AttendanceShiftDraft } from '@/lib/attendance';
import type { AttendanceGracePolicy } from '@/lib/attendanceProtocol';

const fields = [
  { key: 'entry_grace_minutes', id: 'entry-grace', label: 'Entrada · llegada tarde' },
  { key: 'break_grace_minutes', id: 'break-grace', label: 'Descanso · inicio tarde' },
  { key: 'return_grace_minutes', id: 'return-grace', label: 'Regreso · volver tarde' },
  { key: 'exit_grace_minutes', id: 'exit-grace', label: 'Salida · salir antes o trabajar de más' },
] as const;

export default function AttendanceGracePolicyConfig({ value, globalPolicy, onChange }: { value: AttendanceShiftDraft; globalPolicy: Required<AttendanceGracePolicy>; onChange: (value: AttendanceShiftDraft) => void }) {
  const useGlobal = value.use_company_grace_policy ?? true;
  return <section className="space-y-4 rounded-lg border border-border p-4" aria-labelledby="grace-policy-title">
    <div>
      <h3 id="grace-policy-title" className="font-semibold">Tolerancias de este turno</h3>
      <p className="text-sm text-muted-foreground mt-1">Usa la política global o define minutos propios para este turno.</p>
    </div>
    <div className="flex items-center gap-3"><Switch id="use-global-grace" checked={useGlobal} onCheckedChange={checked => onChange({ ...value, use_company_grace_policy: checked })} /><Label htmlFor="use-global-grace">Usar la política global de la empresa</Label></div>
    {useGlobal ? <p className="text-sm rounded-md bg-muted p-3">Este turno usa la política global: Entrada {globalPolicy.entry_grace_minutes} min · Descanso {globalPolicy.break_grace_minutes} min · Regreso {globalPolicy.return_grace_minutes} min · Salida {globalPolicy.exit_grace_minutes} min.</p> : <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(field => <div key={field.key}>
        <Label htmlFor={field.id}>{field.label}</Label>
        <div className="flex items-center gap-2">
          <Input id={field.id} type="number" min={0} max={ATTENDANCE_MAX_GRACE_MINUTES} step={1} value={value[field.key]} onChange={event => onChange({ ...value, [field.key]: Number(event.target.value) })} />
          <span className="text-sm text-muted-foreground whitespace-nowrap">min</span>
        </div>
      </div>)}
    </div>}
    <p className="text-sm text-muted-foreground">Cero significa sin tolerancia. Si se rebasa, se cuenta toda la diferencia: con 15 minutos, 08:15 no genera retardo y 08:16 genera 16.</p>
    <p className="text-sm text-muted-foreground">El tiempo extra usa la regla global de la empresa. El reporte muestra minutos y factores, no pesos ni descuentos.</p>
  </section>;
}
