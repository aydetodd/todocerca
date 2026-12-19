import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2, LockKeyhole, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { attendanceCommand } from './useAttendance';
import { canFinalizeTests, companyResetPayload, COMPANY_RESET_OPERATION, testCleanupPayload, TEST_COUNT_LABELS, type AttendanceCleanupChoice, type AttendanceTestPreview, type AttendanceTestStatus } from '@/lib/attendanceTests';

export default function AttendanceTestsPanel({ company, name, epoch, onSaved, onReset }: { company: string; name: string; epoch: number; onSaved: () => Promise<void>; onReset: () => Promise<void> }) {
  const [status, setStatus] = useState<AttendanceTestStatus | null>(null);
  const [kind, setKind] = useState<AttendanceCleanupChoice>('events');
  const [employees, setEmployees] = useState<string[]>([]);
  const [shifts, setShifts] = useState<string[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [preview, setPreview] = useState<AttendanceTestPreview | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [retain, setRetain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef<{ key: string; payload: Record<string, unknown>; operation: string } | null>(null);
  const load = useCallback(async () => {
    try { const data = await attendanceCommand(company, 'test_status') as unknown as AttendanceTestStatus; setStatus(data); return data; }
    catch (e) { setError((e as Error).message); return null; }
  }, [company]);
  useEffect(() => { void load(); setPreview(null); setFinalizing(false); setConfirmed(false); request.current = null; }, [load, epoch]);
  const toggle = (values: string[], value: string) => values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  const inspect = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (kind === 'global') {
        const data = await attendanceCommand(company, 'preview_company_reset') as unknown as AttendanceTestPreview;
        setPreview(data); setConfirmed(false);
        request.current = { key: crypto.randomUUID(), operation: COMPANY_RESET_OPERATION, payload: companyResetPayload(Boolean(status?.test_mode), data.token) };
        return;
      }
      const payload = testCleanupPayload(kind, employees, shifts, days);
      const data = await attendanceCommand(company, 'preview_test_cleanup', payload) as unknown as AttendanceTestPreview;
      setPreview(data); setConfirmed(false);
      request.current = { key: crypto.randomUUID(), operation: 'cleanup_tests', payload: { ...payload, token: data.token, confirmed: true } };
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const execute = async () => {
    if (!confirmed || !status) return;
    if (finalizing && !canFinalizeTests(status.test_mode, confirmed, status.events + status.presence, retain)) return;
    setBusy(true); setError('');
    try {
      const command = finalizing ? request.current ?? { key: crypto.randomUUID(), operation: 'finalize_tests', payload: { epoch: status.test_epoch, events: status.events, presence: status.presence, confirmed: true, retain_marks: retain } } : request.current;
      if (!command) return;
      request.current = command;
      const result = await attendanceCommand(company, command.operation, command.payload, command.key);
      if (result.ok !== true) throw new Error('No se confirmó el cambio.');
      if (command.operation === COMPANY_RESET_OPERATION) { request.current = null; setPreview(null); await onReset(); return; }
      const counts = result.counts as Record<string, number>;
      setNotice(finalizing ? 'Datos reales confirmados. Las checadas ya no se pueden borrar.' : `Pruebas borradas: ${Object.entries(counts).filter(([key, value]) => TEST_COUNT_LABELS[key] && value > 0).map(([key, value]) => `${value} ${TEST_COUNT_LABELS[key].toLowerCase()}`).join(', ') || '0 registros'}. Compras y espacios conservados.`);
      setPreview(null); setFinalizing(false); setConfirmed(false); setEmployees([]); setShifts([]); setDays([]); request.current = null;
      await onSaved(); await load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  if (!status) return <section><p role="status">Consultando pruebas…</p>{error && <p role="alert">{error}</p>}<Button variant="outline" onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Reintentar</Button></section>;
  return <section className="space-y-5">
    <h2 className="text-xl font-bold">{status.test_mode ? 'Pruebas' : 'Datos reales · Registro protegido'}</h2>
    {notice && <p role="status" className="text-success">{notice}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {status.test_mode && <>
      <label className="block space-y-2"><span className="font-semibold">¿Qué quieres borrar?</span><select aria-label="Qué quieres borrar" className="h-11 w-full rounded-md border border-input bg-background px-3" value={kind} disabled={busy} onChange={e => { setKind(e.target.value as AttendanceCleanupChoice); setPreview(null); request.current = null; }}>
        <option value="events">Solo checadas QR de prueba</option><option value="employees">Empleados de prueba</option><option value="presence">Verificaciones de prueba</option><option value="configuration">Configuración de prueba</option><option value="all">Todas las pruebas</option><option value="global">Borrado global (empezar de nuevo)</option>
      </select></label>
      {kind === 'employees' && <div className="space-y-3">{status.employees.length === 0 && <p>No hay empleados de prueba.</p>}{status.employees.map(item => <label key={item.id} className="flex items-center gap-3"><Checkbox checked={employees.includes(item.id)} onCheckedChange={() => setEmployees(toggle(employees, item.id))} />{item.name}</label>)}</div>}
      {kind === 'configuration' && <div className="space-y-3">{status.shifts.map(item => <label key={item.id} className="flex items-center gap-3"><Checkbox checked={shifts.includes(item.id)} onCheckedChange={() => setShifts(toggle(shifts, item.id))} />Turno: {item.name}</label>)}{status.days.map(day => <label key={day} className="flex items-center gap-3"><Checkbox checked={days.includes(day)} onCheckedChange={() => setDays(toggle(days, day))} />Día: {day}</label>)}</div>}
      <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={() => void inspect()}><Trash2 className="h-4 w-4 mr-2" />Revisar antes de borrar</Button><Button disabled={busy} onClick={async () => { const data = await load(); if (data) { setFinalizing(true); setRetain(false); setConfirmed(false); request.current = null; } }}><LockKeyhole className="h-4 w-4 mr-2" />Terminar pruebas y usar datos reales</Button></div>
    </>}
    <Dialog open={Boolean(preview) || finalizing} onOpenChange={open => { if (!open && !busy) { setPreview(null); setFinalizing(false); request.current = null; } }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{finalizing ? '¿Estás seguro de usar datos reales?' : kind === 'global' ? 'Confirmar borrado global' : 'Confirmar borrado de pruebas'}</DialogTitle></DialogHeader>
        <p className="font-semibold break-words">{name}</p>
        {finalizing ? <>
          <p>Desde esta confirmación las checadas serán definitivas y no podrás borrarlas del libro inmutable. No podrás volver al modo de pruebas.</p>
          <p>Se conservarán los empleados y la configuración. Quedan {status.events} checadas QR y {status.presence} verificaciones de prueba.</p>
          {status.events + status.presence > 0 && <label className="flex gap-3 items-start"><Checkbox checked={retain} onCheckedChange={v => { setRetain(v === true); request.current = null; }} /><span>Confirmo que las checadas y verificaciones restantes serán datos reales definitivos.</span></label>}
        </> : <><ul className="space-y-2">{Object.entries(preview?.counts ?? {}).map(([key, value]) => <li key={key}>{TEST_COUNT_LABELS[key] ?? key}: <strong>{value}</strong></li>)}</ul>{kind === 'global' ? <><p>Se borrará <strong>todo</strong>: nombre, RFC, dirección y titular de la empresa, turnos, empleados, checadas, verificaciones, calendario, importaciones, invitaciones y terminales. Tendrás que registrar la empresa otra vez.</p><p>Se conservan tus cuentas eje y los espacios ya pagados. Este borrado no se puede deshacer.</p></> : <p>Estos datos de prueba se eliminarán de la base de datos. Compras, espacios, cuentas eje, invitaciones y datos reales se conservarán.</p>}{kind === 'all' && <p>Los turnos que todavía necesiten empleados o registros conservados no se borrarán.</p>}</>}
        <label className="flex gap-3 items-start"><Checkbox checked={confirmed} onCheckedChange={v => setConfirmed(v === true)} /><span>{finalizing ? 'Sí, estoy seguro. Entiendo que el cambio es irreversible.' : kind === 'global' ? 'Sí, borrar todo y empezar de nuevo.' : 'Sí, borrar únicamente estas pruebas.'}</span></label>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => { setPreview(null); setFinalizing(false); request.current = null; }}>Cancelar</Button><Button variant={finalizing ? 'default' : 'destructive'} disabled={busy || !confirmed || (finalizing && !canFinalizeTests(status.test_mode, confirmed, status.events + status.presence, retain))} onClick={() => void execute()}>{busy ? 'Confirmando…' : finalizing ? 'Confirmar datos reales' : kind === 'global' ? 'Borrar todo' : 'Borrar pruebas'}</Button></div>
      </DialogContent>
    </Dialog>
  </section>;
}
