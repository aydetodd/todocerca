import { useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import QardTarjeta from '@/components/qard/QardTarjeta';
import { ATTENDANCE_BALANCE_MXN } from '@/lib/attendance';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function AttendanceCard({number='',name,index,label,status,enabled,busy=false,onToggle,onPrint,actions,qrValue,companyName,companyAddress}:{number?:string;name:string;index:number;label:string;status:string;enabled:boolean;busy?:boolean;onToggle?:()=>void;onPrint?:()=>void;actions?:ReactNode;qrValue?:string;companyName:string;companyAddress:string}){
 const [open,setOpen]=useState(false);const value=qrValue??number;
 return <>
  <QardTarjeta numero={number} nombre={name} indice={index} estado={enabled?'activa':'apagada'} saldo={ATTENDANCE_BALANCE_MXN} activada={enabled} encendida={enabled} cambiandoEstado={busy} powerDisabled={busy||status!=='active'} onPowerChange={onToggle} onImprimir={onPrint} sinQr={!value} compactControls cvvVisible={false} onVerCvv={()=>{}} onRotarCvv={()=>{}} onQr={()=>setOpen(true)} operational={{label,companyName,companyAddress,subtitle:status==='pending_activation'?'Activación pendiente':status==='pending'?'Invitación pendiente':status==='revoked'?'Revocada':status==='empty'?'Disponible':enabled?'Activa':'Inactiva',qrValue:value,actions,balanceLabel:'Saldo:',balanceValue:`${ATTENDANCE_BALANCE_MXN.toFixed(2)} pesos`,balanceNote:'solo asistencia'}}/>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>{name} · {label}</DialogTitle></DialogHeader>{value&&<QRCodeSVG value={value} size={256} className="qard-qr mx-auto h-auto w-full max-w-64 p-3" level="H"/>}</DialogContent></Dialog>
 </>;
}