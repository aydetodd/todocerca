import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, KeyRound, QrCode, ShieldCheck, UserRound } from 'lucide-react';
import { BrandIcon } from '@/components/BrandIcon';
import { Button } from '@/components/ui/button';
const AttendanceReaderAccess = lazy(() => import('@/components/attendance/AttendanceReaderAccess'));

export default function AttendanceTerminalEntry() {
  const [invitationOpen, setInvitationOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background text-foreground pb-40">
      <header className="bg-secondary text-secondary-foreground">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><BrandIcon className="h-9 w-9" /><span className="font-bold">TodoCerca</span></div>
          <Link to="/landing" className="inline-flex items-center gap-1 text-sm underline underline-offset-4"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Portada</Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"><QrCode className="h-9 w-9" aria-hidden="true" /></div>
          <p className="text-primary font-semibold text-sm mb-2">Reloj checador digital</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground">Abrir terminal del reloj</h1>
          <p className="text-muted-foreground mt-3">Elige cómo entrar al lector de asistencia de tu empresa.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <section className="rounded-2xl border-2 border-primary bg-card p-5 sm:p-6 shadow-sm flex flex-col">
            <UserRound className="text-primary h-7 w-7 mb-4" aria-hidden="true" />
            <h2 className="text-xl font-bold">Tengo cuenta</h2>
            <p className="text-muted-foreground mt-2 mb-5 text-sm">Entra con tu cuenta de TodoCerca y acepta la invitación de tu empresa. Si ya tienes acceso, abre tu lector.</p>
            <Button asChild className="mt-auto w-full h-auto py-3 whitespace-normal"><a href="/terminal-asistencia">Entrar con mi cuenta<ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" /></a></Button>
          </section>
          <section className="rounded-2xl border bg-card p-5 sm:p-6 shadow-sm flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4"><KeyRound className="text-primary h-7 w-7" aria-hidden="true" /><span className="text-xs font-semibold rounded-full bg-muted px-3 py-1">Solo con autorización</span></div>
            <h2 className="text-xl font-bold">Tengo invitación sin registro</h2>
            <p className="text-muted-foreground mt-2 mb-5 text-sm">Acceso exclusivo para una terminal invitada, sin crear un perfil general de TodoCerca.</p>
            <Button variant="outline" className="mt-auto w-full h-auto py-3 whitespace-normal" aria-expanded={invitationOpen} aria-controls="terminal-invitation-access" onClick={() => setInvitationOpen(!invitationOpen)}>Entrar con invitación</Button>
          </section>
        </div>
        {invitationOpen && <div id="terminal-invitation-access"><Suspense fallback={<p role="status">Abriendo acceso de terminal…</p>}><AttendanceReaderAccess /></Suspense></div>}
        <div className="flex gap-3 mt-6 rounded-xl bg-muted p-4 text-sm text-muted-foreground"><ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><p>El lector requiere autorización de tu empresa. Entrar desde la portada no permite ver empleados ni registrar checadas sin permiso.</p></div>
        <Button asChild variant="link" className="mt-5 h-auto whitespace-normal text-center w-full"><Link to="/manual-reloj-checador-digital-2027"><BookOpen className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />Leer y descargar el manual sin registrarme</Link></Button>
      </main>
    </div>
  );
}