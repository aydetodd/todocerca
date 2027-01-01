import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Building2, ChevronLeft, ChevronRight, Download, FileSpreadsheet, MapPin, Pencil, Plus, RefreshCw, RotateCcw, ScanLine, ShieldX, Trash2, Upload } from 'lucide-react';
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
import { getHermosilloToday } from '@/lib/utils';
import {
  GLOBAL_ATTENDANCE_SCOPE,
  attendanceDay,
  attendanceLevel,
  canInvite,
  effectiveStatus,
  employeeMatchesScope,
  employeeSchema,
  eventMatchesScope,
  filterPayrollRows,
  lateMinutes,
  rowLate,
  rowWorked,
  formatDuration,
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
import { prepareEmployeeImport, readImportSheet, type EmployeeImportRow, type EmployeeImportTemplate } from '@/lib/attendanceImport';
import { MIRROR_FIELD_LABELS, MIRROR_REQUIRED, type MirrorField, type MirrorPage } from '@/lib/attendanceMirror';
import { attendancePurchaseTotal, attendancePricing, ATTENDANCE_BASE_PRICE_MXN } from '@/lib/attendancePurchase';
import { attendanceCommand, useAttendance } from '@/components/attendance/useAttendance';
import TerminalGeofenceDialog, { geofenceKindLabel, type TerminalGeofence } from '@/components/attendance/TerminalGeofenceDialog';
import { downloadAttendanceCsv, downloadAttendanceExcel, buildEmployeeCardsPdf, downloadMirror } from '@/components/attendance/attendanceFiles';
import AttendanceCardsPdfDialog, { type AttendanceCardsPdf } from '@/components/attendance/AttendanceCardsPdfDialog';
import AttendanceCard from '@/components/attendance/AttendanceCard';
import { vacationReportRows } from '@/lib/attendanceVacations';
import AttendanceVacationsPanel from '@/components/attendance/AttendanceVacationsPanel';
import AttendanceEmployeesPanel from '@/components/attendance/AttendanceEmployeesPanel';
import AttendanceCompanyForm from '@/components/attendance/AttendanceCompanyForm';
import AttendanceReaderInvites from '@/components/attendance/AttendanceReaderInvites';
import AttendanceShiftDays from '@/components/attendance/AttendanceShiftDays';
import AttendanceProtocolConfig from '@/components/attendance/AttendanceProtocolConfig';
import AttendanceGracePolicyConfig from '@/components/attendance/AttendanceGracePolicyConfig';
import AttendanceCompanyPolicyConfig from '@/components/attendance/AttendanceCompanyPolicyConfig';
import { attendanceCompanyPolicy, effectiveShiftGracePolicy } from '@/lib/attendanceProtocol';
import AttendanceCoverage from '@/components/attendance/AttendanceCoverage';
import AttendancePresencePanel from '@/components/attendance/AttendancePresencePanel';
import AttendanceScopeFilter from '@/components/attendance/AttendanceScopeFilter';
import AttendanceCalendarPanel from '@/components/attendance/AttendanceCalendarPanel';
import AttendanceTestsPanel from '@/components/attendance/AttendanceTestsPanel';
import AttendanceTimeBankConfig from '@/components/attendance/AttendanceTimeBankConfig';
import AttendanceTimeBankApprovals from '@/components/attendance/AttendanceTimeBankApprovals';
import { formatTimeBalance, TIME_BANK_POLICIES } from '@/lib/attendanceTimeBank';
import { calendarRowsWithoutWork, filterByDayClassification, withoutSpecialDayAbsences, type AttendanceCalendarDay } from '@/lib/attendanceCalendar';
import logo from '@/assets/todocerca-logo.jpeg.asset.json';
import { NotificationBell } from '@/components/NotificationBell';
import { useCorporateBackground } from '@/hooks/useCorporateBackground';
import '@/components/attendance/attendance.css';

const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-base';
const roleLabel = (role: string) => role === 'owner' ? 'Apoderado · Cuenta Eje 00' : role === 'executive_terminal' ? 'Gerencia / Recursos humanos' : role === 'supervisor' ? 'Supervisor' : 'Terminal operativa';
const blankEmployee = { name: '', rfc: '', position: '', department: '', shift_id: '', personal_number: '', hire_date: '' };

export function AttendanceManagement({ state }: { state: ReturnType<typeof useAttendance> }) {
  // The standalone clock bypasses AppWrapper and its query provider.
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider client={queryClient}><AttendanceManagementContent key={state.company} state={state} /></QueryClientProvider>;
}

function AttendanceManagementContent({ state }: { state: ReturnType<typeof useAttendance> }) {
  const snapshot = state.snapshot;
  const [pricingNow, setPricingNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setPricingNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const pricing = attendancePricing(pricingNow);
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
  const [readerMemberIds, setReaderMemberIds] = useState<string[]>([]);
  const [revoke, setRevoke] = useState<{ id: string; name: string } | null>(null);
  const [geoTerminal, setGeoTerminal] = useState<{ id: string; name: string } | null>(null);
  const [geofences, setGeofences] = useState<TerminalGeofence[]>([]);
  const canGeofence = ['owner', 'executive_terminal', 'supervisor'].includes(state.snapshot?.role ?? '');
  const loadGeofences = useCallback(async () => { if (!state.company || !canGeofence) return; const { data } = await supabase.rpc('attendance_terminal_geofences' as never, { _company: state.company } as never); setGeofences((data as TerminalGeofence[] | null) ?? []); }, [state.company, canGeofence]);
  useEffect(() => { void loadGeofences(); }, [loadGeofences]);
  const [reason, setReason] = useState('');
  const [deactivate, setDeactivate] = useState<AttendanceEmployee | null>(null);
  const [editing, setEditing] = useState<AttendanceEmployee | null>(null);
  const [missing, setMissing] = useState<{ employeeId: string; name: string; date: string }[]>([]);
  const [reportEmployees, setReportEmployees] = useState<AttendanceEmployee[]>([]);
  const [scope, setScope] = useState<AttendanceScope>(GLOBAL_ATTENDANCE_SCOPE);
  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importRows, setImportRows] = useState<EmployeeImportRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importSaveError, setImportSaveError] = useState('');
  const [employeeSaveError, setEmployeeSaveError] = useState('');
  const [importReading, setImportReading] = useState(false);
  const [importSheet, setImportSheet] = useState<unknown[][]>([]);
  const [importTemplate, setImportTemplate] = useState<EmployeeImportTemplate | null>(null);
  const alive = useRef(true);
  const [shift, setShift] = useState(blankShiftDraft);
  const [editingShift, setEditingShift] = useState<AttendanceShift | null>(null);
  const [deleteShift, setDeleteShift] = useState<AttendanceShift | null>(null);
  const shiftFormRef = useRef<HTMLFormElement>(null);
  const [from, setFrom] = useState(getHermosilloToday());
  const [to, setTo] = useState(getHermosilloToday());
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [reportReady, setReportReady] = useState(false);
  useEffect(() => { setReportReady(false); setRows([]); setMissing([]); setReportEmployees([]); }, [snapshot?.test_epoch]);
  const [classificationFilter, setClassificationFilter] = useState('');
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
  const companyPolicy = useMemo(() => attendanceCompanyPolicy(snapshot?.company_policy ?? {}), [snapshot?.company_policy]);
  const shifts = useMemo(() => (snapshot?.shifts ?? []).map(item => ({ ...item, ...effectiveShiftGracePolicy(item, snapshot?.company_policy) })), [snapshot?.shifts, snapshot?.company_policy]);
  const activeShifts = useMemo(() => shifts.filter(item => !item.archived_at), [shifts]);
  const archivedShifts = useMemo(() => shifts.filter(item => item.archived_at), [shifts]);
  const lastEvents = snapshot?.last_events ?? [];
  const now = useMemo(() => new Date(origin.current.server + Math.max(0, clock - origin.current.local)).toISOString(), [clock, snapshot?.now]);
  const visibleEmployees = useMemo(() => employees.filter(employee => employeeMatchesScope(employee, scope)), [employees, scope]);
  const visibleEvents = useMemo(() => events.filter(event => eventMatchesScope(event, employees, scope)), [events, employees, scope]);
  const scopedRows = useMemo(() => filterPayrollRows(rows, scope), [rows, scope]);
  const visibleRows = useMemo(() => filterByDayClassification(scopedRows, classificationFilter), [scopedRows, classificationFilter]);
  const firstTierMinutes = visibleRows.reduce((total, row) => total + (row.overtimeDoubleMinutes ?? 0), 0);
  const excessMinutes = visibleRows.reduce((total, row) => total + (row.overtimeTripleMinutes ?? 0), 0);
  const legacyOvertime = visibleRows.filter(row => (row.overtimeMinutes ?? 0) > 0 && row.overtimeDoubleMinutes == null && row.overtimeTripleMinutes == null).length;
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

  const run = async (operation: string, payload: Record<string, unknown>) => {
    setBusy(true);
    setNotice('');
    state.setError('');
    if (operation === 'import_employees') setImportSaveError('');
    if (operation === 'save_employee') setEmployeeSaveError('');
    try {
      const result = await attendanceCommand(state.company, operation, payload);
      await state.refresh();
      if (operation === 'update_company') await state.directory();
      if (['save_vacation_cycle', 'approve_vacation', 'cancel_vacation'].includes(operation)) setReportReady(false);
      setNotice('Guardado.');
      return result;
    } catch (error) {
      const message = (error as { message?: string }).message ?? 'No se confirmó el cambio.';
      state.setError(message);
      if (operation === 'import_employees') setImportSaveError(message);
      if (operation === 'save_employee') setEmployeeSaveError(message);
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
    setImportSheet([]);
    setImportTemplate(null);
    setImportRows([]);
    setImportErrors([]);
    setImportSaveError('');
    setImportOpen(true);
  };
  const selectImport = async (file: File | undefined) => {
    if (!file) return;
    setImportReading(true);
    setImportName(file.name);
    setImportRows([]);
    setImportErrors([]);
    setImportSaveError('');
    state.setError('');
    try {
      const sheet = await readImportSheet(file);
      setImportSheet(sheet);
      const result = prepareEmployeeImport(sheet, activeShifts);
      setImportRows(result.employees);
      setImportErrors(result.errors);
      setImportTemplate(result.template);
    } catch (error) {
      setImportErrors([(error as Error).message]);
    } finally {
      setImportReading(false);
    }
  };
  const remapImport = (field: MirrorField, column: string) => {
    if (!importTemplate || !importSheet.length) return;
    const mapping = { ...importTemplate.mapping };
    for (const key of Object.keys(mapping) as MirrorField[]) if (String(mapping[key]) === column) delete mapping[key];
    if (column === '') delete mapping[field]; else mapping[field] = Number(column);
    const result = prepareEmployeeImport(importSheet, activeShifts, mapping);
    setImportRows(result.employees);
    setImportErrors(result.errors);
    setImportTemplate(result.template);
  };
  const importEmployees = async () => {
    if (!importRows.length || importErrors.length) return;
    const result = await run('import_employees', { employees: importRows });
    if (result && importTemplate) {
      // Memoriza la plantilla del cliente para el Formato Espejo; no toca empleados, turnos ni checadas.
      const { error } = await supabase.rpc('attendance_mirror_save' as never, { _company: state.company, _headers: importTemplate.headers, _mapping: importTemplate.mapping, _file: importName, _rows: importTemplate.sources } as never);
      if (error) state.setError('Los empleados se importaron, pero no se guardó tu formato de columnas. Vuelve a subir el archivo para el Formato Espejo.');
    }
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
      const { data: calendarData, error: calendarError } = await supabase.rpc('attendance_calendar_page', { _company: state.company, _from: from, _to: to });
      if (calendarError) throw calendarError;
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
        const withoutWork = calendarRowsWithoutWork(Array.from(employeeMap.values()), collected, shifts, (calendarData ?? []) as AttendanceCalendarDay[], from, to, getHermosilloToday());
        const allEmployees = Array.from(employeeMap.values());
        const vacationRows = vacationReportRows(allEmployees, collected, from, to, getHermosilloToday());
        const vacationKeys = new Set(vacationRows.map(row => `${row.employeeId}|${row.date}`));
        setRows([...collected, ...withoutWork.filter(row => !vacationKeys.has(`${row.employeeId}|${row.date}`)), ...vacationRows]);
        setMissing(withoutSpecialDayAbsences(misses, allEmployees, shifts, (calendarData ?? []) as AttendanceCalendarDay[]));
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
  const mirror = async (format: 'xlsx' | 'csv') => {
    const { data, error } = await supabase.rpc('attendance_mirror_page' as never, { _company: state.company } as never);
    if (error) throw error;
    const ids = scope.mode === 'global' ? undefined : new Set([...visibleRows.map(row => row.employeeId), ...visibleMissing.map(item => item.employeeId), ...visibleEmployees.map(item => item.id)]);
    await downloadMirror(data as unknown as MirrorPage, visibleRows, visibleMissing, format, ids);
  };
  const [cardsPdf, setCardsPdf] = useState<AttendanceCardsPdf | null>(null);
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
    setEmployeeSaveError('');
    setEditing(employeeToEdit);
    setSlot(null);
    setEmployee({ name: employeeToEdit.name, rfc: employeeToEdit.rfc ?? '', position: employeeToEdit.position, department: employeeToEdit.department, shift_id: employeeToEdit.shift_id ?? '', personal_number: '', hire_date: employeeToEdit.hire_date ?? '' });
    setEmployeeOpen(true);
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
    <p role="status" className="mb-4 font-semibold text-primary">{snapshot.test_mode ? 'Modo de pruebas' : 'Datos reales · Registro protegido'}</p>
    {notice && <p role="status" className="text-sm text-success mb-4">{notice}</p>}
    {paymentPending && <Button variant="outline" disabled={busy} onClick={() => void verifyPurchase()}><RefreshCw className="h-4 w-4 mr-2" />Comprobar pago sin volver a comprar</Button>}

    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="w-full h-auto flex flex-wrap justify-start mb-5">
        {manager && <><TabsTrigger value="overview">Jornada</TabsTrigger><TabsTrigger value="shifts">Turnos</TabsTrigger><TabsTrigger value="calendar">Calendario</TabsTrigger><TabsTrigger value="employees">Empleados</TabsTrigger><TabsTrigger value="vacations">Vacaciones</TabsTrigger></>}
        <TabsTrigger value="team">Mi equipo</TabsTrigger>
        {manager && <><TabsTrigger value="presence">Verificaciones</TabsTrigger><TabsTrigger value="reports">Reportes</TabsTrigger></>}
        {snapshot.role === 'owner' && <TabsTrigger value="tests">Pruebas</TabsTrigger>}
      </TabsList>

      {snapshot.role === 'owner' && <TabsContent value="tests"><AttendanceTestsPanel company={state.company} name={snapshot.name} epoch={snapshot.test_epoch ?? 0} onSaved={state.refresh} onReset={async () => { await state.directory(); state.setError(''); }} /></TabsContent>}
      <TabsContent value="overview">
        <AttendanceScopeFilter id="jornada" employees={employees} value={scope} onChange={setScope} />
        <div className="attendance-stats at-stats">
          <div className="text-success"><strong>{statuses.filter(item => item.status === 'in_shift').length}</strong><span>En turno</span></div>
          <div className="text-primary"><strong>{late.size}</strong><span>Retardos</span></div>
          <div className="text-destructive"><strong>{unrecorded.length}</strong><span>Faltas sin entrada</span></div>
          <div className="text-muted-foreground"><strong>{statuses.filter(item => ['outside', 'break', 'automatic_break'].includes(item.status)).length}</strong><span>Fuera / descanso</span></div>
        </div>
        <AttendanceTimeBankApprovals approvals={snapshot.time_bank_approvals ?? []} busy={busy} onApprove={async entry_id => Boolean(await run('approve_time_bank', { entry_id }))} />
      </TabsContent>

      <TabsContent value="calendar"><AttendanceCalendarPanel company={state.company} onError={state.setError} /></TabsContent>

      {manager && <TabsContent value="vacations"><AttendanceVacationsPanel company={state.company} refresh={snapshot.now} employees={employees} shifts={shifts} onEdit={editEmployee} onRun={run} /></TabsContent>}
      <TabsContent value="employees">
        {snapshot.role === 'owner' && <section className="mb-7 border-b border-border pb-5">
          <h2 className="font-bold text-xl mb-3">Comprar espacios de empleados</h2>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-40"><Label htmlFor="capacity">Cantidad de espacios que vas a comprar</Label><Input id="capacity" type="number" min="1" max={89000 - (snapshot.capacity ?? 0)} step="1" value={capacity} onChange={event => setCapacity(event.target.value)} /></div>
            <Button disabled={busy || !capacity || paymentPending} onClick={() => void buySpaces()}><Plus className="mr-2 h-4 w-4" />Pagar en Stripe</Button>
          </div>
          <p className="text-sm mt-2">{pricing.promotional ? <><s className="text-muted-foreground">${ATTENDANCE_BASE_PRICE_MXN}</s> $75 MXN por QaRd · 50% de descuento del 8 al 31 de diciembre de 2026</> : <>${pricing.unitPrice} MXN por QaRd</>} · Pago único, sin renovación{Number.isInteger(Number(capacity)) && Number(capacity) > 0 && Number(capacity) <= 89000 ? ` · Total: $${attendancePurchaseTotal(Number(capacity), pricingNow).toLocaleString('es-MX')} MXN` : ''}</p>
          <p className="text-sm text-muted-foreground mt-2">{snapshot.axes?.length ?? 0} cuentas · {snapshot.capacity ?? 0} espacios habilitados · {available} disponibles</p>
          <div className="attendance-cards mt-5">{snapshot.axes?.map(axis => <AttendanceCard key={axis.ordinal} number={axis.number} name={snapshot.company_data?.holder_name || 'Titular pendiente'} index={0} label={`Cuenta Eje ${axis.ordinal}`} status="active" enabled qrValue={axis.number} companyName={snapshot.name} companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''} />)}</div>
        </section>}
        {available === 0 && <p className="text-muted-foreground mb-5">{snapshot.role === 'owner' ? 'No quedan espacios disponibles. Compra la cantidad que necesites arriba.' : 'Solicita espacios al dueño de la empresa.'}</p>}
        <AttendanceEmployeesPanel company={state.company} companyName={snapshot.name} companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''} employees={employees} slots={slots} shifts={shifts} available={available} busy={busy} page={page} search={search} refresh={snapshot.now} balances={snapshot.time_bank ?? []} onPage={setPage} onSearch={setSearch} onError={state.setError}
          onCreate={async draft => { const result = await run('save_employee', draft); if (result) setNotice('QaRd de asistencia activada en tu espacio.'); return Boolean(result); }}
          onImport={openImport} onEdit={editEmployee} onDeactivate={setDeactivate}
          onToggle={employee => void run('set_employee_enabled', { id: employee.id, enabled: employee.enabled === false })}
          onPrint={selected => { void file(async () => { const pdf = await buildEmployeeCardsPdf(selected.map(item => item.id), { companyName: snapshot.name, companyAddress: snapshot.company_data?.address ?? snapshot.company_address ?? '' }); setCardsPdf({ ...pdf, cards: selected.length }); }); }} />
        <AttendanceCardsPdfDialog pdf={cardsPdf} onClose={() => setCardsPdf(null)} />
      </TabsContent>

      <TabsContent value="shifts">
        <AttendanceCompanyPolicyConfig companyId={state.company} value={companyPolicy} busy={busy} onError={state.setError} onSave={async payload => { const result = await run('save_grace_policy', payload); if (result) setNotice('Nueva versión guardada. Sólo las checadas nuevas usarán estos valores; las anteriores conservan su versión.'); return Boolean(result); }} />
        <section aria-label="Turnos guardados" className="mb-8">
          <h2 className="text-xl font-bold">Turnos guardados</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">Modifica un turno o toca Eliminar. Si ya tiene información, se archivará sin borrar el historial.</p>
          {!activeShifts.length ? <p className="text-muted-foreground">No hay turnos activos. Crea el primero en el formulario de abajo.</p> : <div className="space-y-5">{activeShifts.map(item => <section key={item.id} className="at-shift-card rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2"><h3 className="font-bold text-lg">{item.name}</h3><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy} className="at-btn-edit" aria-label={`Modificar ${item.name}`} onClick={() => editShift(item)}><Pencil className="h-4 w-4 mr-2" />Modificar</Button><Button type="button" variant="outline" className="at-btn-delete text-destructive" disabled={busy} aria-label={`Eliminar ${item.name}`} onClick={() => { setDeleteShift(item); state.setError(''); }}><Trash2 className="h-4 w-4 mr-2" />Eliminar</Button></div></div>
            <div className="attendance-table"><table><thead><tr><th>Día</th><th>Entrada</th><th>Descanso</th><th>Salida</th></tr></thead><tbody>{shiftScheduleRows(item).map(schedule => <tr key={`${item.id}-${schedule.day}`}><td>{ATTENDANCE_DAYS[schedule.day]}</td><td>{schedule.start_time.slice(0, 5)}</td><td>{schedule.break_start && schedule.break_end ? `${schedule.break_start.slice(0, 5)} – ${schedule.break_end.slice(0, 5)}${item.automatic_break ? ' · Automático' : ''}` : 'Sin descanso'}</td><td>{schedule.end_time.slice(0, 5)}</td></tr>)}</tbody></table></div>
            <p className="text-sm text-muted-foreground mt-3">Banco de Tiempo: {TIME_BANK_POLICIES.find(policy => policy.value === (item.bank_policy ?? 'strict'))?.label}</p>
            <p className="text-sm text-muted-foreground mt-1">Tolerancias: {item.use_company_grace_policy ? 'Política global' : `Propias · Entrada ${item.entry_grace_minutes} · Descanso ${item.break_grace_minutes} · Regreso ${item.return_grace_minutes} · Salida ${item.exit_grace_minutes} min`}</p>
          </section>)}</div>}
          {archivedShifts.length > 0 && <details className="mt-5 rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Turnos archivados ({archivedShifts.length})</summary><p className="text-sm text-muted-foreground my-3">No se usan para checar ni generan faltas. Su información se conserva.</p><div className="space-y-3">{archivedShifts.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><span>{item.name}</span><Button type="button" variant="outline" disabled={busy} aria-label={`Restaurar ${item.name}`} onClick={() => void run('restore_shift', { id: item.id }).then(result => { if (result) setNotice('Turno restaurado; ya se puede usar.'); })}><RotateCcw className="h-4 w-4 mr-2" />Restaurar</Button></div>)}</div></details>}
        </section>
        <h2 className="text-xl font-bold mb-5">{editingShift ? `Modificar ${editingShift.name}` : 'Nuevo turno'}</h2>
        <form ref={shiftFormRef} className="at-new-shift grid gap-4 scroll-mt-4" onSubmit={event => { event.preventDefault(); const current = editingShift; try { const payload = shiftCommandPayload(shift, current?.id); void run(current ? 'update_shift' : 'save_shift', payload).then(result => { if (result) { setShift(blankShiftDraft()); setEditingShift(null); setNotice(current ? 'Cambios guardados en el turno.' : 'Turno nuevo guardado.'); } }); } catch (error) { state.setError((error as Error).message); } }}>
          <div><Label htmlFor="shift-name">Nombre del turno</Label><Input id="shift-name" placeholder="Turno matutino" required maxLength={80} value={shift.name} onChange={event => setShift({ ...shift, name: event.target.value })} /></div>
          <div><Label htmlFor="shift-rest-weekday">Descanso semanal obligatorio</Label><select id="shift-rest-weekday" className={selectClass} value={shift.rest_weekday} onChange={event => setShift({ ...shift, rest_weekday: Number(event.target.value) })}>{ATTENDANCE_DAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}</select><p className="text-sm text-muted-foreground mt-1">Si el empleado trabaja ese día, el reporte lo marca como Descanso Obligatorio Trabajado.</p></div>
          <div className="flex items-center gap-3"><Switch id="automatic-break" checked={shift.automatic_break} onCheckedChange={value => setShift({ ...shift, automatic_break: value })} /><Label htmlFor="automatic-break">Descanso y regreso automáticos en días con descanso</Label></div>
          <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background p-3 shadow-sm">
            <Button type="submit" disabled={busy || !shift.days.some(day => day.enabled)}>{busy ? 'Guardando…' : editingShift ? 'Guardar cambios' : 'Guardar turno'}</Button>
            {editingShift && <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditingShift(null); setShift(blankShiftDraft()); state.setError(''); }}>Cancelar</Button>}
            {!shift.days.some(day => day.enabled) && <span className="text-sm text-muted-foreground">Enciende al menos un día para poder guardar.</span>}
          </div>
          <AttendanceProtocolConfig value={shift} onChange={setShift} />
          <AttendanceGracePolicyConfig value={shift} globalPolicy={companyPolicy} onChange={setShift} />
          <AttendanceTimeBankConfig value={shift} onChange={setShift} />
          <AttendanceShiftDays value={shift} onChange={setShift} />
          <Button type="submit" className="at-save w-full" disabled={busy || !shift.days.some(day => day.enabled)}>{busy ? 'Guardando…' : editingShift ? 'Guardar cambios' : 'Guardar turno'}</Button>
        </form>
        <AttendanceCoverage shifts={activeShifts} />
      </TabsContent>

      <TabsContent value="team">
        <section aria-label="Usar mi cuenta como terminal" className="border border-border rounded-lg p-4 mb-7 max-w-md">
          <h2 className="text-lg font-bold">Usar mi cuenta como terminal</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-3">Si no tienes otra persona que cheque, tú mismo puedes leer las QaRd de asistencia con este teléfono. No necesitas invitación.</p>
          <Button asChild><a href={`/terminal-asistencia?attendance_company=${state.company}`}><ScanLine className="mr-2 h-4 w-4" />Abrir lector</a></Button>
        </section>
        <h2 className="text-xl font-bold mb-4">Invitar a mi equipo</h2>
        <AttendanceReaderInvites company={state.company} onMembers={setReaderMemberIds} onChanged={state.refresh} />
        <form className="space-y-4 max-w-md mb-7" onSubmit={event => { event.preventDefault(); void run('invite', { phone, role: inviteRole }).then(result => { if (result) setPhone(''); }); }}>
          <PhoneInput value={phone} onChange={setPhone} required />
          <Label htmlFor="invite-role">Acceso</Label>
          <select id="invite-role" className={selectClass} value={inviteRole} onChange={event => setInviteRole(event.target.value)}>{(['executive_terminal', 'supervisor', 'guard_terminal'] as AttendanceRole[]).filter(role => canInvite(snapshot.role, role)).map(role => <option key={role} value={role}>Nivel {attendanceLevel(role)} · {roleLabel(role)}</option>)}</select>
          <Button disabled={busy || !phone} type="submit"><Plus className="mr-2 h-4 w-4" />Invitar</Button>
        </form>
        {(['executive_terminal', 'supervisor', 'guard_terminal'] as AttendanceRole[]).map(role => {
          const members = snapshot.members?.filter(member => member.role === role && !readerMemberIds.includes(member.id)) ?? [];
          return members.length > 0 && <section key={role} className="border-b border-border py-5">
            <h3 className="font-semibold mb-4">Nivel {attendanceLevel(role)} · {roleLabel(role)}</h3>
            <div className="attendance-cards">{members.map(member => <AttendanceCard key={member.id} companyName={snapshot.name} companyAddress={snapshot.company_data?.address ?? snapshot.company_address ?? ''} name={member.name ?? roleLabel(member.role)} index={attendanceLevel(member.role)} label={roleLabel(member.role)} status={member.status} enabled={member.status === 'active' && member.enabled !== false} busy={busy} qrValue={member.role === 'guard_terminal' ? 'https://todocerca.mx/terminal-asistencia' : 'https://todocerca.mx/asistencia'} onToggle={member.can_manage ? () => void run('set_member_enabled', { id: member.id, enabled: member.enabled === false }) : undefined} actions={member.status !== 'revoked' && (member.can_manage || (member.role === 'guard_terminal' && canGeofence)) ? <>{member.role === 'guard_terminal' && canGeofence && (() => { const g = geofences.find(item => item.member_id === member.id); return <Button variant="ghost" size="icon" title={g?.latitude != null ? `Geocerca: ${geofenceKindLabel(g.kind)} · ${g.radius_m} m` : 'Poner geocerca'} aria-label={`Geocerca de ${member.name ?? 'terminal'}`} disabled={busy} onClick={() => setGeoTerminal({ id: member.id, name: member.name ?? 'Terminal' })}><MapPin className={`h-4 w-4 ${g?.latitude != null ? 'text-primary' : ''}`} /></Button>; })()}{member.can_manage && <Button variant="ghost" size="icon" title="Revocar acceso" aria-label={`Revocar acceso de ${member.name}`} disabled={busy} onClick={() => { setRevoke({ id: member.id, name: member.name }); setReason(''); }}><ShieldX className="h-4 w-4" /></Button>}</> : undefined} />)}</div>
          </section>;
        })}
        {snapshot.role === 'supervisor' && <AttendanceTimeBankApprovals approvals={snapshot.time_bank_approvals ?? []} busy={busy} onApprove={async entry_id => Boolean(await run('approve_time_bank', { entry_id }))} />}
      </TabsContent>

      {manager && <TabsContent value="presence"><AttendancePresencePanel company={state.company} shifts={shifts} onSaved={state.refresh} /></TabsContent>}

      <TabsContent value="reports">
        <h2 className="text-xl font-bold mb-4">Reporte de asistencia</h2>
        <AttendanceScopeFilter id="reportes" employees={filterEmployees} value={scope} onChange={setScope} />
        <div className="flex flex-wrap gap-4 items-end mb-5">
          <div><Label htmlFor="report-from">Desde</Label><Input id="report-from" type="date" value={from} onChange={event => { setFrom(event.target.value); setReportReady(false); }} /></div>
          <div><Label htmlFor="report-to">Hasta</Label><Input id="report-to" type="date" value={to} onChange={event => { setTo(event.target.value); setReportReady(false); }} /></div>
          <Button disabled={busy} onClick={() => void report()}>Consultar</Button>
          <div><Label htmlFor="report-classification">Clasificación de día</Label><select id="report-classification" className={selectClass} value={classificationFilter} onChange={event => setClassificationFilter(event.target.value)}><option value="">Todas</option>{Array.from(new Set(scopedRows.map(row => row.dayClassification ?? 'Sin clasificar'))).sort().map(label => <option key={label} value={label}>{label}</option>)}</select></div>
        </div>
        <div className="flex flex-wrap gap-3 mb-5">
          <Button className="min-h-16 text-lg" disabled={busy || !reportReady} onClick={() => void file(() => downloadAttendanceExcel(visibleRows))}><FileSpreadsheet className="mr-2" />Exportar a Excel</Button>
          <Button variant="outline" disabled={busy || !reportReady} onClick={() => void file(() => downloadAttendanceCsv(visibleRows))}><Download className="mr-2 h-4 w-4" />CSV</Button>
          {manager && <Button variant="outline" disabled={busy || !reportReady} title="Tu plantilla original con las columnas de TodoCerca al final" onClick={() => void file(() => mirror('xlsx'))}><FileSpreadsheet className="mr-2 h-4 w-4" />Formato Espejo Excel</Button>}
          {manager && <Button variant="outline" disabled={busy || !reportReady} onClick={() => void file(() => mirror('csv'))}><Download className="mr-2 h-4 w-4" />Formato Espejo CSV</Button>}
          {snapshot.role === 'owner' && <Button variant="outline" disabled={busy || !reportReady || scope.mode !== 'global'} title={scope.mode === 'global' ? 'Enviar reporte global' : 'El correo ejecutivo está disponible en vista Global'} onClick={() => void sendExecutiveReport()}>Enviar reporte ejecutivo por correo</Button>}
        </div>
        {reportReady && (!visibleRows.length ? <p className="text-muted-foreground">Sin movimientos de asistencia en este periodo y filtro.</p> : <>
          <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Fecha</th><th>Entrada</th><th>Salida</th><th>Horas trabajadas</th><th>Tipo</th><th>Clasificación de Día</th><th>Retardo (tarde)</th><th>Descanso tarde</th><th>Regreso tarde</th><th>Salida anticipada</th><th>Extra primer tramo</th><th>Extra excedente</th><th>Saldo Acumulado (min)</th></tr></thead><tbody>{visibleRows.map((row, index) => <tr key={`${row.employeeId}-${index}`}><td>{row.name}</td><td>{row.date}</td><td>{row.entry}</td><td>{row.exit}</td><td>{row.hours === null ? (row.entry === 'Sin checada' ? 'Sin jornada' : 'Pendiente') : rowWorked(row)}</td><td>{row.type}</td><td>{row.dayClassification ?? 'Sin clasificar'}</td><td>{row.type === 'Vacaciones' ? '—' : row.late === null ? 'Sin turno' : row.late === 0 ? 'A tiempo' : rowLate(row)}</td><td>{row.breakLateMinutes == null ? 'Sin marca' : row.breakLateMinutes === 0 ? 'A tiempo' : `${row.breakLateMinutes} min`}</td><td>{row.returnLateMinutes == null ? 'Sin marca' : row.returnLateMinutes === 0 ? 'A tiempo' : `${row.returnLateMinutes} min`}</td><td>{row.type === 'Vacaciones' ? '—' : row.earlyExitMinutes == null ? 'Pendiente' : row.earlyExitMinutes === 0 ? 'No' : `${row.earlyExitMinutes} min`}</td><td>{row.overtimeDoubleMinutes == null ? ((row.overtimeMinutes ?? 0) > 0 ? 'Sin desglose' : '—') : `${row.overtimeDoubleMinutes} min${row.overtimeDoubleFactor == null ? '' : ` ×${row.overtimeDoubleFactor}`}`}</td><td>{row.overtimeTripleMinutes == null ? '—' : `${row.overtimeTripleMinutes} min${row.overtimeTripleFactor == null ? '' : ` ×${row.overtimeTripleFactor}`}`}</td><td>{formatTimeBalance(row.timeBalanceMinutes)}</td></tr>)}</tbody></table></div>
          <h3 className="font-bold text-lg mt-7 mb-3">Puntualidad por departamento</h3>
          {Array.from(new Set(visibleRows.map(row => row.department))).map(department => {
            const group = visibleRows.filter(row => row.department === department && row.late !== null);
            return <div key={department} className="flex justify-between border-b border-border py-3"><span>{department || 'Sin departamento'}</span><strong>{group.length ? `${Math.round(group.filter(row => row.late === 0).length / group.length * 100)}%` : 'Sin turno'}</strong></div>;
          })}
          <div className="mt-5 space-y-2">
            <div>Jornadas con horas extra: <strong>{visibleRows.filter(row => row.type === 'Extra').length}</strong> · Horas extra calculadas: <strong>{formatDuration(visibleRows.reduce((total, row) => total + (row.overtimeMinutes ?? 0), 0)*60)}</strong></div>
            <div>Primer tramo: <strong>{formatDuration(firstTierMinutes * 60)}</strong> · Excedente: <strong>{formatDuration(excessMinutes * 60)}</strong></div>
            {legacyOvertime > 0 && <p className="text-sm text-muted-foreground">{legacyOvertime} jornadas anteriores no tienen desglose guardado; no se inventó ninguno.</p>}
            {excessMinutes > 0 && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">Aviso de excedente: hay {formatDuration(excessMinutes * 60)} por encima del primer tramo configurado. Revisa autorización y nómina; no es un cargo ni descuento automático.</p>}
            <p className="text-sm text-muted-foreground">Referencia general: los artículos 67 y 68 de la Ley Federal del Trabajo disponen hasta 9 horas extra semanales al doble y el excedente al triple. Aquí se muestra la regla propia guardada por la empresa.</p>
          </div>
        </>)}
        <h3 className="font-bold text-lg mt-7 mb-3">Ausentismo · Sin entrada en turno completado</h3>
        {reportReady && (visibleMissing.length ? <div className="attendance-table"><table><thead><tr><th>Empleado</th><th>Fecha</th></tr></thead><tbody>{visibleMissing.map(item => <tr key={`${item.employeeId}-${item.date}`}><td>{item.name}</td><td>{item.date}</td></tr>)}</tbody></table></div> : <p className="text-muted-foreground">Sin faltas detectadas en días programados.</p>)}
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
          <div><Label htmlFor="employee-hire-date">Fecha real de ingreso</Label><Input id="employee-hire-date" type="date" max={getHermosilloToday()} value={employee.hire_date} onChange={event => setEmployee({ ...employee, hire_date: event.target.value })} /><p className="text-xs text-muted-foreground">No se deduce de la fecha en que creaste el gafete.</p></div>
          <div><Label htmlFor="employee-shift">Turno</Label><select id="employee-shift" className={selectClass} value={employee.shift_id} onChange={event => setEmployee({ ...employee, shift_id: event.target.value })}><option value="">Sin turno asignado</option>{activeShifts.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}{archivedShifts.filter(item => item.id === employee.shift_id).map(item => <option value={item.id} key={item.id}>{item.name} · Archivado, asigna otro para checar</option>)}</select></div>
          <p className="text-sm text-muted-foreground">Solo asistencia · Saldo 0.00 pesos</p>
          {employeeSaveError && <p role="alert" className="text-sm text-destructive border border-destructive rounded-md p-3">{employeeSaveError}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{!editing && <Plus className="h-4 w-4 mr-2" />}{editing ? 'Guardar cambios' : 'Activar QaRd'}</Button>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={importOpen} onOpenChange={setImportOpen}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Importar empleados</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Sube tu propia plantilla de Recursos Humanos, con tus columnas y en tu orden. Solo necesitamos encontrar Nombre, RFC, Puesto y Departamento; Turno es opcional. Al descargar el Formato Espejo te regresamos tu misma plantilla con los datos de asistencia al final.</p>
          <div><Label htmlFor="employee-import-file">Archivo Excel .xlsx o CSV</Label><Input id="employee-import-file" type="file" accept=".xlsx,.csv" disabled={busy || importReading} onChange={event => void selectImport(event.target.files?.[0])} /></div>
          {importReading && <p role="status" className="text-sm text-muted-foreground">Leyendo archivo…</p>}
          {importName && !importReading && <p className="text-sm">{importName} · {importRows.length} empleados listos</p>}
          {importTemplate && !importReading && <div className="border border-border rounded-md p-3 space-y-2"><p className="text-sm font-semibold">Tus columnas → TodoCerca</p>{(Object.keys(MIRROR_FIELD_LABELS) as MirrorField[]).map(field => <div key={field} className="grid grid-cols-2 gap-2 items-center"><Label htmlFor={`map-${field}`}>{MIRROR_FIELD_LABELS[field]}{MIRROR_REQUIRED.includes(field) ? ' *' : ''}</Label><select id={`map-${field}`} className={selectClass} value={importTemplate.mapping[field] ?? ''} onChange={event => remapImport(field, event.target.value)}><option value="">{MIRROR_REQUIRED.includes(field) ? 'Elige una columna' : 'No usar'}</option>{importTemplate.headers.map((header, index) => <option key={`${index}-${header}`} value={index}>{header}</option>)}</select></div>)}<p className="text-xs text-muted-foreground">Se guardarán tus {importTemplate.headers.length} columnas en el mismo orden.</p></div>}
          {importErrors.length > 0 && <div role="alert" className="text-sm text-destructive border border-destructive rounded-md p-3"><p className="font-semibold mb-2">Corrige el archivo. No se guardó ningún empleado.</p>{importErrors.slice(0, 8).map((error, index) => <p key={`${index}-${error}`}>{error}</p>)}{importErrors.length > 8 && <p>Y {importErrors.length - 8} errores más.</p>}</div>}
          {importRows.length > 0 && <div className="attendance-table border border-border rounded-md"><table><thead><tr><th>Fila</th><th>Nombre completo</th><th>RFC</th><th>Puesto</th><th>Departamento</th></tr></thead><tbody>{importRows.slice(0, 10).map((row, index) => <tr key={`${row.rfc}-${index}`}><td>{index + 2}</td><td>{row.name}</td><td>{row.rfc}</td><td>{row.position}</td><td>{row.department || 'Sin departamento'}</td></tr>)}</tbody></table></div>}
          {importRows.length > 10 && <p className="text-xs text-muted-foreground">Vista previa de 10 filas; se importarán las {importRows.length}.</p>}
          {importSaveError && <p role="alert" className="text-sm text-destructive border border-destructive rounded-md p-3">{importSaveError}</p>}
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
  useCorporateBackground(embedded ? null : '/asistencia');
  const state = useAttendance();
  const [busy, setBusy] = useState(false);
  const pendingReset = state.companies.some(company => company.status === 'reset');
  useEffect(() => { if (!pendingReset && state.snapshot?.role === 'guard_terminal') window.location.replace('/terminal-asistencia'); }, [state.snapshot?.role, pendingReset]);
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
      <div className="flex-1 at-head-text"><h1>Reloj checador digital</h1><p className="text-muted-foreground text-sm">{state.snapshot?.name ?? 'TodoCerca'}</p></div>
      {!embedded && <NotificationBell />}
      {!embedded && <Button variant="outline" size="icon" asChild title="Volver a Inicio"><a href="/" aria-label="Volver a Inicio"><ChevronLeft /></a></Button>}
    </header>
    {!state.user ? <><p className="mb-5">Inicia sesión para consultar tus empresas e invitaciones.</p><Button asChild><a href="/auth?redirect=/asistencia">Iniciar sesión</a></Button></> : <>
      {state.error && <p role="alert" className="text-destructive border border-destructive rounded-md p-3 mb-5">{state.error}</p>}
      {state.companies.filter(company => company.status === 'pending').map(company => <section key={company.id} className="border-b border-border py-5 mb-4"><h2 className="font-bold">{company.name} · Invitación {roleLabel(company.role)}</h2><Button disabled={busy} className="mt-3" onClick={() => { setBusy(true); void attendanceCommand(company.id, 'accept_invite').then(() => state.directory()).then(() => state.setCompany(company.id)).catch(error => state.setError(error.message)).finally(() => setBusy(false)); }}>Aceptar invitación</Button></section>)}
      {!pendingReset && state.companies.filter(company => company.status === 'active').length > 1 && <select aria-label="Empresa" className={`${selectClass} mx-auto block max-w-xl mb-5 text-center [text-align-last:center]`} value={state.company} onChange={event => state.setCompany(event.target.value)}>{state.companies.filter(company => company.status === 'active').map(company => <option key={company.id} value={company.id}>{company.name} · {roleLabel(company.role)}</option>)}</select>}
      {pendingReset ? <section><h2 className="text-xl font-bold mb-2"><Building2 className="inline mr-2" />Registra tu empresa de nuevo</h2><p className="mb-4 text-muted-foreground">El borrado global terminó. Tus cuentas eje y espacios pagados siguen guardados.</p><AttendanceCompanyForm busy={busy} submitLabel="Crear mi empresa" onSubmit={create} onError={state.setError} /></section> : state.snapshot && state.snapshot.role !== 'guard_terminal' ? <AttendanceManagement key={state.company} state={state} /> : !state.company ? <section><h2 className="text-xl font-bold mb-4"><Building2 className="inline mr-2" />Mi empresa</h2><AttendanceCompanyForm busy={busy} submitLabel="Crear mi empresa" onSubmit={create} onError={state.setError} /></section> : <p role="status">Consultando empresa…</p>}
    </>}
  </main>;
}
