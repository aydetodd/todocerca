import { useCallback, useEffect, useRef, useState } from 'react';
import { startQrCamera } from '@/lib/qrCameraReader';
import { AlertTriangle, CheckCircle2, ChevronLeft, XCircle, RefreshCw, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { actions, actionLabel, attendanceTime, type AttendanceAction, type EventAction } from '@/lib/attendance';
import { attendanceScanSequenceError } from '@/lib/attendanceScanRules';
import { anomalyPost, pendingAnomalies } from '@/lib/attendanceAnomalies';
import { attendanceCommand } from './useAttendance';
import { supabase } from '@/integrations/supabase/client';
import { attendanceDay } from '@/lib/attendance';
import { getHermosilloToday } from '@/lib/utils';
import { presenceRoundKey, presenceRoundState, type PresenceRound } from '@/lib/attendancePresence';
import { useAttendancePresence } from './useAttendancePresence';
import { useAttendanceAnomalies } from './useAttendanceAnomalies';
import type { AttendanceReaderTransport } from '@/lib/attendanceReader';
type Pending={epoch:number;key:string;operation:string;payload:Record<string,unknown>};
type Feedback={id:number;text:string;success:boolean};
type RecentScan={name:string;lastAction:EventAction;actions:Set<AttendanceAction>};
type GuardMode='attendance'|'presence'|'anomalies';
export default function AttendanceGuard({company,companyName,testEpoch=0,onRevoked,exitHref,transport}:{company:string;companyName:string;testEpoch?:number;onRevoked:()=>void;exitHref?:string;transport?:AttendanceReaderTransport}) {
 const [mode,setMode]=useState<GuardMode>('attendance');const [action,setAction]=useState<AttendanceAction>('entry');const [suggestion,setSuggestion]=useState<string>('');const [feedback,setFeedback]=useState<Feedback|null>(null);const [holder,setHolder]=useState('');const [cameraError,setCameraError]=useState('');const [retry,setRetry]=useState(false);const [busy,setBusy]=useState(false);
 const [day,setDay]=useState(getHermosilloToday);const presence=useAttendancePresence(company,day,transport);const anomalies=useAttendanceAnomalies(company,day,transport);const [roundKey,setRoundKey]=useState('');const [anomalyId,setAnomalyId]=useState('');const roundRef=useRef<PresenceRound|undefined>(undefined);roundRef.current=presence.rounds.find(round=>presenceRoundKey(round)===roundKey);
 useEffect(()=>{setDay(attendanceDay(new Date(presence.now).toISOString()));},[presence.now]);
 const modeRef=useRef(mode);modeRef.current=mode;
 const actionRef=useRef(action);actionRef.current=action;
 const anomalyRef=useRef(anomalyId);anomalyRef.current=anomalyId;
 const pending=useRef<Pending|null>(null);const busyRef=useRef(false);const alive=useRef(true);const audio=useRef<AudioContext|null>(null);const last=useRef({qr:'',at:0});const recent=useRef(new Map<string,RecentScan>());const id=useRef(0);
 const beep=useCallback((ok:boolean)=>{try{const ctx=audio.current??new AudioContext();audio.current=ctx;void ctx.resume();const start=ctx.currentTime;[ok?1046:220,ok?1318:155].forEach((f,i)=>{const oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.frequency.value=f;oscillator.type=ok?'sine':'triangle';gain.gain.setValueAtTime(.2,start+i*.13);gain.gain.exponentialRampToValueAtTime(.001,start+i*.13+.18);oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(start+i*.13);oscillator.stop(start+i*.13+.2);});}catch{/* Sound needs a user gesture. */}},[]);
 const perform=useCallback(async(request:Pending,automatic=false)=>{
  if(request.epoch!==testEpoch)return;
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setRetry(false);
  let timeout=0;
  try{const result=await Promise.race([
    transport?transport(request.operation,{...request.payload,_test_epoch:request.epoch},request.key):attendanceCommand(company,request.operation,{...request.payload,_test_epoch:request.epoch},request.key),
    new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(new Error('La confirmación tardó demasiado.')),12000);}),
   ]).finally(()=>window.clearTimeout(timeout));pending.current=null;if(!alive.current)return;
    if(transport){void presence.refresh();void anomalies.refresh();}
    const record=result as {name?:string;action?:string;status?:string;occurred_at:string;suggestion?:string};
    if(request.operation==='resolve_anomaly'){
      const verified=record.status==='verified';
      setAnomalyId('');setHolder('');setSuggestion('');
      setFeedback({id:++id.current,text:`${verified?`Verificado / Correcto · ${record.name??''}`:'Ausente en puesto registrado'} · ${attendanceTime(record.occurred_at)}`,success:true});
      beep(true);return;
    }
    if(record.action!=='presence'){
      const scannedAction=record.action as AttendanceAction;const qr=String(request.payload.qr);const prior=recent.current.get(qr);const closing=['exit','extra_exit','remote_end'].includes(record.action??'');const recorded=new Set(closing?[]:(prior?.actions??[]));recorded.add(scannedAction);
      recent.current.set(qr,{name:record.name??'',lastAction:scannedAction,actions:recorded});
    }
    setSuggestion(record.suggestion??'');setHolder(record.name??'');setFeedback({id:++id.current,text:`${record.action==='presence'?'Presencia verificada':`${actionLabel(record.action??'')} registrada`} · ${attendanceTime(record.occurred_at)}`,success:true});beep(true);
  }catch(error){if(!alive.current)return;const err=error as {code?:string;message?:string};const uncertain=!err.code||err.message?.includes('Failed to fetch');if(!uncertain)pending.current=null;setRetry(uncertain);setFeedback({id:++id.current,text:uncertain?'Sin conexión. Reintentando el mismo registro…':err.message??'No se confirmó el registro.',success:false});if(!automatic||!uncertain)beep(false);if(err.code==='42501')onRevoked();
  }finally{busyRef.current=false;if(alive.current)setBusy(false);}
 },[company,onRevoked,beep,testEpoch,transport,presence.refresh,anomalies.refresh]);
 useEffect(()=>{if(!retry)return;const timer=window.setTimeout(()=>{if(pending.current&&!busyRef.current)void perform(pending.current,true);},2000);return()=>window.clearTimeout(timer);},[retry,perform]);
 const resolve=useCallback((target:string,result:'verified'|'absent',qr?:string)=>{
  if(busyRef.current||pending.current)return;
  const request:Pending={epoch:testEpoch,key:crypto.randomUUID(),operation:'resolve_anomaly',payload:{anomaly_id:target,result,...(qr?{qr}:{})}};
  pending.current=request;void perform(request);
 },[perform,testEpoch]);
 const scan=useCallback(async(raw:string)=>{
  if(busyRef.current||pending.current)return;const qr=raw.trim(),now=Date.now();if(!qr||(last.current.qr===qr&&now-last.current.at<3000))return;last.current={qr,at:now};setHolder('');
  if(modeRef.current==='anomalies'){const target=anomalyRef.current;if(!target){setFeedback({id:++id.current,text:'Elige la alerta que vas a comprobar.',success:false});beep(false);return;}resolve(target,'verified',qr);return;}
  const payload:Record<string,unknown>={qr,action:actionRef.current};
  if(modeRef.current==='presence'){const round=roundRef.current;if(!round){setFeedback({id:++id.current,text:'Elige la hora de revisión.',success:false});return;}delete payload.action;Object.assign(payload,{shift_id:round.shift_id,scheduled_at:round.scheduled_at});const request:Pending={epoch:testEpoch,key:crypto.randomUUID(),operation:'verify_presence',payload};pending.current=request;void perform(request);return;}
  const prior=recent.current.get(qr);const error=attendanceScanSequenceError(actionRef.current,prior?.lastAction,prior?.actions.has(actionRef.current));if(error){setFeedback({id:++id.current,text:`${prior?.name?`${prior.name} · `:''}${error}`,success:false});setSuggestion('');beep(false);return;}
  const request:Pending={epoch:testEpoch,key:crypto.randomUUID(),operation:'scan',payload};pending.current=request;void perform(request);
 },[perform,beep,testEpoch,resolve]);
 useEffect(()=>{pending.current=null;recent.current.clear();last.current={qr:'',at:0};setRetry(false);setFeedback(null);setHolder('');setSuggestion('');setAnomalyId('');setMode('attendance');},[testEpoch]);
 const [fence,setFence]=useState<{radius_m:number|null;distance_m:number|null}|null>(null);
 useEffect(()=>{
  if(!navigator.geolocation)return;let latest:GeolocationPosition|null=null;const send=()=>{const p=latest;if(transport){void transport('position',{latitude:p?.coords.latitude??null,longitude:p?.coords.longitude??null,accuracy:p?.coords.accuracy??null}).then(data=>{if(alive.current)setFence((data as {radius_m:number|null;distance_m:number|null}|null)??null);}).catch(error=>{if(error.code==='42501')onRevoked();});}else{void supabase.rpc('attendance_terminal_position' as never,{_company:company,_lat:p?.coords.latitude??null,_lng:p?.coords.longitude??null,_accuracy:p?.coords.accuracy??null} as never).then(({data})=>{if(alive.current)setFence((data as {radius_m:number|null;distance_m:number|null}|null)??null);});}};
  const w=navigator.geolocation.watchPosition(p=>{const first=!latest;latest=p;if(first)send();},()=>{},{enableHighAccuracy:true,maximumAge:15000,timeout:20000});
  send();const t=setInterval(send,45000);return()=>{navigator.geolocation.clearWatch(w);clearInterval(t);};
 },[company,transport,onRevoked]);
 const videoRef=useRef<HTMLVideoElement>(null);const scanRef=useRef(scan);scanRef.current=scan;
 useEffect(()=>{
  alive.current=true;let cancelled=false;let stopCamera:(()=>void)|null=null;
  const unlock=()=>{try{const ctx=audio.current??new AudioContext();audio.current=ctx;void ctx.resume();}catch{/* ignore */}};
  window.addEventListener('pointerdown',unlock,{passive:true});
  const timer=setTimeout(()=>{const video=videoRef.current;if(!video)return;startQrCamera(video,raw=>{if(!cancelled)scanRef.current(raw);}).then(stop=>{if(cancelled)stop();else stopCamera=stop;}).catch(()=>{if(!cancelled)setCameraError('Cámara no disponible. Permite la cámara y vuelve a abrir el lector.');});},200);
  return()=>{alive.current=false;cancelled=true;clearTimeout(timer);window.removeEventListener('pointerdown',unlock);stopCamera?.();if(audio.current){void audio.current.close();audio.current=null;}pending.current=null;};
 },[]);
 const openPresenceRounds=presence.rounds.filter(round=>presenceRoundState(round,presence.now)==='open');
 const alerts=pendingAnomalies(anomalies.anomalies);const selected=alerts.find(anomaly=>anomaly.id===anomalyId);
 return <main className="attendance-guard" aria-label="Terminal de asistencia">
  <section className="attendance-camera">
   <div className="attendance-camera-view">
    <div id="attendance-reader"><video ref={videoRef} playsInline muted autoPlay/></div>
    <div className="attendance-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    <div className="attendance-guard-identity">
     <h1 className="attendance-guard-company">{companyName}</h1>
     <div className="attendance-guard-tools">
     {exitHref&&<Button variant="outline" size="icon" className="attendance-presence-action" asChild title="Volver a mi empresa"><a href={exitHref} aria-label="Volver a mi empresa"><ChevronLeft aria-hidden="true"/></a></Button>}
     <Button
      variant="outline"
      size="icon"
      className="attendance-presence-action"
      aria-label={mode==='presence'?'Volver a asistencia':'Abrir revisión de presencia'}
      title={mode==='presence'?'Volver a asistencia':'Revisión de presencia'}
      aria-pressed={mode==='presence'}
      disabled={busy||retry}
      onClick={()=>{setMode(current=>current==='presence'?'attendance':'presence');setAnomalyId('');setSuggestion('');setFeedback(null);setHolder('');}}
     >
      <ScanLine aria-hidden="true"/>
      {mode!=='presence'&&openPresenceRounds.length>0&&<span className="attendance-presence-dot" role="status" aria-label="Revisión de presencia disponible"/>}
     </Button>
     <Button
      variant="outline"
      size="icon"
      className="attendance-presence-action"
      aria-label={mode==='anomalies'?'Volver a asistencia':'Abrir verificación por anomalías'}
      title={mode==='anomalies'?'Volver a asistencia':'Verificación por anomalías'}
      aria-pressed={mode==='anomalies'}
      disabled={busy||retry}
      onClick={()=>{setMode(current=>current==='anomalies'?'attendance':'anomalies');setAnomalyId('');setSuggestion('');setFeedback(null);setHolder('');}}
     >
      <AlertTriangle aria-hidden="true"/>
      {mode!=='anomalies'&&alerts.length>0&&<span className="attendance-presence-dot" role="status" aria-label={`${alerts.length} alertas por comprobar`}/>}
     </Button>
     </div>
    </div>
    {(mode==='presence'||mode==='anomalies'||presence.error||anomalies.error)&&<div className="attendance-presence-panel">
     {mode==='presence'&&<select disabled={busy||retry} aria-label="Hora de revisión" value={roundKey} onChange={event=>{setRoundKey(event.target.value);setFeedback(null);setHolder('');}}><option value="">Hora de revisión</option>{openPresenceRounds.map(round=><option key={presenceRoundKey(round)} value={presenceRoundKey(round)}>{attendanceTime(round.scheduled_at)} · {round.shift_name}</option>)}</select>}
     {mode==='anomalies'&&<div className="attendance-anomaly-list">
      {!alerts.length?<p>Sin alertas por comprobar en el turno.</p>:alerts.map(anomaly=><div key={anomaly.id} className="attendance-anomaly-item" data-selected={anomalyId===anomaly.id}>
       <button type="button" className="attendance-anomaly-pick" disabled={busy||retry} onClick={()=>{setAnomalyId(anomaly.id);setFeedback(null);setHolder('');}}>
        <strong>{anomaly.employee.name}</strong>
        <span>{anomalyPost(anomaly.employee)||'—'} · con {anomaly.other.name} · {Number(anomaly.gap_seconds).toFixed(1)} s</span>
        <em>Ráfaga verificable · {anomaly.occurrences}a vez en la semana</em>
       </button>
       <Button variant="outline" size="sm" disabled={busy||retry} onClick={()=>resolve(anomaly.id,'absent')}>Ausente en puesto</Button>
      </div>)}
     </div>}
     {presence.error&&<span role="alert">{presence.error}</span>}
     {anomalies.error&&<span role="alert">{anomalies.error}</span>}
    </div>}
   </div>
   <div aria-live="polite" aria-atomic="true" className={`attendance-feedback ${feedback?`attendance-feedback-${feedback.success?'success':'error'}`:''}`} key={feedback?.id??0}>
    {cameraError?<span role="alert">{cameraError}</span>:busy?'Registrando…':feedback?<>{feedback.success?<CheckCircle2/>:<XCircle/>}<span>{feedback.text}</span></>:<span>{mode==='anomalies'?(selected?`Escanea la tarjeta de ${selected.employee.name}`:'Verificación por anomalías · Elige una alerta'):mode==='presence'?'Verificación de presencia':`${actionLabel(action)} · Esperando QR`}</span>}
    {holder&&feedback?.success&&<span className="attendance-scan-holder">Titular: {holder}</span>}
    {retry&&<Button variant="outline" size="icon" title="Reintentar el mismo registro" aria-label="Reintentar el mismo registro" onClick={()=>{if(pending.current)void perform(pending.current);}}><RefreshCw/></Button>}
   </div>
  </section>
  <section className="attendance-actions" aria-label="Acciones de asistencia">{actions.map(a=><Button key={a.id} disabled={busy||retry} aria-pressed={mode==='attendance'&&action===a.id} data-suggested={suggestion===a.id} title={suggestion===a.id?'Sugerida para el último empleado':a.label} className={`attendance-action attendance-action-${a.id}`} onClick={()=>{setMode('attendance');actionRef.current=a.id;setAction(a.id);setSuggestion('');}}>{a.label}</Button>)}
   <Button className="attendance-action attendance-action-verification" disabled={busy||retry} aria-pressed={mode==='anomalies'} onClick={()=>{setMode(current=>current==='anomalies'?'attendance':'anomalies');setAnomalyId('');setSuggestion('');setFeedback(null);setHolder('');}}><AlertTriangle aria-hidden="true"/>Verificación{alerts.length>0?` · ${alerts.length}`:''}</Button>
  </section>
  </main>;
}
