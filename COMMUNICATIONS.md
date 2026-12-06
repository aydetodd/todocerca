# Comunicaciones TodoCerca

## Canales
- Los avisos operativos se guardan en la mensajería interna. La campana superior abre la bandeja completa; la pestaña Avisos agrupa el canal oficial.
- Las marcas de asistencia, descansos escaneados y reportes de chofer generan avisos desde el servidor, aunque el destinatario no tenga abierta la aplicación.
- Los avisos por horario de asistencia se materializan al abrir o reanudar la aplicación y mientras permanece visible; no son prueba de presencia ni de regreso y no sustituyen el reporte de nómina.
- Citas, apartados y cambios de solicitudes también generan mensajes internos.
- El correo se reserva para verificación, bienvenida formal, recuperación, reporte ejecutivo solicitado por el dueño y comunicaciones externas legales. El reporte se calcula en servidor y solo se dirige al correo verificado del dueño.
- Firebase y la entrega push con la aplicación cerrada, tanto web como Capacitor, quedan aplazados a producción en enero de 2027 por indicación de Martín. No se instaló otro proveedor ni se pidió el archivo de Google.

## Protección
- Contador agregado sobre todos los mensajes permitidos, sin truncarlo a 1,000 registros. Una sola suscripción compartida para campana, barra inferior y bandeja.
- Hilos separados por pareja, paginación del historial y confirmación visible de lectura.
- Fechas originales y de lectura asignadas por servidor; no pueden modificarse texto, participantes, empresa ni identificación del aviso.
- RH deja de acceder a sus avisos empresariales al ser revocado; el dueño conserva su rol. Lecturas y permisos se refrescan en tiempo real y al reanudar.
- Nuevos chats privados: AES-GCM con claves aleatorias por mensaje, envolturas RSA-OAEP por dispositivo y clave privada no exportable en IndexedDB. No se envían claves privadas al servidor ni se usa texto plano como alternativa si faltan claves del destinatario.
- El destinatario debe haber abierto TodoCerca para registrar su clave pública. Borrar los datos locales o cambiar de dispositivo puede dejar mensajes anteriores inaccesibles; todavía no hay recuperación de claves ni protocolo de secreto hacia adelante.
- Avisos automáticos, soporte del canal oficial, invitaciones operativas heredadas e historial anterior se protegen mediante permisos, pero **no se presentan como cifrados de extremo a extremo**. Cifrar integralmente estas rutas queda pendiente de una arquitectura de emisión y recuperación compatible; no está completado.

## Verificación efectuada
- Código activo, configuración, archivos de dependencias y variables locales: cero coincidencias de los canales retirados.
- Eliminados nueve servicios desplegados y tres secretos del servicio telefónico anterior.
- Consultas al servidor: cero funciones activas o tareas programadas que invoquen los canales retirados.
- Se conservaron las migraciones históricas administradas por la plataforma; contienen referencias antiguas de esquema y comentarios. No se afirma cero referencias en el archivo histórico completo.
- 49 pruebas locales correctas: cifrado y alteración del contenido, canales permitidos, asistencia y fletes.
- Pruebas SQL reversibles correctas: inmutabilidad, lectura irreversible, aislamiento entre usuarios, suplantación rechazada, revocación de RH y permanencia del dueño. No se conservaron mensajes ni empresas de prueba.
- Tres servicios protegidos rechazaron una sesión inválida con 401; cinco servicios actualizados fueron desplegados.
- Pantallas de inicio, mensajes, asistencia y acceso comprobadas a 390 y 1280 px sin desbordamientos ni errores. Esta comprobación fue sin sesión; no demuestra el intercambio entre cuentas ni la campana con un contador real.
- La última compilación fue correcta. La revisión de permisos conserva 367 avisos previos del proyecto, sin nuevos avisos de estas migraciones.

## Pendiente de comprobar
- Intercambio y lectura entre dos cuentas reales, contador con avisos reales y revocación entre teléfonos: este Supabase externo no permite generar una sesión de prueba administrada.
- Entrega de bienvenida, recuperación y reporte ejecutivo en las bandejas reales de correo. Una respuesta de aceptación del proveedor no prueba entrega.
- Cifrado integral de rutas automáticas, recuperación de claves y validación independiente del diseño criptográfico antes de producción.
- Configuración y prueba real de push web/iOS/Android en enero; no hay garantía de entrega universal.
