import { LockKeyhole, LockKeyholeOpen } from 'lucide-react';
import { ADDRESS_STEPS, addressTrafficLight } from '../../../supabase/functions/_shared/qardConcentrado';

type Props = { progress?: number | null; status?: string | null; changed?: boolean; error?: boolean };

const toneClass = {
  none: 'text-muted-foreground',
  declared: 'qard-document-pending',
  liveness: 'qard-document-liveness',
  verified: 'qard-document-verified',
} as const;

const dotClass = (level: number) =>
  level === 3 ? 'qard-semaforo-dot-3' : level === 2 ? 'qard-semaforo-dot-2' : 'qard-semaforo-dot-1';

export default function AddressSemaforo({ progress, status, changed = false, error = false }: Props) {
  if (error) {
    return <div className="flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" /><span>Domicilio no disponible</span></div>;
  }
  const tl = addressTrafficLight(progress, status, changed);
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2" aria-label={`Semáforo de domicilio ${tl.label}`}>
      <div className={`flex items-center justify-between gap-2 text-sm font-medium ${toneClass[tl.tone]}`}>
        <span className="flex items-center gap-2 min-w-0">
          {tl.lock === 'open' ? <LockKeyholeOpen className="h-4 w-4 shrink-0" /> : <LockKeyhole className="h-4 w-4 shrink-0" />}
          <span className="truncate">{tl.label}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
          {ADDRESS_STEPS.map(s => (
            <span key={s.level} className={`h-2.5 w-2.5 rounded-full ${tl.level >= s.level ? dotClass(tl.level) : 'bg-border'}`} />
          ))}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5 text-[11px] leading-tight">
        {ADDRESS_STEPS.map(s => {
          const active = tl.level >= s.level;
          return (
            <div key={s.level} className={`rounded px-1.5 py-1 border ${active ? `border-current ${toneClass[tl.tone]} font-medium` : 'border-border text-muted-foreground'}`}>
              {s.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}