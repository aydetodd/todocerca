import { Label } from '@/components/ui/label';
import { GLOBAL_ATTENDANCE_SCOPE, type AttendanceEmployee, type AttendanceScope } from '@/lib/attendance';

const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-base';

export default function AttendanceScopeFilter({ id, employees, value, onChange }: {
  id: string;
  employees: AttendanceEmployee[];
  value: AttendanceScope;
  onChange: (scope: AttendanceScope) => void;
}) {
  const departments = Array.from(new Set(employees.map(employee => employee.department.trim() || 'Sin departamento')))
    .sort((a, b) => a.localeCompare(b, 'es-MX'));
  const sortedEmployees = employees.slice().sort((a, b) => a.name.localeCompare(b.name, 'es-MX'));

  return <div className="grid gap-3 sm:grid-cols-2 mb-5" aria-label="Filtro de asistencia">
    <div>
      <Label htmlFor={`${id}-scope`}>Vista</Label>
      <select id={`${id}-scope`} className={selectClass} value={value.mode} onChange={event => {
        const mode = event.target.value as AttendanceScope['mode'];
        onChange({ ...GLOBAL_ATTENDANCE_SCOPE, mode });
      }}>
        <option value="global">Global · Toda la empresa</option>
        <option value="department">Por departamento</option>
        <option value="employee">Por empleado</option>
      </select>
    </div>
    {value.mode === 'department' && <div>
      <Label htmlFor={`${id}-department`}>Departamento</Label>
      <select id={`${id}-department`} className={selectClass} value={value.department} onChange={event => onChange({ ...value, department: event.target.value })}>
        <option value="">Selecciona un departamento</option>
        {departments.map(department => <option key={department} value={department}>{department}</option>)}
      </select>
    </div>}
    {value.mode === 'employee' && <div>
      <Label htmlFor={`${id}-employee`}>Empleado</Label>
      <select id={`${id}-employee`} className={selectClass} value={value.employeeId} onChange={event => onChange({ ...value, employeeId: event.target.value })}>
        <option value="">Selecciona un empleado</option>
        {sortedEmployees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} · {employee.department || 'Sin departamento'}</option>)}
      </select>
    </div>}
  </div>;
}
