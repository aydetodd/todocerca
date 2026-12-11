import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { attendanceTime } from '@/lib/attendance';
import { formatTimeBalance, type TimeBankApproval } from '@/lib/attendanceTimeBank';

export default function AttendanceTimeBankApprovals({ approvals, busy, onApprove }: { approvals: TimeBankApproval[]; busy: boolean; onApprove: (entryId: string) => Promise<boolean> }) {
  const [selected, setSelected] = useState<TimeBankApproval | null>(null);
  return <>
    {approvals.length > 0 && <section className="mt-6 border-t border-border pt-5" aria-label="Neteos pendientes">
      <h2 className="text-xl font-bold mb-3">Neteos pendientes ({approvals.length})</h2>
      <div className="divide-y divide-border">{approvals.map(item => <div key={item.entry_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0 break-words"><p className="font-semibold">{item.name}</p><p className="text-sm">{item.workday} · {formatTimeBalance(item.delta_minutes)}</p><p className="text-sm text-muted-foreground">Salida {attendanceTime(item.expected_exit)} → {attendanceTime(item.proposed_exit)}</p></div>
        <Button type="button" variant="outline" disabled={busy} aria-label={`Aprobar neteo de ${item.name}`} onClick={() => setSelected(item)}><Check className="h-4 w-4 mr-2" />Aprobar</Button>
      </div>)}</div>
    </section>}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}>
      <DialogContent className="max-w-md"><DialogHeader><DialogTitle>¿Aprobar neteo de {selected?.name}?</DialogTitle></DialogHeader>
        {selected && <><p>Saldo de Tiempo: <strong>{formatTimeBalance(selected.delta_minutes)}</strong></p><p>Salida esperada: <strong>{attendanceTime(selected.proposed_exit)}</strong></p></>}
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(null)}>Cancelar</Button><Button type="button" disabled={busy || !selected} onClick={() => { if (selected) void onApprove(selected.entry_id).then(ok => { if (ok) setSelected(null); }); }}>{busy ? 'Guardando…' : 'Confirmar aprobación'}</Button></div>
      </DialogContent>
    </Dialog>
  </>;
}