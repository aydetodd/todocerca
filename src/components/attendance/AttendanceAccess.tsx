import { Button } from '@/components/ui/button';
import { useAttendance } from './useAttendance';
import AttendanceGuard from './AttendanceGuard';
import './attendance.css';
export default function AttendanceAccess(){const state=useAttendance();
 if(state.authLoading||state.loading)return <main className="attendance-page"><p role="status">Consultando acceso…</p></main>;
 if(!state.user)return <main className="attendance-page"><h1 className="text-2xl font-bold mb-6">Terminal de asistencia</h1><Button asChild><a href="/auth?redirect=/terminal-asistencia">Iniciar sesión</a></Button></main>;
 if(state.snapshot)return <AttendanceGuard company={state.company} onRevoked={state.clear}/>;
 return <main className="attendance-page"><h1 className="text-2xl font-bold mb-4">Terminal de asistencia</h1>{state.error&&<p role="alert">{state.error}</p>}{state.companies.filter(c=>c.status==='active').map(c=><Button className="w-full mb-3" key={c.id} onClick={()=>state.setCompany(c.id)}>{c.name}</Button>)}{!state.companies.length&&<p>No tienes invitaciones activas de asistencia.</p>}<Button variant="outline" onClick={()=>{void state.directory();void state.refresh();}}>Revisar acceso</Button><Button variant="link" asChild><a href="/asistencia">Mis invitaciones</a></Button></main>;
}
