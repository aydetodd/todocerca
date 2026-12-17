import { useEffect } from 'react';
import { ArrowLeft, ArrowUp, BookOpen, Download, ExternalLink, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import manual from '@/content/attendanceManual2027.json';
import coverImage from '@/assets/hero-gradient-background.jpg';

const pdfUrl = '/downloads/Manual-Reloj-Checador-Digital-2027-v3-color.pdf';

export default function AttendanceManual() {
  useEffect(() => {
    document.title = `${manual.title} 2027 | TodoCerca`;
    const description = 'Manual actualizado del Reloj checador digital de TodoCerca: empresa, empleados, turnos, tempocerca, terminal, gafetes PDF y reportes. Lectura pública y descarga.';
    for (const [attribute, name, content] of [
      ['name', 'description', description], ['property', 'og:title', document.title],
      ['property', 'og:description', description], ['property', 'og:type', 'article'],
      ['property', 'og:url', manual.url], ['name', 'twitter:card', 'summary'],
      ['name', 'twitter:title', document.title], ['name', 'twitter:description', description],
    ]) {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
      if (!tag) { tag = document.createElement('meta'); tag.setAttribute(attribute, name); document.head.appendChild(tag); }
      tag.content = content;
    }
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = manual.url;
    if (window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, []);

  const contents = <ol className="text-sm leading-relaxed">{manual.chapters.map((chapter, index) => <li key={chapter.id}><a href={`#${chapter.id}`} className="block underline-offset-4 hover:underline"><span className="mr-2 tabular-nums font-bold text-primary">{String(index + 1).padStart(2, '0')}</span>{chapter.title}</a></li>)}</ol>;

  return <div className="attendance-manual min-h-screen" id="arriba">
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/landing" className="flex items-center gap-2 font-semibold"><img src="/icon-boot.png" alt="" className="h-12 w-12 object-contain" /><span className="text-xl">TodoCerca</span></a>
        <Button asChild variant="ghost" size="sm"><a href="/landing"><ArrowLeft aria-hidden="true" />Inicio</a></Button>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 pt-8 pb-40 sm:px-8">
      <img src={coverImage} alt="Siluetas de personas sobre la red turquesa de TodoCerca" className="manual-cover-image" />
      <div className="manual-cover">
        <img src="/icon-boot.png" alt="" className="mx-auto mb-4 h-16 w-16 object-contain" />
        <p className="manual-edition mb-3 text-sm font-semibold">TODOCERCA · Manual de usuario · Edición 2027</p>
        <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">{manual.title}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed">Para dueños, Recursos Humanos, supervisores y terminales operativas. Desde el alta de tu empresa hasta la descarga de reportes.</p>
        <p className="mt-3 text-sm text-muted-foreground">Versión {manual.edition} · Actualizado el <time dateTime="2026-12-16">{manual.updated}</time> · Sin registro para leer</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="manual-download"><a href={pdfUrl} download="Manual-Reloj-Checador-Digital-2027-v3-color.pdf"><Download aria-hidden="true" />Descargar manual PDF</a></Button>
          <Button asChild variant="outline" className="manual-open"><a href="/asistencia"><ExternalLink aria-hidden="true" />Ir al reloj checador</a></Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">El reloj requiere una cuenta. Este manual y su PDF son públicos.</p>
      </div>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Índice del manual" className="manual-index lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
          <details className="lg:hidden"><summary className="cursor-pointer text-base font-semibold">Contenido · {manual.chapters.length} capítulos</summary><div>{contents}</div></details>
          <div className="hidden lg:block"><h2 className="flex items-center gap-2 font-semibold"><BookOpen className="h-5 w-5" aria-hidden="true" />Contenido</h2>{contents}</div>
        </nav>
        <article className="min-w-0 space-y-10">
          {manual.chapters.map((chapter, index) => <section key={chapter.id} id={chapter.id} className="scroll-mt-6 border-b border-border pb-9">
            <p className="mb-2 text-xs font-semibold uppercase text-primary">Capítulo {String(index + 1).padStart(2, '0')}</p>
            <h2 className="manual-chapter-title text-2xl font-semibold leading-snug">{chapter.title}</h2>
            <p className="manual-intro mt-4 leading-relaxed">{chapter.intro}</p>
            {chapter.blocks.map(block => <div key={block.title} className="manual-block mt-6">
              <h3 className="mb-3 text-lg font-semibold leading-snug">{block.title}</h3>
              <ul className="list-disc space-y-3 pl-5 leading-relaxed text-muted-foreground">{block.items.map(item => <li key={item}>{item}</li>)}</ul>
            </div>)}
            <a href="#arriba" className="mt-6 inline-flex items-center gap-1.5 text-xs text-primary underline underline-offset-4"><ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />Volver al inicio</a>
          </section>)}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Manual para guardar y consultar</h2>
            <Button asChild><a href={pdfUrl} download="Manual-Reloj-Checador-Digital-2027-v3-color.pdf"><Download aria-hidden="true" />Descargar manual PDF</a></Button>
            <p className="text-sm leading-relaxed text-muted-foreground">Este documento explica la operación. No sustituye la revisión laboral, fiscal ni de nómina de tu empresa.</p>
            <a className="inline-flex max-w-full items-center gap-2 break-all text-sm text-primary underline underline-offset-4" href="mailto:soporte@todocerca.mx"><Mail className="h-4 w-4 shrink-0" aria-hidden="true" />soporte@todocerca.mx</a>
          </div>
        </article>
      </div>
    </main>
    <footer className="border-t border-border px-5 py-6"><div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground"><span>TodoCerca · Manual 2027</span><a href="/privacidad" className="underline underline-offset-4">Política de Privacidad</a><a href="/condiciones-del-servicio" className="underline underline-offset-4">Condiciones del Servicio</a></div></footer>
  </div>;
}