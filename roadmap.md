# Vacaciones y fecha de ingreso
- [x] Guardar fecha real en alta y edición; vacaciones por año de servicio con saldo inicial confirmado.
- [x] Registrar días laborables autorizados, avisos de aniversario y excluirlos de faltas sin modificar checadas; Reportes/Excel/CSV identifican vacaciones sin inventar horas.
- [x] 69 pruebas locales aprobadas; prueba reversible del servidor: permisos, fechas, saldo, festivos, cancelación, reintentos y borrado global sin datos restantes. Pantalla aislada 375×812 y 1280×1800: avisos, confirmación, autorización y cancelación sin desbordes ni errores.
- [ ] Comprobar vacaciones desde la cuenta real después de publicar; no hay sesión real disponible aquí.

# Borrado global del Reloj
- [x] Opción global con revisión y confirmación; elimina operación e identidad empresarial, conserva capacidad comprada y bloquea datos reales. Prueba reversible del servidor completada.
- [x] Seis pruebas locales y pantalla aislada en 375×684 y 1280×1800: revisión, cancelación sin borrado, confirmación obligatoria y regreso al registro; compilación correcta. Prueba reversible del servidor conserva todas las empresas reales.

# Verificación por Anomalías de escaneo
- [x] Añadir séptimo botón grande «Verificación» debajo de los seis de asistencia; comprobado en 375×812, 375×600 y 1280×1800: siete botones, apertura de anomalías y regreso a Entrada, sin escaneos reales.
- [x] Permitir consulta y comprobación a todos los roles activos de la misma empresa, incluida terminal operativa; conservar rechazo de cuentas ajenas y configuración restringida. Pruebas de los cuatro roles y de roles desconocidos incluidas en la migración.
- [x] Ofrecer todas las ráfagas para comprobar desde la primera; quitar el umbral visual de tres repeticiones y conservar el conteo semanal solo como información.
- [x] Hoja attendance_anomalies, detección silenciosa al escanear dos tarjetas distintas y comprobación «Verificado / Correcto» o «Ausente en puesto» por dueño, RH y terminal.
- [x] Segundos de alerta configurables por la empresa (1 a 10, inicial 2) guardados por el despachador bloqueado y leídos por la detección.
- [ ] Comprobar una alerta real con la cuenta del dueño después de publicar; la sesión real no está disponible aquí.

# Colorido del manual como la versión 2
- [x] Recuperar portada, imagen corporativa, azul/turquesa/naranja, tablas y recuadros en web y PDF, conservando el contenido actualizado.
- [x] Revisar las 22 páginas del PDF y lectura/descarga en 375/1280px; textos completos, sin cortes, sin desbordes ni errores. Corregidos contraste de portada y centrado del logotipo.

# Manual público del Reloj checador digital · edición 2027
- [x] Actualizar veinte capítulos con políticas versionadas, tempocerca, lector limpio, terminal propia e impresión por rango; web y PDF comparten el texto.
- [x] Abrir /manual-reloj-checador-digital-2027 sin registro ni consultas privadas, con índice y PDF descargable de 22 páginas; todas las páginas inspeccionadas sin cortes ni superposiciones.
- [x] Comprobar 390/672/1280px, navegación a tempocerca y tres descargas completas, cero errores y sin desbordamientos; 24 pruebas de impresión/protocolo/tempocerca aprobadas. Una prueba previa de política espera un objeto sin el campo de tempocerca ya existente; no se modifica operación ni esa prueba en esta tarea.
- [ ] Publicar y comprobar el enlace en todocerca.mx antes de compartirlo en TikTok: la preferencia del proyecto bloquea publicar desde el asistente; Martín debe pulsar Publicar → Actualizar.

# Cualquier nivel puede ser terminal de asistencia
- [x] Permitir que dueño, Gerencia/RH y supervisor chequen asistencia y presencia con su propia cuenta; cuenta ajena sigue rechazada (prueba reversible en la migración, sin checadas restantes).
- [x] Acceso «Usar mi cuenta como terminal» en Personal y botón para volver a la empresa desde el lector.
- [ ] Probar una checada real del dueño después de publicar; la sesión real no está disponible aquí.

# Impresión de tarjetas de empleados por rango
- [x] Corregir la selección automática y el límite de cuatro: preguntar terminación inicial y final, imprimir cuatro empleados por hoja y continuar en las hojas necesarias.
- [x] Conservar impresión de tarjetas apagadas no archivadas, validar rangos y probar el PDF y la pantalla sin cambiar empleados ni checadas: nueve pruebas; 11–14 generó cuatro tarjetas en una hoja y 11–15 cinco en dos, incluida una apagada; rango invertido rechazado y cero errores de pantalla.
- [x] Mostrar primero el PDF en pantalla con «Descargar PDF», «Abrir PDF» e «Imprimir»; en computadora ya no se abre «Compartir». Probado con cinco tarjetas ficticias: vista previa de dos hojas y descarga real del archivo.
- [ ] Comprobar la descarga desde la cuenta real después de publicar; la sesión administrada no está disponible en Supabase externo.

# Presentación limpia del lector de asistencia
- [x] Ocultar «Modo de pruebas» y «Presencia programada» como textos del lector, sin eliminar la revisión de presencia ni cambiar registros, permisos o secuencias.
- [x] Dar prioridad a la cámara, ordenar el nombre de la empresa y conservar seis botones grandes, avisos de resultado y acceso discreto a presencia.
- [x] Comprobar el lector aislado en teléfono y escritorio, incluyendo cambio a presencia y regreso, sin escaneos reales; 26 pruebas aprobadas, compilación correcta y cero errores de pantalla.
- [ ] Verificar la presentación en el teléfono de la terminal real después de publicar; la sesión administrada no está disponible en Supabase externo.

# Invitación de terminal del Reloj rechazada
- [x] Reproducida la invitación real: la capa de pruebas exigía acceso activo antes de aceptar y rechazaba al invitado pendiente con «Sin permiso».
- [x] La aceptación propia pasa directamente a la validación de invitación; cuentas ajenas, revocadas y jerarquías conservan sus rechazos. Terminal de cobro revisada y sin cambios.
- [x] Prueba temporal y prueba con la invitación real revertidas: aceptación y rol operativo correctos, invitación ajena rechazada, cero datos temporales y la invitación real sigue pendiente; 68 pruebas aprobadas y compilación correcta.
- [x] Martín confirmó que la invitación ya fue aceptada desde el teléfono real; la terminal operativa abrió correctamente.

# Congelamiento al abrir el mapa
- [x] Localizar y reproducir el choque de canales del semáforo: registros reales de /search coinciden con las capturas.
- [x] Compartir la suscripción entre encabezado y mapa sin perder sincronización; conservar mapa de ruta aun sin unidades y añadir Volver a rutas.
- [x] Doce pruebas aprobadas y compilación correcta; Cajeme/Ruta 3 y Ruta 1 Blvd -200, zoom, regreso y reapertura en 390/1280px con trazos y unidades reales, sin errores.
- [ ] Comprobar apertura desde la cuenta real de Martín: la sesión administrada no está disponible en Supabase externo; requiere publicación y comprobación del usuario.

# Tempocerca entre Entrada y Salida del Reloj
- [x] Rechazar en servidor una Salida demasiado cercana a la Entrada real, mostrar hora disponible y no guardar el intento.
- [x] Configurar minutos por empresa, con 15 iniciales y 0 para desactivar; no usar 80% del turno porque en 8 horas bloquearía 6 h 24 min. No modificar checadas, turnos, geocercas, saldos ni avisos existentes.
- [x] 25 pruebas locales y prueba temporal revertida: 08:44 rechazada sin guardar, 08:45 aceptada y 0 desactiva; compilación correcta.
- [ ] Comprobar con una cuenta real después de publicar: la sesión administrada no está disponible en Supabase externo.

# Condiciones del Servicio públicas
- [x] Crear /condiciones-del-servicio sin sesión, con condiciones para clientes/proveedores, servicios activos, pausa financiera y herramientas reales de datos; sin datos legales, garantías ni política comercial inventados.
- [x] Enlace desde portada y sitemap; navegación y lectura 390/1280px sin errores ni desbordamiento, cinco pruebas de disponibilidad aprobadas y compilación correcta.
- [ ] Llevar la página a todocerca.mx: requiere Publicar → Actualizar del usuario antes de usar el enlace en Google Play.

# Enfoque Reloj y Transporte
- [x] Pausar accesos financieros y comerciales con Próximamente, conservando asistencia, transporte, GPS y seguridad de cuenta.
- [x] 135 pruebas aprobadas; Inicio y enlaces pausados comprobados a 390/1068 px sin errores; acceso al Reloj conservado. Panel protegido por regla común; cuenta real no comprobada. Pausa solo de esta versión: no suspende servidor ni versiones Android anteriores.

# Marketplace y registro de proveedores
- [x] Reactivar Marketplace, Productos y servicios y el registro de proveedores sin reactivar QaRd financiera.
- [x] Exigir primero una suscripción confirmada; después permitir CURP, INE, e.firma y publicación de la vitrina. Stripe determina el plan real en servidor: $200/10, $300/100 y $400/500.
- [x] Reutilizar CURP, INE y e.firma para registrar negocio, coordenadas y productos disponibles en una operación atómica; no crear ni modificar saldos. La e.firma local no se presenta como aprobación SAT o biométrica.
- [x] Actualizar la guía de Google Play v2 y sus declaraciones para Marketplace activo, identidad documental, suscripciones y pausa financiera; PDF de 33 páginas inspeccionadas, fila huérfana y conteo de capturas corregidos.
- [x] Nueve pruebas de acceso, coordenadas y planes aprobadas; typecheck/compilación correctos, funciones desplegadas, permisos privilegiados sólo de servidor y sin nuevos avisos de seguridad. Marketplace público comprobado sin Taxi/Fletes ni errores.
- [ ] Probar pago real, CURP/INE/e.firma y publicación desde una cuenta real: Supabase externo no permite sesión administrada; requiere prueba del usuario.

# Políticas de tolerancia y tiempo extra del Reloj
- [x] Configurar tolerancias globales de Entrada, Descanso, Regreso y Salida; cada turno podrá usar la política global o definir valores propios, conservando 15 minutos inicialmente y la regla de contar toda la diferencia al rebasarla.
- [x] Sellar en servidor minutos extra de primer tramo y excedente por semana Hermosillo, con límite y factores configurables por empresa, referencia visible a los artículos 67/68 de la LFT, aviso de excedente y sin calcular pesos ni modificar historial.
- [x] Mostrar incidencias y desglose en Reportes, Excel y CSV; 133 pruebas locales, tres pruebas SQL reversibles (300+241 y 540+1), guardado/idempotencia/permisos y pantallas 390/1280 sin errores; Excel y CSV descargados con valores correctos, cero datos temporales y 93 checadas anteriores intactas.
- [ ] Comprobar guardado y reporte desde una cuenta real después de publicar; la revisión aislada del navegador no equivale a esa prueba.

# Revisión del manual y botón de terminal
- [x] PDF v2 de 47 páginas con logotipo oficial, geocerca por terminal, verificaciones y ejemplos sin efecto en nómina; todas las páginas inspeccionadas, carátula ajustada y página sobrante eliminada.
- [x] Botón separado Presencia programada destacado sin duplicar controles; 11 pruebas aprobadas y apertura/selección de ronda/regreso comprobados con pantalla aislada móvil, sin escaneos reales.
- [x] Imagen real de la landing añadida a la carátula del PDF, según la respuesta de Martín.

# Manual completo del Reloj checador digital
- [x] Documentar con precisión roles, configuración, operación, turnos, empleados, pruebas, calendario, Banco de Tiempo, importación/exportación y solución de problemas.
- [x] Crear el PDF a colores con capturas reales de pantallas y reportes, ejemplos numéricos, tablas de referencia y guías rápidas por puesto; nombres y QR personales cubiertos o excluidos.
- [x] Validar DOCX/PDF, comprobar 44 páginas sin vacíos ni errores de estructura e inspeccionar visualmente todas; corregir párrafos omitidos, avisos partidos y encabezados angostos antes de entregar.

# Modo de pruebas y datos definitivos del Reloj
- [x] Separar pruebas por empresa, limpieza seleccionada con cantidades y confirmación del Apoderado; conservar compras y espacios.
- [x] Cierre irreversible a datos reales, protección de historial real y sincronización de terminales; 118 pruebas locales y SQL reversible de QR, empleados, compras, espacios, reintentos, permisos y transición. Pantallas 390/758 comprobadas con RPC simuladas.
- [x] Martín confirmó que todas las checadas actuales de todas las empresas del Reloj son pruebas: 63 clasificadas sin borrarlas; cobros y otros módulos intactos.
- [ ] Comprobar limpieza y cierre desde cuenta real y teléfono físico: sesión administrada no disponible en Supabase externo; requiere publicación y prueba del usuario.

# Banco de Tiempo y avisos del Reloj
- [x] Cuatro políticas por turno, registro inmutable adicional de minutos, aprobación única del supervisor/RH/Apoderado, saldo real junto al empleado y columna final numérica en Excel/CSV; lunes inicia en cero, cierre anterior conservado. Turnos existentes estrictos e historial sin recalcular.
- [x] Desactivar exclusivamente los avisos automáticos de checadas y descansos del Reloj en servidor; disparador desconectado y funciones heredadas inertes. Invitaciones, correo solicitado y otros módulos conservados; prueba SQL aislada confirmó registro sin mensajes y aviso del chofer intacto.
- [x] 109 pruebas locales y SQL reversible: cuatro políticas, compensaciones, reinicio, aprobación/idempotencia, privacidad y escaneo sin avisos. Validación de nocturnos, límites 48/46 y empresa ajena; cero datos temporales. Pantallas aisladas 390/758/1280px: guardar/releer política, aprobar, saldo, horas intactas y descargas Excel/CSV correctas, sin errores ni desbordamiento.
- [ ] Comprobar desde cuenta real y teléfono físico: Supabase externo no permite sesión administrada; requiere publicación y prueba del usuario.

# Auditoría integral del Reloj, publicación Android y TCB
- [ ] Auditar cada apartado del Reloj con evidencia de código, pruebas, base y pantalla; distinguir funcionamiento comprobado, errores y faltantes, y calcular avance sin inflarlo.
- [x] Entregar guía actualizada y específica para generar, firmar y publicar TodoCerca en Google Play: PDF de 32 páginas y texto editable con comandos, textos legales, Data Safety, checklist y 25 fuentes oficiales. Auditoría real: falta carpeta Android local; Capacitor 7 exige migración, privacidad/eliminación necesitan corrección y cobros digitales requieren revisión Billing. Todas las páginas inspeccionadas; se corrigieron espacios vacíos y conteo de descripción. No se modificó la app ni se generó un AAB.
- [ ] Conciliar el estado real del TCB con código y documentación; precisar qué no puede prometerse todavía, riesgos, trabajo restante y estimación por fases.

# Calendario corporativo de asistencia
- [x] Calendario de 24 meses por empresa, siete festivos oficiales por año, cinco tipos configurables y descanso semanal por turno; turnos, horas y captura existentes conservados.
- [x] Tipo de día sellado en marcas nuevas, columna/filtro en Reportes, Excel y CSV; días especiales sin checada clasificados sin duplicar faltas ni inventar ausencias futuras. Historial anterior intacto y sin reclasificar.
- [x] 83 pruebas, typecheck, validación SQL reversible de 14 festivos/descanso/nocturno y revisión aislada escritorio/teléfono con guardado, reporte, CSV y Excel correctos; sin datos temporales retenidos ni nuevos avisos de seguridad. Cuenta real pendiente por sesión externa no disponible.

# Evitar escaneos duplicados de asistencia
- [x] Una segunda Entrada, Descanso, Regreso o Salida dentro de la misma jornada se rechaza en servidor con nombre y aviso; después de Salida puede iniciar otra jornada y se conserva el regreso automático. Historial intacto; 75 pruebas, typecheck y cámara aislada con secuencia completa/rechazo servidor correctos. Cuenta real pendiente por sesión externa no disponible.

# Lector de asistencia se detiene después del primer empleado
- [x] Reproducir la confirmación perdida y la espera congelada; reintento automático con la misma clave y segundo empleado leído correctamente, sin escrituras reales. 69 pruebas y typecheck correctos; falta publicación y prueba en teléfono físico.

# Fondo corporativo en pantallas internas
- [x] Usar la imagen de la portada como fondo fijo en acceso, inicio, Reloj checador y demás rutas internas, con capas de legibilidad y tarjetas blancas con sombra; conservar la portada, los modales, los mapas y la terminal sin ese fondo.
- [x] Comprobar acceso, inicio, Reloj, terminal y portada en escritorio y teléfono: fondo completo, textos legibles, sin desbordamiento ni errores de ejecución; compilación correcta. No se usaron cuentas reales ni se alteraron flujos.

# Reloj checador: orden y límite semanal por fecha
- [x] Intercambiar los botones Turnos y Empleados: Jornada, Turnos, Empleados; comprobado visualmente en escritorio y teléfono.
- [x] Permitir hasta 48 horas efectivas semanales hasta el 31 de diciembre de 2026 y hasta 46 desde el 1 de enero de 2027, conservando límites menores y aplicando el tope también en cálculos del servidor. 69 pruebas correctas; regla SQL y fechas límite verificadas, sin nueva advertencia de seguridad. Guardado autenticado no comprobado por sesión externa no disponible.

# Productos estándar sin fotos
## Terminal exclusiva de chofer
- [x] Lector QR en primera posición como foco al abrir/reanudar (`visibilitychange`, `pageshow`, `resume`) y entrada a `/terminal-chofer` con teléfono + clave de 5 dígitos (opción contraseña anterior) sin verificación por correo (permitiendo 0/3 en QaRd), manteniendo intactos los candados de la app principal. 19 pruebas locales y revisión móvil/escritorio sin errores ni desbordamiento; entrada real autenticada en Fully Kiosk pendiente de publicación y prueba con cuenta real (sesión externa no disponible).
- [x] Ajustes puntuales del lector: apertura/reanudación en QR, cámara visible sin viaje (sin cobros), marco único más alto y un veredicto fijo con destello; navegación y cobros conservados. 18 pruebas y cámara/componente aislado móvil/escritorio comprobados; cuenta real no comprobable por sesión Supabase externa no disponible.
 - [x] Apagado con motivo obligatorio (Descanso, Problemas mecánicos, Fin de jornada), tabla de pausas con tiempo y reanudación del mismo viaje si no cruza geocerca destino; ocultar unidad al instante en pestaña Mapa y mapas de pasajeros al apagar el Panel (sin semáforo duplicado). 17 pruebas locales, prueba SQL reversible sin tocar registros reales y revisión visual 375/1280px correctas. Prueba autenticada con cuenta real de chofer pendiente por Supabase externo sin sesión administrada.
 - [x] Corregido fallo de apagado/reporte y sincronizada asignación del concesionario en tiempo real (conservando viajes con pasajeros hasta cerrar); 15 pruebas locales, prueba SQL reversible y acceso 375/1280px correctos. Comprobación autenticada con la cuenta del chofer pendiente por Supabase externo sin sesión disponible.
- [x] Ajustar inicio vertical al cuaderno y al estilo original: logo TodoCerca sin camión, empresa sin encabezado duplicado, interruptor a su altura, sin pie de reporte; totales y cinco columnas de pasajeros visibles. Cobros directos reales; descuentos aún sin implementar en cero.
- [x] Ajustar inicio, panel, mapa y lector con empresa y descripción reales, 11 rutas urbanas de City Traffic sin placas en sus nombres y unidad asignada fija; mantener entrada HTTPS sin botón en la app normal. Kilómetros solo en línea recta con GPS/destino reales; mapa no usa trazos deducidos por nombre.
- [x] Recuperar viajes heredados al iniciar: cancelar anteriores sin inventar terminación/duración y adoptar el actual de la misma ruta/unidad; bajadas pendientes y otras unidades permanecen protegidas. Siete pruebas locales y prueba SQL reversible correctas; 375/1280px sin errores ni desbordamiento en acceso, sin nuevos avisos de seguridad. Pantallas operativas autenticadas/cobro real no comprobables: Supabase externo no permite sesión administrada.
- [ ] Definir protección adicional contra cobros desde otro teléfono: Martín la dejó para después; controles actuales conservados.
- [x] /terminal-chofer aislada con acceso autenticado, controles de dispositivo/sesión, identidad asignada, encendido/apagado directo y recorrido bloqueado mientras opera.
- [x] Panel diario con conteos QaRd reales, mapa siguiendo GPS y lector continuo sin dinero; reutilizar cobros existentes y aislar familias y motor anterior de viajes. Un apagado con bajadas pendientes se rechaza para no dejar cobros incompletos.
- [x] Sesiones operativas y reporte del día completo en cada apagado, sin alterar saldos ni documentos QaRd; permisos de escritura heredados cerrados.
- [x] 11 pruebas locales y 3 pruebas del motor anterior correctas; prueba SQL reversible de sesiones, dirección, reportes acumulados, reintentos, dueño y privacidad; entrada 375/1280px sin errores ni desbordamiento.
- [ ] Registrar categorías aplicadas cuando se implementen usuarios con descuentos: hoy solo cobros directos en rutas de cobro directo y cuatro espacios en cero; cobros por tramos no se reclasifican.
- [ ] Probar encendido/mapa/cámara/cobro desde cuenta de chofer real: Supabase externo no permite sesión administrada; no hay verificación autenticada de extremo a extremo ni bloqueo del navegador Fully Kiosk en dispositivo físico.
## Documento QaRd y domicilio
- [x] Estado de cuenta concentrado siempre por mes calendario completo (del día 1 con Saldo Inicial al último día con Saldo Final), sin la palabra «Hermosillo» en los PDFs y sin el recuadro de resumen superior; totales de Entradas y Salidas en sus columnas en la fila de Saldo Final.
- [x] Renderizar resumen (saldo inicial, final, entradas, salidas) y tabla de movimientos reales con signo (+ verde / − rojo), tipo, sello TCB y estado vacío honesto en «Estado de Cuenta · QaRd», sin ocultarla por PDF ni domicilio.
- [x] Semáforo de domicilio 0/3 → 3/3 con candado progresivo en encabezado y verificación pública (1/3 autodeclarado, 2/3 prueba de vida, 3/3 comprobante documental); corregir descarga binaria de PDF privado (evitando conversión a texto de functions.invoke) y constancia pública PDF sin PII.
- [x] Confirmada prueba de vida independiente V3 de Verificamex en documentación pública; no se ejecutaron consultas pagadas. Acceso/costo de Identidad V3 no confirmados por el token OCR existente.
- [x] Acceso compartido en tarjetas emitidas al PDF concentrado A4, consulta consistente por dueño, PIN para Ahorro 10, sello SHA-512 de fuente y SHA-256 del PDF; verificación pública sin datos personales y comprobación local del archivo. Reporte detallado sin cambios de presentación ni reglas.
- [x] Captura privada estructurada de domicilio, progreso real sin autoaprobación, cambios reinician versión y progreso, emisiones inmutables y anteriores pierden acreditación de domicilio al editar; permisos heredados cerrados y prueba SQL revertida correcta sin datos de prueba retenidos.
- [x] 30 pruebas correctas; PDFs normal y denso A4 de una página inspeccionados sin recortes ni superposiciones; verificación pública 1280/375/320px sin errores ni desbordamiento, emisor sin sesión devuelve 401 y compilación correcta.
- [ ] Lectura de INE sin guardar imagen, prueba de vida Verificamex, ubicación confiable, registro 3x3 operativo, herencia de menores/endoso de mayores y domicilio fiscal/RFC: requieren acceso y costo V3 confirmados, cotejo documental y evidencia real; las reglas probadas no equivalen a integración ni aprobación. No se elevaron niveles financieros.
- [ ] Descargar/comprobar PDF y editar domicilio desde cuenta real: sesión Supabase externa no disponible; ruta privada redirige a iniciar sesión. El PDF exige acortar periodo si supera una hoja, nunca elimina renglones. Publicación pendiente del usuario.
## Entrega de bonos por QaRd
- [x] Sustituir teléfono por número QaRd Personal 00, resolver al titular en servidor y acreditar el bono correspondiente; entrega propia permitida, vía telefónica cerrada, comisiones intactas.
- [x] 26 pruebas locales y prueba financiera SQL revertida: entrega propia/a empleado, tipo correcto, saldos generales intactos, límites del lote, dueño, idempotencia por destinatario, recibos y huellas. Compilación correcta.
- [ ] Comprobar entrega desde la pantalla con cuenta real: Supabase externo sin sesión administrada disponible; no se conservaron entregas de prueba.
## Tarjetas y Bolsillos
- [x] Secuencia principal 00–10 sin familiares 11+, Bolsillos agrupados por concepto y un único PIN de Ahorro 10 (el del primer Bolsillo existente); pruebas SQL revertidas y 25 pruebas locales correctas. Fondos e historial conservados; revisión dentro de la cuenta pendiente por sesión externa no disponible.
- [x] Mostrar tarjetas emitidas, iconos, número copiable y color por saldo confirmado sin eliminar bloqueos de seguridad; bonos 02–06 preparados por función del dueño y canales únicos filtrados.
- [x] Bolsillos protegidos con PIN validado en servidor, depósito desde 00 y retorno exclusivo a 00, movimientos atómicos e idempotentes. Prueba SQL con reversión pasó; corregidos permisos amplios heredados, saldo directo inaccesible confirmado.
- [x] Conversión gratuita y comisión de 2% exclusivamente SPEI; Martín confirmó que Transfer.com no está contratado: retiro bloqueado sin cobro.
- [x] 24 pruebas de reglas y libros pasaron; compilación correcta y prueba financiera con reversión completa.
- [x] Corregida carga privada: tres imágenes de Leaflet importadas sin URL impedían cargar el módulo completo; acceso a /qard móvil/escritorio claro/oscuro ahora redirige correctamente a /auth sin errores de consola.
- [ ] Revisión visual de cada tarjeta y depósito desde cuenta real: sesión Supabase externa no disponible; acceso sin sesión comprobado, no se verificaron tarjetas privadas ni cambio visual con depósito real.
## Atrapa la Moneda
- [x] Cambiar mensajes de fases a «Moneda rápida, espera» y «Atrápala ahora».
- [ ] Validación de token temporal en servidor: pendiente de habilitar una validación obligatoria también en Supabase Auth; un control solo del formulario sería evadible. No implementado ni verificado; una captura local no prueba humanidad.
- [ ] Límite por teléfono/IP: Martín decidió dejarlo pendiente; no implementar el control ad hoc propuesto de tres intentos por hora.
- [x] Integrar reto compartido en inicio/registro y registro de proveedor: fases rápida/lenta, recorrido aleatorio y estela; bloquear solo el intento ante captura rápida, sin cambios a cuentas ni permisos.
- [x] Seis pruebas correctas; captura lenta con puntero, bloqueo rápido, entrada de proveedor desde portada y teclado/movimiento reducido comprobados en 1280/375px sin errores. No sustituye protección del servidor; registro empresarial autenticado no comprobable por sesión externa no disponible.
## Aplicación móvil y TCB
- [x] Continuar entorno .tcb: plugin privado Android/iPhone, llaves nativas, escritura recuperable y coordinación de versiones implementados; 40 pruebas locales correctas y acceso web rechazado, sin convertir respaldos en saldo gastable. No compilado ni probado en teléfonos.
- [ ] Conectar respaldos reales a QaRd: requiere punto de referencia ordenado por servidor y validar primero compilación/persistencia/recuperación nativa en teléfonos; no se muestran archivos ni se cambian cobros actuales.
- [x] Continuación: formato binario cifrado TCB aislado, 10 pruebas nuevas y 26 de QaRd correctas; sin conexión a saldos ni almacenamiento. Persistencia nativa pendiente de validación en teléfonos.
- [x] Preparar Capacitor para Android/iPhone y separar vista de desarrollo de aplicación empaquetada; conservar pagos, saldos, transporte y tarjetas impresas.
- [x] Documentar el diseño TCB para teléfonos, sus riesgos y las protecciones necesarias sin activar dinero sin conexión.
- [ ] Instalar y comprobar en dos teléfonos reales: requiere computadora con Android Studio y/o Mac con Xcode, dispositivos y firma de aplicación.
- [ ] Implementar y activar TCB financiero: bloqueado por definición de límites, responsabilidad del riesgo y recuperación de fondos, además de validación de almacenamiento seguro y pruebas en dispositivos reales.
## Reclamaciones: ventana y consultas
- [x] 1. Exigir 48 horas desde el cobro en servidor y pantalla; excepción admin con motivo auditado y una reclamación por folio; límites y reintentos probados en SQL con reversión.
- [x] 2. Reclamar una devolución en panel personal: folio/lista 30 días, validación, motivo y confirmación; retirar accesos de movimientos y mostrar decisiones del dueño. Prueba completa en cuenta real bloqueada por sesión externa no disponible, registrada abajo.
- [x] 3. Revisar pendientes cada hora, detener tras vaciar; 27 pruebas correctas, compilación correcta, ningún registro de prueba ni tarea activa tras reversión.
## Protecciones adicionales de devoluciones
- [x] Vencimiento de 72 horas, cancelación por cliente y disputa revisada por rol admin con fondos retenidos; revisión cada hora mientras existan pendientes.
- [x] Avisos de buzón existentes y numeración de parciales con restante en pantalla, CSV y PDF.
- [x] 25 pruebas locales y comprobación SQL sobre cobros reales con reversión completa: cancelación, timeout, disputa, retención, admin, límites, fondos, idempotencia y cobro intacto.
- [ ] Push con app cerrada: falta conectar/configurar Firebase web; el sistema actual solo avisa mientras la app permanece abierta.
- [ ] Prueba completa en pantalla con cuenta real: Supabase externo no permite sesión de prueba administrada; publicación y avisos anteriores siguen pendientes.
## Devoluciones autorizadas por el negocio
- [x] Solicitud desde el pago original con motivo; autorización completa/parcial o rechazo del dueño; inicio directo desde el cobro y revisión en Gestionar mi empresa.
- [x] Dinero empresarial a la tarjeta pagadora original; límites acumulados, operación indivisible e idempotente, folios originales e historial conservados. Prueba SQL sobre pagos reales revierte sus movimientos; comprueba Personal/Familiar, propietario, falta de fondos y reintentos.
- [x] Solicitudes sincronizadas, 23 pruebas correctas de importes/retorno/estados/PDF/conciliación; sin nuevos avisos de seguridad. Reportes siguen mostrando cobros brutos, no saldo disponible.
- [ ] Comprobar solicitud/autorización en pantalla desde cuenta real: Supabase externo sin sesión disponible. Avisos de seguridad previos y publicación siguen pendientes.
## Estados de cuenta: prioridades de Martín
- [x] 1. Referencia original exigida por servidor, validada también contra archivo histórico; guarda importe negativo, texto original y estado completed. Abono recibido se suma en Entradas separado del importe de referencia por elección de Martín. Prueba de servidor rechaza referencia ausente y revierte sus datos de comprobación.
- [x] 2. Encabezado compartido en las tres cuentas con QaRd enmascarada, periodo Hermosillo, generación, cero explícito y resumen en centavos sin doble descuento de comisiones.
- [x] 3. Confirmadas prioridades 1 y 2 antes del PDF; PDF con membrete, encabezado, movimientos, referencias originales y pie Libro Inmutable, mismo periodo que CSV y pantalla. Quince pruebas correctas; PDF multipágina inspeccionado.
- [ ] Verificar pantalla y descarga desde cuenta real: Supabase externo sin sesión disponible; no se ejecutaron devoluciones reales. Avisos de seguridad previos no corregidos en esta tarea.
## Guía fiscal de solo lectura
- [x] Retirar expediente, checklist y almacenamiento del módulo; sustituir por cuatro pasos y beneficios con enlaces oficiales. Tablas y documentos históricos quedan ignorados, sin lecturas ni escrituras de la guía; e.firma y terminales intactas.
- [x] Comprobar guía pública en 1280/390/320px, cuatro pasos y cuatro beneficios, sin formularios, solicitudes fiscales, desbordamiento ni errores; prueba de aislamiento correcta. Referencias web y PDF actualizadas; 23 páginas revisadas y compilación correcta. Accesos privados existentes conservados; sesión externa no disponible para probarlos.
- [ ] Publicación pausada por decisión de Martín: ocho avisos críticos previos; revisión profunda solicitada antes de publicar.
## Consulta pública de colectivos
- [x] Permitir búsqueda y mapa de colectivos desde la landing sin registro mediante consultas públicas existentes, sin ampliar permisos; corregir filtro que descartaba productos distintos de la misma ruta y sembrar el mapa de ubicaciones para actualizaciones inmediatas.
- [x] Comprobar portada → Buscar transporte → Ver mapa sin sesión: dos unidades reales, siete pruebas, móvil sin desbordamiento y sin errores. Consultas actualizadas cada tres segundos; no se observó cambio de coordenadas durante la comprobación, por lo que desplazamiento real sigue sin comprobar. Falta Publicar → Actualizar.
## Desglose empresarial conciliado
- [x] Presentar sucursales e importes en filas desplegables como el dibujo de Martín, terminales indentadas y registros reales sin cobros a cero; nueve pruebas correctas y compilación correcta. Vista en cuenta real no comprobada: sesión externa no disponible.
- [x] Mostrar cobros reales por periodo, sucursal y terminal con sumas exactas en centavos, saldo disponible separado y movimientos sin asignación identificados; nombres guardados por registro y captura de identidad en nuevos cobros.
- [x] Validar conciliación con datos reales: libro y recibos coinciden en 2 cobros por $1,360.44; 35 pruebas correctas, incluyendo diferencias de un centavo.
- [ ] Verificar despliegue y expansión desde la cuenta real: sesión Supabase externa no disponible para el asistente.
## Gestión empresarial de sucursales y terminales
- [x] Unificar sucursales, invitaciones e interruptores en Gestionar mi empresa; retirar gestión del perfil personal y redirigir enlaces antiguos.
- [x] Registrar el mismo teléfono por sucursal; mostrar controles por registro, cambiar automáticamente la terminal activa y preservar sucursal ante triggers. Eliminación de registro inactivo no afecta otra sucursal.
- [ ] Comprobar invitación y cambio de terminal en cuenta real: sesión externa no disponible; acceso local lleva a iniciar sesión.
## QaRd: pruebas de usuario del 7 noviembre
- [x] Separar saldo empresarial y personal en terminales, pagos y estados de cuenta; instantánea de terminal solo devuelve fondos empresariales, espejo tarjeta 01 y libros coherentes.
- [x] CVV-3 para ambos pagos con QR; CVV-4 obligatorio y rotativo para transferencias recibidas, sin revelar el nuevo código al remitente.
- [x] Carpetas expandibles en QaRd y confirmación e.firma persistente antes de regresar; actualizar identidad y tarjeta sin desmontar el mensaje.
- [x] Terminales con activación exclusiva por teléfono, eliminación confirmada e invitación interna; aceptación no reemplaza una terminal activa.
- [x] Apagar Empresarial de Martín para revalidación sin borrar saldos; consulta confirmó Empresarial $0.00, Personal $2,687.06 y estado revalidation. 44 pruebas correctas y compilación correcta.
- [ ] Probar pagos, terminales, coincidencia RFC y presentación móvil con sesión/documentos reales: Supabase externo sin sesión disponible; la visita local no mostró la pantalla privada. No se ejecutaron pagos reales ni se provocó un error artificial.
- [ ] Revisar avisos de seguridad anteriores a esta petición (354 hallazgos): fuera del alcance de estos cambios.
## Comparativa pública
- [x] Rediseñar /comparativa como presentación ejecutiva con siete infografías, iconos SVG propios, niveles, costos, seguridad local y matriz; texto compartido y PDF conservados. Siete acordeones, 23 bloques, tooltips y descarga comprobados; escritorio y móviles de 390/320px sin desbordamiento ni errores. Falta Publicar → Actualizar.
- [x] Rediseñar PDF sin eliminar texto: portada de la web, colores, iconos vectoriales, siete tablas y balance visual; 23 páginas carta revisadas, 86 párrafos/resúmenes/URLs conservados y descarga pública comprobada. Corregidos párrafos partidos, títulos aislados y fondo final que invadía el pie; requiere Publicar → Actualizar para el dominio público.
- [x] Crear /comparativa fuera de la aplicación privada, sin registro, con enlace público «¿Por qué TodoCerca?», siete secciones detalladas y fuentes; propuestas separadas de servicios activos.
- [x] Descargar PDF carta completo de ocho páginas, comprobar texto y descarga pública, acordeones y ancho de 390 px sin desbordamiento.
- [x] Portada: título completo «Conectamos con tu comunidad», enlace «¿Por qué elegir TodoCerca?» subrayado arriba y abajo con «Comparativa», pie con © 2026; header móvil en dos filas sin encimarse, comprobado en 390px y escritorio.
- [ ] Publicar la comparativa: la preferencia del proyecto deshabilita la publicación desde el asistente; Martín debe usar Publicar → Actualizar.
## Registro de comercio con e.firma
- [x] Sustituir formulario de terminales INE/selfie por RFC, constancia PDF, certificado .cer, llave .key y contraseña; cotejo local sin envío ni persistencia, seis pruebas de reglas y 31 pruebas totales correctas. Se conserva aprobación pendiente, sin crear solicitudes locales.
- [x] Validación local completa de e.firma con aprobación de Nivel 3 (Martín, 6 nov 2026): pasos A–E con vigencia, PDF opcional, alertas de vencimiento (90/30/7 días y gracia 60), guarda solo RFC/nombre/vencimiento/efirma_validada en terminal_agent_requests (migración aplicada), try/catch con console.log por paso, fallo conserva archivos y RFC (solo limpia contraseña), botón «Cotejando documentos…»; 33 pruebas correctas y compilación sin errores. Pendiente: probar con e.firma real de Martín.
- [x] SEO: única falla era el sitemap; creado con generador (predev/prebuild), 3 rutas públicas, directiva en robots.txt, HTTP 200 comprobado y hallazgo marcado como corregido. Falta Publicar → Actualizar para que llegue al dominio.
- [ ] Comprobar registro con documentos y sesión reales; no disponibles en el proyecto externo.
## Accesos por tarjeta QaRd
- [x] Colocar estado principal y estado empresarial de cobros en sus respectivas tarjetas, mover aumento a nivel 2 junto al saldo principal y mostrar CVV dinámico empresarial real; tres pruebas del libro correctas e iconos verificados a 375 px sin desbordamiento, sin cambiar saldos ni transporte.
- [ ] Comprobar estados de cuenta y CVV empresarial desde la cuenta real: Supabase externo sin sesión autenticada disponible.
## Motor de Formalización y Cumplimiento
- [x] Fase 1: guía RESICO y expediente fiscal privado del comercio en ambas entradas de Mi Perfil, con evidencia privada y avance sincronizado; 25 pruebas correctas y compilación sin errores, sin cobros ni transporte.
- [ ] Probar guardado, confirmación y documentos de fase 1 desde el perfil real: Supabase externo sin sesión autenticada disponible.
- [x] Proponer estructura de datos y pantallas para RESICO, facturación, asistencia y nómina; sin activar cobros ni modificar transporte. Martín confirmó que al superar 15 minutos se cuenta toda la diferencia (08:16 = 16 minutos); marcas anticipadas y descansos pendientes antes de implementar nómina.
## Confirmación de identidad
- [x] Mostrar y conservar resultados reales de CURP, INE y RFC con confirmación antes de continuar; consultas desplegadas y 25 pruebas correctas.
- [ ] Comprobar el flujo completo y registrar a Martín: su sesión externa y documentos no están disponibles para el asistente; nuevo nivel tres con e.firma espera validación oficial SAT. Página pública sin errores, compilación correcta.
## Terminales digitales
- [x] Revisar bloqueos en datos reales: City traffic pendiente de CURP/RFC/biometría y sin invitaciones; cobro atómico abona saldo_comercio_mxn del dueño, no del operador. Tarjeta Empresarial presenta saldo_mxn de otra bolsa; no se ejecutaron cobros ni consultas Verificamex.
- [ ] Unificar presentación de saldo y uso de cuenta Empresarial con el libro de cobros, completar enlace entre confirmaciones y solicitud de agente y registros visibles por negocio; comprobación autenticada depende de sesión externa, biometría depende de proveedor real.
- [ ] Después del funcionamiento de terminales, mostrar solo datos importantes reales para cotejar CURP/INE/RFC, sin metadatos técnicos ni consultas repetidas.
- [x] Quitar cobro directo de Mi dinero y conservar entrada por terminal invitada; acceso antiguo redirige al perfil y cobro solicita modo terminal. 22 pruebas correctas; comprobación autenticada sigue pendiente por sesión externa no disponible.
- [x] Aplicar terminales por invitación en perfil personal con solicitud de agente pendiente sin biometría real.
- [x] Cambiar recargas a $15, activación principal a $150 y sub-QR a $100 con CURP/nivel 1; preservar activaciones ya pagadas y transporte.
- [x] Mantener servicios pendientes sin proveedor y registrar operaciones y reparto en libro inmutable; pruebas de precios y permisos correctas.
- [x] Cambiar invitaciones de terminal a por teléfono hechas por el dueño del comercio (como con chóferes): tabla de invitaciones, enlace/token, aceptación, revocación y dinero a nombre del negocio; 22 pruebas correctas.
- [ ] Validar cobro, recarga, invitación y aceptación desde cuentas reales: Supabase externo sin sesión autenticada disponible.
- [ ] Habilitar nivel tres y servicios: falta validación oficial SAT de e.firma y acreditación del comercio; servicios esperan proveedor contratado.

- [x] Filtrar gestión personal de Fletes por tipo registrado: transportistas solo unidades y remitentes solo cargas; búsqueda de contraparte conservada, doce pruebas correctas y compilación sin errores. Comprobación en cuenta real pendiente por sesión externa no disponible.
- [x] Separar gestión de Fletes en perfil personal y búsqueda por renglones con destinos y características compatibles; nueve pruebas de reglas y acceso público correctos, sin errores de compilación. Publicación y coincidencias entre cuentas reales pendientes por Supabase externo sin sesión disponible.
- [x] Corregir registro persistido y permisos de Fletes: transportistas solo ven cargas y remitentes solo transportistas; enlaces no cambian el tipo, anuncios propios conservados y sincronización activa.
- [ ] Probar registro y búsqueda de Fletes con transportista/remitente reales: Supabase externo sin sesión autenticada disponible.
- [x] Incluir el medidor en el apartado Perfil del panel de usuario mostrado por Martín, sin condiciones de rol; compilación correcta. Prueba autenticada pendiente por sesión externa no disponible.
- [x] Agregar icono de consumo estimado diario/mensual en perfil personal: descargas reales, persistencia, agrupación y diálogo en teléfono verificados; sin errores ni cambios al tiempo real.
- [ ] Probar el acceso al medidor desde un perfil autenticado: Supabase externo sin sesión disponible; contador y diálogo probados por separado.
- [x] Mover Fletes al perfil personal y Testigo a la barra inferior, con acceso a mapa e información de trazabilidad; inicio sin accesos anteriores verificado y sin errores.
- [ ] Probar apertura de Testigo y Fletes desde el perfil real: Supabase externo sin sesión autenticada disponible.
- [x] Ajustar proporción bancaria, datos en una fila y controles externos de tarjetas principales y familiares; proporción 320/375/escritorio, controles y descarga PDF verificados sin datos personales.
- [x] Simplificar tarjetas, proteger titular y representar niveles guardados con rayas; pruebas visuales 320/375/escritorio y PDF con tarjetas inactivas excluidas correctas.
- [x] Agregar interruptor principal y tarjetas familiares con estado gris/color; prueba visual gris/color y ancho de teléfono correcta, sin alterar saldos ni comisiones.
- [ ] Verificar desbloqueo guardado con la cuenta real: Supabase externo sin sesión autenticada disponible.
- [x] Recuperar mapa y trazos de Trazado / Segmentación en Urbanas, Foráneas y Taxi Colectivo; carga demorada y controles verificados en prueba aislada.
- [ ] Comprobar Trazado / Segmentación con rutas de la cuenta real: Supabase externo sin sesión autenticada disponible.
- [x] Agrandar y dar color a los botones de aforo; probar respuesta inmediata, toques rápidos, límites y recuperación ante fallos.
- [x] Unificar etiquetas de transporte y separar Favoritos y Mi dinero por tipo de ruta; comprobar grupos, importes intactos y páginas sin errores.
- [ ] Revisar Favoritos y Mi dinero con cuenta real: Supabase externo sin sesión autenticada disponible.
- [x] Mostrar aforo vivo también en el mapa de búsqueda y agrandar globo y controles del chofer.
- [ ] Verificar cambio de aforo entre dos cuentas reales: Supabase externo sin sesión autenticada disponible.
- [x] Abrir el lector QaRd de Foráneo también en Urbano y Taxi Colectivo, respetando el tipo del chofer.
- [ ] Verificar un cobro real en Urbano y Taxi Colectivo: Supabase externo sin sesión autenticada disponible.
- [x] Corregir aislamiento de rutas y unidades en invitaciones y perfiles de chofer Taxi Colectivo.
- [x] Verificar filtros por tipo y aceptación guardada en datos reales.
- [ ] Probar selección y activación con la cuenta de Martin: Supabase externo sin sesión autenticada disponible.
- [x] Quitar foto de creación y edición estándar, conservando flujos especiales.
- [x] Mostrar tarjetas de gestión con nombre, precio, descripción, stock, estado y acciones.
- [x] Quitar imágenes estándar del catálogo público y búsqueda; conservar carrito y contacto interno.
- [x] Verificar apertura de búsqueda sin errores y compilación correcta.
- [ ] Probar creación/edición con una cuenta real: sesión autenticada no disponible en este proyecto externo.
- [ ] Publicar: la configuración impide publicar desde el asistente; requiere Publicar → Actualizar del usuario.# Fletes
- [x] Etapa 1: registro con RFC (Verificamex SAT), categoría, formularios, Mis Disponibles, circuito cerrado, contacto interno, apagado a 30 días.
- [ ] Etapa 2: Rastreo Efímero $100 y calificaciones bidireccionales — espera confirmación de Martín.
- [ ] Probar Fletes con cuenta real: Supabase externo sin sesión autenticada disponible.

## Asistencia empresarial B2B
- [x] Cuentas eje gratuitas (máximo 1000), espacios 11–99, páginas de 89 y permisos aislados dueño/RH/guardia; números RH y familiares del dueño separados.
- [x] Alta pendiente sin cargo, vinculación gratuita QaRd 00, edición, PDF físico con QR/foto pegada, baja y reciclaje auditado; ninguna tarjeta de asistencia entra al libro financiero.
- [x] `/terminal-asistencia` independiente: seis acciones, cámara continua, marco único, aviso fijo, sonidos, sugerencia anulable, reintento idempotente, GPS real y QR de lotes.
- [x] `/asistencia` desde Reloj checador digital: turnos/días laborables, descanso/regreso automático derivado de horarios sin cron, marcas en vivo, campo, faltas solo en días programados, reportes por fechas, Excel/CSV, puntualidad y tiempo posterior al turno; historial captura nombre/puesto/turno al marcar.
- [x] Activación $50 y CFDI Detecno sustituidos para asistencia por gafetes gratuitos no monetarios según la nueva regla de Martín; no se cobran activaciones.
- [x] 45 pruebas locales (26 asistencia y 19 chofer), prueba SQL reversible de reglas/permisos/historial sin datos retenidos; revisión aislada móvil/escritorio con cámara QR, Excel y PDF. Compilación correcta; linter sigue con los 367 avisos anteriores, ninguno nuevo de asistencia.
- [ ] Flujo de extremo a extremo con cuenta real y revocación entre teléfonos: no disponible sesión administrada para Supabase externo; las pruebas visuales aisladas no equivalen a esta comprobación.
- [ ] GPS continuo con pantalla apagada: no posible garantizarlo en navegador; requiere aplicación nativa y permisos/servicio de ubicación. Registros remotos actuales son puntos al escanear, no seguimiento continuo.
- [x] Confirmación de Martín: regreso automático, sin afirmar detección de quien no volvió.
- [x] Detecno no contratado (confirmado por Martín): primera activación pendiente sin descontar $50; vínculos personales operativos sin costo.

## Auditoría de seguridad (6 diciembre 2026)
- [x] Inventario: 367 avisos de Supabase, distintos de vulnerabilidades de librerías; análisis rápido y dependencias ejecutados.
- [x] Actualizaciones compatibles, Zod/navegación/Vite/Supabase adaptados, permisos internos y boletos protegidos; 224 pruebas locales correctas.
- [x] Revisión pública/acceso 390/1280px sin errores ni desbordamiento; reporte de avance y listado restante sin ocultar avisos. Avisos Supabase 367 → 299; análisis rápido 36 → 31; dependencias de producción 22 → 2; auditoría total de librerías 150 → 23.
- [x] Resultado profundo recibido: 104 hallazgos (21 graves, 83 advertencias) sobre versión anterior a las correcciones; reporte actualizado sin declarar cero ni mínimo absoluto.
- [ ] Conciliar y corregir hallazgos profundos: requiere revisar los flujos afectados y sus permisos individualmente; no es solucionable solo con actualizaciones de librerías.
- [ ] Avisos de librerías restantes: fabricantes fijan rangos incompatibles con las versiones corregidas (archiver-node/readdir-glob, Capacitor CLI y typography); sin overrides forzados.
- [ ] Configuración externa: protección de contraseñas filtradas y actualización PostgreSQL requieren administración del proyecto Supabase.
- [ ] Verificación autenticada y nativa: sesión Supabase externo no disponible; dispositivos iOS/Android reales no disponibles.

## Comunicaciones exclusivas (solicitud anterior)
- [x] Retirar canales del código activo, enlaces, nueve servicios desplegados y tres secretos; migraciones históricas conservadas sin reescribir.
- [x] Avisos internos de asistencia/descanso/reportes, citas, apartados e invitaciones; bienvenida y reporte ejecutivo formal por correo, recuperación existente conservada.
- [x] Proteger contenido/fechas/lectura, hilos y ámbito empresarial; nuevos chats privados cifrados sin alternativa en texto plano.
- [ ] Cifrado integral de avisos automáticos y recuperación de claves: requiere definir emisión y recuperación compatibles antes de producción; no se afirma completado.
- [ ] Firebase/push web y Capacitor aplazados por Martín a producción en enero; no solicitar JSON.
- [x] Campana superior y bandeja persistente con pestaña Avisos; contador agregado y sincronización compartida.
- [ ] Prueba real de dos cuentas, contador/lectura/revocación y entrega de correo: bloqueada por sesión externa no disponible y acceso a las bandejas reales.
- [x] Auditoría activa sin residuos, documentación, 49 pruebas locales, SQL reversible, tres rechazos 401 y revisión 390/1280px sin sesión; límites detallados en COMMUNICATIONS.md.

## Reloj checador digital
- [x] Menú paralelo Reloj checador digital, entorno empresarial incrustado y tarjetas QaRd operativas con saldo cero, QR y controles reales.
- [x] Jerarquía dueño/RH/supervisor/terminal, interruptores persistidos y revocación en cascada; oferta automática de nueva Cuenta Eje al agotarse 89 espacios (11–99) o pedir más capacidad.
- [x] Lector oscuro /terminal-asistencia con seis acciones y marco blanco; 56 pruebas locales, SQL reversible de jerarquía/capacidad/interruptores y revisión visual aislada 390/1280 px. Sin cambios al chofer ni dinero; 299 avisos heredados, ninguno nuevo.
- [ ] Comprobar nueva gestión, invitaciones y lectura entre teléfonos con cuenta real: sesión de Supabase externo no disponible; revisión aislada no equivale a verificación autenticada.
- [x] Mover Reloj checador digital a Inicio con el mismo botón grande de los accesos principales y retirar el duplicado de QaRd; regreso directo a Inicio.
- [x] Reutilizar QaRd familiares con horas cerradas del día en el área de asistencia; alta/edición con Nombre completo, RFC, Puesto, Departamento y Turno, sin cambiar la presentación financiera.
- [x] Importar Excel/CSV con vista previa, validación completa, operación atómica e idempotente, sin cargos pendientes; filtros Global/Departamento/Empleado compartidos por Jornada, Reportes y Movimientos.
- [x] 251 pruebas locales, SQL reversible de importación/RFC/permiso/duplicado/Personal 00 y saldos intactos; revisión visual aislada móvil/escritorio con CSV y Excel reales, filtros y navegación desde Inicio, sin desbordamiento ni datos temporales retenidos. Falta enviar una importación desde una cuenta real: Supabase externo no permite sesión administrada y no se agregaron empleados de prueba a empresas reales.

## Mensajería con la aplicación cerrada
- [x] Avisos con nombre y vista previa descifrada únicamente en el teléfono, aviso interno 8 → 11 segundos y sin segundo aviso local que sobrescriba el push. El paquete conserva solo los sobres de la cuenta receptora: los siete sobres de las pruebas reales superaban el límite y causaban el texto genérico. Mensajes que aún exceden el límite o dispositivos sin llave mantienen aviso genérico; despliegue del servicio correcto.
- [x] Android: reintento con opciones mínimas si rechaza el aviso completo, aviso local de respaldo con la app abierta solo si no existe ya el push y diagnóstico que distingue recepción de fallo al mostrar. Se retiró `requireInteraction` del push (Android lo ignora); 15 pruebas locales correctas.
- [ ] Confirmar banner externo en Android ZTE y vista previa en ambos teléfonos: esta mejora de Android requiere Publicar → Actualizar y luego Reconectar/Probar aviso y un mensaje nuevo en el teléfono físico. Android controla el permiso emergente y cada sistema controla la duración del banner. «from TodoCerca» es identificación obligatoria de iPhone para una app web, no texto editable del aviso.
- [x] Mostrar el motivo del rechazo dentro del chat y hacer visible de inmediato cada mensaje aceptado, sin esperar recarga o realtime.
- [x] Martín eligió cifrado total: no se envía texto sin cifrar a cuentas antiguas sin clave. X men tiene cuenta pero cero claves; debe abrir TodoCerca una vez y luego podrá recibir con la aplicación cerrada. El chat ahora explica este requisito dentro de la conversación.
- [ ] Comprobar envío y lectura entre las dos cuentas reales después de que X men registre su clave: la sesión externa no está disponible para el asistente.

## Reloj checador: registro sin KYC y gafetes no monetarios
- [x] Registro con nombre, RFC y dirección; Cuenta Eje 00 y 89 espacios automáticos sin QaRd financiera ni KYC.
- [x] Gafetes activos gratis 11–99 y saldo cero; jerarquías descendentes y revocación en cascada; bloqueo de vínculos financieros y gafetes ajenos en servidor.
- [x] Retirar lector de gestión, mantener /terminal-asistencia exclusiva de terminales invitadas con aceptación directa; conservar importación, filtros y diseño familiar sin nuevos colores.
- [x] 63 pruebas locales y tres comprobaciones SQL reversibles aprobadas: alta sin tarjeta financiera, importación/idempotencia, invitaciones directas sin RH, aceptación, cascada y aislamiento. No quedaron datos de prueba. Acceso 390/1280px sin errores ni desbordamiento; compilación correcta.
- [ ] Probar registro, importación, tarjetas y lector desde una cuenta real: Supabase externo no permite sesión administrada; revisión sin iniciar sesión no equivale a esta prueba. Publicación pendiente del usuario; 299 avisos de seguridad anteriores fuera del alcance.

## Reinicio de Tráfico Citadino y datos de empresa
- [x] Eliminada exclusivamente la empresa de asistencia Tráfico citadino, sus 3 ejes, 267 espacios, 1 lote y 2 auditorías/2 recibos técnicos. Cero empleados y marcas; no se tocaron usuarios, dinero ni transporte. Borrado verificado y bloqueo de historial restablecido inmediatamente.
- [x] Registro y edición de Nombre/Razón Social, RFC y Dirección desde Reloj checador con el mismo formulario de tres campos; lápiz Datos de empresa, sin nuevas pestañas ni KYC. Solo el Apoderado puede editar.
- [x] 44 pruebas locales y SQL reversible de guardado/lectura, idempotencia, campos obligatorios, permisos y privacidad correctos. Formulario aislado 390/1280px probado sin desbordamiento ni errores; compilación correcta. Explicación de campos, pestañas y orden de uso entregada en chat.
- [ ] Publicar la pantalla y comprobar registro/edición dentro de la cuenta real: sesión Supabase externa no disponible; formulario aislado no equivale a prueba autenticada. Los 299 avisos de seguridad anteriores quedan fuera de este cambio.

## Titular y empresa en tarjetas de asistencia
- [x] Capturar el nombre del titular de la Cuenta 00 y mostrar empresa/dirección bajo QaRd y el nombre de cada persona como titular; las empresas existentes lo capturan desde Datos de empresa, sin adivinarlo desde el perfil.
- [x] Mostrar la empresa arriba del lector y «Titular: nombre» debajo del resultado únicamente después de un escaneo confirmado; el lector no recibe RFC ni dirección.
- [x] 44 pruebas locales y dos pruebas SQL reversibles correctas; formulario, tarjeta y lector comprobados visualmente a 390 px sin errores de ejecución ni desbordamiento, compilación correcta y sin datos temporales retenidos.
- [ ] Publicar y probar registro/edición/escaneo desde cuentas reales: la revisión aislada no equivale a la prueba autenticada; la empresa existente debe capturar el titular para sustituir «Titular pendiente».

## Formato de turnos y revisión de presencia
- [x] Igualar horarios por día al formato compacto de citas: intervalos entrada/descanso/regreso/salida y quitar descanso sin perder salida; comprobado a 375/1280 px sin desbordamiento.
- [x] Configurar horas de revisión por día y turno, también en turnos existentes; terminal invitada selecciona ronda y escanea. Registros inmutables separados de jornada, geocerca, reintentos y consulta «Verificado / Sin verificar» sin faltas inventadas; sincronización por cambios de empresa, sin cron.
- [x] Eliminar turnos vacíos; archivar los que tienen información en un apartado plegado, conservar historial, impedir nuevas asignaciones, checadas, revisiones y faltas, y permitir restaurarlos. 64 pruebas locales, prueba SQL reversible y recorrido visual aislado 375/1280 px correctos; sin datos temporales retenidos. Cuenta real pendiente por sesión externa no disponible.
- [x] 60 pruebas locales y prueba SQL reversible correctas: persistencia, revisión posterior a entrada, deduplicación, geocerca, GPS vencido, privacidad, permisos y lectura del resultado; sin datos temporales retenidos.
- [ ] Comprobar configuración y escaneo dentro de cuentas reales: Supabase externo no permite sesión administrada; comprobación visual aislada y prueba SQL no equivalen al recorrido autenticado con cámara física.

## Compra de espacios de asistencia
- [x] Pago único Stripe de $75 MXN por espacio, cantidad exacta y acreditación segura sin duplicados; precio creado y función desplegada.
- [x] Espacios apagados sin credencial hasta completar Nombre, RFC, Departamento y Puesto y pulsar +; empleados e historial conservados.
- [x] 68 pruebas locales y prueba SQL reversible: 88 espacios por $6,600, idempotencia, importe, permisos, identidad completa, bloqueo de alta sin pago e historial; cero datos temporales retenidos. Función sin sesión devuelve 401 y acceso 390/1280px sin errores.
- [ ] Comprobar compra Stripe, regreso y activación desde cuenta real: sesión de Supabase externo no disponible; no se hizo ningún cargo ni se comprobó visualmente la pantalla privada.

## Formato familiar de empleados
- [x] Formulario visible con cuatro datos y +; listas Activas, Apagadas y Archivadas con datos reales, sin cambios de cobro.
- [x] Presentación y alta aislada comprobadas a 390/1280 px, sin desbordamientos ni errores; 63 pruebas pasan.
- [ ] Comprobar alta y listas con cuenta real: sesión de Supabase externo no disponible.

## Descuento de pruebas de asistencia
- [x] QARDPRUEBA100 creado en Stripe: 100%, solo espacios de asistencia, máximo 10 compras; captura habilitada en checkout.
- [x] Validación de sesión gratuita con cupón/producto/subtotal/total; importe real cero conservado y reintento sin duplicados, prueba SQL reversible sin datos retenidos.
- [x] 8 pruebas locales correctas y función desplegada; permisos de acreditación solo service_role verificados.
- [ ] Comprobar aplicación del código y regreso de Stripe con cuenta real: sesión de Supabase externo no disponible.

## Turnos, Protocolo TodoCerca y cobertura
- [x] Plantillas 8/12/24h y reposo libre ajustable; 24−6=18h, horarios e historial conservados.
- [x] Cálculo servidor de horas efectivas/extras; máximo semanal confirmado 46h y cobertura diferenciada de presencia/relevos.
- [x] Siete acciones del lector; naranja pastel/inactivo y #F97316/activo inmediato, un solo modo; dimensiones, posiciones y tipografía originales verificadas.
- [x] 82 pruebas locales; SQL reversible de 18/24h, 8h extra sobre 46h, permisos, historial y escaneos idempotentes; cero datos temporales retenidos.
- [x] Pantallas aisladas 390/1280px: reposo ajustable, cobertura 3/4, riesgo y siete botones, sin desbordamientos ni errores.
- [ ] Comprobar guardado/escaneo desde la pantalla con cuenta real y cámara física: Supabase externo no permite sesión administrada; prueba aislada y comandos SQL no equivalen al recorrido autenticado.

## Simplificación del lector y Jornada
- [x] Quitar Remoto y lectura de lotes; retirar Movimientos y sus accesos en tarjetas; ocultar Campo · Testigo Virtual, Lotes de campo y Marcas de hoy, conservando geocerca, reportes, filtros e historial remoto anterior. 83 pruebas, compilación y revisión visual aislada móvil/escritorio correctas; cuenta real pendiente por sesión externa no disponible.

## Precio y promoción de asistencia
- [x] Precio normal $150, oferta automática $75 del 8 al 31 diciembre 2026 (UTC-7), Stripe y acreditación compatibles con compras previas y código de pruebas.
- [x] 19 pruebas de importes, fechas límite, compras previas y cupón aprobadas; función desplegada y permiso de acreditación exclusivo del servicio comprobado. Sin cargos.
- [ ] Comprobar compra y regreso desde la cuenta real: Supabase externo no permite sesión administrada; la verificación de importes no equivale a este recorrido. Pantalla nueva requiere Publicar → Actualizar.

## Ajustes de registro del reloj checador
- [x] Centrar el nombre en el selector de empresa.
- [x] Mostrar el error al guardar dentro de la importación y avisar al intentar activar un empleado sin espacios; conservar datos capturados y reglas actuales. Prueba aislada móvil/escritorio y 64 pruebas correctas; cuenta real no comprobable por sesión externa no disponible.

# Video del manual para redes
- [x] Video vertical 1080x1920, 80 s, 30 fps, sin voz ni música, con las 7 escenas, títulos y subtítulos aprobados y la dirección del manual; revisado cuadro por cuadro en teléfono.
- [ ] Añadir la voz en español: requiere créditos del servicio o una grabación con la voz de Martín.

# Entrada de terminal desde portada
- [x] Añadir pantalla pública con dos caminos y conservar el acceso existente con cuenta; opción sin registro identificada como primera vista no operativa, sin aceptar claves ni checadas.
- [x] Comprobar navegación, manual y presentación 360/1280px sin sesión; ambos caminos visibles, activación pendiente deshabilitada y lector existente solicita iniciar sesión.
- [x] Habilitar invitaciones de un uso por Apoderado/RH/supervisor, contraseña propia y sesión opaca de terminal, sin cuenta general ni permisos administrativos; geocerca, apagado, revocación y lector compartido.
- [x] Prueba reversible del servidor: QR de empresa propia, idempotencia, rechazo de empresa ajena, invitación usada, sesión anterior, administración y geocerca; sin datos temporales restantes.
- [x] Comprobar pantalla 360/1280px y rechazo real sin sesión; cámara QR, siete botones, verificación de presencia y cierre con respuestas simuladas aisladas. Acceso con cuenta conservado; 20 pruebas locales aprobadas, geocerca/cadena/vencimiento probados en servidor, cero datos temporales. Naranja original conservado: contraste blanco/naranja 2.8:1 pendiente.
- [ ] Probar una invitación y una checada desde el teléfono de la terminal real después de publicar; no hay una cuenta empresarial real abierta en esta sesión.
