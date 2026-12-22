import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Printer, ShieldX, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { employeeSchema, type AttendanceEmployee, type AttendanceShift, type AttendanceSlot } from '@/lib/attendance';
import AttendanceCard from './AttendanceCard';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { attendanceEmployeesInRange } from '@/lib/attendancePrint';
import { getHermosilloToday } from '@/lib/utils';
import { formatTimeBalance, type TimeBankBalance } from '@/lib/attendanceTimeBank';

const blank = { name: '', rfc: '', department: '', position: '', shift_id: '', personal_number: '', hire_date: '' };
type Draft = typeof blank;
type ArchivedEmployee = { id: string; name: string; rfc: string | null; department: string; position: string };

export default function AttendanceEmployeesPanel({ company, companyName, companyAddress, employees, slots, shifts, available, busy, page, search, refresh, balances = [], onPage, onSearch, onError, onCreate, onImport, onEdit, onDeactivate, onToggle, onPrint }: {
  company: string; companyName: string; companyAddress: string; employees: AttendanceEmployee[]; slots: AttendanceSlot[]; shifts: AttendanceShift[]; available: number; busy: boolean; page: number; search: string; refresh: string;
  balances?: TimeBankBalance[];
  onPage: (page: number) => void; onSearch: (search: string) => void; onError: (message: string) => void; onCreate: (draft: Draft) => Promise<boolean>; onImport: () => void; onEdit: (employee: AttendanceEmployee) => void; onDeactivate: (employee: AttendanceEmployee) => void; onToggle: (employee: AttendanceEmployee) => void; onPrint: (employees: AttendanceEmployee[]) => void;
}) {
  const [view, setView] = useState('active');
  const [draft, setDraft] = useState(blank);
  const [saveError, setSaveError] = useState('');
  const [archived, setArchived] = useState<ArchivedEmployee[]>([]);
  const [archivedCount, setArchivedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [printFrom, setPrintFrom] = useState('11');
  const [printTo, setPrintTo] = useState('14');
  const [printError, setPrintError] = useState('');
  const printable = useMemo(() => employees.filter(employee => employee.status === 'active' && employee.sub_index != null), [employees]);
  const printSelection = useMemo(() => {
    try { return attendanceEmployeesInRange(printable, printFrom, printTo); }
    catch { return []; }
  }, [printable, printFrom, printTo]);
  const openPrint = (employee?: AttendanceEmployee) => {
    const suffixes = printable.map(item => item.sub_index as number);
    if (!suffixes.length) return;
    setPrintFrom(String(employee?.sub_index ?? Math.min(...suffixes)));
    setPrintTo(String(employee?.sub_index ?? Math.max(...suffixes)));
    setPrintError('');
    setPrintOpen(true);
  };
  const confirmPrint = () => {
    try {
      const selected = attendanceEmployeesInRange(printable, printFrom, printTo);
      if (!selected.length) { setPrintError('No hay empleados activos en ese rango.'); return; }
      onPrint(selected);
      setPrintOpen(false);
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : 'Revisa el rango.');
    }
  };
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    let query = supabase.from('attendance_employees').select('id,name,rfc,department,position', { count: 'exact' }).eq('company_id', company).eq('status', 'inactive').order('name').order('id');
    if (view === 'archived' && search.trim()) query = query.ilike('name', `%${search.trim()}%`);
    void query.range(view === 'archived' ? (page - 1) * 89 : 0, view === 'archived' ? page * 89 - 1 : 0).then(({ data, count, error }) => {
      if (cancelled) return;
      setLoading(false);
      if (error) { setArchived([]); onError('No se pudieron leer los empleados archivados.'); return; }
      setArchivedCount(count ?? 0);
      setArchived(data ?? []);
    });
    return () => { cancelled = true; };
  }, [company, view, page, search, refresh, onError]);
  const active = employees.filter(employee => employee.status === 'active' && employee.enabled !== false);
  const off = employees.filter(employee => employee.status !== 'active' || employee.enabled === false);
  const matching = (view === 'active' ? active : off).filter(employee => `${employee.name} ${employee.rfc ?? ''} ${employee.department} ${employee.position}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const displayed = matching.slice((page - 1) * 89, page * 89);
  const submit = async () => {
    setSaveError('');
    if (available <= 0) {
      const message = 'No quedan espacios disponibles. Compra más espacios o solicítalos al dueño de la empresa. No se guardó el empleado.';
      setSaveError(message);
      onError(message);
      return;
    }
    const parsed = employeeSchema.safeParse(draft);
    if (!parsed.success) { onError(parsed.error.issues[0]?.message ?? 'Completa los datos.'); return; }
    if (await onCreate({ ...parsed.data, hire_date: parsed.data.hire_date ?? '' })) { setDraft(blank); setView('active'); onPage(1); onSearch(''); }
  };
  return <section aria-label="QaRd de empleados" className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 className="text-xl font-bold">QaRd de empleados</h2><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || !printable.length} onClick={() => openPrint()}><Printer className="mr-2 h-4 w-4" />Imprimir por rango</Button><Button variant="outline" disabled={busy} onClick={onImport}><Upload className="mr-2 h-4 w-4" />Importar Excel / CSV</Button></div></div>
    <form className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5" onSubmit={event => { event.preventDefault(); void submit(); }}>
      {(['name', 'rfc', 'department', 'position'] as const).map(field => <div key={field} className="min-w-0"><Label htmlFor={`new-employee-${field}`}>{({ name: 'Nombre completo', rfc: 'RFC', department: 'Departamento', position: 'Puesto' })[field]}</Label><Input id={`new-employee-${field}`} required disabled={busy} maxLength={field === 'rfc' ? 13 : field === 'department' ? 100 : 120} autoCapitalize={field === 'rfc' ? 'characters' : 'words'} value={draft[field]} onChange={event => setDraft({ ...draft, [field]: field === 'rfc' ? event.target.value.toUpperCase().replace(/\s/g, '') : event.target.value })} /></div>)}
      <div><Label htmlFor="new-employee-hire-date">Fecha real de ingreso</Label><Input id="new-employee-hire-date" type="date" max={getHermosilloToday()} disabled={busy} value={draft.hire_date} onChange={event => setDraft({ ...draft, hire_date: event.target.value })} /><p className="text-xs text-muted-foreground">Necesaria para calcular vacaciones.</p></div>
      <div className="col-span-2 lg:col-span-3 min-w-0"><Label htmlFor="new-employee-shift">Turno</Label><select id="new-employee-shift" className="h-11 w-full rounded-md border border-input bg-background px-3 text-base" disabled={busy} value={draft.shift_id} onChange={event => setDraft({ ...draft, shift_id: event.target.value })}><option value="">Sin turno asignado</option>{shifts.filter(shift => !shift.archived_at).map(shift => <option key={shift.id} value={shift.id}>{shift.name}</option>)}</select></div>
      <Button type="submit" size="icon" className="self-end h-11 w-11" title="Activar QaRd" aria-label="Activar QaRd de empleado" disabled={busy}><Plus /></Button>
      {saveError && <p role="alert" className="col-span-2 lg:col-span-4 text-sm text-destructive border border-destructive rounded-md p-3">{saveError}</p>}
    </form>
    <Tabs value={view} onValueChange={value => { setView(value); onPage(1); }}><TabsList className="grid grid-cols-3 h-auto w-full mb-4"><TabsTrigger className="px-1 py-3 text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground" value="active">Activas ({active.length})</TabsTrigger><TabsTrigger className="px-1 py-3 text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground" value="off">Apagadas ({off.length + available})</TabsTrigger><TabsTrigger className="px-1 py-3 text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground" value="archived">Archivadas ({archivedCount})</TabsTrigger></TabsList></Tabs>
    <Input aria-label="Buscar empleado" placeholder="Buscar empleado" value={search} onChange={event => { onSearch(event.target.value); onPage(1); }} maxLength={120} className="mb-4" />
    {view === 'archived' ? <div className="divide-y divide-border">{loading ? <p role="status">Cargando archivadas…</p> : archived.length ? archived.map(employee => <div key={employee.id} className="py-4 break-words"><p className="font-semibold">{employee.name}</p><p className="text-sm text-muted-foreground">{employee.rfc} · {employee.department} · {employee.position}</p><span className="text-sm text-muted-foreground">Archivada · Sin acceso al checador</span></div>) : <p className="text-muted-foreground py-4">No hay empleados archivados con esta búsqueda.</p>}</div> : <>
      {!displayed.length && <p className="text-muted-foreground mb-4">No hay tarjetas {view === 'active' ? 'activas' : 'apagadas'} con esta búsqueda.</p>}
      <div className="attendance-cards">{displayed.map(employee => {
        const space = slots.find(slot => slot.employee_id === employee.id);
        const balance = balances.find(item => item.employee_id === employee.id);
        return <div key={employee.id}><AttendanceCard number={employee.card_number ?? space?.card_number ?? ''} name={employee.name} index={employee.sub_index ?? space?.sub_index ?? 11} label="Empleado" status={employee.status} enabled={employee.status === 'active' && employee.enabled !== false} busy={busy} companyName={companyName} companyAddress={companyAddress} onToggle={() => onToggle(employee)} onPrint={employee.status === 'active' ? () => openPrint(employee) : undefined} actions={<><Button variant="ghost" size="icon" disabled={busy} title="Editar empleado" aria-label={`Editar a ${employee.name}`} onClick={() => onEdit(employee)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" disabled={busy} title="Dar de baja" aria-label={`Dar de baja a ${employee.name}`} onClick={() => onDeactivate(employee)}><ShieldX className="h-4 w-4" /></Button></>} /><p className="text-sm text-muted-foreground mt-2 break-words">{employee.position} · {employee.department}</p><p className="text-sm mt-2" aria-label={`Saldo de Tiempo de ${employee.name}`}>Saldo de Tiempo: <strong>{formatTimeBalance(balance?.balance_minutes)}</strong>{balance?.policy === 'strict' && <span className="text-muted-foreground"> · Sin neteo</span>}</p>{balance?.pending_approval && <p className="text-sm text-muted-foreground">Neteo pendiente de aprobación</p>}{balance?.expected_exit && balance.policy !== 'strict' && <p className="text-sm text-muted-foreground">Salida esperada: {new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(balance.expected_exit))}</p>}</div>;
      })}</div>
      {view === 'off' && <div className="mt-5 border-t border-border py-4"><h3 className="font-semibold mb-2">Espacios disponibles ({available})</h3><span className="text-sm text-muted-foreground">Sin QaRd emitida</span><Button variant="ghost" size="icon" title="Registrar empleado" aria-label="Completar datos de empleado" disabled={busy || available === 0} onClick={() => document.getElementById('new-employee-name')?.focus()}><Plus className="h-4 w-4" /></Button></div>}
    </>}
    <div className="flex items-center justify-between my-5"><Button variant="outline" size="icon" disabled={view === 'archived' && loading || page === 1} title="Página anterior" aria-label="Página anterior de empleados" onClick={() => onPage(page - 1)}><ChevronLeft /></Button><span className="text-sm">Página {page}</span><Button variant="outline" size="icon" disabled={view === 'archived' ? loading || page * 89 >= archivedCount : page * 89 >= matching.length} title="Página siguiente" aria-label="Página siguiente de empleados" onClick={() => onPage(page + 1)}><ChevronRight /></Button></div>
    <Dialog open={printOpen} onOpenChange={open => { if (!busy) setPrintOpen(open); }}>
      <DialogContent className="at-modal max-w-md">
        <DialogHeader><DialogTitle>Imprimir tarjetas de empleados</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); confirmPrint(); }}>
          <p className="text-sm text-muted-foreground">Escribe de qué terminación a qué terminación quieres imprimir. Por ejemplo, del 11 al 14 salen cuatro empleados. Primero verás el PDF y después lo mandas a imprimir.</p>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="print-from">Desde el número</Label><Input id="print-from" autoFocus inputMode="numeric" autoComplete="off" maxLength={2} value={printFrom} onChange={event => { setPrintFrom(event.target.value.replace(/\D/g, '')); setPrintError(''); }} /></div>
            <div><Label htmlFor="print-to">Hasta el número</Label><Input id="print-to" inputMode="numeric" autoComplete="off" maxLength={2} value={printTo} onChange={event => { setPrintTo(event.target.value.replace(/\D/g, '')); setPrintError(''); }} /></div>
          </div>
          <p className="text-sm" role="status">{printSelection.length ? `${printSelection.length} ${printSelection.length === 1 ? 'tarjeta' : 'tarjetas'} · ${Math.ceil(printSelection.length / 4)} ${printSelection.length <= 4 ? 'hoja' : 'hojas'} · 4 por hoja` : 'No hay tarjetas para este rango.'}</p>
          {printError && <p role="alert" className="text-sm text-destructive">{printError}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setPrintOpen(false)}>Cancelar</Button><Button type="submit" disabled={busy}><Printer className="mr-2 h-4 w-4" />{busy ? 'Preparando…' : 'Ver PDF'}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}