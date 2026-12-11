import { Label } from '@/components/ui/label';
import { TIME_BANK_POLICIES, timeBankPolicy } from '@/lib/attendanceTimeBank';
import type { AttendanceShiftDraft } from '@/lib/attendance';

export default function AttendanceTimeBankConfig({ value, onChange }: { value: AttendanceShiftDraft; onChange: (value: AttendanceShiftDraft) => void }) {
  return <section className="border-t border-border pt-4 space-y-2" aria-label="Política de Banco de Tiempo">
    <h3 className="font-semibold">Política de Banco de Tiempo</h3>
    <Label htmlFor="shift-bank-policy">Política</Label>
    <select id="shift-bank-policy" className="h-11 w-full rounded-md border border-input bg-background px-3 text-base" value={value.bank_policy ?? 'strict'} onChange={event => onChange({ ...value, bank_policy: timeBankPolicy(event.target.value) })}>
      {TIME_BANK_POLICIES.map(policy => <option key={policy.value} value={policy.value}>{policy.label}</option>)}
    </select>
    {value.bank_policy === 'weekly' && <p className="text-sm text-muted-foreground">Lunes a domingo · La siguiente semana inicia en 0 min.</p>}
    {value.bank_policy === 'manual' && <p className="text-sm text-muted-foreground">Aplicación pendiente de aprobación del supervisor, RH o Apoderado.</p>}
  </section>;
}