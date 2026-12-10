import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
const expect = (actual: unknown) => ({toBe: (expected: unknown) => assert.equal(actual, expected),toBeNull: () => assert.equal(actual, null),toThrow: () => { if (typeof actual !== 'function') throw new Error('Expected a function'); assert.throws(actual as () => unknown); }});
import { ATTENDANCE_MAX_AXES, ATTENDANCE_BALANCE_MXN, companySchema, ATTENDANCE_CAPACITY, GLOBAL_ATTENDANCE_SCOPE, attendanceLevel, needsAttendanceAxis, axesRequired, attendanceSuffixAllowed, canInvite, issuanceCost, effectiveStatus, lateMinutes, payrollRows, csvCell, employeeSchema, missingAttendance, overtimeMinutes, employeeMatchesScope, eventMatchesScope, filterPayrollRows, blankShiftDraft, shiftDraftFromShift, shiftCommandPayload, shiftRemovalOutcome, shiftScheduleRows, attendanceShiftDay, formatDuration, actions, actionLabel, type AttendanceEvent, type AttendanceShift, type AttendanceEmployee, type PayrollRow } from './attendance';
const shift:AttendanceShift={id:'s',name:'Matutino',start_time:'08:00:00',end_time:'18:00:00',break_start:'13:00:00',break_end:'14:00:00',automatic_break:true};
const event=(action:AttendanceEvent['action'],at:string):AttendanceEvent=>({id:action+at,employee_id:'e',action,occurred_at:at,latitude:null,longitude:null,lot:null});
const employee:AttendanceEmployee={id:'e',name:'QA',rfc:'QAAA010101000',position:'QA',department:'QA',shift_id:'s',status:'active',created_at:'2026-12-01T00:00:00Z'};
describe('Reglas de asistencia B2B',()=>{
 test('200 empleados requieren 3 ejes y 267 espacios',()=>{expect(axesRequired(200)).toBe(3);expect(axesRequired(200)*89).toBe(267);});
 test('89 empleados caben en un eje, 90 requieren dos',()=>{expect(axesRequired(89)).toBe(1);expect(axesRequired(90)).toBe(2);});
 test('máximo 1000 ejes gratis para 89000 empleados',()=>{expect(axesRequired(89000)).toBe(ATTENDANCE_MAX_AXES);expect(()=>axesRequired(89001)).toThrow();});
 test('solo 11–99 admiten empleados, 00–10 reservadas',()=>{for(let i=0;i<=10;i++)expect(attendanceSuffixAllowed(i)).toBe(false);expect(attendanceSuffixAllowed(11)).toBe(true);expect(attendanceSuffixAllowed(99)).toBe(true);expect(attendanceSuffixAllowed(100)).toBe(false);});
 test('primera emisión no monetaria cuesta cero',()=>expect(issuanceCost(false,false)).toBe(0));
 test('saldo de asistencia siempre cero pesos',()=>expect(ATTENDANCE_BALANCE_MXN).toBe(0));
 test('registro exige empresa, titular de la Cuenta 00, RFC y dirección sin KYC',()=>{const valid={name:'Planta',holder_name:'María Pérez',rfc:'AAA010101AA0',address:'Calle 1'};assert.equal(companySchema.safeParse(valid).success,true);for(const field of ['name','holder_name','rfc','address'])assert.equal(companySchema.safeParse({...valid,[field]:''}).success,false);assert.equal(companySchema.safeParse({...valid,kyc:'approved'}).success,false);});
 test('apoderado invita directamente supervisor y terminal sin RH',()=>{expect(canInvite('owner','supervisor')).toBe(true);expect(canInvite('owner','guard_terminal')).toBe(true);});
 test('espacio reciclado no vuelve a cobrar',()=>expect(issuanceCost(true,false)).toBe(0));
 test('guardia nunca invita',()=>{expect(canInvite('guard_terminal','guard_terminal')).toBe(false);expect(canInvite('guard_terminal','executive_terminal')).toBe(false);});
 test('RH invita supervisores y guardias, nunca RH',()=>{expect(canInvite('executive_terminal','supervisor')).toBe(true);expect(canInvite('executive_terminal','guard_terminal')).toBe(true);expect(canInvite('executive_terminal','executive_terminal')).toBe(false);});
 test('supervisor solo invita terminales operativas',()=>{expect(canInvite('supervisor','guard_terminal')).toBe(true);expect(canInvite('supervisor','supervisor')).toBe(false);expect(canInvite('supervisor','executive_terminal')).toBe(false);expect(canInvite('supervisor','owner')).toBe(false);});
 test('jerarquía RH 2, supervisor 3 y terminal operativa 4',()=>{expect(attendanceLevel('executive_terminal')).toBe(2);expect(attendanceLevel('supervisor')).toBe(3);expect(attendanceLevel('guard_terminal')).toBe(4);});
 test('cada eje tiene exactamente 89 espacios',()=>expect(ATTENDANCE_CAPACITY).toBe(89));
 test('al ocupar 89 espacios se ofrece otra Cuenta Eje',()=>{expect(needsAttendanceAxis(89,0,89)).toBe(true);expect(needsAttendanceAxis(89,1,89)).toBe(false);});
 test('al solicitar 90 empleados se ofrece otra Cuenta Eje',()=>{expect(needsAttendanceAxis(89,89,90)).toBe(true);expect(needsAttendanceAxis(178,89,90)).toBe(false);});
 test('solo dueño invita RH y nadie invita owner',()=>{expect(canInvite('owner','executive_terminal')).toBe(true);expect(canInvite('owner','owner')).toBe(false);});
 test('sin CURP ni vínculo financiero, con RFC',()=>{expect(employeeSchema.safeParse({name:'QA',rfc:'QAAA010101000',position:'QA',department:'Empaque',shift_id:'',personal_number:''}).success).toBe(true);expect(employeeSchema.safeParse({name:'QA',rfc:'QAAA010101000',position:'QA',department:'Empaque',shift_id:'',personal_number:'5226030000075411'}).success).toBe(false);});
 test('RFC de 12 y 13 caracteres válido; RFC incompleto rechazado',()=>{expect(employeeSchema.safeParse({name:'QA',rfc:'qaaa010101000',position:'QA',department:'Empaque',shift_id:'',personal_number:''}).success).toBe(true);expect(employeeSchema.safeParse({name:'QA',rfc:'AAA010101AA0',position:'QA',department:'Empaque',shift_id:'',personal_number:''}).success).toBe(true);expect(employeeSchema.safeParse({name:'QA',rfc:'QAAA010101',position:'QA',department:'Empaque',shift_id:'',personal_number:''}).success).toBe(false);});
 test('a las 13 descanso, a las 14 regreso sin QR',()=>{const last=event('entry','2026-12-04T08:00:00-07:00');expect(effectiveStatus(last,shift,'2026-12-04T13:00:00-07:00')).toBe('automatic_break');expect(effectiveStatus(last,shift,'2026-12-04T14:00:00-07:00')).toBe('in_shift');});
 test('remoto no recibe timbre automático',()=>expect(effectiveStatus(event('remote_start','2026-12-04T08:00:00-07:00'),shift,'2026-12-04T13:30:00-07:00')).toBe('remote'));
 test('descanso manual permanece hasta regreso',()=>expect(effectiveStatus(event('break','2026-12-04T12:50:00-07:00'),shift,'2026-12-04T14:00:00-07:00')).toBe('break'));
 test('entrada durante descanso indica trabajo, no descanso',()=>expect(effectiveStatus(event('entry','2026-12-04T13:10:00-07:00'),shift,'2026-12-04T13:30:00-07:00')).toBe('in_shift'));
 test('15 minutos tolerados, 16 cuenta los 16 completos',()=>{expect(lateMinutes('2026-12-04T08:15:00-07:00',shift)).toBe(0);expect(lateMinutes('2026-12-04T08:16:00-07:00',shift)).toBe(16);});
 test('sin salida no inventa horas completadas',()=>{const result=payrollRows([employee],[event('entry','2026-12-04T08:00:00-07:00')],[shift]);expect(result[0]?.hours).toBeNull();});
 test('turno nocturno cruza medianoche sin perder horas',()=>{const result=payrollRows([employee],[event('remote_start','2026-12-04T22:00:00-07:00'),event('remote_end','2026-12-05T06:00:00-07:00')],[shift]);expect(result[0]?.hours).toBe(8);expect(result[0]?.date).toBe('2026-12-04');});
 test('Excel/CSV no ejecuta nombres como fórmulas',()=>{expect(csvCell('=cmd')).toBe('"\'=cmd"');expect(csvCell('QA')).toBe('"QA"');});
 test('13–14 descanso automático resta una hora de 08–18',()=>{expect(payrollRows([employee],[event('entry','2026-12-04T08:00:00-07:00'),event('exit','2026-12-04T18:00:00-07:00')],[shift])[0]?.hours).toBe(9);});
 test('entrada durante descanso conserva tiempo realmente trabajado',()=>{expect(payrollRows([employee],[event('entry','2026-12-04T08:00:00-07:00'),event('entry','2026-12-04T13:00:00-07:00'),event('exit','2026-12-04T18:00:00-07:00')],[shift])[0]?.hours).toBe(10);});
 test('remoto con descanso manual queda sin timbre al regresar',()=>{expect(effectiveStatus({...event('return','2026-12-04T13:20:00-07:00'),remote_active:true},shift,'2026-12-04T13:30:00-07:00')).toBe('remote');});
 test('18:15 tolerado, 18:16 detecta 16 minutos posteriores al turno',()=>{expect(overtimeMinutes('2026-12-04T08:00:00-07:00','2026-12-04T18:15:00-07:00',shift)).toBe(0);expect(overtimeMinutes('2026-12-04T08:00:00-07:00','2026-12-04T18:16:00-07:00',shift)).toBe(16);});
 test('faltas solo en días laborables después de terminar el turno',()=>{const s={...shift,working_days:[5]};expect(missingAttendance([employee],[],[s],'2026-12-04','2026-12-04','2026-12-04T17:59:00-07:00').length).toBe(0);expect(missingAttendance([employee],[],[s],'2026-12-04','2026-12-04','2026-12-04T18:01:00-07:00').length).toBe(1);expect(missingAttendance([employee],[],[s],'2026-12-05','2026-12-05','2026-12-05T18:01:00-07:00').length).toBe(0);});
 test('sin días programados no inventa faltas',()=>expect(missingAttendance([employee],[],[shift],'2026-12-04','2026-12-04','2026-12-04T18:01:00-07:00').length).toBe(0));
 test('editar nombre o turno no altera datos capturados del reporte',()=>{const entry={...event('entry','2026-12-04T08:00:00-07:00'),employee_snapshot:{name:'Nombre original',position:'Puesto original',department:'Planta',shift}};const rows=payrollRows([{...employee,name:'Nombre nuevo'}],[entry,event('exit','2026-12-04T18:00:00-07:00')],[{...shift,start_time:'09:00:00',automatic_break:false}]);expect(rows[0]?.name).toBe('Nombre original');expect(rows[0]?.hours).toBe(9);expect(rows[0]?.department).toBe('Planta');});
 test('filtros Global, Departamento y Empleado no mezclan resultados',()=>{const other={...employee,id:'other',name:'Otro',department:'Ventas'};const employees=[employee,other];const scoped={mode:'department' as const,department:'Ventas',employeeId:''};assert.equal(employeeMatchesScope(employee,GLOBAL_ATTENDANCE_SCOPE),true);assert.equal(employeeMatchesScope(employee,scoped),false);assert.equal(employeeMatchesScope(other,scoped),true);assert.equal(employeeMatchesScope(other,{mode:'employee',department:'',employeeId:'e'}),false);const current=event('entry','2026-12-04T08:00:00-07:00');const historical={...current,id:'old',employee_snapshot:{name:'QA',position:'QA',department:'Planta',shift}};assert.equal(eventMatchesScope(historical,employees,scoped),false);assert.equal(eventMatchesScope(historical,employees,{mode:'department',department:'Planta',employeeId:''}),true);});
 test('reportes y exportaciones usan el empleado o departamento elegido',()=>{const base:PayrollRow={employeeId:'e',name:'QA',department:'Planta',date:'2026-12-04',entry:'08:00',exit:'17:00',hours:9,type:'Normal',late:0};const rows=[base,{...base,employeeId:'other',name:'Otro',department:'Ventas'}];assert.equal(filterPayrollRows(rows,{mode:'department',department:'Ventas',employeeId:''}).length,1);assert.equal(filterPayrollRows(rows,{mode:'employee',department:'',employeeId:'e'})[0]?.name,'QA');assert.equal(filterPayrollRows(rows,{mode:'department',department:'',employeeId:''}).length,0);});
});
test('el lector ya no ofrece Remoto y conserva sus seis acciones presenciales',()=>{
 assert.deepEqual(actions.map(action=>action.id),['entry','exit','break','return','rest_start','rest_end']);
 assert.equal(actionLabel('remote'),'Remoto');
 assert.equal(actionLabel('remote_start'),'Inicio remoto');
});
test('3 minutos trabajados se muestran como 00:03:00', () => { expect(formatDuration(180)).toBe('00:03:00'); });
test('348 minutos de retardo se muestran como 05:48:00', () => { expect(formatDuration(348 * 60)).toBe('05:48:00'); });

const variedDraft=()=>{
 const draft=blankShiftDraft();draft.name='Turno matutino';draft.automatic_break=true;
 draft.days[1]={...draft.days[1]!,enabled:true,start_time:'08:00',end_time:'16:00',break_start:'12:00',break_end:'12:30'};
 draft.days[2]={...draft.days[2]!,enabled:true,start_time:'09:00',end_time:'17:00',break_start:'13:00',break_end:'14:00'};
 draft.days[6]={...draft.days[6]!,enabled:true,start_time:'08:00',end_time:'13:00',break_start:'',break_end:''};
 return draft;
};
const variedPayload=shiftCommandPayload(variedDraft());
const variedShift:AttendanceShift={id:'varied',name:variedPayload.name,start_time:variedPayload.start_time,end_time:variedPayload.end_time,break_start:variedPayload.break_start,break_end:variedPayload.break_end,automatic_break:variedPayload.automatic_break,working_days:variedPayload.working_days,day_schedules:variedPayload.day_schedules};
const variedEmployee={...employee,shift_id:'varied'};

test('el mismo turno guarda lunes y martes distintos, sábado sin descanso y domingo apagado',()=>{
 assert.deepEqual(variedPayload.working_days,[1,2,6]);
 assert.equal(variedPayload.day_schedules.length,3);
 assert.equal(variedPayload.day_schedules[0]?.start_time,'08:00');
 assert.equal(variedPayload.day_schedules[1]?.start_time,'09:00');
 assert.equal(variedPayload.day_schedules[2]?.break_start,null);
 assert.equal(variedPayload.day_schedules.some(day=>day.day===0),false);
 assert.equal(shiftScheduleRows(variedShift).length,3);
});
test('cada día exige sus propias horas y un descanso completo',()=>{
 const incomplete=variedDraft();incomplete.days[2]!.start_time='';assert.throws(()=>shiftCommandPayload(incomplete),/Martes: completa entrada y salida/);
 const partialBreak=variedDraft();partialBreak.days[6]!.break_start='12:00';assert.throws(()=>shiftCommandPayload(partialBreak),/Sábado: completa inicio y fin/);
 const none=blankShiftDraft();none.name='Vacío';assert.throws(()=>shiftCommandPayload(none),/al menos un día/);
});
test('retardos y descanso automático usan el horario del día correspondiente',()=>{
 expect(lateMinutes('2026-12-07T08:16:00-07:00',variedShift)).toBe(16);
 expect(lateMinutes('2026-12-08T08:16:00-07:00',variedShift)).toBe(0);
 expect(lateMinutes('2026-12-08T09:16:00-07:00',variedShift)).toBe(16);
 expect(effectiveStatus(event('entry','2026-12-07T08:00:00-07:00'),variedShift,'2026-12-07T12:15:00-07:00')).toBe('automatic_break');
 expect(effectiveStatus(event('entry','2026-12-12T08:00:00-07:00'),variedShift,'2026-12-12T12:15:00-07:00')).toBe('in_shift');
});
test('horas trabajadas restan 30 minutos el lunes, una hora el martes y ninguna el sábado',()=>{
 const events=[
  event('entry','2026-12-07T08:00:00-07:00'),event('exit','2026-12-07T16:00:00-07:00'),
  event('entry','2026-12-08T09:00:00-07:00'),event('exit','2026-12-08T17:00:00-07:00'),
  event('entry','2026-12-12T08:00:00-07:00'),event('exit','2026-12-12T13:00:00-07:00'),
 ];
 const result=payrollRows([variedEmployee],events,[variedShift]);
 assert.deepEqual(result.map(row=>row.workSeconds),[27000,25200,18000]);
 assert.deepEqual(result.map(row=>formatDuration(row.workSeconds)),['07:30:00','07:00:00','05:00:00']);
});
test('faltas y cierre respetan sábado corto y domingo apagado',()=>{
 expect(missingAttendance([variedEmployee],[],[variedShift],'2026-12-12','2026-12-12','2026-12-12T12:59:00-07:00').length).toBe(0);
 expect(missingAttendance([variedEmployee],[],[variedShift],'2026-12-12','2026-12-12','2026-12-12T13:01:00-07:00').length).toBe(1);
 expect(missingAttendance([variedEmployee],[],[variedShift],'2026-12-13','2026-12-13','2026-12-13T18:00:00-07:00').length).toBe(0);
 expect(overtimeMinutes('2026-12-12T08:00:00-07:00','2026-12-12T13:16:00-07:00',variedShift)).toBe(16);
});
test('un turno nocturno por día conserva su descanso y cierre después de medianoche',()=>{
 const draft=blankShiftDraft();draft.name='Nocturno';draft.automatic_break=true;
 draft.days[1]={...draft.days[1]!,enabled:true,start_time:'22:00',end_time:'06:00',break_start:'02:00',break_end:'02:30'};
 draft.days[2]={...draft.days[2]!,enabled:true,start_time:'20:00',end_time:'04:00',break_start:'',break_end:''};
 const payload=shiftCommandPayload(draft);const night:AttendanceShift={id:'night',name:payload.name,start_time:payload.start_time,end_time:payload.end_time,break_start:payload.break_start,break_end:payload.break_end,automatic_break:true,working_days:payload.working_days,day_schedules:payload.day_schedules};
 expect(attendanceShiftDay('2026-12-08T02:15:00-07:00',night)).toBe('2026-12-07');
 expect(effectiveStatus(event('entry','2026-12-07T22:00:00-07:00'),night,'2026-12-08T02:15:00-07:00')).toBe('automatic_break');
 const result=payrollRows([{...variedEmployee,shift_id:'night'}],[event('entry','2026-12-07T22:00:00-07:00'),event('exit','2026-12-08T06:16:00-07:00')],[night]);
 expect(result[0]?.workSeconds).toBe(27960);expect(result[0]?.overtimeMinutes).toBe(16);
});
test('modificar un turno conserva cada día, descanso y revisión sin cambiar sus horas',()=>{
 const restored=shiftDraftFromShift(variedShift);
 assert.equal(restored.name,'Turno matutino');
 assert.equal(restored.days[0]?.enabled,false);
 assert.equal(restored.days[1]?.start_time,'08:00');
 assert.equal(restored.days[2]?.start_time,'09:00');
 assert.equal(restored.days[6]?.break_start,'');
 assert.deepEqual(shiftCommandPayload(restored),variedPayload);
});
test('guardar una modificación envía el mismo identificador para no crear un turno duplicado',()=>{
 const restored=shiftDraftFromShift(variedShift);
 assert.deepEqual(shiftCommandPayload(restored,variedShift.id),{...variedPayload,id:'varied'});
});
test('archivar un turno conserva sus horas y su historial de reportes',()=>{
 const archived={...variedShift,archived_at:'2026-12-08T04:00:00Z'};
 const rows=payrollRows([variedEmployee],[event('entry','2026-12-07T08:00:00-07:00'),event('exit','2026-12-07T16:00:00-07:00')],[archived]);
 assert.equal(rows[0]?.workSeconds,27000);
 assert.equal(rows[0]?.late,0);
});
test('solo un turno sin información se borra; uno usado se archiva',()=>{
 assert.equal(shiftRemovalOutcome(false),'deleted');
 assert.equal(shiftRemovalOutcome(true),'archived');
});
