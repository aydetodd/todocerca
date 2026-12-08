import { z } from 'zod';
export const ATTENDANCE_CAPACITY = 89;
export const ATTENDANCE_MAX_AXES = 1000;
export const ATTENDANCE_ACTIVATION_MXN = 0;
export const ATTENDANCE_BALANCE_MXN = 0;
export const companySchema = z.object({
 name: z.string().trim().min(1,'Escribe Nombre o Razón Social').max(120),
 holder_name: z.string().trim().min(1,'Escribe el Nombre del titular de la Cuenta 00').max(120),
 rfc: z.string().trim().toUpperCase().min(12,'Escribe el RFC').max(13),
 address: z.string().trim().min(1,'Escribe la Dirección').max(500),
}).strict();
export type AttendanceCompanyData = z.infer<typeof companySchema>;
export type AttendanceRole = 'owner' | 'executive_terminal' | 'supervisor' | 'guard_terminal';
export type AttendanceAction = 'entry' | 'break' | 'return' | 'exit' | 'extra_exit' | 'remote';
export type EventAction = AttendanceAction | 'remote_start' | 'remote_end';
export const actions: { id: AttendanceAction; label: string }[] = [{ id:'entry',label:'Entrada' },{ id:'break',label:'Descanso' },{ id:'return',label:'Regreso' },{ id:'exit',label:'Salida' },{ id:'extra_exit',label:'Salida extra' },{ id:'remote',label:'Remoto' }];
export const actionLabel = (value: string) => value === 'remote_start' ? 'Inicio remoto' : value === 'remote_end' ? 'Fin remoto' : actions.find(a=>a.id===value)?.label ?? value;
export const employeeSchema = z.object({
 name:z.string().trim().min(1,'Escribe el nombre completo').max(120),
 rfc:z.string().trim().toUpperCase().regex(/^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/,'Ingresa un RFC válido de 12 o 13 caracteres'),
 position:z.string().trim().min(1,'Escribe el puesto').max(120),
 department:z.string().trim().max(100),
 shift_id:z.string(),
 personal_number:z.literal('', 'Usa un gafete de asistencia, no una tarjeta financiera'),
});
export const axesRequired = (employees: number) => { if(!Number.isInteger(employees)||employees<1||employees>89000) throw new Error('Capacidad entre 1 y 89,000 empleados'); return Math.ceil(employees/ATTENDANCE_CAPACITY); };
export const attendanceSuffixAllowed = (suffix: number) => Number.isInteger(suffix) && suffix>=11 && suffix<=99;
export const canInvite = (role: AttendanceRole, invited: AttendanceRole) => invited!=='owner' && (role==='owner' || (role==='executive_terminal'&&['supervisor','guard_terminal'].includes(invited)) || (role==='supervisor'&&invited==='guard_terminal'));
export const attendanceLevel = (role: AttendanceRole) => role==='owner'?1:role==='executive_terminal'?2:role==='supervisor'?3:4;
export const needsAttendanceAxis = (capacity:number, available:number, requested:number) => available===0 || requested>capacity;
export const issuanceCost = (_paid: boolean, _external: boolean) => ATTENDANCE_ACTIVATION_MXN;
export type AttendanceEmployee = {id:string;name:string;rfc?:string|null;position:string;department:string;shift_id:string|null;status:'active'|'pending_activation';created_at:string;enabled?:boolean;card_number?:string;sub_index?:number|null};
export type AttendanceShift = {id:string;name:string;start_time:string;end_time:string;break_start:string|null;break_end:string|null;automatic_break:boolean;working_days?:number[]};
export type AttendanceEvent = {id:string;employee_id:string;action:EventAction;occurred_at:string;latitude:number|null;longitude:number|null;lot:string|null;remote_active?:boolean;employee_snapshot?:{name:string;position:string;department:string;shift:AttendanceShift|null}};
export type AttendanceSlot = {id:string;position:number;sub_index?:number;card_number?:string;axis_ordinal?:number;enabled?:boolean;paid:boolean;employee_id:string|null;name:string|null;status:string|null};
export type AttendanceSnapshot = {role:AttendanceRole;name:string;now:string;company_address?:string|null;company_data?:{name:string;holder_name:string|null;rfc:string|null;address:string|null};capacity?:number;available_slots?:number;slots?:AttendanceSlot[];employees?:AttendanceEmployee[];shifts?:AttendanceShift[];events?:AttendanceEvent[];last_events?:AttendanceEvent[];members?:{id:string;name:string;role:AttendanceRole;status:string;enabled?:boolean;can_manage?:boolean}[];axes?:{ordinal:number;number:string}[];lots?:{id:string;name:string;code:string}[]};
export const attendanceTime = (at:string) => new Intl.DateTimeFormat('es-MX',{timeZone:'America/Hermosillo',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date(at));
export const attendanceDay = (at:string) => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Hermosillo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
const minutesOf = (time:string) => Number(time.slice(0,2))*60+Number(time.slice(3,5));
export function effectiveStatus(last:AttendanceEvent|undefined, shift:AttendanceShift|undefined, now:string) {
 if(!last || ['exit','extra_exit','remote_end'].includes(last.action)) return 'outside';
 if(last.action==='break') return 'break';
 if(last.action==='remote_start' || last.remote_active) return 'remote';
 if(shift?.automatic_break && shift.break_start && shift.break_end) {
  const local=new Date(Date.parse(now)-7*3600000); const m=local.getUTCHours()*60+local.getUTCMinutes(); const a=minutesOf(shift.break_start); const b=minutesOf(shift.break_end);
  const inBreak=a<b ? m>=a&&m<b : m>=a||m<b;
  let start=Date.parse(`${attendanceDay(now)}T00:00:00-07:00`)+a*60000;
  if(a>b&&m<b)start-=86400000;
  const end=start+(b>a?b-a:1440-a+b)*60000;
  const explicitWork=['entry','return'].includes(last.action)&&Date.parse(last.occurred_at)>=start&&Date.parse(last.occurred_at)<end;
  if(inBreak && !explicitWork) return 'automatic_break';
 }
 return 'in_shift';
}
export function lateMinutes(realAt:string,shift:AttendanceShift|undefined) {
 if(!shift) return null;
 const local=new Date(Date.parse(realAt)-7*3600000); const actual=local.getUTCHours()*60+local.getUTCMinutes(); let delta=actual-minutesOf(shift.start_time);
 if(delta < -720) delta+=1440; if(delta>720) delta-=1440;
 return delta>15 ? delta : 0;
}
export type PayrollRow={employeeId:string;name:string;department:string;date:string;entry:string;exit:string;hours:number|null;workSeconds?:number|null;type:string;late:number|null;overtimeMinutes?:number|null};
export type AttendanceScope={mode:'global'|'department'|'employee';department:string;employeeId:string};
export const GLOBAL_ATTENDANCE_SCOPE:AttendanceScope={mode:'global',department:'',employeeId:''};
const attendanceDepartment=(value:string|null|undefined)=>value?.trim()||'Sin departamento';
export function employeeMatchesScope(employee:AttendanceEmployee,scope:AttendanceScope){
 if(scope.mode==='employee')return Boolean(scope.employeeId)&&employee.id===scope.employeeId;
 if(scope.mode==='department')return Boolean(scope.department)&&attendanceDepartment(employee.department)===scope.department;
 return true;
}
export function eventMatchesScope(event:AttendanceEvent,employees:AttendanceEmployee[],scope:AttendanceScope){
 if(scope.mode==='employee')return Boolean(scope.employeeId)&&event.employee_id===scope.employeeId;
 if(scope.mode==='department'){
  const employee=employees.find(item=>item.id===event.employee_id);
  return Boolean(scope.department)&&attendanceDepartment(event.employee_snapshot?.department??employee?.department)===scope.department;
 }
 return true;
}
export function filterPayrollRows(rows:PayrollRow[],scope:AttendanceScope){
 if(scope.mode==='employee')return rows.filter(row=>Boolean(scope.employeeId)&&row.employeeId===scope.employeeId);
 if(scope.mode==='department')return rows.filter(row=>Boolean(scope.department)&&attendanceDepartment(row.department)===scope.department);
 return rows;
}
export function attendanceShiftDay(at:string,shift:AttendanceShift|undefined){
 const date=attendanceDay(at);if(!shift)return date;const local=new Date(Date.parse(at)-7*3600000);const m=local.getUTCHours()*60+local.getUTCMinutes();
 return minutesOf(shift.end_time)<=minutesOf(shift.start_time)&&m<minutesOf(shift.end_time)?attendanceDay(new Date(Date.parse(at)-86400000).toISOString()):date;
}
export function overtimeMinutes(entry:string,exit:string,shift:AttendanceShift|undefined){
 if(!shift)return null;
 const day=attendanceDay(entry);let expected=Date.parse(`${day}T${shift.end_time}-07:00`);
 if(minutesOf(shift.end_time)<=minutesOf(shift.start_time))expected+=86400000;
 const difference=Math.floor((Date.parse(exit)-expected)/60000);return difference>15?difference:0;
}
function automaticBreakMs(start:number,end:number,shift:AttendanceShift|undefined){
 if(!shift?.automatic_break||!shift.break_start||!shift.break_end)return 0;
 let total=0;let day=Date.parse(`${attendanceDay(new Date(start).toISOString())}T00:00:00-07:00`)-86400000;
 while(day<end){const a=day+minutesOf(shift.break_start)*60000;let b=day+minutesOf(shift.break_end)*60000;if(b<=a)b+=86400000;
  // Entry/return during the scheduled break is an explicit work override for that window.
  if(!(start>=a&&start<b))total+=Math.max(0,Math.min(end,b)-Math.max(start,a));day+=86400000;
 }
 return total;
}
export function missingAttendance(employees:AttendanceEmployee[],events:AttendanceEvent[],shifts:AttendanceShift[],from:string,to:string,now:string){
 const missing:{employeeId:string;name:string;date:string}[]=[];let day=Date.parse(`${from}T00:00:00-07:00`);const end=Date.parse(`${to}T00:00:00-07:00`);
 for(;day<=end;day+=86400000){const date=attendanceDay(new Date(day).toISOString());const weekday=new Date(day-7*3600000).getUTCDay();
  for(const employee of employees){const shift=shifts.find(s=>s.id===employee.shift_id);if(employee.status!=='active'||!shift?.working_days?.includes(weekday)||Date.parse(employee.created_at)>day+minutesOf(shift.start_time)*60000)continue;
   const shiftEnd=day+minutesOf(shift.end_time)*60000+(minutesOf(shift.end_time)<=minutesOf(shift.start_time)?86400000:0);if(Date.parse(now)<shiftEnd)continue;
   if(!events.some(e=>e.employee_id===employee.id&&['entry','remote_start'].includes(e.action)&&attendanceShiftDay(e.occurred_at,shift)===date))missing.push({employeeId:employee.id,name:employee.name,date});
  }
 }
 return missing;
}
export function payrollRows(employees:AttendanceEmployee[],events:AttendanceEvent[],shifts:AttendanceShift[]):PayrollRow[] {
 const rows:PayrollRow[]=[];
 for(const employee of employees){let started:AttendanceEvent|undefined;let workingAt:number|undefined;let workMs=0;let shift=shifts.find(s=>s.id===employee.shift_id);
  const finishWork=(end:number)=>{if(workingAt!==undefined){workMs+=Math.max(0,end-workingAt)-(started?.action==='remote_start'?0:automaticBreakMs(workingAt,end,shift));workingAt=undefined;}};
  for(const event of events.filter(e=>e.employee_id===employee.id).sort((a,b)=>Date.parse(a.occurred_at)-Date.parse(b.occurred_at))){
   const at=Date.parse(event.occurred_at);
   if(['entry','remote_start'].includes(event.action)){if(!started){started=event;shift=event.employee_snapshot?event.employee_snapshot.shift??undefined:shifts.find(s=>s.id===employee.shift_id);workMs=0;workingAt=at;}else if(event.action==='entry'){finishWork(at);workingAt=at;}}
   else if(event.action==='break'&&started)finishWork(at);
   else if(event.action==='return'&&started){finishWork(at);workingAt=at;}
   else if(['exit','extra_exit','remote_end'].includes(event.action)&&started){finishWork(at);const extra=started.action==='remote_start'?0:overtimeMinutes(started.occurred_at,event.occurred_at,shift);
    rows.push({employeeId:employee.id,name:started.employee_snapshot?.name??employee.name,department:started.employee_snapshot?.department??employee.department,date:attendanceDay(started.occurred_at),entry:attendanceTime(started.occurred_at),exit:attendanceTime(event.occurred_at),hours:Math.round(Math.max(0,workMs)/36000)/100,workSeconds:Math.floor(Math.max(0,workMs)/1000),type:started.action==='remote_start'?'Remoto':event.action==='extra_exit'||(extra??0)>0?'Extra':'Normal',late:lateMinutes(started.occurred_at,shift),overtimeMinutes:extra});started=undefined;workingAt=undefined;workMs=0;
   }
  }
  if(started)rows.push({employeeId:employee.id,name:started.employee_snapshot?.name??employee.name,department:started.employee_snapshot?.department??employee.department,date:attendanceDay(started.occurred_at),entry:attendanceTime(started.occurred_at),exit:'Pendiente',hours:null,type:started.action==='remote_start'?'Remoto':'Normal',late:lateMinutes(started.occurred_at,shift),overtimeMinutes:null});
 }
 return rows;
}
/** Segundos → "HH:MM:SS" (ej. 180 → 00:03:00). */
export function formatDuration(seconds:number|null|undefined){if(seconds==null)return '';const t=Math.max(0,Math.floor(seconds));return [Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');}
export const rowWorked=(r:PayrollRow)=>r.hours===null?'':formatDuration(r.workSeconds??Math.round(r.hours*3600));
export const rowLate=(r:PayrollRow)=>r.late===null?'':formatDuration(r.late*60);
export function csvCell(value:unknown){const s=String(value??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export function attendanceCsv(rows:PayrollRow[]){return '\uFEFF'+[['ID Empleado','Nombre','Departamento','Fecha','Hora Entrada','Hora Salida','Horas trabajadas (HH:MM:SS)','Tipo de Registro','Retardo (HH:MM:SS)','Tiempo posterior al turno (min)'],...rows.map(r=>[r.employeeId,r.name,r.department,r.date,r.entry,r.exit,rowWorked(r),r.type,rowLate(r),r.overtimeMinutes??''])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
