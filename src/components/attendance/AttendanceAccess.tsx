import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { attendanceCommand, useAttendance } from './useAttendance';
import AttendanceGuard from './AttendanceGuard';
import './attendance.css';
export default function AttendanceAccess(){const state=useAttendance();const [busy,setBusy]=useState(false);
 if(state.authLoading||state.loading)return <main className="attendance-page"><p role="status">Consultando acceso…</p></main>;
 if(!state.user)return <main className="attendance-page"><h1 className="text-2xl font-bold mb-6">Terminal de asistencia</h1><Button asChild><a href="/auth?redirect=/terminal-asistencia">Iniciar sesión</a></Button></main>;
 // Dueño, RH y supervisor también pueden usar su cuenta como terminal; sólo ellos ven la salida a su empresa.
 if(state.snapshot?.role)return <AttendanceGuard key={`${state.company}-${state.snapshot.test_epoch ?? 0}`} testEpoch={state.snapshot.test_epoch} company={state.company} companyName={state.snapshot.name} onRevoked={state.clear} exitHref={state.snapshot.role==='guard_terminal'?undefined:`/asistencia?attendance_company=${state.company}`}/>;
 return <main className="attendance-page"><h1 className="text-2xl font-bold mb-4">Terminal de asistencia</h1>{state.error&&<p role="alert">{state.error}</p>}{state.companies.filter(c=>c.status==='active').map(c=><Button className="w-full mb-3" key={c.id} onClick={()=>state.setCompany(c.id)}>{c.name}</Button>)}{state.companies.filter(c=>c.status==='pending' && c.role==='guard_terminal').map(c=><Button className="w-full mb-3" key={c.id} disabled={busy} onClick={()=>{setBusy(true);void attendanceCommand(c.id,'accept_invite').then(()=>state.directory()).then(()=>state.setCompany(c.id)).catch(error=>state.setError(error.message)).finally(()=>setBusy(false));}}>Aceptar invitación · {c.name}</Button>)}{!state.companies.some(c=>c.status==='active'||c.role==='guard_terminal')&&<p>No tienes invitaciones de terminal de asistencia.</p>}<Button variant="outline" onClick={()=>{void state.directory();void state.refresh();}}>Revisar acceso</Button><Button variant="link" asChild><a href="/asistencia">Mis invitaciones</a></Button></main>;
}
