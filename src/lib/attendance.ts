import { z } from 'zod';
import { getHermosilloToday } from './utils';
import { attendanceDelayAfterGrace, attendanceGracePolicy, attendanceWeeklyLimitCap, effectiveAttendanceWeeklyLimit, scheduledMinutes, validateAttendanceGracePolicy, type AttendanceCompanyPolicy, type ShiftProtocol } from './attendanceProtocol';
import { attendanceDayClassification } from './attendanceCalendar';
import { timeBankPolicy, type TimeBankPolicy, type TimeBankBalance, type TimeBankApproval } from './attendanceTimeBank';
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
export type AttendanceAction = 'entry' | 'break' | 'return' | 'exit' | 'rest_start' | 'rest_end';
export type EventAction = AttendanceAction | 'extra_exit' | 'remote' | 'remote_start' | 'remote_end';
export const actions: { id: AttendanceAction; label: string }[] = [{ id:'entry',label:'Entrada' },{ id:'exit',label:'Salida' },{ id:'break',label:'Descanso' },{ id:'return',label:'Regreso' },{ id:'rest_start',label:'Inicio de Reposo' },{ id:'rest_end',label:'Fin de Reposo' }];
export const actionLabel = (value: string) => value === 'extra_exit' ? 'Salida extra' : value === 'remote' ? 'Remoto' : value === 'remote_start' ? 'Inicio remoto' : value === 'remote_end' ? 'Fin remoto' : actions.find(a=>a.id===value)?.label ?? value;
export const employeeSchema = z.object({
 name:z.string().trim().min(1,'Escribe el nombre completo').max(120),
 rfc:z.string().trim().toUpperCase().regex(/^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/,'Ingresa un RFC válido de 12 o 13 caracteres'),
 position:z.string().trim().min(1,'Escribe el puesto').max(120),
 department:z.string().trim().min(1,'Escribe el departamento').max(100),
 shift_id:z.string(),
 hire_date:z.string().optional().refine(value=>!value||(/^\d{4}-\d{2}-\d{2}$/.test(value)&&value>='1900-01-01'&&value<=getHermosilloToday()&&Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value), 'Revisa la fecha real de ingreso; no puede ser futura'),
 personal_number:z.literal('', 'Usa un gafete de asistencia, no una tarjeta financiera'),
});
export const axesRequired = (employees: number) => { if(!Number.isInteger(employees)||employees<1||employees>89000) throw new Error('Capacidad entre 1 y 89,000 empleados'); return Math.ceil(employees/ATTENDANCE_CAPACITY); };
export const attendanceSuffixAllowed = (suffix: number) => Number.isInteger(suffix) && suffix>=11 && suffix<=99;
export const canInvite = (role: AttendanceRole, invited: AttendanceRole) => invited!=='owner' && (role==='owner' || (role==='executive_terminal'&&['supervisor','guard_terminal'].includes(invited)) || (role==='supervisor'&&invited==='guard_terminal'));
export const attendanceLevel = (role: AttendanceRole) => role==='owner'?1:role==='executive_terminal'?2:role==='supervisor'?3:4;
export const needsAttendanceAxis = (capacity:number, available:number, requested:number) => available===0 || requested>capacity;
export const issuanceCost = (_paid: boolean, _external: boolean) => ATTENDANCE_ACTIVATION_MXN;
export type AttendanceEmployee = {id:string;name:string;rfc?:string|null;position:string;department:string;shift_id:string|null;status:'active'|'pending_activation';created_at:string;hire_date?:string|null;vacation_dates?:string[];enabled?:boolean;card_number?:string;sub_index?:number|null};
export type AttendanceDaySchedule = {day:number;start_time:string;end_time:string;break_start:string|null;break_end:string|null;verification_times?:string[]};
export type AttendanceShift = ShiftProtocol & {id:string;name:string;start_time:string;end_time:string;break_start:string|null;break_end:string|null;automatic_break:boolean;working_days?:number[];day_schedules?:AttendanceDaySchedule[];archived_at?:string|null;rest_weekday?:number;bank_policy?:TimeBankPolicy};
export const shiftRemovalOutcome = (hasInformation:boolean):'archived'|'deleted' => hasInformation?'archived':'deleted';
export type AttendanceShiftDayDraft = {day:number;enabled:boolean;start_time:string;end_time:string;break_start:string;break_end:string;verification_times?:string[]};
export type AttendanceShiftDraft = ShiftProtocol & {name:string;automatic_break:boolean;rest_weekday:number;days:AttendanceShiftDayDraft[];bank_policy?:TimeBankPolicy};
export const ATTENDANCE_DAYS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
export const blankShiftDraft = ():AttendanceShiftDraft => ({name:'',automatic_break:false,rest_weekday:0,bank_policy:'strict',use_company_grace_policy:true,...attendanceGracePolicy({}),days:ATTENDANCE_DAYS.map((_,day)=>({day,enabled:false,start_time:'',end_time:'',break_start:'',break_end:''}))});
export function shiftDraftFromShift(shift:AttendanceShift,date?:string):AttendanceShiftDraft{
 const schedules=new Map(shiftScheduleRows(shift).map(schedule=>[schedule.day,schedule]));
 return {name:shift.name,automatic_break:shift.automatic_break,rest_weekday:shift.rest_weekday??0,bank_policy:shift.bank_policy??'strict',use_company_grace_policy:shift.use_company_grace_policy??true,...attendanceGracePolicy(shift),template_hours:shift.template_hours,free_rest:shift.free_rest,weekly_limit_hours:shift.weekly_limit_hours===undefined?undefined:effectiveAttendanceWeeklyLimit(shift.weekly_limit_hours,date),days:ATTENDANCE_DAYS.map((_,day)=>{
  const schedule=schedules.get(day);
  return {day,enabled:Boolean(schedule),start_time:schedule?.start_time.slice(0,5)??'',end_time:schedule?.end_time.slice(0,5)??'',break_start:schedule?.break_start?.slice(0,5)??'',break_end:schedule?.break_end?.slice(0,5)??'',verification_times:schedule?.verification_times??[]};
 })};
}
const timePattern=/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
export function shiftCommandPayload(draft:AttendanceShiftDraft,id?:string,date?:string){
 const name=draft.name.trim();if(!name)throw new Error('Escribe el nombre del turno.');
 const enabled=draft.days.filter(day=>day.enabled).sort((a,b)=>a.day-b.day);if(!enabled.length)throw new Error('Enciende al menos un día de trabajo.');
 for(const day of enabled){
  if(!timePattern.test(day.start_time)||!timePattern.test(day.end_time))throw new Error(`${ATTENDANCE_DAYS[day.day]}: completa entrada y salida.`);
  if(day.start_time===day.end_time&&draft.template_hours!==24)throw new Error(`${ATTENDANCE_DAYS[day.day]}: entrada y salida no pueden ser iguales.`);
  if(Boolean(day.break_start)!==Boolean(day.break_end))throw new Error(`${ATTENDANCE_DAYS[day.day]}: completa inicio y fin del descanso.`);
  if(day.break_start&&(!timePattern.test(day.break_start)||!timePattern.test(day.break_end)||day.break_start===day.break_end))throw new Error(`${ATTENDANCE_DAYS[day.day]}: revisa el descanso.`);
  validateVerificationTimes(day);
  if(draft.template_hours){const duration=scheduledMinutes(day.start_time,day.end_time);if(duration!==draft.template_hours*60)throw new Error(`${ATTENDANCE_DAYS[day.day]}: el horario debe durar ${draft.template_hours} horas.`);if(day.break_start){let offset=scheduledMinutes(day.start_time,day.break_start);if(day.start_time===day.break_start)offset=0;if(offset+scheduledMinutes(day.break_start,day.break_end)>duration)throw new Error(`${ATTENDANCE_DAYS[day.day]}: reposo fuera de la jornada.`);}}
 }
 const weeklyCap=attendanceWeeklyLimitCap(date);const weeklyLimit=draft.weekly_limit_hours??weeklyCap;
 if(draft.template_hours&&(!Number.isFinite(weeklyLimit)||weeklyLimit<=0||weeklyLimit>weeklyCap))throw new Error(`Revisa el máximo de horas efectivas por semana (hasta ${weeklyCap}).`);
 const first=enabled[0];if(!first)throw new Error('Enciende al menos un día de trabajo.');
 if(!Number.isInteger(draft.rest_weekday)||draft.rest_weekday<0||draft.rest_weekday>6)throw new Error('Elige el descanso semanal obligatorio.');
 const grace=validateAttendanceGracePolicy(draft);
 return {name,start_time:first.start_time,end_time:first.end_time,break_start:first.break_start||null,break_end:first.break_end||null,automatic_break:draft.automatic_break,rest_weekday:draft.rest_weekday,bank_policy:timeBankPolicy(draft.bank_policy??'strict'),use_company_grace_policy:draft.use_company_grace_policy??true,...grace,template_hours:draft.template_hours??null,free_rest:draft.template_hours?draft.free_rest??false:null,weekly_limit_hours:weeklyLimit,working_days:enabled.map(day=>day.day),day_schedules:enabled.map(day=>({day:day.day,start_time:day.start_time,end_time:day.end_time,break_start:day.break_start||null,break_end:day.break_end||null,verification_times:day.verification_times??[]})),...(id?{id}:{})};
}
export function validateVerificationTimes(day:Pick<AttendanceDaySchedule,'day'|'start_time'|'end_time'|'verification_times'>){
 const times=day.verification_times??[];
 const start=minutesOf(day.start_time);let end=minutesOf(day.end_time);const overnight=end<=start;if(overnight)end+=1440;
 if(times.length>48||new Set(times).size!==times.length)throw new Error(`${ATTENDANCE_DAYS[day.day]}: no repitas las horas de verificación.`);
 for(const time of times){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error(`${ATTENDANCE_DAYS[day.day]}: completa la hora de verificación.`);let at=minutesOf(time);if(overnight&&at<start)at+=1440;if(at<start||at>=end)throw new Error(`${ATTENDANCE_DAYS[day.day]}: la verificación debe estar dentro del horario de trabajo.`);}
 return times;
}
export function shiftScheduleRows(shift:AttendanceShift):AttendanceDaySchedule[]{
 if(shift.day_schedules?.length)return shift.day_schedules.slice().sort((a,b)=>a.day-b.day);
 return (shift.working_days??[0,1,2,3,4,5,6]).map(day=>({day,start_time:shift.start_time,end_time:shift.end_time,break_start:shift.break_start,break_end:shift.break_end}));
}
export type AttendanceEvent = {id:string;employee_id:string;action:EventAction;occurred_at:string;latitude:number|null;longitude:number|null;lot:string|null;remote_active?:boolean;effective_seconds?:number|null;automatic_overtime_minutes?:number|null;overtime_double_minutes?:number|null;overtime_triple_minutes?:number|null;overtime_double_limit_minutes?:number|null;overtime_double_factor?:number|null;overtime_triple_factor?:number|null;day_type?:string|null;bank_balance_minutes?:number|null;bank_expected_exit?:string|null;bank_policy?:TimeBankPolicy|null;employee_snapshot?:{name:string;position:string;department:string;shift:AttendanceShift|null}};
export type AttendanceSlot = {id:string;position:number;sub_index?:number;card_number?:string;axis_ordinal?:number;enabled?:boolean;paid:boolean;employee_id:string|null;name:string|null;status:string|null};
export type AttendanceSnapshot = {test_mode?:boolean;test_epoch?:number;production_confirmed_at?:string|null;role:AttendanceRole;name:string;now:string;company_address?:string|null;company_policy?:AttendanceCompanyPolicy;company_data?:{name:string;holder_name:string|null;rfc:string|null;address:string|null};capacity?:number;available_slots?:number;slots?:AttendanceSlot[];employees?:AttendanceEmployee[];shifts?:AttendanceShift[];events?:AttendanceEvent[];last_events?:AttendanceEvent[];members?:{id:string;name:string;role:AttendanceRole;status:string;enabled?:boolean;can_manage?:boolean}[];axes?:{ordinal:number;number:string}[];lots?:{id:string;name:string;code:string}[];time_bank?:TimeBankBalance[];time_bank_approvals?:TimeBankApproval[]};
export const attendanceTime = (at:string) => new Intl.DateTimeFormat('es-MX',{timeZone:'America/Hermosillo',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date(at));
export const attendanceDay = (at:string) => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Hermosillo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
const minutesOf = (time:string) => Number(time.slice(0,2))*60+Number(time.slice(3,5));
const hermosilloDateStart=(date:string)=>Date.parse(`${date}T00:00:00-07:00`);
const offsetDate=(date:string,days:number)=>attendanceDay(new Date(hermosilloDateStart(date)+days*86400000).toISOString());
export function attendanceScheduleForDate(shift:AttendanceShift|undefined,date:string):AttendanceDaySchedule|undefined{
 if(!shift)return undefined;
 const weekday=new Date(hermosilloDateStart(date)-7*3600000).getUTCDay();
 if(shift.day_schedules?.length)return shift.day_schedules.find(schedule=>schedule.day===weekday);
 if(shift.working_days&&!shift.working_days.includes(weekday))return undefined;
 return {day:weekday,start_time:shift.start_time,end_time:shift.end_time,break_start:shift.break_start,break_end:shift.break_end};
}
export function effectiveStatus(last:AttendanceEvent|undefined, shift:AttendanceShift|undefined, now:string) {
 if(!last || ['exit','extra_exit','remote_end'].includes(last.action)) return 'outside';
 if(['break','rest_start'].includes(last.action)) return 'break';
 if(last.action==='remote_start' || last.remote_active) return 'remote';
 if(shift?.automatic_break) {
  const date=attendanceDay(now);const nowMs=Date.parse(now);
  for(const offset of [0,-1]){
   const scheduleDate=offsetDate(date,offset);const schedule=attendanceScheduleForDate(shift,scheduleDate);if(!schedule?.break_start||!schedule.break_end)continue;
   const breakDate=offsetDate(scheduleDate,minutesOf(schedule.end_time)<=minutesOf(schedule.start_time)&&minutesOf(schedule.break_start)<minutesOf(schedule.start_time)?1:0);
   const start=hermosilloDateStart(breakDate)+minutesOf(schedule.break_start)*60000;
   let end=hermosilloDateStart(breakDate)+minutesOf(schedule.break_end)*60000;if(end<=start)end+=86400000;
   const explicitWork=['entry','return'].includes(last.action)&&Date.parse(last.occurred_at)>=start&&Date.parse(last.occurred_at)<end;
   if(nowMs>=start&&nowMs<end&&!explicitWork)return 'automatic_break';
  }
 }
 return 'in_shift';
}
export function lateMinutes(realAt:string,shift:AttendanceShift|undefined) {
 if(!shift) return null;
 const date=attendanceDay(realAt);const at=Date.parse(realAt);const deltas:number[]=[];
 for(const offset of [-1,0,1]){const shiftDate=offsetDate(date,offset);const schedule=attendanceScheduleForDate(shift,shiftDate);if(schedule)deltas.push(Math.round((at-(hermosilloDateStart(shiftDate)+minutesOf(schedule.start_time)*60000))/60000));}
 if(!deltas.length)return null;
 const delta=deltas.reduce((closest,value)=>Math.abs(value)<Math.abs(closest)?value:closest);
 return attendanceDelayAfterGrace(delta,attendanceGracePolicy(shift).entry_grace_minutes);
}
export type PayrollRow={employeeId:string;name:string;department:string;date:string;entry:string;exit:string;hours:number|null;workSeconds?:number|null;type:string;late:number|null;overtimeMinutes?:number|null;breakLateMinutes?:number|null;returnLateMinutes?:number|null;earlyExitMinutes?:number|null;overtimeDoubleMinutes?:number|null;overtimeTripleMinutes?:number|null;overtimeDoubleLimitMinutes?:number|null;overtimeDoubleFactor?:number|null;overtimeTripleFactor?:number|null;dayType?:string|null;dayClassification?:string;timeBalanceMinutes?:number|null};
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
 const previousDate=offsetDate(date,-1);const previous=attendanceScheduleForDate(shift,previousDate);
 if(previous&&minutesOf(previous.end_time)<=minutesOf(previous.start_time)&&m<minutesOf(previous.end_time))return previousDate;
 return date;
}
function scheduledShiftEnd(day:string,schedule:AttendanceDaySchedule){
 let expected=hermosilloDateStart(day)+minutesOf(schedule.end_time)*60000;
 if(minutesOf(schedule.end_time)<=minutesOf(schedule.start_time))expected+=86400000;
 return expected;
}
function scheduledMarkTime(day:string,schedule:AttendanceDaySchedule,time:string){
 let minutes=minutesOf(time);if(minutesOf(schedule.end_time)<=minutesOf(schedule.start_time)&&minutes<minutesOf(schedule.start_time))minutes+=1440;
 return hermosilloDateStart(day)+minutes*60000;
}
export function overtimeMinutes(entry:string,exit:string,shift:AttendanceShift|undefined){
 if(!shift)return null;
 const day=attendanceShiftDay(entry,shift);const schedule=attendanceScheduleForDate(shift,day);if(!schedule)return null;
 const difference=Math.floor((Date.parse(exit)-scheduledShiftEnd(day,schedule))/60000);return attendanceDelayAfterGrace(difference,attendanceGracePolicy(shift).exit_grace_minutes);
}
export function earlyExitMinutes(entry:string,exit:string,shift:AttendanceShift|undefined){
 if(!shift)return null;
 const day=attendanceShiftDay(entry,shift);const schedule=attendanceScheduleForDate(shift,day);if(!schedule)return null;
 const difference=Math.floor((scheduledShiftEnd(day,schedule)-Date.parse(exit))/60000);return attendanceDelayAfterGrace(difference,attendanceGracePolicy(shift).exit_grace_minutes);
}
function scheduledMarkLate(at:string,day:string,schedule:AttendanceDaySchedule|undefined,time:string|null,grace:number){
 if(!schedule||!time)return null;const difference=Math.floor((Date.parse(at)-scheduledMarkTime(day,schedule,time))/60000);return attendanceDelayAfterGrace(difference,grace);
}
function automaticBreakMs(start:number,end:number,shift:AttendanceShift|undefined){
 if(shift?.free_rest===false||(!shift?.automatic_break&&shift?.free_rest!==true))return 0;
 let total=0;let day=hermosilloDateStart(attendanceDay(new Date(start).toISOString()))-86400000;
 while(day<end){const schedule=attendanceScheduleForDate(shift,attendanceDay(new Date(day).toISOString()));day+=86400000;if(!schedule?.break_start||!schedule.break_end)continue;
  const scheduleStart=day-86400000;const breakStart=scheduleStart+(minutesOf(schedule.end_time)<=minutesOf(schedule.start_time)&&minutesOf(schedule.break_start)<minutesOf(schedule.start_time)?86400000:0);
  const a=breakStart+minutesOf(schedule.break_start)*60000;let b=breakStart+minutesOf(schedule.break_end)*60000;if(b<=a)b+=86400000;
  // Entry/return during the scheduled break is an explicit work override for that window.
  if(!(start>=a&&start<b))total+=Math.max(0,Math.min(end,b)-Math.max(start,a));
 }
 return total;
}
export function missingAttendance(employees:AttendanceEmployee[],events:AttendanceEvent[],shifts:AttendanceShift[],from:string,to:string,now:string){
 const missing:{employeeId:string;name:string;date:string}[]=[];let day=Date.parse(`${from}T00:00:00-07:00`);const end=Date.parse(`${to}T00:00:00-07:00`);
 for(;day<=end;day+=86400000){const date=attendanceDay(new Date(day).toISOString());const weekday=new Date(day-7*3600000).getUTCDay();
  for(const employee of employees){if(employee.vacation_dates?.includes(date)||employee.hire_date&&date<employee.hire_date)continue;const shift=shifts.find(s=>s.id===employee.shift_id);const schedule=attendanceScheduleForDate(shift,date);if(employee.status!=='active'||!schedule||!shift?.working_days?.includes(weekday)||Date.parse(employee.created_at)>day+minutesOf(schedule.start_time)*60000)continue;
   const shiftEnd=day+minutesOf(schedule.end_time)*60000+(minutesOf(schedule.end_time)<=minutesOf(schedule.start_time)?86400000:0);if(Date.parse(now)<shiftEnd)continue;
   if(!events.some(e=>e.employee_id===employee.id&&['entry','remote_start'].includes(e.action)&&attendanceShiftDay(e.occurred_at,shift)===date))missing.push({employeeId:employee.id,name:employee.name,date});
  }
 }
 return missing;
}
export function payrollRows(employees:AttendanceEmployee[],events:AttendanceEvent[],shifts:AttendanceShift[]):PayrollRow[] {
 const rows:PayrollRow[]=[];
 for(const employee of employees){let started:AttendanceEvent|undefined;let workingAt:number|undefined;let workMs=0;let shift=shifts.find(s=>s.id===employee.shift_id);let breakEvent:AttendanceEvent|undefined;let returnEvent:AttendanceEvent|undefined;
  const finishWork=(end:number)=>{if(workingAt!==undefined){workMs+=Math.max(0,end-workingAt)-(started?.action==='remote_start'?0:automaticBreakMs(workingAt,end,shift));workingAt=undefined;}};
  for(const event of events.filter(e=>e.employee_id===employee.id).sort((a,b)=>Date.parse(a.occurred_at)-Date.parse(b.occurred_at))){
   const at=Date.parse(event.occurred_at);
   if(['entry','remote_start'].includes(event.action)){if(!started){started=event;shift=event.employee_snapshot?event.employee_snapshot.shift??undefined:shifts.find(s=>s.id===employee.shift_id);workMs=0;workingAt=at;breakEvent=undefined;returnEvent=undefined;}else if(event.action==='entry'){finishWork(at);workingAt=at;}}
   else if(['break','rest_start'].includes(event.action)&&started){breakEvent??=event;if(shift?.free_rest!==false)finishWork(at);}
   else if(['return','rest_end'].includes(event.action)&&started){returnEvent??=event;if(shift?.free_rest!==false){finishWork(at);workingAt=at;}}
   else if(['exit','extra_exit','remote_end'].includes(event.action)&&started){finishWork(at);const extra=started.action==='remote_start'?0:overtimeMinutes(started.occurred_at,event.occurred_at,shift);
    const seconds=event.effective_seconds??Math.floor(Math.max(0,workMs)/1000);const automaticExtra=event.automatic_overtime_minutes??extra;
    const workday=attendanceShiftDay(started.occurred_at,shift);const schedule=attendanceScheduleForDate(shift,workday);const grace=attendanceGracePolicy(shift);
    rows.push({employeeId:employee.id,name:started.employee_snapshot?.name??employee.name,department:started.employee_snapshot?.department??employee.department,date:workday,entry:attendanceTime(started.occurred_at),exit:attendanceTime(event.occurred_at),hours:Math.round(seconds/36)/100,workSeconds:seconds,type:started.action==='remote_start'?'Remoto':event.action==='extra_exit'||(automaticExtra??0)>0?'Extra':'Normal',late:lateMinutes(started.occurred_at,shift),overtimeMinutes:automaticExtra,breakLateMinutes:breakEvent?scheduledMarkLate(breakEvent.occurred_at,workday,schedule,schedule?.break_start??null,grace.break_grace_minutes):null,returnLateMinutes:returnEvent?scheduledMarkLate(returnEvent.occurred_at,workday,schedule,schedule?.break_end??null,grace.return_grace_minutes):null,earlyExitMinutes:started.action==='remote_start'?0:earlyExitMinutes(started.occurred_at,event.occurred_at,shift),overtimeDoubleMinutes:event.overtime_double_minutes??null,overtimeTripleMinutes:event.overtime_triple_minutes??null,overtimeDoubleLimitMinutes:event.overtime_double_limit_minutes??null,overtimeDoubleFactor:event.overtime_double_factor??null,overtimeTripleFactor:event.overtime_triple_factor??null,dayType:started.day_type,dayClassification:attendanceDayClassification(started.day_type,true),timeBalanceMinutes:event.bank_balance_minutes??null});started=undefined;workingAt=undefined;workMs=0;breakEvent=undefined;returnEvent=undefined;
   }
  }
  if(started){const workday=attendanceShiftDay(started.occurred_at,shift);const schedule=attendanceScheduleForDate(shift,workday);const grace=attendanceGracePolicy(shift);rows.push({employeeId:employee.id,name:started.employee_snapshot?.name??employee.name,department:started.employee_snapshot?.department??employee.department,date:workday,entry:attendanceTime(started.occurred_at),exit:'Pendiente',hours:null,type:started.action==='remote_start'?'Remoto':'Normal',late:lateMinutes(started.occurred_at,shift),overtimeMinutes:null,breakLateMinutes:breakEvent?scheduledMarkLate(breakEvent.occurred_at,workday,schedule,schedule?.break_start??null,grace.break_grace_minutes):null,returnLateMinutes:returnEvent?scheduledMarkLate(returnEvent.occurred_at,workday,schedule,schedule?.break_end??null,grace.return_grace_minutes):null,earlyExitMinutes:null,overtimeDoubleMinutes:null,overtimeTripleMinutes:null,dayType:started.day_type,dayClassification:attendanceDayClassification(started.day_type,true),timeBalanceMinutes:started.bank_balance_minutes??null});}
 }
 return rows;
}
/** Segundos → "HH:MM:SS" (ej. 180 → 00:03:00). */
export function formatDuration(seconds:number|null|undefined){if(seconds==null)return '';const t=Math.max(0,Math.floor(seconds));return [Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');}
export const rowWorked=(r:PayrollRow)=>r.hours===null?'':formatDuration(r.workSeconds??Math.round(r.hours*3600));
export const rowLate=(r:PayrollRow)=>r.late===null?'':formatDuration(r.late*60);
export function csvCell(value:unknown){const s=String(value??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export const attendanceExportColumns=['ID Empleado','Nombre','Departamento','Fecha','Hora Entrada','Hora Salida','Horas trabajadas (HH:MM:SS)','Tipo de Registro','Retardo (HH:MM:SS)','Horas extra calculadas (min)','Clasificación de Día','Saldo Acumulado (min)','Descanso tarde (min)','Regreso tarde (min)','Salida anticipada (min)','Extra primer tramo (min)','Extra excedente (min)','Factor primer tramo','Factor excedente','Límite semanal primer tramo (min)'];
export const attendanceExportRow=(r:PayrollRow)=>[r.employeeId,r.name,r.department,r.date,r.entry,r.exit,rowWorked(r),r.type,rowLate(r),r.overtimeMinutes??'',r.dayClassification??'Sin clasificar',r.timeBalanceMinutes??'',r.breakLateMinutes??'',r.returnLateMinutes??'',r.earlyExitMinutes??'',r.overtimeDoubleMinutes??'',r.overtimeTripleMinutes??'',r.overtimeDoubleFactor??'',r.overtimeTripleFactor??'',r.overtimeDoubleLimitMinutes??''];
export function attendanceCsv(rows:PayrollRow[]){return '\uFEFF'+[attendanceExportColumns,...rows.map(attendanceExportRow)].map(r=>r.map(csvCell).join(',')).join('\r\n');}
