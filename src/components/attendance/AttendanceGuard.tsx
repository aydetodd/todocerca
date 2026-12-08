import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { actions, actionLabel, attendanceTime, type AttendanceAction } from '@/lib/attendance';
import { attendanceCommand } from './useAttendance';
import { supabase } from '@/integrations/supabase/client';
import { attendanceDay } from '@/lib/attendance';
import { getHermosilloToday } from '@/lib/utils';
import { presenceRoundKey, presenceRoundState, type PresenceRound } from '@/lib/attendancePresence';
import { useAttendancePresence } from './useAttendancePresence';
type Position={latitude:number;longitude:number;gps_accuracy:number;at:number};
type Pending={key:string;payload:Record<string,unknown>};
type Feedback={id:number;text:string;success:boolean};
export default function AttendanceGuard({company,companyName,onRevoked}:{company:string;companyName:string;onRevoked:()=>void}) {
 const [action,setAction]=useState<AttendanceAction|'presence'>('entry');const [suggestion,setSuggestion]=useState<string>('');const [feedback,setFeedback]=useState<Feedback|null>(null);const [holder,setHolder]=useState('');const [cameraError,setCameraError]=useState('');const [retry,setRetry]=useState(false);const [busy,setBusy]=useState(false);
 const [day,setDay]=useState(getHermosilloToday);const presence=useAttendancePresence(company,day);const [roundKey,setRoundKey]=useState('');const roundRef=useRef<PresenceRound|undefined>(undefined);roundRef.current=presence.rounds.find(round=>presenceRoundKey(round)===roundKey);
 useEffect(()=>{setDay(attendanceDay(new Date(presence.now).toISOString()));},[presence.now]);
 const actionRef=useRef(action);actionRef.current=action;
 const lot=useRef('');
 const position=useRef<Position|null>(null);const pending=useRef<Pending|null>(null);const busyRef=useRef(false);const alive=useRef(true);const audio=useRef<AudioContext|null>(null);const last=useRef({qr:'',at:0});const id=useRef(0);
 const beep=useCallback((ok:boolean)=>{try{const ctx=audio.current??new AudioContext();audio.current=ctx;void ctx.resume();const start=ctx.currentTime;[ok?1046:220,ok?1318:155].forEach((f,i)=>{const oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.frequency.value=f;oscillator.type=ok?'sine':'triangle';gain.gain.setValueAtTime(.2,start+i*.13);gain.gain.exponentialRampToValueAtTime(.001,start+i*.13+.18);oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(start+i*.13);oscillator.stop(start+i*.13+.2);});}catch{/* Sound needs a user gesture. */}},[]);
 const perform=useCallback(async(request:Pending)=>{
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setRetry(false);
  try{const result=await attendanceCommand(company,request.payload.action==='presence'?'verify_presence':'scan',request.payload,request.key);pending.current=null;if(!alive.current)return;
    const record=result as {name:string;action:string;occurred_at:string;suggestion:string};setSuggestion(record.suggestion);setHolder(record.name);setFeedback({id:++id.current,text:`${record.action==='presence'?'Presencia verificada':`${actionLabel(record.action)} registrada`} · ${attendanceTime(record.occurred_at)}`,success:true});beep(true);
  }catch(error){if(!alive.current)return;const err=error as {code?:string;message?:string};const uncertain=!err.code||err.message?.includes('Failed to fetch');if(!uncertain)pending.current=null;setRetry(uncertain);setFeedback({id:++id.current,text:uncertain?'Sin conexión. No se confirmó el registro.':err.message??'No se confirmó el registro.',success:false});beep(false);if(err.code==='42501')onRevoked();
  }finally{busyRef.current=false;if(alive.current)setBusy(false);}
 },[company,onRevoked,beep]);
 const scan=useCallback(async(raw:string)=>{
  if(busyRef.current||pending.current)return;const qr=raw.trim(),now=Date.now();if(!qr||(last.current.qr===qr&&now-last.current.at<3000))return;last.current={qr,at:now};setHolder('');
  if(qr.startsWith('TCLOT:')){
   if(actionRef.current!=='remote'){setFeedback({id:++id.current,text:'Selecciona Remoto para identificar el lote.',success:false});return;}
   const code=qr.slice(6);if(!/^[0-9a-f-]{36}$/i.test(code)){setFeedback({id:++id.current,text:'QR de lote inválido.',success:false});return;}
   busyRef.current=true;setBusy(true);try{const {data,error}=await supabase.rpc('attendance_lot_lookup',{_company:company,_code:code});if(error)throw error;const result=data as {name?:string}|null;if(!result?.name)throw new Error('Este lote no pertenece a tu empresa.');lot.current=result.name;if(alive.current)setFeedback({id:++id.current,text:`${result.name} · Esperando QaRd del empleado`,success:true});}catch(error){if(alive.current)setFeedback({id:++id.current,text:(error as Error).message,success:false});}finally{busyRef.current=false;if(alive.current)setBusy(false);}return;
  }
  const payload:Record<string,unknown>={qr,action:actionRef.current};
  if(actionRef.current==='presence'){const round=roundRef.current;if(!round){setFeedback({id:++id.current,text:'Elige la hora de revisión.',success:false});return;}Object.assign(payload,{shift_id:round.shift_id,scheduled_at:round.scheduled_at});}
  if(actionRef.current==='remote'){const p=position.current;if(!p||now-p.at>30000){setFeedback({id:++id.current,text:'Remoto requiere ubicación GPS reciente. Revisa el permiso de ubicación.',success:false});beep(false);return;}Object.assign(payload,p,{gps_age_ms:now-p.at,lot:lot.current||null});}
  const request={key:crypto.randomUUID(),payload};pending.current=request;void perform(request);
 },[perform,beep,company]);
 useEffect(()=>{
  if(action!=='remote'){position.current=null;return;}
  if(!navigator.geolocation){setFeedback({id:++id.current,text:'GPS no disponible en este teléfono.',success:false});return;}
  const watcher=navigator.geolocation.watchPosition(p=>{position.current={latitude:p.coords.latitude,longitude:p.coords.longitude,gps_accuracy:p.coords.accuracy,at:p.timestamp};},()=>{position.current=null;setFeedback({id:++id.current,text:'Permite la ubicación para registrar Remoto.',success:false});},{enableHighAccuracy:true,maximumAge:10000,timeout:15000});
  return()=>navigator.geolocation.clearWatch(watcher);
 },[action]);
 const [fence,setFence]=useState<{radius_m:number|null;distance_m:number|null}|null>(null);
 useEffect(()=>{
  if(!navigator.geolocation)return;let latest:GeolocationPosition|null=null;const send=()=>{const p=latest;void supabase.rpc('attendance_terminal_position' as never,{_company:company,_lat:p?.coords.latitude??null,_lng:p?.coords.longitude??null,_accuracy:p?.coords.accuracy??null} as never).then(({data})=>{if(alive.current)setFence((data as {radius_m:number|null;distance_m:number|null}|null)??null);});};
  const w=navigator.geolocation.watchPosition(p=>{const first=!latest;latest=p;if(first)send();},()=>{},{enableHighAccuracy:true,maximumAge:15000,timeout:20000});
  send();const t=setInterval(send,45000);return()=>{navigator.geolocation.clearWatch(w);clearInterval(t);};
 },[company]);
 const scanRef=useRef(scan);scanRef.current=scan;
 useEffect(()=>{
  alive.current=true;let cancelled=false;let reader:Html5Qrcode|null=null;
  const unlock=()=>{try{const ctx=audio.current??new AudioContext();audio.current=ctx;void ctx.resume();}catch{/* ignore */}};
  window.addEventListener('pointerdown',unlock,{passive:true});
  const timer=setTimeout(()=>{reader=new Html5Qrcode('attendance-reader',{verbose:false});void reader.start({facingMode:'environment'},{fps:12},raw=>{if(!cancelled)scanRef.current(raw);},()=>{}).then(()=>{if(cancelled&&reader?.isScanning)void reader.stop();}).catch(()=>{if(!cancelled)setCameraError('Cámara no disponible. Permite la cámara y vuelve a abrir el lector.');});},200);
  return()=>{alive.current=false;cancelled=true;clearTimeout(timer);window.removeEventListener('pointerdown',unlock);if(reader?.isScanning)void reader.stop().then(()=>reader?.clear()).catch(()=>{});if(audio.current){void audio.current.close();audio.current=null;}pending.current=null;};
 },[]);
 return <main className="attendance-guard" aria-label="Terminal de asistencia">
  <header><h1 className="attendance-guard-company">{companyName}</h1><div className="px-3 pb-2 flex flex-wrap gap-2 items-center"><Button variant={action==='presence'?'default':'outline'} className="flex-1" disabled={busy||retry} onClick={()=>{setAction(current=>current==='presence'?'entry':'presence');setSuggestion('');setFeedback(null);setHolder('');}}>{action==='presence'?'Volver a asistencia':'Verificar presencia'}</Button>{action==='presence'&&<select disabled={busy||retry} aria-label="Hora de revisión" className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background text-foreground px-2 text-sm" value={roundKey} onChange={event=>{setRoundKey(event.target.value);setFeedback(null);setHolder('');}}><option value="">Hora de revisión</option>{presence.rounds.filter(round=>presenceRoundState(round,presence.now)==='open').map(round=><option key={presenceRoundKey(round)} value={presenceRoundKey(round)}>{attendanceTime(round.scheduled_at)} · {round.shift_name}</option>)}</select>}{action!=='presence'&&presence.rounds.some(round=>presenceRoundState(round,presence.now)==='open')&&<span role="status" className="text-sm">Revisión de presencia disponible</span>}{presence.error&&<span role="alert" className="text-sm">{presence.error}</span>}</div></header>
  <section className="attendance-camera"><div className="attendance-camera-view"><div id="attendance-reader"/><div className="attendance-frame" aria-hidden="true"><i/><i/><i/><i/></div></div>
   <div aria-live="polite" aria-atomic="true" className={`attendance-feedback ${feedback?`attendance-feedback-${feedback.success?'success':'error'}`:''}`} key={feedback?.id??0}>
    {cameraError?<span role="alert">{cameraError}</span>:busy?'Registrando…':feedback?<>{feedback.success?<CheckCircle2/>:<XCircle/>}<span>{feedback.text}</span></>:<span>{action==='presence'?'Verificación de presencia':actionLabel(action)} · Esperando QR</span>}
    {holder&&feedback?.success&&<span className="attendance-scan-holder">Titular: {holder}</span>}
    {retry&&<Button variant="outline" size="icon" title="Reintentar el mismo registro" aria-label="Reintentar el mismo registro" onClick={()=>{if(pending.current)void perform(pending.current);}}><RefreshCw/></Button>}
   </div>
  </section>
  <section className="attendance-actions" aria-label="Acciones de asistencia">{actions.map(a=><Button key={a.id} disabled={busy||retry} aria-pressed={action===a.id} data-suggested={suggestion===a.id} title={suggestion===a.id?'Sugerida para el último empleado':a.label} className={`attendance-action attendance-action-${a.id}`} onClick={()=>{actionRef.current=a.id;setAction(a.id);setSuggestion('');}}>{a.label}</Button>)}</section>
 </main>;
}
