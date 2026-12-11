# Banco de Tiempo del Reloj checador

## Cambio ya aplicado
Las checadas y los descansos/cierres programados ya no generan mensajes automáticos. Se conservan el historial, los cálculos, las invitaciones, los avisos de otros módulos y el reporte por correo que solicita el dueño. La comprobación del servidor pasó sin modificar checadas reales.

## Banco de Tiempo
Agregar en cada turno **Política de Banco de Tiempo**, con cuatro opciones. Los turnos actuales conservan **Sin neteo**, para no cambiar su comportamiento al actualizar.

- **A. Neteo automático:** ajustar la salida esperada con la diferencia de entrada. Turno 08:00–16:00: entrada 07:45 → saldo +15 min y salida esperada 15:45; entrada 08:10 → saldo −10 min y salida esperada 16:10.
- **B. Banco semanal:** acumular minutos por empleado. Salir 10 minutos antes consume 10 minutos; salir 10 minutos después compensa 10 minutos negativos. Conservar el saldo de cierre de cada semana en el historial. El paso o reinicio de saldo a la siguiente semana depende de la respuesta a la pregunta abierta.
- **C. Neteo manual:** registrar la diferencia sin aplicarla automáticamente. El supervisor, RH o dueño puede aprobar su aplicación una sola vez; guardar quién aprobó y cuándo, sin modificar la checada original.
- **D. Sin neteo:** mantener el registro estricto y los cálculos actuales de retardos y horas extra; las diferencias no son crédito utilizable para salir temprano.

El saldo de entrada usa la diferencia completa, sin tolerancia: entrada 07:45 frente a 08:00 = +15 minutos; entrada 08:10 = −10 minutos. La tolerancia actual de retardos del reporte permanece intacta y separada.

## Lo que se verá
- **Saldo de Tiempo** junto a cada empleado, separado del saldo financiero cero de la QaRd: +15 min, −10 min o 0 min.
- Salida esperada cuando aplique el ajuste; aprobación pendiente en la opción manual.
- Columna final **Saldo Acumulado (min)** en Reportes, Excel y CSV, con valores numéricos y sin modificar las columnas existentes.
- Sin saldo inventado: las checadas anteriores quedan sin cálculo de banco y no se reescriben.

## Protecciones
- El banco nunca mueve dinero, paga nómina ni certifica cumplimiento laboral.
- No modifica horarios por día, descansos, límites semanales de 48/46 horas, calendario, geocercas ni protección contra escaneos repetidos.
- Los reportes conservan horas reales, retardos y extras actuales; el banco es un registro adicional de compensaciones, no un descuento automático ni un pago automático.
- Cada jornada usa la política guardada al entrar, aunque después se edite el turno.

## Detalles técnicos
- Registro de tiempo separado e inmutable, calculado por el servidor dentro de la operación de asistencia y asociado al evento original. Reintentos no duplican minutos.
- Permisos por empresa usando los miembros existentes; terminales no reciben listas de saldos ni pueden aprobar neteo.
- Configuración y aprobaciones por el dispatcher bloqueado por empresa, con recibos idempotentes y auditoría.
- Actualización mediante los cambios de empresa que ya sincronizan el Reloj, sin almacenamiento persistente en el navegador ni consultas periódicas nuevas.
- Campos opcionales en los eventos/reportes anteriores para mantener compatibilidad sin recalcular historia.

## Comprobación
Probar entradas tempranas/tardías, compensación en salida, consumo semanal, aprobación única, denegación a terminales y otras empresas, turnos nocturnos, cambio de política, reintentos y las fechas del límite semanal. Repetir las pruebas existentes y comprobar saldo/guardado/reportes/Excel/CSV en pantalla. Distinguir claramente pruebas aisladas de una prueba con cuenta real y teléfono físico.