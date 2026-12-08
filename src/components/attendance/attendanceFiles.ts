import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import writeXlsxFile from 'write-excel-file/browser';
import { supabase } from '@/integrations/supabase/client';
import { ATTENDANCE_BALANCE_MXN, attendanceCsv, rowLate, rowWorked, type PayrollRow } from '@/lib/attendance';
import { generarPdfTarjetasQard, type QardCardPrint } from '@/lib/qardPrint';

export type AttendancePrintCompany = {companyName:string;companyAddress:string};
/** Una hoja = cuatro personas distintas (una QaRd por persona, máximo 4). */
export function attendanceEmployeePrint(cards:{name:string;number:string}[],company:AttendancePrintCompany):QardCardPrint[]{
 const unique=cards.filter((c,i)=>cards.findIndex(o=>o.number===c.number)===i).slice(0,4);
 return unique.map(card=>{const number=card.number.replace(/\D/g,'');
  if(number.length!==16)throw new Error('El gafete no tiene un número QaRd válido.');
  return {qardNumber:number,alias:card.name,copias:1,activada:true,operational:{...company,balanceMxn:ATTENDANCE_BALANCE_MXN}};});
}
export async function downloadEmployeeCards(employees:string[],company:AttendancePrintCompany){
 const cards=await Promise.all(employees.slice(0,4).map(async id=>{const {data,error}=await supabase.rpc('attendance_card',{_employee:id});if(error)throw error;return data as {name:string;number:string};}));
 await generarPdfTarjetasQard(attendanceEmployeePrint(cards,company));
}
export async function downloadLotPdf(name:string,code:string){
 const image=await QRCode.toDataURL(`TCLOT:${code}`,{width:700,margin:2});const pdf=new jsPDF();
 pdf.setFont('helvetica','bold');pdf.setFontSize(24);pdf.text('TodoCerca · Asistencia',20,27);pdf.setFontSize(20);pdf.text(pdf.splitTextToSize(name,165),20,48);pdf.addImage(image,'PNG',35,80,140,140);pdf.save('TodoCerca-Lote.pdf');
}
export function downloadAttendanceCsv(rows:PayrollRow[]){const url=URL.createObjectURL(new Blob([attendanceCsv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='TodoCerca-Asistencia.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function downloadAttendanceExcel(rows:PayrollRow[]){
 const header=['ID Empleado','Nombre','Departamento','Fecha','Hora Entrada','Hora Salida','Horas trabajadas (HH:MM:SS)','Tipo de Registro','Retardo (HH:MM:SS)','Tiempo posterior al turno (min)'].map(value=>({value,fontWeight:'bold' as const}));
 const body=rows.map(r=>[r.employeeId,r.name,r.department,r.date,r.entry,r.exit,rowWorked(r),r.type,rowLate(r),r.overtimeMinutes??''].map(value=>typeof value==='number'?{type:Number,value}:{type:String,value}));
 await writeXlsxFile([header,...body],{sheet:'Asistencia',columns:[{width:38},{width:28},{width:20},{width:15},{width:18},{width:18},{width:15},{width:20},{width:18},{width:28}]}).toFile('TodoCerca-Asistencia.xlsx');
}
