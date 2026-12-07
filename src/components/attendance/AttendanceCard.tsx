import { useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import QardTarjeta from '@/components/qard/QardTarjeta';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function AttendanceCard({number='',name,index,label,status,enabled,busy=false,onToggle,onPrint,actions,qrValue,hours}:{number?:string;name:string;index:number;label:string;status:string;enabled:boolean;busy?:boolean;onToggle?:()=>void;onPrint?:()=>void;actions?:ReactNode;qrValue?:string;hours?:number}){
 const [open,setOpen]=useState(false);const value=qrValue??number;
 return <>
  <QardTarjeta numero={number} nombre={name} indice={index} estado={enabled?'activa':'apagada'} saldo={0} activada={enabled} encendida={enabled} cambiandoEstado={busy} powerDisabled={busy||status!=='active'} onPowerChange={onToggle} onImprimir={onPrint} sinQr={!value} compactControls cvvVisible={false} onVerCvv={()=>{}} onRotarCvv={()=>{}} onQr={()=>setOpen(true)} operational={{label,subtitle:status==='pending_activation'?'Activación pendiente · $50':status==='pending'?'Invitación pendiente':status==='revoked'?'Revocada':status==='empty'?'Disponible':enabled?'Activa':'Inactiva',qrValue:value,actions,...(hours===undefined?{}:{balanceLabel:'HORAS ASISTENCIA',balanceValue:`${hours.toFixed(2)} h`})}}/>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>{name} · {label}</DialogTitle></DialogHeader>{value&&<QRCodeSVG value={value} size={256} className="qard-qr mx-auto h-auto w-full max-w-64 p-3" level="H"/>}</DialogContent></Dialog>
 </>;
}