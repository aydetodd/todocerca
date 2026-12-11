# Calendario corporativo del Reloj checador

## Lo que verá el usuario
- Nueva pestaña **Calendario**, con los meses del año actual y del siguiente.
- Los siete festivos oficiales aparecen precargados; cada empresa puede elegir días de descanso no pagado, festivo personalizado o trabajo extraordinario.
- En **Turnos**, un selector nuevo define el descanso semanal obligatorio.
- En **Reportes**, una columna y un filtro de **Clasificación de día**, incluidos en Excel y CSV.
- Colores suaves por tipo de día y nombres claros para nómina.

## Reglas
- La configuración es independiente por empresa; solo Apoderado y RH pueden consultarla o cambiarla.
- La clasificación se calcula en el servidor al checar y queda guardada en la marca inmutable.
- Un turno nocturno conserva la fecha de inicio de su jornada.
- Festivo trabajado/descansado, descanso obligatorio trabajado, ausencia no pagada y jornada extra se muestran sin cambiar horas, retardos, descansos ni cálculos existentes.
- Las marcas anteriores no se reescriben; mostrarán «Sin clasificar» cuando no tengan el nuevo dato.

## Implementación técnica
- Nueva tabla privada por empresa para días configurados, con permisos y acceso mediante funciones verificadas.
- Nuevos campos sellados en marcas y descanso semanal en turnos.
- Calendario y guardado mediante el mismo despachador protegido de asistencia.
- Funciones compartidas para festivos, clasificación, filas especiales sin checada y exportación.
- Pruebas de fechas oficiales, turnos nocturnos, clasificaciones, filtros, CSV/Excel y ausencia no pagada; revisión visual en teléfono y escritorio.
