import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

type PolicyVersion = { version: number; created_at: string; policy: Required<AttendanceCompanyPolicy> };
const versionDate = (iso: string) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const versionSummary = (p: Required<AttendanceCompanyPolicy>) => `Tolerancias ${p.entry_grace_minutes}/${p.break_grace_minutes}/${p.return_grace_minutes}/${p.exit_grace_minutes} min · Tempocerca ${p.min_exit_after_entry_minutes} min · Extra ${p.weekly_double_overtime_limit_minutes / 60} h ×${p.overtime_double_factor}, luego ×${p.overtime_triple_factor}`;
import { ATTENDANCE_MAX_GRACE_MINUTES, MAX_MIN_EXIT_AFTER_ENTRY_MINUTES, attendanceCompanyPolicy, validateAttendanceCompanyPolicy, type AttendanceCompanyPolicy } from '@/lib/attendanceProtocol';

export default function AttendanceCompanyPolicyConfig({ companyId, value, busy, onError, onSave }: { companyId?: string; value: AttendanceCompanyPolicy; busy: boolean; onError: (message: string) => void; onSave: (value: Required<AttendanceCompanyPolicy>) => Promise<boolean> }) {
  const [draft, setDraft] = useState(() => attendanceCompanyPolicy(value));
  const [limitHours, setLimitHours] = useState(9);
  useEffect(() => { const next = attendanceCompanyPolicy(value); setDraft(next); setLimitHours(next.weekly_double_overtime_limit_minutes / 60); }, [value]);
  const [versions, setVersions] = useState<PolicyVersion[]>([]);
  useEffect(() => {
    if (!companyId) return;
    let alive = true;
    void (supabase as any).from('attendance_policy_versions').select('version,created_at,policy').eq('company_id', companyId).order('version', { ascending: false }).limit(50)
      .then(({ data }: { data: PolicyVersion[] | null }) => { if (alive) setVersions(data ?? []); });
    return () => { alive = false; };
  }, [companyId, value]);
  const current = versions[0];
  const setGrace = (key: keyof typeof draft, minutes: number) => setDraft(current => ({ ...current, [key]: minutes }));
  return <section className="mb-8 rounded-lg border border-border p-4" aria-labelledby="company-policy-title">
    <h2 id="company-policy-title" className="text-xl font-bold">Política global de la empresa</h2>
    <p className="text-sm text-muted-foreground mt-1 mb-3">Los turnos pueden usar estos valores o definir tolerancias propias.</p>
    <div className="mb-5 rounded-md bg-muted p-3 text-sm">
      <p><strong>Versión {current?.version ?? 1} vigente</strong>{current ? ` desde ${versionDate(current.created_at)}` : ''}.</p>
      <p className="text-muted-foreground mt-1">Al guardar un cambio se crea la versión {(current?.version ?? 1) + 1}. Sólo las checadas nuevas la usan; cada checada anterior conserva la versión con la que se registró.</p>
      {versions.length > 1 && <details className="mt-2"><summary className="cursor-pointer font-medium">Ver versiones anteriores</summary>
        <ul className="mt-2 space-y-2">{versions.map(item => <li key={item.version}><strong>Versión {item.version}</strong> · {versionDate(item.created_at)}<br /><span className="text-muted-foreground">{versionSummary(attendanceCompanyPolicy(item.policy))}</span></li>)}</ul>
      </details>}
    </div>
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
      <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : `Guardar como versión ${(current?.version ?? 1) + 1}`}</Button>
    </form>
  </section>;
}
