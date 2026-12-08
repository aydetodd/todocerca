import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, ChevronLeft, ChevronRight, Download, FileSpreadsheet, History, ListOrdered, MapPin, Pencil, Plus, QrCode, RefreshCw, RotateCcw, ShieldX, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { formatHermosillo, getHermosilloToday } from '@/lib/utils';
import {
  GLOBAL_ATTENDANCE_SCOPE,
  actionLabel,
  attendanceDay,
  attendanceLevel,
  attendanceTime,
  canInvite,
  effectiveStatus,
  employeeMatchesScope,
  employeeSchema,
  eventMatchesScope,
  filterPayrollRows,
  lateMinutes,
  rowLate,
  rowWorked,
  ATTENDANCE_DAYS,
  blankShiftDraft,
  shiftDraftFromShift,
  shiftCommandPayload,
  shiftRemovalOutcome,
  shiftScheduleRows,
  missingAttendance,
  payrollRows,
  type AttendanceCompanyData,
  type AttendanceEmployee,
  type AttendanceEvent,
  type AttendanceRole,
  type AttendanceScope,
  type AttendanceSlot,
  type AttendanceShift,
  type PayrollRow,
} from '@/lib/attendance';
import { readEmployeeImport, type EmployeeImportRow } from '@/lib/attendanceImport';
import { attendancePurchaseTotal, ATTENDANCE_SLOT_PRICE_MXN } from '@/lib/attendancePurchase';
import { attendanceCommand, useAttendance } from '@/components/attendance/useAttendance';
import TerminalGeofenceDialog, { geofenceKindLabel, type TerminalGeofence } from '@/components/attendance/TerminalGeofenceDialog';
import { downloadAttendanceCsv, downloadAttendanceExcel, downloadEmployeeCards, downloadLotPdf } from '@/components/attendance/attendanceFiles';
import AttendanceCard from '@/components/attendance/AttendanceCard';
import AttendanceCompanyForm from '@/components/attendance/AttendanceCompanyForm';
import AttendanceShiftDays from '@/components/attendance/AttendanceShiftDays';
import AttendancePresencePanel from '@/components/attendance/AttendancePresencePanel';
import AttendanceMap from '@/components/attendance/AttendanceMap';
import AttendanceScopeFilter from '@/components/attendance/AttendanceScopeFilter';
import logo from '@/assets/todocerca-logo.jpeg.asset.json';
import { NotificationBell } from '@/components/NotificationBell';
import '@/components/attendance/attendance.css';

const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-base';
const roleLabel = (role: string) => role === 'owner' ? 'Apoderado · Cuenta Eje 00' : role === 'executive_terminal' ? 'Gerencia / Recursos humanos' : role === 'supervisor' ? 'Supervisor' : 'Terminal operativa';
const blankEmployee = { name: '', rfc: '', position: '', department: '', shift_id: '', personal_number: '' };

export function AttendanceManagement({ state }: { state: ReturnType<typeof useAttendance> }) {
  const snapshot = state.snapshot;
  const [tab, setTab] = useState(state.snapshot?.role === 'supervisor' ? 'team' : 'overview');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [companyOpen, setCompanyOpen] = useState(false);
  const [capacity, setCapacity] = useState('');
  const [paymentPending, setPaymentPending] = useState(false);
  const checkoutAttempt = useRef<{ company: string; quantity: number; key: string } | null>(null);
  const paymentStarted = useRef('');
  const [page, setPage] = useState(1);
  const [slots, setSlots] = useState<AttendanceSlot[]>(snapshot?.slots ?? []);
  const [search, setSearch] = useState('');
  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [slot, setSlot] = useState<AttendanceSlot | null>(null);
  const [employee, setEmployee] = useState(blankEmployee);
  const [phone, setPhone] = useState('');
  const [inviteRole, setInviteRole] = useState('guard_terminal');
  const [revoke, setRevoke] = useState<{ id: string; name: string } | null>(null);
  const [geoTerminal, setGeoTerminal] = useState<{ id: string; name: string } | null>(null);
  const [geofences, setGeofences] = useState<TerminalGeofence[]>([]);
  const canGeofence = ['owner', 'executive_terminal', 'supervisor'].includes(state.snapshot?.role ?? '');
  const loadGeofences = useCallback(async () => { if (!state.company || !canGeofence) return; const { data } = await supabase.rpc('attendance_terminal_geofences' as never, { _company: state.company } as never); setGeofences((data as TerminalGeofence[] | null) ?? []); }, [state.company, canGeofence]);
  useEffect(() => { void loadGeofences(); }, [loadGeofences]);
  const [reason, setReason] = useState('');
  const [deactivate, setDeactivate] = useState<AttendanceEmployee | null>(null);
  const [editing, setEditing] = useState<AttendanceEmployee | null>(null);
  const [lotName, setLotName] = useState('');
  const [missing, setMissing] = useState<{ employeeId: string; name: string; date: string }[]>([]);
  const [reportEmployees, setReportEmployees] = useState<AttendanceEmployee[]>([]);
  const [scope, setScope] = useState<AttendanceScope>(GLOBAL_ATTENDANCE_SCOPE);
  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importRows, setImportRows] = useState<EmployeeImportRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importReading, setImportReading] = useState(false);
  const alive = useRef(true);
  const [shift, setShift] = useState(blankShiftDraft);
  const [editingShift, setEditingShift] = useState<AttendanceShift | null>(null);
  const [deleteShift, setDeleteShift] = useState<AttendanceShift | null>(null);
  const shiftFormRef = useRef<HTMLFormElement>(null);
  const [from, setFrom] = useState(getHermosilloToday());
  const [to, setTo] = useState(getHermosilloToday());
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [reportReady, setReportReady] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const origin = useRef({ server: Date.parse(snapshot?.now ?? new Date().toISOString()), local: Date.now() });

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (snapshot?.now) origin.current = { server: Date.parse(snapshot.now), local: Date.now() }; }, [snapshot?.now]);
  useEffect(() => { const timer = setInterval(() => setClock(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (!state.company || !snapshot || !['owner', 'executive_terminal'].includes(snapshot.role)) { setSlots([]); return; }
    let cancelled = false;
    const timer = setTimeout(() => {
      void supabase.rpc('attendance_slots_page', { _company: state.company, _page: page, _search: search }).then(({ data, error }) => {
        if (cancelled) return;
        if (error) { setSlots([]); state.setError('No se pudieron leer los espacios.'); }
        else setSlots((data ?? []) as AttendanceSlot[]);
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [state.company, page, search, snapshot, state.setError]);

  const employees = snapshot?.employees ?? [];
  const events = snapshot?.events ?? [];
  const shifts = snapshot?.shifts ?? [];
  const activeShifts = useMemo(() => shifts.filter(item => !item.archived_at), [shifts]);
  const archivedShifts = useMemo(() => shifts.filter(item => item.archived_at), [shifts]);
  const lastEvents = snapshot?.last_events ?? [];
  const now = useMemo(() => new Date(origin.current.server + Math.max(0, clock - origin.current.local)).toISOString(), [clock, snapshot?.now]);
  const visibleEmployees = useMemo(() => employees.filter(employee => employeeMatchesScope(employee, scope)), [employees, scope]);
  const visibleEvents = useMemo(() => events.filter(event => eventMatchesScope(event, employees, scope)), [events, employees, scope]);
  const visibleRows = useMemo(() => filterPayrollRows(rows, scope), [rows, scope]);
  const filterEmployees = useMemo(() => {
    const unique = new Map<string, AttendanceEmployee>();
    [...reportEmployees, ...employees].forEach(employee => unique.set(employee.id, employee));
    return Array.from(unique.values());
  }, [employees, reportEmployees]);
  const visibleMissing = useMemo(() => missing.filter(item => {
    if (scope.mode === 'global') return true;
    if (scope.mode === 'employee') return Boolean(scope.employeeId) && item.employeeId === scope.employeeId;
    const employee = filterEmployees.find(candidate => candidate.id === item.employeeId);
    return Boolean(scope.department) && (employee?.department.trim() || 'Sin departamento') === scope.department;
  }), [missing, scope, filterEmployees]);
  const present = visibleEmployees.filter(employee => employee.status === 'active' && employee.enabled !== false);
  const statuses = present.map(employee => ({
    employee,
    last: lastEvents.find(event => event.employee_id === employee.id),
    status: effectiveStatus(lastEvents.find(event => event.employee_id === employee.id), activeShifts.find(item => item.id === employee.shift_id), now),
  }));
  const late = new Set(visibleEvents.filter(event => event.action === 'entry' && (lateMinutes(event.occurred_at, activeShifts.find(item => item.id === employees.find(employee => employee.id === event.employee_id)?.shift_id)) ?? 0) > 0).map(event => event.employee_id));
  const unrecorded = missingAttendance(present, visibleEvents, activeShifts, getHermosilloToday(), getHermosilloToday(), now);
  const field = statuses.filter(item => item.status === 'remote' && item.last).flatMap(item => item.last ? [item.last] : []);

  const run = async (operation: string, payload: Record<string, unknown>) => {
    setBusy(true);
    setNotice('');
    state.setError('');
    try {
      const result = await attendanceCommand(state.company, operation, payload);
      await state.refresh();
      if (operation === 'update_company') await state.directory();
      setNotice('Guardado.');
      return result;
    } catch (error) {
      state.setError((error as { message?: string }).message ?? 'No se confirmó el cambio.');
      return null;
    } finally {
      setBusy(false);
    }
  };
  const verifyPurchase = useCallback(async () => {
    const params = new URLSearchParams(window.location.search);
    const session = params.get('attendance_session');
    if (!session || params.get('attendance_company') !== state.company) return;
    setBusy(true);
    state.setError('');
    try {
      const { data, error } = await supabase.functions.invoke('attendance-slot-checkout', { body: { action: 'verify', company: state.company, session } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.pending) { setPaymentPending(true); setNotice('Stripe aún no confirma el pago. Tus espacios no se han agregado.'); return; }
      if (!data?.ok) throw new Error('No se confirmó la compra.');
      await state.refresh();
      setPaymentPending(false);
      setTab('employees');
      setNotice(`Pago confirmado: ${data.quantity} espacios disponibles para registrar empleados.`);
      params.delete('attendance_session'); params.delete('attendance_company');
      window.history.replaceState(null, '', `${window.location.pathname}${params.size ? `?${params}` : ''}`);
    } catch (error) {
      setPaymentPending(true);
      state.setError(error instanceof Error ? error.message : 'No se pudo confirmar el pago. Reintenta sin volver a comprar.');
    } finally { setBusy(false); }
  }, [state.company, state.refresh, state.setError]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const session = params.get('attendance_session');
    if (session && params.get('attendance_company') === state.company && paymentStarted.current !== session) {
      paymentStarted.current = session; void verifyPurchase();
    }
  }, [state.company, verifyPurchase]);
  const buySpaces = async () => {
    setBusy(true); state.setError('');
    try {
      const quantity = Number(capacity);
      attendancePurchaseTotal(quantity);
      if (quantity + (snapshot?.capacity ?? 0) > 89000) throw new Error('La empresa admite hasta 89,000 espacios.');
      if (checkoutAttempt.current?.company !== state.company || checkoutAttempt.current.quantity !== quantity) checkoutAttempt.current = { company: state.company, quantity, key: crypto.randomUUID() };
      const { data, error } = await supabase.functions.invoke('attendance-slot-checkout', { body: { action: 'create', ...checkoutAttempt.current } });
      if (error) {
        if (error instanceof FunctionsHttpError) { const detail = await error.context.json(); throw new Error(detail.error ?? 'No se pudo abrir Stripe.'); }
        throw error;
      }
      if (!data?.url || data.error) throw new Error(data?.error ?? 'No se pudo abrir Stripe.');
      const destination = new URL(data.url);
      if (destination.protocol !== 'https:' || destination.hostname !== 'checkout.stripe.com') throw new Error('Enlace de pago no válido.');
      window.location.assign(destination.href);
    } catch (error) { state.setError(error instanceof Error ? error.message : 'No se pudo abrir Stripe.'); }
    finally { setBusy(false); }
  };
  const openEmployee = (selected: AttendanceSlot | null) => {
    setEditing(null);
    setSlot(selected);
    setEmployee(blankEmployee);
    setEmployeeOpen(true);
  };
  const saveEmployee = async () => {
    const parsed = employeeSchema.safeParse(employee);
    if (!parsed.success) { state.setError(parsed.error.issues[0]?.message ?? 'Completa los datos.'); return; }
    const result = await run(editing ? 'update_employee' : 'save_employee', { ...parsed.data, ...(slot ? { slot_id: slot.id } : {}), ...(editing ? { id: editing.id } : {}) });
    if (result) {
      setEmployeeOpen(false);
      setNotice(editing ? 'Cambios guardados.' : 'QaRd de asistencia activada en tu espacio.');
    }
  };
  const openImport = () => {
    setImportName('');
    setImportRows([]);
    setImportErrors([]);
    setImportOpen(true);
  };
  const selectImport = async (file: File | undefined) => {
    if (!file) return;
    setImportReading(true);
    setImportName(file.name);
    setImportRows([]);
    setImportErrors([]);
    state.setError('');
    try {
      const result = await readEmployeeImport(file, activeShifts);
      setImportRows(result.employees);
      setImportErrors(result.errors);
    } catch (error) {
      setImportErrors([(error as Error).message]);
    } finally {
      setImportReading(false);
    }
  };
  const importEmployees = async () => {
    if (!importRows.length || importErrors.length) return;
    const result = await run('import_employees', { employees: importRows });
    if (result) {
      setImportOpen(false);
      setNotice(`${Number(result.imported)} empleados importados en tus espacios con QaRd activas.`);
    }
  };
  const report = async () => {
    setBusy(true);
    setReportReady(false);
    setRows([]);
    setMissing([]);
    setReportEmployees([]);
    try {
      if (!from || !to || from > to || (Date.parse(to) - Date.parse(from)) / 86400000 > 31) throw new Error('Elige un periodo de hasta 31 días.');
      const collected: PayrollRow[] = [];
      const misses: { employeeId: string; name: string; date: string }[] = [];
      const employeeMap = new Map<string, AttendanceEmployee>();
      let currentPage = 1;
      let more = true;
      while (more) {
        const { data, error } = await supabase.rpc('attendance_report_page', { _company: state.company, _from: from, _to: to, _page: currentPage });
        if (error) throw error;
        const result = data as { employees: AttendanceEmployee[]; events: AttendanceEvent[]; has_more: boolean };
        result.employees.forEach(employee => employeeMap.set(employee.id, employee));
        collected.push(...payrollRows(result.employees, result.events, shifts).filter(row => row.date >= from && row.date <= to));
        misses.push(...missingAttendance(result.employees, result.events, shifts, from, to, now));
        if (!alive.current) return;
        more = result.has_more;
        currentPage += 1;
        if (currentPage > 1000) throw new Error('Reporte demasiado grande.');
      }
      if (alive.current) {
        setRows(collected);
        setMissing(misses);
        setReportEmployees(Array.from(employeeMap.values()));
        setReportReady(true);
      }
    } catch (error) {
      state.setError((error as { message?: string }).message ?? 'No se pudo generar el reporte.');
    } finally {
      setBusy(false);
    }
  };
  const sendExecutiveReport = async () => {
    setBusy(true);
    state.setError('');
    try {
      const { data, error } = await supabase.functions.invoke('send-attendance-report', { body: { company: state.company, from, to } });
      if (error) {
        const detail = error instanceof FunctionsHttpError ? await error.context.json() : null;
        throw new Error(detail?.error ?? error.message);
      }
      if (!data?.accepted) throw new Error('El correo no fue aceptado.');
      setNotice('El proveedor de correo aceptó el reporte. La entrega todavía debe confirmarse en tu bandeja.');
    } catch (error) {
      state.setError(error instanceof Error ? error.message : 'No se envió el reporte.');
    } finally {
      setBusy(false);
    }
  };
  const file = async (task: () => Promise<void> | void) => {
    setBusy(true);
    try { await task(); }
    catch (error) { state.setError((error as { message?: string }).message ?? 'No se pudo descargar.'); }
    finally { setBusy(false); }
  };

  if (!snapshot) return null;
  const manager = snapshot.role === 'owner' || snapshot.role === 'executive_terminal';
  const available = snapshot.available_slots ?? 0;
  const editEmployee = (employeeToEdit: AttendanceEmployee) => {
    setEditing(employeeToEdit);
    setSlot(null);
    setEmployee({ name: employeeToEdit.name, rfc: employeeToEdit.rfc ?? '', position: employeeToEdit.position, department: employeeToEdit.department, shift_id: employeeToEdit.shift_id ?? '', personal_number: '' });
    setEmployeeOpen(true);
  };
  const showEmployeeMovements = (selected: AttendanceEmployee) => {
    setScope({ mode: 'employee', department: '', employeeId: selected.id });
    setTab('movements');
  };
  const editShift = (selected: AttendanceShift) => {
    setEditingShift(selected);
    setShift(shiftDraftFromShift(selected));
    state.setError('');
    setNotice('');
    requestAnimationFrame(() => shiftFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const removeShift = async () => {
    if (!deleteShift) return;
    const selected = deleteShift;
    const result = await run('delete_shift', { id: selected.id });
    if (!result) return;
    const outcome = shiftRemovalOutcome(result.has_information === true);
    setDeleteShift(null);
    if (editingShift?.id === selected.id) { setEditingShift(null); setShift(blankShiftDraft()); }
    setNotice(outcome === 'deleted' ? 'Turno eliminado. No tenía empleados ni registros.' : 'Turno archivado. Su historial se conserva y deja de usarse.');
  };

  return <>
    <div className="flex flex-wrap justify-between gap-3 mb-5">
      <span className="text-muted-foreground">{roleLabel(snapshot.role)} · {getHermosilloToday()}</span>
      <div className="flex gap-2">
        {snapshot.role === 'owner' && <Button variant="outline" size="icon" title="Datos de empresa" aria-label="Datos de empresa" onClick={() => setCompanyOpen(true)}><Pencil /></Button>}
        <Button variant="outline" size="icon" title="Actualizar" aria-label="Actualizar asistencia" onClick={() => void state.refresh()}><RefreshCw /></Button>
      </div>
    </div>
    {notice && <p role="status" className="text-sm text-success mb-4">{notice}</p>}
    {paymentPending && <Button variant="outline" disabled={busy} onClick={() => void verifyPurchase()}><RefreshCw className="h-4 w-4 mr-2" />Comprobar pago sin volver a comprar</Button>}

    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="w-full h-auto flex flex-wrap justify-start mb-5">
        {manager && <><TabsTrigger value="overview">Jornada</TabsTrigger><TabsTrigger value="employees">Empleados</TabsTrigger><TabsTrigger value="shifts">Turnos</TabsTrigger></>}
        <TabsTrigger value="team">Mi equipo</TabsTrigger>
        {manager && <><TabsTrigger value="presence">Verificaciones</TabsTrigger><TabsTrigger value="reports">Reportes</TabsTrigger><TabsTrigger value="movements">Movimientos</TabsTrigger></>}
      </TabsList>

      <TabsContent value="overview">
        <AttendanceScopeFilter id="jornada" employees={employees} value={scope} onChange={setScope} />
        <div className="attendance-stats">
          <div className="text-success"><strong>{statuses.filter(item => item.status === 'in_shift').length}</strong><span>En turno</span></div>
          <div className="text-primary"><strong>{late.size}</strong><span>Retardos</span></div>
          <div className="text-destructive"><strong>{unrecorded.length}</strong><span>Faltas sin entrada</span></div>
          <div className="text-muted-foreground"><strong>{statuses.filter(item => ['outside', 'break', 'automatic_break'].includes(item.status)).length}</strong><span>Fuera / descanso</span></div>
        </div>
        <h2 className="font-bold text-xl mt-7 mb-3">Campo · Testigo Virtual</h2>
        {field.length ? <>
          <AttendanceMap points={field} employees={employees} />
          <div className="attendance-table mt-3"><table><thead><tr><th>Empleado</th><th>Último registro GPS</th><th>Hora</th></tr></thead><tbody>
            {field.map(point => <tr key={point.id}><td>{employees.find(employee => employee.id === point.employee_id)?.name}</td><td>{point.lot ?? [point.latitude?.toFixed(5), point.longitude?.toFixed(5)].join(', ')}</td><td>{attendanceTime(point.occurred_at)}</td></tr>)}
          </tbody></table></div>
        </> : <p className="text-muted-foreground">Sin registros remotos activos.</p>}
        <section className="border-b border-border py-5">
          <h2 className="font-bold text-xl mb-3">Lotes de campo</h2>
          <form className="flex gap-3 flex-wrap" onSubmit={event => { event.preventDefault(); void run('save_lot', { name: lotName }).then(result => { if (result) setLotName(''); }); }}>
            <Input aria-label="Nombre del lote" placeholder="Nombre del lote" maxLength={100} required value={lotName} onChange={event => setLotName(event.target.value)} className="flex-1 min-w-40" />
            <Button disabled={busy} type="submit"><Plus className="mr-2 h-4 w-4" />Registrar lote</Button>
          </form>
          <div className="flex flex-wrap gap-3 mt-4">{snapshot.lots?.map(lot => <Button key={lot.id} variant="outline" disabled={busy} onClick={() => void file(() => downloadLotPdf(lot.name, lot.code))}><QrCode className="mr-2 h-4 w-4" />{lot.name} · PDF</Button>)}</div>
        </section>
        <h2 className="font-bold text-xl mt-7 mb-3">Marcas de hoy</h2>
        {!visibleEvents.length ? <p className="text-muted-foreground">Sin registros de asistencia hoy.</p> : <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Acción</th><th>Hora</th></tr></thead><tbody>
          {visibleEvents.slice().reverse().map(event => <tr key={event.id}><td>{event.employee_snapshot?.name ?? employees.find(employee => employee.id === event.employee_id)?.name ?? 'Empleado dado de baja'}</td><td>{actionLabel(event.action)}</td><td>{attendanceTime(event.occurred_at)}</td></tr>)}
        </tbody></table></div>}
      </TabsContent>

      <TabsContent value="employees">
        {snapshot.role === 'owner' && <section className="mb-7 border-b border-border pb-5">
          <h2 className="font-bold text-xl mb-3">Comprar espacios de empleados</h2>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-40"><Label htmlFor="capacity">Cantidad de espacios que vas a comprar</Label><Input id="capacity" type="number" min="1" max={89000 - (snapshot.capacity ?? 0)} step="1" value={capacity} onChange={event => setCapacity(event.target.value)} /></div>
            <Button disabled={busy || !capacity || paymentPending} onClick={() => void buySpaces()}><Plus className="mr-2 h-4 w-4" />Pagar en Stripe</Button>
          </div>
          <p className="text-sm mt-2">${ATTENDANCE_SLOT_PRICE_MXN} MXN por espacio · Pago único, sin renovación{Number.isInteger(Number(capacity)) && Number(capacity) > 0 && Number(capacity) <= 89000 ? ` · Total: $${attendancePurchaseTotal(Number(capacity)).toLocaleString('es-MX')} MXN` : ''}</p>
          <p className="text-sm text-muted-foreground mt-2">{snapshot.axes?.length ?? 0} cuentas · {snapshot.capacity ?? 0} espacios habilitados · {available} disponibles</p>
          <div className="attendance-cards mt-5">{snapshot.axes?.map(axis => <AttendanceCard key={axis.ordinal} number={axis.number} name={snapshot.company_data?.holder_name || 'Titular pendiente'} index={0} label={`Cuenta Eje ${axis.ordinal}`} status="active" enabled qrValue={axis.number} companyName={snapshot.name} companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''} />)}</div>
        </section>}
        {available === 0 && <p className="text-muted-foreground mb-5">{snapshot.role === 'owner' ? 'No quedan espacios disponibles. Compra la cantidad que necesites arriba.' : 'Solicita espacios al dueño de la empresa.'}</p>}
        <div className="flex flex-wrap gap-3 items-center mb-4">
          <h2 className="text-xl font-bold flex-1">Espacios de empleados</h2>
          <Button variant="outline" disabled={busy} onClick={openImport}><Upload className="mr-2 h-4 w-4" />Importar Excel / CSV</Button>
          <Button variant="outline" disabled={busy || available === 0} onClick={() => openEmployee(null)}><Plus className="mr-2 h-4 w-4" />Registrar empleado</Button>
        </div>
        <Input aria-label="Buscar empleado o espacio" placeholder="Buscar empleado o espacio" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} maxLength={120} className="mb-4" />
        {!slots.length ? <p className="text-muted-foreground mb-5">No hay espacios disponibles con esta búsqueda.</p> : <div className="attendance-cards">
          {slots.map(space => {
            const printable = employees.filter(employee => employee.status === 'active');
            const printGroup = (id: string) => { const start = Math.max(0, printable.findIndex(e => e.id === id)); return [...printable.slice(start), ...printable.slice(0, start)].slice(0, 4).map(e => e.id); };
            const employeeInSlot = employees.find(employee => employee.id === space.employee_id);
            return <div key={space.id}>
              <AttendanceCard
                number={employeeInSlot ? space.card_number : ''}
                companyName={snapshot.name}
                companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''}
                name={space.name ?? `Espacio ${space.sub_index ?? (space.position - 1) % 89 + 11}`}
                index={space.sub_index ?? (space.position - 1) % 89 + 11}
                label={`Empleado · Eje ${space.axis_ordinal ?? Math.ceil(space.position / 89)}`}
                status={space.status ?? 'empty'}
                enabled={Boolean(employeeInSlot && employeeInSlot.status === 'active' && employeeInSlot.enabled !== false)}
                busy={busy}
                onToggle={employeeInSlot ? () => void run('set_employee_enabled', { id: employeeInSlot.id, enabled: employeeInSlot.enabled === false }) : undefined}
                onPrint={employeeInSlot?.status === 'active' ? () => void file(() => downloadEmployeeCards(printGroup(employeeInSlot.id), { companyName: snapshot.name, companyAddress: snapshot.company_data?.address ?? snapshot.company_address ?? '' })) : undefined}
                actions={employeeInSlot ? <>
                  <Button variant="ghost" size="icon" disabled={busy} title="Editar empleado" aria-label={`Editar a ${employeeInSlot.name}`} onClick={() => editEmployee(employeeInSlot)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" disabled={busy} title="Ver movimientos de hoy" aria-label={`Ver movimientos de ${employeeInSlot.name}`} onClick={() => showEmployeeMovements(employeeInSlot)}><History className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" disabled={busy} title="Dar de baja" aria-label={`Dar de baja a ${employeeInSlot.name}`} onClick={() => setDeactivate(employeeInSlot)}><ShieldX className="h-4 w-4" /></Button>
                </> : <Button variant="ghost" size="icon" disabled={busy} title="Registrar empleado" aria-label={`Registrar empleado en espacio ${space.sub_index ?? (space.position - 1) % 89 + 11}`} onClick={() => openEmployee(space)}><Plus className="h-4 w-4" /></Button>}
              />
              {employeeInSlot && <p className="text-sm text-muted-foreground mt-2">{employeeInSlot.position} · {employeeInSlot.department || 'Sin departamento'}</p>}
            </div>;
          })}
        </div>}
        <div className="flex items-center justify-between my-5">
          <Button variant="outline" size="icon" disabled={page === 1} title="Página anterior" aria-label="Página anterior" onClick={() => setPage(current => current - 1)}><ChevronLeft /></Button>
          <span className="text-sm">Página {page} · {snapshot.capacity ?? 0} espacios</span>
          <Button variant="outline" size="icon" disabled={slots.length < 89 || page >= 1000} title="Página siguiente" aria-label="Página siguiente" onClick={() => setPage(current => current + 1)}><ChevronRight /></Button>
        </div>
      </TabsContent>

      <TabsContent value="shifts">
        <section aria-label="Turnos guardados" className="mb-8">
          <h2 className="text-xl font-bold">Turnos guardados</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">Modifica un turno o toca Eliminar. Si ya tiene información, se archivará sin borrar el historial.</p>
          {!activeShifts.length ? <p className="text-muted-foreground">No hay turnos activos. Crea el primero en el formulario de abajo.</p> : <div className="space-y-5">{activeShifts.map(item => <section key={item.id} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2"><h3 className="font-bold text-lg">{item.name}</h3><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy} aria-label={`Modificar ${item.name}`} onClick={() => editShift(item)}><Pencil className="h-4 w-4 mr-2" />Modificar</Button><Button type="button" variant="outline" className="text-destructive" disabled={busy} aria-label={`Eliminar ${item.name}`} onClick={() => { setDeleteShift(item); state.setError(''); }}><Trash2 className="h-4 w-4 mr-2" />Eliminar</Button></div></div>
            <div className="attendance-table"><table><thead><tr><th>Día</th><th>Entrada</th><th>Descanso</th><th>Salida</th></tr></thead><tbody>{shiftScheduleRows(item).map(schedule => <tr key={`${item.id}-${schedule.day}`}><td>{ATTENDANCE_DAYS[schedule.day]}</td><td>{schedule.start_time.slice(0, 5)}</td><td>{schedule.break_start && schedule.break_end ? `${schedule.break_start.slice(0, 5)} – ${schedule.break_end.slice(0, 5)}${item.automatic_break ? ' · Automático' : ''}` : 'Sin descanso'}</td><td>{schedule.end_time.slice(0, 5)}</td></tr>)}</tbody></table></div>
          </section>)}</div>}
          {archivedShifts.length > 0 && <details className="mt-5 rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Turnos archivados ({archivedShifts.length})</summary><p className="text-sm text-muted-foreground my-3">No se usan para checar ni generan faltas. Su información se conserva.</p><div className="space-y-3">{archivedShifts.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><span>{item.name}</span><Button type="button" variant="outline" disabled={busy} aria-label={`Restaurar ${item.name}`} onClick={() => void run('restore_shift', { id: item.id }).then(result => { if (result) setNotice('Turno restaurado; ya se puede usar.'); })}><RotateCcw className="h-4 w-4 mr-2" />Restaurar</Button></div>)}</div></details>}
        </section>
        <h2 className="text-xl font-bold mb-5">{editingShift ? `Modificar ${editingShift.name}` : 'Nuevo turno'}</h2>
        <form ref={shiftFormRef} className="grid gap-4 scroll-mt-4" onSubmit={event => { event.preventDefault(); const current = editingShift; try { const payload = shiftCommandPayload(shift, current?.id); void run(current ? 'update_shift' : 'save_shift', payload).then(result => { if (result) { setShift(blankShiftDraft()); setEditingShift(null); setNotice(current ? 'Cambios guardados en el turno.' : 'Turno nuevo guardado.'); } }); } catch (error) { state.setError((error as Error).message); } }}>
          <div><Label htmlFor="shift-name">Nombre del turno</Label><Input id="shift-name" placeholder="Turno matutino" required maxLength={80} value={shift.name} onChange={event => setShift({ ...shift, name: event.target.value })} /></div>
          <div className="flex items-center gap-3"><Switch id="automatic-break" checked={shift.automatic_break} onCheckedChange={value => setShift({ ...shift, automatic_break: value })} /><Label htmlFor="automatic-break">Descanso y regreso automáticos en días con descanso</Label></div>
          <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background p-3 shadow-sm">
            <Button type="submit" disabled={busy || !shift.days.some(day => day.enabled)}>{busy ? 'Guardando…' : editingShift ? 'Guardar cambios' : 'Guardar turno'}</Button>
            {editingShift && <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditingShift(null); setShift(blankShiftDraft()); state.setError(''); }}>Cancelar</Button>}
            {!shift.days.some(day => day.enabled) && <span className="text-sm text-muted-foreground">Enciende al menos un día para poder guardar.</span>}
          </div>
          <AttendanceShiftDays value={shift} onChange={setShift} />
          <Button type="submit" className="w-full" disabled={busy || !shift.days.some(day => day.enabled)}>{busy ? 'Guardando…' : editingShift ? 'Guardar cambios' : 'Guardar turno'}</Button>
        </form>
      </TabsContent>

      <TabsContent value="team">
        <h2 className="text-xl font-bold mb-4">Invitar a mi equipo</h2>
        <form className="space-y-4 max-w-md mb-7" onSubmit={event => { event.preventDefault(); void run('invite', { phone, role: inviteRole }).then(result => { if (result) setPhone(''); }); }}>
          <PhoneInput value={phone} onChange={setPhone} required />
          <Label htmlFor="invite-role">Acceso</Label>
          <select id="invite-role" className={selectClass} value={inviteRole} onChange={event => setInviteRole(event.target.value)}>{(['executive_terminal', 'supervisor', 'guard_terminal'] as AttendanceRole[]).filter(role => canInvite(snapshot.role, role)).map(role => <option key={role} value={role}>Nivel {attendanceLevel(role)} · {roleLabel(role)}</option>)}</select>
          <Button disabled={busy || !phone} type="submit"><Plus className="mr-2 h-4 w-4" />Invitar</Button>
        </form>
        {(['executive_terminal', 'supervisor', 'guard_terminal'] as AttendanceRole[]).map(role => {
          const members = snapshot.members?.filter(member => member.role === role) ?? [];
          return members.length > 0 && <section key={role} className="border-b border-border py-5">
            <h3 className="font-semibold mb-4">Nivel {attendanceLevel(role)} · {roleLabel(role)}</h3>
            <div className="attendance-cards">{members.map(member => <AttendanceCard key={member.id} companyName={snapshot.name} companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''} name={member.name ?? roleLabel(member.role)} index={attendanceLevel(member.role)} label={roleLabel(member.role)} status={member.status} enabled={member.status === 'active' && member.enabled !== false} busy={busy} qrValue={member.role === 'guard_terminal' ? 'https://todocerca.mx/terminal-asistencia' : 'https://todocerca.mx/asistencia'} onToggle={member.can_manage ? () => void run('set_member_enabled', { id: member.id, enabled: member.enabled === false }) : undefined} actions={member.status !== 'revoked' && (member.can_manage || (member.role === 'guard_terminal' && canGeofence)) ? <>{member.role === 'guard_terminal' && canGeofence && (() => { const g = geofences.find(item => item.member_id === member.id); return <Button variant="ghost" size="icon" title={g?.latitude != null ? `Geocerca: ${geofenceKindLabel(g.kind)} · ${g.radius_m} m` : 'Poner geocerca'} aria-label={`Geocerca de ${member.name ?? 'terminal'}`} disabled={busy} onClick={() => setGeoTerminal({ id: member.id, name: member.name ?? 'Terminal' })}><MapPin className={`h-4 w-4 ${g?.latitude != null ? 'text-primary' : ''}`} /></Button>; })()}{member.can_manage && <Button variant="ghost" size="icon" title="Revocar acceso" aria-label={`Revocar acceso de ${member.name}`} disabled={busy} onClick={() => { setRevoke({ id: member.id, name: member.name }); setReason(''); }}><ShieldX className="h-4 w-4" /></Button>}</> : undefined} />)}</div>
          </section>;
        })}
      </TabsContent>

      {manager && <TabsContent value="presence"><AttendancePresencePanel company={state.company} shifts={shifts} onSaved={state.refresh} /></TabsContent>}

      <TabsContent value="reports">
        <h2 className="text-xl font-bold mb-4">Reporte de asistencia</h2>
        <AttendanceScopeFilter id="reportes" employees={filterEmployees} value={scope} onChange={setScope} />
        <div className="flex flex-wrap gap-4 items-end mb-5">
          <div><Label htmlFor="report-from">Desde</Label><Input id="report-from" type="date" value={from} onChange={event => { setFrom(event.target.value); setReportReady(false); }} /></div>
          <div><Label htmlFor="report-to">Hasta</Label><Input id="report-to" type="date" value={to} onChange={event => { setTo(event.target.value); setReportReady(false); }} /></div>
          <Button disabled={busy} onClick={() => void report()}>Consultar</Button>
        </div>
        <div className="flex flex-wrap gap-3 mb-5">
          <Button className="min-h-16 text-lg" disabled={busy || !reportReady} onClick={() => void file(() => downloadAttendanceExcel(visibleRows))}><FileSpreadsheet className="mr-2" />Exportar a Excel</Button>
          <Button variant="outline" disabled={busy || !reportReady} onClick={() => void file(() => downloadAttendanceCsv(visibleRows))}><Download className="mr-2 h-4 w-4" />CSV</Button>
          {snapshot.role === 'owner' && <Button variant="outline" disabled={busy || !reportReady || scope.mode !== 'global'} title={scope.mode === 'global' ? 'Enviar reporte global' : 'El correo ejecutivo está disponible en vista Global'} onClick={() => void sendExecutiveReport()}>Enviar reporte ejecutivo por correo</Button>}
        </div>
        {reportReady && (!visibleRows.length ? <p className="text-muted-foreground">Sin movimientos de asistencia en este periodo y filtro.</p> : <>
          <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Fecha</th><th>Entrada</th><th>Salida</th><th>Horas trabajadas</th><th>Tipo</th><th>Retardo (tarde)</th></tr></thead><tbody>{visibleRows.map((row, index) => <tr key={`${row.employeeId}-${index}`}><td>{row.name}</td><td>{row.date}</td><td>{row.entry}</td><td>{row.exit}</td><td>{row.hours === null ? 'Pendiente' : rowWorked(row)}</td><td>{row.type}</td><td>{row.late === null ? 'Sin turno' : row.late === 0 ? 'A tiempo' : rowLate(row)}</td></tr>)}</tbody></table></div>
          <h3 className="font-bold text-lg mt-7 mb-3">Puntualidad por departamento</h3>
          {Array.from(new Set(visibleRows.map(row => row.department))).map(department => {
            const group = visibleRows.filter(row => row.department === department && row.late !== null);
            return <div key={department} className="flex justify-between border-b border-border py-3"><span>{department || 'Sin departamento'}</span><strong>{group.length ? `${Math.round(group.filter(row => row.late === 0).length / group.length * 100)}%` : 'Sin turno'}</strong></div>;
          })}
          <div className="mt-5">Salidas extra registradas: <strong>{visibleRows.filter(row => row.type === 'Extra').length}</strong> · Tiempo posterior al turno: <strong>{(visibleRows.reduce((total, row) => total + (row.overtimeMinutes ?? 0), 0) / 60).toFixed(2)} h</strong></div>
        </>)}
        <h3 className="font-bold text-lg mt-7 mb-3">Ausentismo · Sin entrada en turno completado</h3>
        {reportReady && (visibleMissing.length ? <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Fecha</th></tr></thead><tbody>{visibleMissing.map(item => <tr key={`${item.employeeId}-${item.date}`}><td>{item.name}</td><td>{item.date}</td></tr>)}</tbody></table></div> : <p className="text-muted-foreground">Sin faltas detectadas en días programados.</p>)}
      </TabsContent>

      <TabsContent value="movements">
        <h2 className="text-xl font-bold mb-1">Movimientos de asistencia</h2>
        {scope.mode === 'employee' && <p className="text-sm text-muted-foreground mb-4">Empleado: {employees.find(item => item.id === scope.employeeId)?.name ?? 'Seleccionado'}</p>}
        <AttendanceScopeFilter id="movimientos" employees={employees} value={scope} onChange={setScope} />
        <div className="rounded-2xl border bg-card p-4">
          <div className="flex items-center gap-2 font-semibold mb-3"><ListOrdered className="h-5 w-5" /> Movimientos de hoy</div>
          {!visibleEvents.length ? <p className="text-sm text-muted-foreground text-center py-3">Sin movimientos con este filtro.</p> : <ul className="divide-y">
            {visibleEvents.slice().reverse().map(event => {
              const employeeForEvent = employees.find(employee => employee.id === event.employee_id);
              const name = event.employee_snapshot?.name ?? employeeForEvent?.name ?? 'Empleado dado de baja';
              const department = event.employee_snapshot?.department ?? employeeForEvent?.department ?? 'Sin departamento';
              return <li key={event.id} className="py-3 flex justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">{actionLabel(event.action)}</div>
                  <div className="text-xs text-muted-foreground break-words">{name} · {department || 'Sin departamento'}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-semibold whitespace-nowrap">{attendanceTime(event.occurred_at)}</div>
                  <div className="text-xs text-muted-foreground">{formatHermosillo(event.occurred_at).split(',')[0]}</div>
                </div>
              </li>;
            })}
          </ul>}
        </div>
      </TabsContent>
    </Tabs>

    <Dialog open={companyOpen} onOpenChange={setCompanyOpen}>
      <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Datos de empresa</DialogTitle></DialogHeader>
        <AttendanceCompanyForm initialValues={{ name: snapshot.company_data?.name ?? snapshot.name, holder_name: snapshot.company_data?.holder_name ?? '', rfc: snapshot.company_data?.rfc ?? '', address: snapshot.company_data?.address ?? '' }} busy={busy} submitLabel="Guardar datos de empresa" onError={state.setError} onSubmit={async data => { const result = await run('update_company', data); if (result) setCompanyOpen(false); }} />
      </DialogContent>
    </Dialog>

    <Dialog open={employeeOpen} onOpenChange={setEmployeeOpen}>
      <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? 'Editar empleado' : slot ? `Espacio ${slot.sub_index ?? (slot.position - 1) % 89 + 11}` : 'Registrar empleado'}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); void saveEmployee(); }}>
          <div><Label htmlFor="employee-name">Nombre completo</Label><Input id="employee-name" required maxLength={120} value={employee.name} onChange={event => setEmployee({ ...employee, name: event.target.value })} /></div>
          <div><Label htmlFor="employee-rfc">RFC</Label><Input id="employee-rfc" required maxLength={13} autoCapitalize="characters" autoComplete="off" value={employee.rfc} onChange={event => setEmployee({ ...employee, rfc: event.target.value.toUpperCase().replace(/\s/g, '').slice(0, 13) })} /></div>
          <div><Label htmlFor="employee-position">Puesto</Label><Input id="employee-position" required maxLength={120} value={employee.position} onChange={event => setEmployee({ ...employee, position: event.target.value })} /></div>
          <div><Label htmlFor="employee-department">Departamento</Label><Input id="employee-department" required maxLength={100} value={employee.department} onChange={event => setEmployee({ ...employee, department: event.target.value })} /></div>
          <div><Label htmlFor="employee-shift">Turno</Label><select id="employee-shift" className={selectClass} value={employee.shift_id} onChange={event => setEmployee({ ...employee, shift_id: event.target.value })}><option value="">Sin turno asignado</option>{activeShifts.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}{archivedShifts.filter(item => item.id === employee.shift_id).map(item => <option value={item.id} key={item.id}>{item.name} · Archivado, asigna otro para checar</option>)}</select></div>
          <p className="text-sm text-muted-foreground">Solo asistencia · Saldo 0.00 pesos</p>
          <Button type="submit" className="w-full" disabled={busy}>{!editing && <Plus className="h-4 w-4 mr-2" />}{editing ? 'Guardar cambios' : 'Activar QaRd'}</Button>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={importOpen} onOpenChange={setImportOpen}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Importar empleados</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">El archivo debe tener estos encabezados. Turno es opcional.</p>
          <code className="text-xs bg-muted p-2 rounded block overflow-x-auto">Nombre completo, RFC, Puesto, Departamento, Turno</code>
          <div><Label htmlFor="employee-import-file">Archivo Excel .xlsx o CSV</Label><Input id="employee-import-file" type="file" accept=".xlsx,.csv" disabled={busy || importReading} onChange={event => void selectImport(event.target.files?.[0])} /></div>
          {importReading && <p role="status" className="text-sm text-muted-foreground">Leyendo archivo…</p>}
          {importName && !importReading && <p className="text-sm">{importName} · {importRows.length} empleados listos</p>}
          {importErrors.length > 0 && <div role="alert" className="text-sm text-destructive border border-destructive rounded-md p-3"><p className="font-semibold mb-2">Corrige el archivo. No se guardó ningún empleado.</p>{importErrors.slice(0, 8).map((error, index) => <p key={`${index}-${error}`}>{error}</p>)}{importErrors.length > 8 && <p>Y {importErrors.length - 8} errores más.</p>}</div>}
          {importRows.length > 0 && <div className="attendance-table border border-border rounded-md"><table><thead><tr><th>Fila</th><th>Nombre completo</th><th>RFC</th><th>Puesto</th><th>Departamento</th></tr></thead><tbody>{importRows.slice(0, 10).map((row, index) => <tr key={`${row.rfc}-${index}`}><td>{index + 2}</td><td>{row.name}</td><td>{row.rfc}</td><td>{row.position}</td><td>{row.department || 'Sin departamento'}</td></tr>)}</tbody></table></div>}
          {importRows.length > 10 && <p className="text-xs text-muted-foreground">Vista previa de 10 filas; se importarán las {importRows.length}.</p>}
          <Button className="w-full" disabled={busy || importReading || !importRows.length || importErrors.length > 0} onClick={() => void importEmployees()}><Upload className="mr-2 h-4 w-4" />Importar {importRows.length || ''} empleados</Button>
        </div>
      </DialogContent>
    </Dialog>

    {state.company && <TerminalGeofenceDialog key={geoTerminal?.id ?? 'none'} company={state.company} terminal={geoTerminal} current={geofences.find(item => item.member_id === geoTerminal?.id)} onClose={() => setGeoTerminal(null)} onSaved={() => void loadGeofences()} />}
    <Dialog open={Boolean(deleteShift)} onOpenChange={open => { if (!open && !busy) setDeleteShift(null); }}>
      <DialogContent className="max-w-md"><DialogHeader><DialogTitle>¿Eliminar {deleteShift?.name}?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Si no tiene empleados ni registros, se borrará. Si ya tiene información, se archivará: quedará plegado, sin usarse, y su historial se conservará.</p><div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setDeleteShift(null)}>Cancelar</Button><Button type="button" variant="destructive" disabled={busy} onClick={() => void removeShift()}>{busy ? 'Procesando…' : 'Confirmar'}</Button></div></DialogContent>
    </Dialog>
    <Dialog open={Boolean(revoke)} onOpenChange={value => { if (!value) setRevoke(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Revocar acceso de {revoke?.name}</DialogTitle></DialogHeader><Label htmlFor="revoke-reason">Motivo</Label><Input id="revoke-reason" maxLength={300} value={reason} onChange={event => setReason(event.target.value)} /><Button variant="destructive" disabled={busy || !reason.trim()} onClick={() => { if (revoke) void run('revoke', { id: revoke.id, reason }).then(result => { if (result) setRevoke(null); }); }}>Confirmar revocación</Button></DialogContent>
    </Dialog>
    <Dialog open={Boolean(deactivate)} onOpenChange={value => { if (!value) setDeactivate(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Dar de baja a {deactivate?.name}</DialogTitle></DialogHeader><p>El espacio queda disponible. Sus marcas anteriores se conservan.</p><Button variant="destructive" disabled={busy} onClick={() => { if (deactivate) void run('deactivate_employee', { id: deactivate.id }).then(result => { if (result) setDeactivate(null); }); }}>Confirmar baja</Button></DialogContent>
    </Dialog>
  </>;
}

export default function Attendance({ embedded = false }: { embedded?: boolean }) {
  const state = useAttendance();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state.snapshot?.role === 'guard_terminal') window.location.replace('/terminal-asistencia'); }, [state.snapshot?.role]);
  const create = async (data: AttendanceCompanyData) => {
    setBusy(true);
    try {
      const result = await attendanceCommand(null, 'create_company', data);
      await state.directory();
      state.setCompany(String(result.id));
    } catch (error) {
      state.setError((error as { message?: string }).message ?? 'No se creó la empresa.');
    } finally {
      setBusy(false);
    }
  };
  if (state.authLoading || state.loading) return <main className={embedded ? 'attendance-embedded' : 'attendance-page'}><p role="status">Consultando asistencia…</p></main>;
  return <main className={embedded ? 'attendance-embedded' : 'attendance-page'}>
    <header className="attendance-header">
      <img src={logo.url} alt="TodoCerca" />
      <div className="flex-1"><h1>Reloj checador digital</h1><p className="text-muted-foreground text-sm">{state.snapshot?.name ?? 'TodoCerca'}</p></div>
      {!embedded && <NotificationBell />}
      {!embedded && <Button variant="outline" size="icon" asChild title="Volver a Inicio"><a href="/" aria-label="Volver a Inicio"><ChevronLeft /></a></Button>}
    </header>
    {!state.user ? <><p className="mb-5">Inicia sesión para consultar tus empresas e invitaciones.</p><Button asChild><a href="/auth?redirect=/asistencia">Iniciar sesión</a></Button></> : <>
      {state.error && <p role="alert" className="text-destructive border border-destructive rounded-md p-3 mb-5">{state.error}</p>}
      {state.companies.filter(company => company.status === 'pending').map(company => <section key={company.id} className="border-b border-border py-5 mb-4"><h2 className="font-bold">{company.name} · Invitación {roleLabel(company.role)}</h2><Button disabled={busy} className="mt-3" onClick={() => { setBusy(true); void attendanceCommand(company.id, 'accept_invite').then(() => state.directory()).then(() => state.setCompany(company.id)).catch(error => state.setError(error.message)).finally(() => setBusy(false)); }}>Aceptar invitación</Button></section>)}
      {state.companies.filter(company => company.status === 'active').length > 1 && <select aria-label="Empresa" className={`${selectClass} mb-5`} value={state.company} onChange={event => state.setCompany(event.target.value)}>{state.companies.filter(company => company.status === 'active').map(company => <option key={company.id} value={company.id}>{company.name} · {roleLabel(company.role)}</option>)}</select>}
      {state.snapshot && state.snapshot.role !== 'guard_terminal' ? <AttendanceManagement key={state.company} state={state} /> : !state.company ? <section><h2 className="text-xl font-bold mb-4"><Building2 className="inline mr-2" />Mi empresa</h2><AttendanceCompanyForm busy={busy} submitLabel="Crear mi empresa" onSubmit={create} onError={state.setError} /></section> : <p role="status">Consultando empresa…</p>}
    </>}
  </main>;
}
