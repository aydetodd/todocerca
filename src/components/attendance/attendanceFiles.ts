import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import writeXlsxFile from 'write-excel-file/browser';
import { supabase } from '@/integrations/supabase/client';
import { ATTENDANCE_BALANCE_MXN, attendanceCsv, csvCell, attendanceExportColumns, attendanceExportRow, type PayrollRow } from '@/lib/attendance';
import { buildMirrorTable, type MirrorPage } from '@/lib/attendanceMirror';
import { crearPdfTarjetasQard, type QardCardPrint, type QardPdfFile } from '@/lib/qardPrint';

export type AttendancePrintCompany = {companyName:string;companyAddress:string};
/** Cuatro personas distintas por hoja; el generador continúa en las hojas necesarias. */
export function attendanceEmployeePrint(cards:{name:string;number:string}[],company:AttendancePrintCompany):QardCardPrint[]{
 const unique=cards.filter((c,i)=>cards.findIndex(o=>o.number===c.number)===i);
 return unique.map(card=>{const number=card.number.replace(/\D/g,'');
  if(number.length!==16)throw new Error('El gafete no tiene un número QaRd válido.');
  return {qardNumber:number,alias:card.name,copias:1,activada:true,operational:{...company,balanceMxn:ATTENDANCE_BALANCE_MXN}};});
}
/** Prepara el PDF de gafetes; la pantalla lo muestra antes de descargar o imprimir. */
export async function buildEmployeeCardsPdf(employees:string[],company:AttendancePrintCompany):Promise<QardPdfFile>{
 const cards=await Promise.all(employees.map(async id=>{const {data,error}=await supabase.rpc('attendance_card',{_employee:id});if(error)throw error;return data as {name:string;number:string};}));
 const pdf=await crearPdfTarjetasQard(attendanceEmployeePrint(cards,company));
 if(!pdf)throw new Error('No se pudo preparar el PDF de las tarjetas.');
 return pdf;
}
export async function downloadLotPdf(name:string,code:string){
 const image=await QRCode.toDataURL(`TCLOT:${code}`,{width:700,margin:2});const pdf=new jsPDF();
 pdf.setFont('helvetica','bold');pdf.setFontSize(24);pdf.text('TodoCerca · Asistencia',20,27);pdf.setFontSize(20);pdf.text(pdf.splitTextToSize(name,165),20,48);pdf.addImage(image,'PNG',35,80,140,140);pdf.save('TodoCerca-Lote.pdf');
}
export function downloadAttendanceCsv(rows:PayrollRow[]){const url=URL.createObjectURL(new Blob([attendanceCsv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='TodoCerca-Asistencia.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function downloadAttendanceExcel(rows:PayrollRow[]){
 const header=attendanceExportColumns.map(value=>({value,fontWeight:'bold' as const}));
 const body=rows.map(r=>attendanceExportRow(r).map(value=>typeof value==='number'?{type:Number,value}:{type:String,value}));
 await writeXlsxFile([header,...body],{sheet:'Asistencia',columns:[{width:38},{width:28},{width:20},{width:15},{width:18},{width:18},{width:15},{width:20},{width:18},{width:28},{width:34},{width:26},{width:24},{width:24},{width:26},{width:26},{width:24},{width:20},{width:20},{width:32}]}).toFile('TodoCerca-Asistencia.xlsx');
}
/** Formato Espejo: la plantilla del cliente, en su orden, con las columnas de TodoCerca al final. */
export async function downloadMirror(page:MirrorPage,rows:PayrollRow[],missing:{employeeId:string}[],format:'xlsx'|'csv',ids?:Set<string>){
 const {headers,body}=buildMirrorTable(page,rows,missing,ids);
 if(format==='csv'){const text='\uFEFF'+[headers,...body].map(r=>r.map(csvCell).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='TodoCerca-Formato-Espejo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
 const head=headers.map(value=>({value,fontWeight:'bold' as const}));
 const data=body.map(r=>r.map(value=>typeof value==='number'?{type:Number,value}:{type:String,value:String(value)}));
 await writeXlsxFile([head,...data],{sheet:'Formato Espejo',columns:headers.map(h=>({width:Math.min(40,Math.max(12,h.length+4))}))}).toFile('TodoCerca-Formato-Espejo.xlsx');
}
