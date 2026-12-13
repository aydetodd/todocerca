import { useEffect } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';

const sections = [
  { id: 'alcance', title: '1. Qué ofrece TodoCerca', paragraphs: [
    'TodoCerca permite consultar transporte, utilizar Tracking GPS, gestionar el Reloj checador digital y encontrar productos y servicios en Marketplace. Algunas funciones requieren una cuenta, permisos del dispositivo, una invitación o un pago, según el servicio.',
    'Las funciones identificadas como «Próximamente» no se ofrecen como disponibles. QaRd financiera está pausada: esta página no ofrece custodia de dinero, cuentas bancarias, recargas, transferencias ni cobros financieros QaRd. Los gafetes no monetarios del Reloj checador son independientes de esas funciones.',
  ] },
  { id: 'cuentas', title: '2. Cuenta y uso responsable', paragraphs: [
    'Proporciona datos correctos y mantén protegidas tu contraseña y tus claves de acceso. No uses documentos ajenos ni suplantes a otra persona. Actúa únicamente en nombre de un negocio o una empresa cuando tengas autorización para hacerlo.',
    'No uses TodoCerca para fraude, acoso, explotación de menores, acceso no autorizado o actividades ilegales. No publiques armas, drogas, productos robados o falsificados ni servicios sujetos a autorización sin contar con ella. Respeta los derechos de otras personas y no publiques sus datos sin una base válida.',
  ] },
  { id: 'clientes', title: '3. Condiciones para clientes', paragraphs: [
    'Antes de acordar una compra o un servicio, confirma con el proveedor el precio total, disponibilidad, características, entrega, cancelación, garantía y comprobante. Una publicación, un apartado o una cita no sustituyen esa confirmación.',
    'El proveedor es responsable de lo que vende y de cumplir lo acordado. TodoCerca facilita el contacto y las herramientas de gestión; no se presenta como vendedor de los productos anunciados ni garantiza ventas, calidad, existencias o entrega por parte de terceros.',
    'Para una inconformidad sobre el producto o servicio, conserva los comprobantes y contacta al proveedor. Para problemas con la plataforma o contenido indebido, contacta a TodoCerca. Estas condiciones no eliminan los derechos que te reconozca la legislación aplicable ni las responsabilidades que correspondan a TodoCerca.',
  ] },
  { id: 'proveedores', title: '4. Registro y obligaciones de proveedores', paragraphs: [
    'Para el nuevo registro de un proveedor de Marketplace, primero se debe confirmar la suscripción. Después se completa la confirmación de CURP e INE, el cotejo de e.firma y el registro del negocio, su ubicación y sus productos. Pagar por sí solo no publica una vitrina ni sustituye los pasos pendientes.',
    'La vitrina utiliza la ubicación y los productos registrados para aparecer en el mapa. El proveedor debe mantener correctos sus datos, precios, unidades y disponibilidad, y contar con los permisos y derechos necesarios para ofrecer sus productos o servicios.',
    'El cotejo de e.firma se realiza localmente: la llave privada y su contraseña no se envían ni se guardan en el registro. Se conserva el resultado necesario para el alta, como RFC, titular, tipo de persona y vencimiento. El cotejo no acredita por sí solo la identidad de quien opera, la no revocación ante el SAT ni una aprobación del SAT o una verificación biométrica.',
    'Una suscripción o una revisión documental no constituyen una recomendación de TodoCerca ni garantizan ventas, posicionamiento, solvencia o cumplimiento de todas las obligaciones del proveedor. El alta de Marketplace no activa QaRd financiera.',
  ] },
  { id: 'pagos', title: '5. Suscripciones y pagos de la plataforma', paragraphs: [
    'Revisa el plan, precio, moneda, duración, capacidad y condiciones que se muestran antes de confirmar el pago. Los pagos de suscripción del registro de Marketplace se procesan con Stripe y su confirmación se comprueba antes de permitir continuar el alta.',
    'Consulta en la confirmación de compra si existe renovación y las condiciones para cancelarla. Estas condiciones no establecen descuentos, comisiones, períodos de prueba, reembolsos automáticos ni plazos de devolución adicionales a los que se informen expresamente en la compra o correspondan por ley.',
    'Si un cargo no se refleja o necesitas aclarar una cancelación o devolución, escribe a soporte con la referencia del pago; no envíes contraseñas, números completos de tarjeta, llaves privadas ni códigos de seguridad. La suscripción de la vitrina es distinta del pago que acuerdes con un proveedor por sus productos.',
  ] },
  { id: 'reloj', title: '6. Reloj checador digital', paragraphs: [
    'El Reloj registra asistencia y permite consultar turnos y reportes según los permisos de cada empresa. Sus gafetes no contienen dinero ni requieren activar QaRd financiera. Los espacios adquiridos y las funciones de asistencia se gestionan por separado de Marketplace.',
    'La empresa es responsable de autorizar el acceso a sus registros, informar a sus empleados sobre el uso de sus datos y revisar la configuración de jornadas y reportes. Los registros y cálculos de la herramienta no sustituyen la revisión laboral, la nómina ni una certificación de cumplimiento legal. Una revisión de presencia sin escaneo no demuestra por sí sola una ausencia.',
  ] },
  { id: 'transporte', title: '7. Transporte y Tracking GPS', paragraphs: [
    'Los mapas muestran la información disponible de rutas y ubicaciones operativas. Su precisión y actualización dependen del dispositivo, permisos, señal GPS, conexión y datos recibidos. No garantizan un tiempo exacto de llegada ni seguimiento continuo cuando el dispositivo deja de transmitir.',
    'Comparte tu ubicación únicamente con personas autorizadas y revisa los permisos de tu dispositivo. Los transportistas son responsables de su operación y de informar sus condiciones de servicio. TodoCerca no sustituye a los servicios de emergencia.',
  ] },
  { id: 'contenido', title: '8. Publicaciones e incidencias', paragraphs: [
    'Publica únicamente contenido propio o que tengas derecho a usar. La información que decides anunciar en una vitrina, incluidos productos y ubicación comercial, se utiliza para mostrarla a quienes consultan Marketplace.',
    'TodoCerca puede restringir cuentas o publicaciones que incumplan estas condiciones, vulneren derechos o representen un riesgo de seguridad. Puedes solicitar una aclaración por el correo de soporte. No se promete un plazo fijo de revisión ni una resolución automática.',
  ] },
  { id: 'disponibilidad', title: '9. Disponibilidad, cambios y derechos', paragraphs: [
    'El servicio puede verse afectado por mantenimiento, errores, fallas de conexión o servicios externos. Las funciones pueden cambiar; consulta siempre lo que aparece disponible en tu versión y las condiciones de tu compra.',
    'Esta página muestra su fecha de actualización. Los cambios no eliminan derechos adquiridos ni obligaciones legales. No se fija aquí una jurisdicción exclusiva, una renuncia general a responsabilidades ni una política de reembolso que no haya sido confirmada.',
  ] },
];

export default function CondicionesServicio() {
  useEffect(() => {
    document.title = 'Condiciones del Servicio | TodoCerca';
    const description = 'Condiciones de TodoCerca para clientes y proveedores: Marketplace, suscripciones, Reloj checador, transporte, GPS y uso de datos.';
    for (const [attribute, name, content] of [
      ['name', 'description', description], ['property', 'og:title', document.title],
      ['property', 'og:description', description], ['property', 'og:type', 'website'],
      ['property', 'og:url', 'https://todocerca.mx/condiciones-del-servicio'],
      ['name', 'twitter:card', 'summary'], ['name', 'twitter:title', document.title], ['name', 'twitter:description', description],
    ]) {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
      if (!tag) { tag = document.createElement('meta'); tag.setAttribute(attribute, name); document.head.appendChild(tag); }
      tag.content = content;
    }
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = 'https://todocerca.mx/condiciones-del-servicio';
  }, []);

  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5">
        <a href="/landing" className="flex items-center gap-3 text-xl font-semibold"><img src="/icon-boot.png" alt="" className="h-12 w-12 object-contain" />TodoCerca</a>
        <a href="/landing" className="inline-flex items-center gap-2 text-sm text-primary underline underline-offset-4"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Inicio</a>
      </div>
    </header>
    <main className="mx-auto max-w-5xl px-5 pt-10 pb-40 sm:px-8">
      <div className="max-w-3xl space-y-4 border-b border-border pb-8">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">Condiciones del Servicio</h1>
        <p className="text-lg leading-relaxed">Para clientes, proveedores y usuarios de TodoCerca.</p>
        <p className="text-sm text-muted-foreground">Última actualización: <time dateTime="2026-12-13">13 de diciembre de 2026</time>.</p>
        <p className="leading-relaxed text-muted-foreground">Lee estas condiciones antes de registrarte, contratar una función o publicar. Describen el uso de TodoCerca y las responsabilidades de cada participante, sin sustituir las condiciones específicas de una compra ni los derechos que reconoce la ley.</p>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Contenido de las condiciones" className="self-start border-b border-border pb-6 lg:sticky lg:top-6 lg:border-b-0">
          <h2 className="mb-4 font-semibold">Contenido</h2>
          <ul className="space-y-3 text-sm leading-relaxed">{sections.map(section => <li key={section.id}><a href={`#${section.id}`} className="text-primary underline underline-offset-4">{section.title}</a></li>)}<li><a href="#datos" className="text-primary underline underline-offset-4">10. Datos y servicios externos</a></li><li><a href="#contacto" className="text-primary underline underline-offset-4">11. Contacto</a></li></ul>
        </nav>
        <div className="min-w-0 space-y-8">
          {sections.map(section => <section key={section.id} id={section.id} className="scroll-mt-6 border-b border-border pb-8"><h2 className="mb-4 text-xl font-semibold leading-snug">{section.title}</h2><div className="space-y-4 leading-relaxed text-muted-foreground">{section.paragraphs.map(p => <p key={p}>{p}</p>)}</div></section>)}
          <section id="datos" className="scroll-mt-6 space-y-4 border-b border-border pb-8 leading-relaxed text-muted-foreground">
            <h2 className="text-xl font-semibold text-foreground">10. Datos y servicios externos</h2>
            <p>Esta sección explica los servicios identificados en TodoCerca. Consulta también la <a href="/privacidad" className="text-primary underline underline-offset-4">Política de Privacidad</a> para información sobre tus datos y cómo solicitar acceso, corrección o eliminación.</p>
            <h3 className="font-semibold text-foreground">Cuenta, documentos y funciones operativas</h3>
            <p>Supabase presta servicios de acceso a cuentas, almacenamiento y sincronización. Recibe los datos necesarios para esas funciones, como información de perfil, registros de negocio, productos, mensajes y, según el servicio utilizado, ubicación, asistencia y resultados documentales. Al iniciar sesión, se guarda información de sesión en el navegador para mantener el acceso.</p>
            <p>Las consultas de identidad utilizan Verificamex; reciben los datos necesarios para la consulta de CURP o INE solicitada. Los resultados se conservan para revisión y confirmación. La e.firma se coteja localmente como se explica en el apartado de proveedores.</p>
            <p>Stripe recibe los datos necesarios para procesar una suscripción, incluidos los datos de pago que introduzcas en su página. TodoCerca utiliza la referencia y el estado de la suscripción para comprobar el acceso contratado.</p>
            <p>Los mapas usan servicios cartográficos externos y las búsquedas de direcciones pueden consultar Nominatim de OpenStreetMap, que recibe el texto de la dirección buscada. Esos servicios reciben las solicitudes necesarias para mostrar el mapa o localizar una dirección. Los permisos GPS se utilizan para la función que actives; esta página pública no solicita tu ubicación.</p>
            <h3 className="font-semibold text-foreground">Estadísticas de Lovable</h3>
            <p>Registramos clics y otras acciones de cada visitante, salvo que su navegador envíe una señal de Control Global de Privacidad (Global Privacy Control).</p>
            <p>Contamos estadísticas básicas de visita de cada visitante: páginas visitadas, tiempo en la página, velocidad de carga y errores. Esto no usa cookies ni te identifica.</p>
            <p>Las estadísticas de Lovable no usan cookies, no guardan nada en tu dispositivo, no conservan direcciones IP y no identifican a los visitantes. Registran páginas visitadas, procedencia de las visitas, país, navegador, sistema operativo, tipo de dispositivo, duración de la visita, velocidad de carga, errores y clics en botones y enlaces. Los datos detallados se conservan durante 90 días y los resúmenes diarios durante un año.</p>
            <p>Lovable recopila estos datos para nosotros. Su <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">política de privacidad</a> explica cómo los trata.</p>
            <h3 className="font-semibold text-foreground">Google y almacenamiento del sitio</h3>
            <p>El sitio carga Google Analytics 4 para medir visitas y eventos de uso, como búsquedas e interacciones con mapas o suscripciones. Google recibe información de esas visitas y eventos y puede guardar cookies de medición en el navegador. También se cargan fuentes de Google Fonts, por lo que Google recibe las solicitudes de esos archivos. Estos servicios son distintos de las estadísticas de Lovable. Consulta la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">política de privacidad de Google</a>.</p>
            <p>Nuestro proveedor de alojamiento establece una cookie estrictamente necesaria. Garantiza que cada página que cargues corresponda a la misma versión del sitio. No contiene información sobre ti y vence en un máximo de 7 días.</p>
            <p>TodoCerca también conserva archivos del sitio para facilitar su carga y preferencias locales, como el tema visual y contadores estimados de consumo de datos. Ese almacenamiento es distinto de las estadísticas de Lovable.</p>
          </section>
          <section id="contacto" className="scroll-mt-6 space-y-4 leading-relaxed">
            <h2 className="text-xl font-semibold">11. Contacto y aclaraciones</h2>
            <p className="text-muted-foreground">Para dudas sobre estas condiciones, problemas de acceso, pagos de la plataforma o reportes de contenido, escribe al correo de soporte de TodoCerca. Describe el problema y aporta sólo la información necesaria, sin contraseñas ni documentos privados completos.</p>
            <a href="mailto:soporte@todocerca.mx" className="inline-flex max-w-full items-center gap-2 break-all font-semibold text-primary underline underline-offset-4"><Mail className="h-5 w-5 shrink-0" aria-hidden="true" />soporte@todocerca.mx</a>
          </section>
        </div>
      </div>
    </main>
    <footer className="border-t border-border bg-muted px-5 py-6"><div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-3 text-sm"><span className="font-semibold">TodoCerca</span><a href="/landing" className="text-primary underline underline-offset-4">Inicio</a><a href="/privacidad" className="text-primary underline underline-offset-4">Privacidad</a></div></footer>
  </div>;
}