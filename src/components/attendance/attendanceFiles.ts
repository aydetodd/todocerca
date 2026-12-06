import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import writeXlsxFile from 'write-excel-file/browser';
import { supabase } from '@/integrations/supabase/client';
import { attendanceCsv, type PayrollRow } from '@/lib/attendance';
const printPalette = {ink:[28,34,38],muted:[95,102,108],line:[160,166,171]} as const;
export function employeeCardPdf(name:string,position:string,qr:string){return QRCode.toDataURL(qr,{width:500,margin:1,errorCorrectionLevel:'M'}).then(image=>{
 const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 pdf.setTextColor(...printPalette.ink);pdf.setFont('helvetica','bold');pdf.setFontSize(23);pdf.text('TodoCerca',20,25);pdf.setFontSize(15);pdf.text('CONTROL DE ASISTENCIA',20,36);
 pdf.setDrawColor(...printPalette.line);pdf.roundedRect(20,48,170,120,3,3);
 pdf.setFontSize(18);pdf.text(pdf.splitTextToSize(name,145),30,64);pdf.setFont('helvetica','normal');pdf.setFontSize(12);pdf.text(pdf.splitTextToSize(position,145),30,83);
 pdf.addImage(image,'PNG',30,98,55,55);pdf.setLineDashPattern([2,2],0);pdf.rect(110,99,55,54);pdf.setLineDashPattern([],0);
 pdf.setTextColor(...printPalette.muted);pdf.setFontSize(10);pdf.text('Pegar fotografía aquí',137.5,125,{align:'center'});pdf.text('Solo asistencia · Sin pagos',30,161);
 pdf.setFontSize(10);pdf.text('Documento generado por TodoCerca.',20,183);return pdf;
});}
export async function downloadEmployeeCard(employee:string){
 const {data,error}=await supabase.rpc('attendance_card',{_employee:employee});if(error)throw error;
 const card=data as {name:string;position:string;number:string};const pdf=await employeeCardPdf(card.name,card.position,card.number);pdf.save('TodoCerca-Asistencia.pdf');
}
export async function downloadLotPdf(name:string,code:string){
 const image=await QRCode.toDataURL(`TCLOT:${code}`,{width:700,margin:2});const pdf=new jsPDF();
 pdf.setFont('helvetica','bold');pdf.setFontSize(24);pdf.text('TodoCerca · Asistencia',20,27);pdf.setFontSize(20);pdf.text(pdf.splitTextToSize(name,165),20,48);pdf.addImage(image,'PNG',35,80,140,140);pdf.save('TodoCerca-Lote.pdf');
}
export function downloadAttendanceCsv(rows:PayrollRow[]){const url=URL.createObjectURL(new Blob([attendanceCsv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='TodoCerca-Asistencia.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function downloadAttendanceExcel(rows:PayrollRow[]){
 const header=['ID Empleado','Nombre','Departamento','Fecha','Hora Entrada','Hora Salida','Total Horas','Tipo de Registro','Retardo Minutos','Tiempo posterior al turno (min)'].map(value=>({value,fontWeight:'bold' as const}));
 const body=rows.map(r=>[r.employeeId,r.name,r.department,r.date,r.entry,r.exit,r.hours??'',r.type,r.late??'',r.overtimeMinutes??''].map(value=>typeof value==='number'?{type:Number,value}:{type:String,value}));
 await writeXlsxFile([header,...body],{sheet:'Asistencia',columns:[{width:38},{width:28},{width:20},{width:15},{width:18},{width:18},{width:15},{width:20},{width:18},{width:28}]}).toFile('TodoCerca-Asistencia.xlsx');
}
