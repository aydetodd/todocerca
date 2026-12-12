# Políticas de tolerancia y tiempo extra del Reloj

## Lo que verá la empresa
- En cada turno, cuatro campos de minutos: **Entrada, Descanso, Regreso y Salida**. Se propone conservar 15 minutos como valor inicial; 0 significa sin tolerancia.
- Regla ya confirmada: dentro de la tolerancia no se contabilizan minutos; al rebasarla se cuenta toda la diferencia. Ejemplo: con 15 minutos, 08:15 no genera retardo y 08:16 genera 16.
- Reportes con retardo de entrada, inicio tarde del descanso, regreso tarde y salida anticipada, sin convertir una marca automática ausente en una falta.
- Tiempo extra separado en **minutos al doble** y **minutos al triple**, con aviso visible cuando exista excedente al triple. Se propone la regla mexicana: hasta 540 minutos extra por semana al doble y el excedente al triple.
- Totales y columnas nuevas en Excel y CSV. No se calcularán pesos porque no hay sueldos capturados ni autorización de descuentos.

## Protección de la información
- Las checadas y el libro inmutable no se borran ni se recalculan.
- Cada checada nueva conservará las tolerancias del turno usado y el desglose doble/triple confirmado por el servidor.
- Las jornadas anteriores sin desglose se identificarán como tales, sin inventar valores.
- No se cambian presencia, Banco de Tiempo, geocercas, compras ni otros módulos.

## Detalle técnico
- Añadir las cuatro tolerancias a `attendance_shifts` y validarlas en el despachador con permisos existentes de Apoderado/RH.
- Sellar `overtime_double_minutes` y `overtime_triple_minutes` al cerrar cada jornada nueva, acumulando por semana Hermosillo y serializando el cálculo.
- Reutilizar el horario inmutable de cada entrada para retardos, descanso, regreso, salida anticipada y tiempo extra; conservar 15 minutos como compatibilidad para registros antiguos.
- Añadir pruebas para límites exactos, turnos nocturnos, 540/541 minutos semanales, exportaciones, historial y permisos; comprobar las pantallas en teléfono y escritorio.
