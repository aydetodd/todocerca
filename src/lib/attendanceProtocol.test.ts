import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceWeeklyLimitCap, coverageEstimate, effectiveAttendanceWeeklyLimit, scheduledMinutes } from './attendanceProtocol';
import { blankShiftDraft, shiftCommandPayload, shiftDraftFromShift, payrollRows, attendanceExportRow, attendanceCsv, type PayrollRow, type AttendanceShift, type AttendanceEvent } from './attendance';

function configured(hours:8|12|24,free=true,rest=6) {
  const draft=blankShiftDraft();draft.name='Protocolo';draft.template_hours=hours;draft.free_rest=free;draft.weekly_limit_hours=46;
  draft.days=draft.days.map(day=>({...day,enabled:day.day===1,start_time:'08:00',end_time:hours===24?'08:00':hours===12?'20:00':'16:00',break_start:rest?'00:00':'',break_end:rest?`${String(rest).padStart(2,'0')}:00`:''}));
  if(hours!==24)draft.days=draft.days.map(day=>({...day,break_start:'',break_end:''}));
  return draft;
}
test('plantillas 8, 12 y 24 guardan su duración exacta',()=>{for(const hours of [8,12,24] as const){const p=shiftCommandPayload(configured(hours));assert.equal(scheduledMinutes(p.start_time,p.end_time),hours*60);assert.equal(p.template_hours,hours);}});
test('24h menos 6h de reposo son 18h efectivas',()=>{const p=shiftCommandPayload(configured(24));assert.equal((scheduledMinutes(p.start_time,p.end_time)-scheduledMinutes(p.break_start??'',p.break_end??''))/60,18);});
test('reposo se ajusta a 4h, sin cambiar las 24h de presencia',()=>{const p=shiftCommandPayload(configured(24,true,4));assert.equal((scheduledMinutes(p.start_time,p.end_time)-scheduledMinutes(p.break_start??'',p.break_end??''))/60,20);});
test('24h sin libertad conserva free_rest false y el límite semanal',()=>{const p=shiftCommandPayload(configured(24,false));assert.equal(p.free_rest,false);assert.equal(p.weekly_limit_hours,46);});
test('168h: presencia necesita 3 con reposo 18/24; trabajo continuo o sin reposo necesita 4',()=>{assert.equal(coverageEstimate(168,24,18,46).presencePeople,3);assert.equal(coverageEstimate(168,24,18,46).continuousPeople,4);assert.equal(coverageEstimate(168,24,24,46).presencePeople,4);});
test('cobertura respeta otro máximo semanal sin prometer el mismo número',()=>{assert.equal(coverageEstimate(168,24,18,40).presencePeople,4);assert.equal(coverageEstimate(168,24,18,40).continuousPeople,5);});
test('no acepta reposo igual a jornada ni cobertura vacía',()=>{assert.throws(()=>coverageEstimate(168,24,0,46));assert.throws(()=>coverageEstimate(0,24,18,46));});
test('editar conserva plantilla, libertad de reposo y límite semanal',()=>{const p=shiftCommandPayload(configured(24));const s:AttendanceShift={id:'s',...p};const d=shiftDraftFromShift(s);assert.equal(d.template_hours,24);assert.equal(d.free_rest,true);assert.equal(d.weekly_limit_hours,46);assert.equal(shiftCommandPayload(d,'s').id,'s');});
test('plantilla 12 no acepta un horario de 8h',()=>{const d=configured(12);d.days=d.days.map(day=>({...day,end_time:'16:00'}));assert.throws(()=>shiftCommandPayload(d),/12 horas/);});
test('el tope es 48 hasta el 31 de diciembre de 2026 y 46 desde el 1 de enero de 2027',()=>{
 assert.equal(attendanceWeeklyLimitCap('2026-12-31'),48);assert.equal(attendanceWeeklyLimitCap('2027-01-01'),46);assert.equal(attendanceWeeklyLimitCap('2027-12-31'),46);
 const d=configured(24);d.weekly_limit_hours=48;assert.equal(shiftCommandPayload(d,undefined,'2026-12-31').weekly_limit_hours,48);assert.throws(()=>shiftCommandPayload(d,undefined,'2027-01-01'),/46/);
 d.weekly_limit_hours=49;assert.throws(()=>shiftCommandPayload(d,undefined,'2026-12-31'),/48/);
});
test('un límite menor se conserva y un turno con 48 queda en 46 durante 2027',()=>{
 assert.equal(effectiveAttendanceWeeklyLimit(40,'2026-12-31'),40);assert.equal(effectiveAttendanceWeeklyLimit(40,'2027-01-01'),40);assert.equal(effectiveAttendanceWeeklyLimit(48,'2027-01-01'),46);
 const p=shiftCommandPayload({...configured(24),weekly_limit_hours:48},undefined,'2026-12-31');const shift:AttendanceShift={id:'s',...p};assert.equal(shiftDraftFromShift(shift,'2027-01-01').weekly_limit_hours,46);
});
test('los exportadores conservan cero numérico y horas extra calculadas, sin inventar pendientes',()=>{const row:PayrollRow={employeeId:'e',name:'QA',department:'QA',date:'2026-12-07',entry:'08:00',exit:'08:00',hours:18,workSeconds:64800,type:'Extra',late:0,overtimeMinutes:480};assert.equal(attendanceExportRow(row)[9],480);assert.equal(attendanceExportRow({...row,overtimeMinutes:0})[9],0);assert.equal(attendanceExportRow({...row,overtimeMinutes:null})[9],'');assert.equal(attendanceExportRow(row)[6],'18:00:00');assert.ok(attendanceCsv([row]).includes('"480"'));});
test('reposo fuera del turno se rechaza',()=>{const d=configured(12);d.days=d.days.map(day=>({...day,break_start:'19:00',break_end:'22:00'}));assert.throws(()=>shiftCommandPayload(d),/fuera/);});
test('reporte utiliza los segundos y extras confirmados por servidor',()=>{
 const p=shiftCommandPayload(configured(24));const shift:AttendanceShift={id:'s',...p};
 const employee={id:'e',name:'QA',position:'QA',department:'QA',shift_id:'s',status:'active' as const,created_at:'2026-12-01T00:00:00Z'};
 const event=(action:AttendanceEvent['action'],at:string):AttendanceEvent=>({id:at,employee_id:'e',action,occurred_at:at,latitude:null,longitude:null,lot:null});
 const rows=payrollRows([employee],[event('entry','2026-12-07T08:00:00-07:00'),{...event('exit','2026-12-08T08:00:00-07:00'),effective_seconds:64800,automatic_overtime_minutes:120}],[shift]);
 assert.equal(rows[0]?.hours,18);assert.equal(rows[0]?.workSeconds,64800);assert.equal(rows[0]?.overtimeMinutes,120);assert.equal(rows[0]?.type,'Extra');
});
test('sin libertad no descuenta escaneos de descanso ni el descanso automático',()=>{
 const p=shiftCommandPayload(configured(24,false));const shift:AttendanceShift={id:'s',...p,automatic_break:true};
 const employee={id:'e',name:'QA',position:'QA',department:'QA',shift_id:'s',status:'active' as const,created_at:'2026-12-01T00:00:00Z'};
 const event=(action:AttendanceEvent['action'],at:string):AttendanceEvent=>({id:at,employee_id:'e',action,occurred_at:at,latitude:null,longitude:null,lot:null});
 assert.equal(payrollRows([employee],[event('entry','2026-12-07T08:00:00-07:00'),event('rest_start','2026-12-08T00:00:00-07:00'),event('rest_end','2026-12-08T06:00:00-07:00'),event('exit','2026-12-08T08:00:00-07:00')],[shift])[0]?.hours,24);
});