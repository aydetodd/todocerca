import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';

const sections = [
  ['datos', '1. Datos que tratamos'],
  ['uso', '2. Para qué los usamos'],
  ['identidad', '3. CURP, INE y e.firma'],
  ['asistencia', '4. Reloj checador digital'],
  ['ubicacion', '5. Transporte, GPS y permisos'],
  ['compartir', '6. Qué información ven otras personas'],
  ['proveedores', '7. Servicios externos'],
  ['lovable', '8. Estadísticas de Lovable'],
  ['google', '9. Google Analytics y Google Fonts'],
  ['almacenamiento', '10. Cookies y almacenamiento en tu dispositivo'],
  ['conservacion', '11. Conservación y eliminación'],
  ['derechos', '12. Tus derechos y decisiones'],
  ['seguridad', '13. Seguridad y protección de menores'],
  ['cambios', '14. Cambios y contacto'],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-4 border-b border-border pb-8 leading-relaxed text-muted-foreground last:border-b-0 last:pb-0">
      <h2 className="text-xl font-semibold leading-snug text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-6">{items.map(item => <li key={item}>{item}</li>)}</ul>;
}

export default function Privacidad() {
  useEffect(() => {
    document.title = 'Política de Privacidad | TodoCerca';
    const description = 'Aviso de privacidad de TodoCerca: cuenta, Marketplace, CURP, INE, e.firma, Reloj checador, transporte, GPS, pagos, analítica y derechos.';
    for (const [attribute, name, content] of [
      ['name', 'description', description],
      ['property', 'og:title', document.title],
      ['property', 'og:description', description],
      ['property', 'og:type', 'website'],
      ['property', 'og:url', 'https://todocerca.mx/privacidad'],
      ['name', 'twitter:card', 'summary'],
      ['name', 'twitter:title', document.title],
      ['name', 'twitter:description', description],
    ]) {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, name);
        document.head.appendChild(tag);
      }
      tag.content = content;
    }
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = 'https://todocerca.mx/privacidad';
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <a href="/landing" className="flex items-center gap-3 text-xl font-semibold">
            <img src="/icon-boot.png" alt="" className="h-12 w-12 object-contain" />
            TodoCerca
          </a>
          <a href="/landing" className="inline-flex items-center gap-2 text-sm text-primary underline underline-offset-4">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Inicio
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-40 pt-10 sm:px-8">
        <div className="max-w-3xl space-y-4 border-b border-border pb-8">
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">Política de Privacidad</h1>
          <p className="text-lg leading-relaxed">Aviso de privacidad para clientes, proveedores, empresas, transportistas y visitantes de TodoCerca.</p>
          <p className="text-sm text-muted-foreground">Última actualización: <time dateTime="2026-12-13">13 de diciembre de 2026</time>.</p>
          <p className="leading-relaxed text-muted-foreground">
            Explica qué datos se tratan al usar el sitio, la aplicación, Marketplace, el Reloj checador digital, el transporte y Tracking GPS. QaRd financiera aparece como «Próximamente»; este aviso no presenta como disponibles sus recargas, transferencias, saldos o cobros financieros.
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav aria-label="Contenido de la política de privacidad" className="self-start border-b border-border pb-6 lg:sticky lg:top-6 lg:border-b-0">
            <h2 className="mb-4 font-semibold">Contenido</h2>
            <ul className="space-y-3 text-sm leading-relaxed">
              {sections.map(([id, title]) => <li key={id}><a href={`#${id}`} className="text-primary underline underline-offset-4">{title}</a></li>)}
            </ul>
          </nav>

          <div className="min-w-0 space-y-8">
            <Section id="datos" title="1. Datos que tratamos">
              <p>Los datos dependen de la función que utilices. No todos los usuarios proporcionan todos estos datos.</p>
              <List items={[
                'Cuenta y contacto: nombre, correo electrónico, teléfono, contraseña o claves de verificación, identificadores de cuenta y datos del perfil que decidas capturar.',
                'Seguridad y dispositivo: identificador generado para el navegador o dispositivo, nombre y tipo de dispositivo, sesión activa, registros de acceso y eventos de seguridad. Ese identificador no es el IMEI ni el número de SIM.',
                'Identidad de proveedores: CURP, datos devueltos por la consulta, fotografías del frente y reverso de la INE, datos extraídos de esas imágenes, RFC, titular, razón social, tipo de persona y vigencia del certificado de e.firma.',
                'Marketplace: nombre y dirección del negocio, coordenadas comerciales, productos, servicios, precios, unidades, disponibilidad, horarios, citas, apartados, pedidos y archivos que el proveedor cargue cuando esa opción esté disponible.',
                'Reloj checador: nombre o razón social de la empresa, titular, dirección, RFC de empleados, puesto, departamento, turnos, checadas, descansos, revisiones de presencia, reportes, coordenadas de terminales o geocercas y registros de ubicación cuando la función correspondiente los genere.',
                'Transporte y Tracking GPS: rutas, unidades, coordenadas, recorridos, horarios, viajes, validaciones, grupos, invitaciones e identificadores de dispositivos GPS.',
                'Pagos de la plataforma: plan contratado, importe, moneda, referencia, estado de pago o suscripción y compras de espacios de asistencia. Los datos de pago capturados en la página de Stripe son procesados por Stripe.',
                'Comunicaciones y soporte: mensajes internos, participantes, archivos, reportes, correos y la información que decidas enviar para recibir ayuda.',
                'Uso y funcionamiento: páginas, búsquedas, interacciones, tipo de navegador y dispositivo, tiempos de carga, errores y datos técnicos descritos en los apartados de analítica.',
              ]} />
              <p>Las fotografías de una INE pueden contener datos sensibles. No envíes documentos completos, contraseñas, llaves privadas ni códigos de seguridad por correo de soporte.</p>
            </Section>

            <Section id="uso" title="2. Para qué los usamos">
              <List items={[
                'Crear y proteger la cuenta, verificar el correo, mantener la sesión y recuperar el acceso.',
                'Confirmar la suscripción y los pasos documentales antes de publicar una vitrina de Marketplace.',
                'Mostrar negocios, productos y ubicaciones comerciales, y gestionar citas, apartados o pedidos.',
                'Operar turnos, checadas, reportes y controles de asistencia conforme a los permisos de cada empresa.',
                'Mostrar rutas y unidades, operar el seguimiento autorizado y sincronizar la información disponible en tiempo real.',
                'Procesar pagos de la plataforma, prevenir duplicados y atender aclaraciones.',
                'Entregar mensajes internos, correos operativos o legales y avisos push permitidos por el dispositivo.',
                'Prevenir fraude, acceso no autorizado y abuso, investigar fallas, dar soporte y mejorar el funcionamiento.',
                'Medir visitas e interacciones mediante los servicios de analítica descritos más adelante.',
              ]} />
              <p>No vendemos tu información personal. Esto no impide compartir los datos necesarios con participantes autorizados o con los proveedores que hacen posible el servicio.</p>
            </Section>

            <Section id="identidad" title="3. CURP, INE y e.firma">
              <p>Para el alta de un proveedor de Marketplace, primero se comprueba la suscripción. Después se solicita la confirmación de CURP e INE y el cotejo de e.firma.</p>
              <p><strong className="text-foreground">CURP e INE.</strong> Verificamex recibe la CURP o las fotografías del frente y reverso de la INE necesarias para la consulta solicitada. TodoCerca conserva resultados y datos necesarios para revisión, confirmación, seguridad y para evitar consultas repetidas. Las fotografías se guardan en almacenamiento privado; no se publican en la vitrina ni en el mapa.</p>
              <p>La lectura documental y la coincidencia de datos no son una verificación biométrica. Antes de continuar, la persona debe revisar y confirmar los datos mostrados.</p>
              <p><strong className="text-foreground">e.firma.</strong> El certificado y la llave se cotejan localmente en el dispositivo. La llave privada y su contraseña no se envían ni se guardan en el registro. TodoCerca conserva el resultado necesario para el alta, como RFC, titular, razón social, tipo de persona y vencimiento.</p>
              <p>Ese cotejo no acredita por sí solo la identidad de quien opera, la no revocación ante el SAT ni una aprobación del SAT.</p>
            </Section>

            <Section id="asistencia" title="4. Reloj checador digital">
              <p>La empresa que usa el Reloj captura datos de sus empleados y define turnos, accesos y reportes. El apoderado y los roles autorizados pueden consultar la información conforme a sus permisos; no es una vitrina pública.</p>
              <p>Los gafetes exclusivos de asistencia no contienen dinero. Su registro no exige CURP, fotografías, selfies, biometría ni activación de QaRd financiera. Esto no elimina los datos laborales que la empresa sí registra, como RFC, puesto, departamento, turnos y checadas.</p>
              <p>El historial del Reloj se conserva para mantener la integridad de los registros. Una revisión de presencia sin escaneo no demuestra por sí sola una ausencia. La empresa debe informar a sus empleados y contar con la autorización que corresponda para tratar sus datos.</p>
            </Section>

            <Section id="ubicacion" title="5. Transporte, GPS y permisos del dispositivo">
              <p>La ubicación se utiliza para buscar lugares, localizar una dirección comercial, mostrar transporte, registrar recorridos o prestar Tracking GPS, según la función activada y los permisos concedidos.</p>
              <p>Las ubicaciones operativas del transporte público pueden consultarse sin iniciar sesión. El seguimiento de grupos se comparte con miembros autorizados. La disponibilidad y precisión dependen del dispositivo, la señal, la conexión y la transmisión; no se garantiza un seguimiento continuo.</p>
              <List items={[
                'Ubicación: puede solicitarse en primer plano y, cuando la función instalada y el sistema lo permitan, en segundo plano para el seguimiento que actives.',
                'Cámara y archivos: se utilizan para acciones como leer códigos QR o capturar las fotografías de INE que decidas enviar en el alta documental.',
                'Notificaciones: si las permites, el servicio de push del navegador o sistema recibe la suscripción necesaria para entregar avisos. Los avisos de mensajería deben limitar el contenido sensible.',
              ]} />
              <p>Puedes cambiar o revocar permisos desde la configuración del dispositivo. Al hacerlo, algunas funciones pueden dejar de operar.</p>
            </Section>

            <Section id="compartir" title="6. Qué información ven otras personas">
              <List items={[
                'Visitantes de Marketplace: pueden ver la vitrina, los productos y la ubicación comercial que el proveedor publica. CURP, fotografías de INE, llave privada y contraseña de e.firma no forman parte de esa vitrina.',
                'Clientes y proveedores: reciben la información necesaria para gestionar el contacto, una cita, un apartado o un pedido, según la función utilizada.',
                'Usuarios de transporte: pueden ver rutas y ubicaciones operativas disponibles. Concesionarios y choferes acceden además a la información que requiere su función.',
                'Miembros de Tracking GPS: ven la ubicación compartida dentro del grupo autorizado.',
                'Empresa y roles de asistencia autorizados: ven empleados, turnos, checadas y reportes conforme a sus permisos. Los empleados no quedan expuestos en Marketplace por tener un gafete.',
                'Participantes de mensajes: reciben el contenido y los archivos enviados dentro de la conversación correspondiente.',
              ]} />
              <p>También puede compartirse información cuando sea necesario para cumplir una obligación aplicable, atender un requerimiento válido o proteger la seguridad de las personas y de la plataforma.</p>
            </Section>

            <Section id="proveedores" title="7. Servicios externos que reciben datos">
              <p>TodoCerca utiliza proveedores para operar. Reciben los datos necesarios para la función contratada; no son destinatarios de toda la información de la plataforma.</p>
              <List items={[
                'Supabase: acceso a cuentas, base de datos, almacenamiento privado y sincronización. Trata datos de perfil y de las funciones utilizadas, incluidos documentos y registros operativos cuando corresponda.',
                'Verificamex: consultas de CURP e INE. Recibe la CURP o las imágenes y datos necesarios para responder la consulta.',
                'Stripe: suscripciones de Marketplace, Tracking GPS y compras de espacios de asistencia. Recibe los datos de pago y de la operación; TodoCerca consulta la referencia y el estado para habilitar lo contratado.',
                'Resend: envío de correos de verificación, bienvenida, recuperación, reportes y comunicaciones legales. Recibe la dirección de correo, el asunto y el contenido necesario para entregarlos.',
                'Flespi: integración de localizadores GPS compatibles. Puede recibir identificadores, posiciones, recorridos y datos técnicos de esos dispositivos.',
                'OpenStreetMap y Nominatim: mapas, búsqueda de direcciones y conversión de coordenadas en una dirección aproximada. Reciben las solicitudes de mapas, el texto buscado o las coordenadas enviadas para esa consulta.',
                'Servicio de push del navegador o sistema operativo: entrega los avisos permitidos a la suscripción del dispositivo.',
                'Lovable y Google: analítica, alojamiento o archivos web como se explica en los tres apartados siguientes.',
              ]} />
              <p>Al responder una solicitud técnica, un proveedor externo también puede recibir datos de conexión, como la dirección IP y el agente del navegador. Algunos proveedores pueden procesar información fuera de México, conforme a su propia infraestructura y políticas.</p>
            </Section>

            <Section id="lovable" title="8. Estadísticas de Lovable">
              <p>Registramos clics y otras acciones de cada visitante, salvo que su navegador envíe una señal de Control Global de Privacidad (Global Privacy Control).</p>
              <p>Contamos estadísticas básicas de visita de cada visitante: páginas visitadas, tiempo en la página, velocidad de carga y errores. Esto no usa cookies ni te identifica.</p>
              <p>Las estadísticas de Lovable no usan cookies, no guardan nada en tu dispositivo, no conservan direcciones IP y no identifican a los visitantes. Registran páginas visitadas, procedencia de las visitas, país, navegador, sistema operativo, tipo de dispositivo, duración de la visita, velocidad de carga, errores y clics en botones y enlaces.</p>
              <p>Los datos detallados se conservan durante 90 días y los resúmenes diarios durante un año. Lovable recopila estos datos para nosotros. La <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">política de privacidad de Lovable</a> explica cómo los trata.</p>
            </Section>

            <Section id="google" title="9. Google Analytics y Google Fonts">
              <p>El sitio carga Google Analytics 4 para medir visitas y eventos de uso. Los eventos pueden incluir páginas, términos de búsqueda, interacciones con mapas, acciones de mensajería, pasos de registro de proveedores y eventos de suscripción. Google recibe la información de esas visitas y eventos y puede guardar cookies de medición en el navegador.</p>
              <p>Esta medición es distinta de las estadísticas de Lovable: que Lovable no use cookies no significa que Google Analytics tampoco lo haga.</p>
              <p>También se cargan fuentes de Google Fonts. Google recibe las solicitudes necesarias para entregar esos archivos. Consulta la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">política de privacidad de Google</a> para conocer su tratamiento.</p>
            </Section>

            <Section id="almacenamiento" title="10. Cookies y almacenamiento en tu dispositivo">
              <p>Nuestro proveedor de alojamiento establece una cookie estrictamente necesaria. Hace que cada página que cargues corresponda a la misma versión del sitio. No contiene información sobre ti y vence en un máximo de 7 días.</p>
              <p>Además de esa cookie y de las que puede usar Google Analytics, TodoCerca utiliza almacenamiento del navegador para funciones propias:</p>
              <List items={[
                'Sesión y seguridad: mantener el acceso, recordar un identificador de dispositivo y continuar una invitación o recuperación.',
                'Preferencias y operación: conservar tema visual, ubicación geográfica seleccionada, grupo de Tracking GPS y ciertos estados de jornada o formularios.',
                'Archivos del sitio: el service worker puede guardar recursos para facilitar la carga y recibir avisos push.',
                'Mensajería: IndexedDB puede guardar llaves criptográficas del dispositivo para mensajes protegidos; no todas las comunicaciones o avisos del sistema son mensajes cifrados entre pares.',
                'Consumo estimado de datos: se guardan contadores diarios locales, sin URLs ni datos de cuenta. El cálculo distingue el tráfico que el navegador no permite medir.',
              ]} />
              <p>Puedes borrar cookies y datos del sitio desde el navegador. Al hacerlo puedes cerrar la sesión, perder preferencias o necesitar una nueva verificación del dispositivo.</p>
            </Section>

            <Section id="conservacion" title="11. Conservación y eliminación">
              <p>Conservamos la información mientras la cuenta o relación operativa esté activa y durante el tiempo necesario para prestar el servicio, mantener la integridad de los registros, resolver aclaraciones, prevenir abuso, cumplir obligaciones aplicables y ejercer o atender reclamaciones.</p>
              <p>No se fija aquí un plazo único para toda la información. Los historiales de asistencia, seguridad, pagos y operación pueden necesitar un tratamiento distinto al de una preferencia local o una publicación. Los plazos de las estadísticas de Lovable sí se indican en su apartado.</p>
              <p>Puedes solicitar la eliminación de tu cuenta escribiendo a soporte. Para proteger la cuenta, podemos pedir confirmación de que la solicitud viene del titular. La eliminación no garantiza el borrado inmediato de información que deba conservarse por una razón válida o de copias de seguridad sujetas a su ciclo normal.</p>
            </Section>

            <Section id="derechos" title="12. Tus derechos y decisiones">
              <p>Puedes solicitar acceso a tus datos, corrección de información inexacta, eliminación u oposición a determinados usos, según corresponda. También puedes revocar permisos del dispositivo y dejar de compartir ubicación mediante los controles disponibles.</p>
              <p>Para ejercer una solicitud, escribe a <a href="mailto:soporte@todocerca.mx" className="text-primary underline underline-offset-4">soporte@todocerca.mx</a> e indica tu nombre, el correo o teléfono asociado a la cuenta, qué solicitas y la referencia necesaria para localizarlo. No incluyas contraseñas, llaves privadas, códigos de seguridad ni documentos completos.</p>
              <p>Si tus datos fueron capturados por una empresa en el Reloj, por un proveedor en un pedido o por un grupo de Tracking GPS, también puedes dirigirte a ese responsable para corregir la información que administra.</p>
            </Section>

            <Section id="seguridad" title="13. Seguridad y protección de menores">
              <p>Aplicamos controles de acceso, almacenamiento privado para documentos y medidas de cifrado en determinados datos y comunicaciones. Ningún sistema puede prometer seguridad absoluta; usa una contraseña protegida y no compartas tus claves.</p>
              <p>Está prohibido utilizar TodoCerca para explotación o abuso de menores, contenido de abuso sexual infantil, acoso, fraude o publicación no autorizada de datos. Las funciones de ubicación deben usarse con consentimiento y con la autoridad que corresponda; no deben presentarse como sustituto de la supervisión o de los servicios de emergencia.</p>
              <p id="reportar">Para reportar contenido o comportamiento inseguro, escribe a <a href="mailto:soporte@todocerca.mx?subject=Reporte%20de%20seguridad" className="text-primary underline underline-offset-4">soporte@todocerca.mx</a>. Describe lo ocurrido y aporta sólo lo necesario. Puedes omitir tu nombre en el mensaje, pero un correo enviado desde tu cuenta no es un canal anónimo: mostrará la dirección del remitente.</p>
            </Section>

            <Section id="cambios" title="14. Cambios y contacto">
              <p>Publicaremos la versión actualizada en esta página e indicaremos su fecha. Revisa la versión vigente cuando uses una función nueva.</p>
              <p>Para dudas de privacidad, solicitudes sobre tus datos, reportes o problemas de la plataforma, utiliza el correo oficial de TodoCerca.</p>
              <a href="mailto:soporte@todocerca.mx" className="inline-flex max-w-full items-center gap-2 break-all font-semibold text-primary underline underline-offset-4">
                <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
                soporte@todocerca.mx
              </a>
            </Section>
          </div>
        </div>
      </main>

      <footer className="border-t border-border bg-muted px-5 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-3 text-sm">
          <span className="font-semibold">TodoCerca</span>
          <a href="/landing" className="text-primary underline underline-offset-4">Inicio</a>
          <a href="/condiciones-del-servicio" className="text-primary underline underline-offset-4">Condiciones del Servicio</a>
        </div>
      </footer>
    </div>
  );
}
