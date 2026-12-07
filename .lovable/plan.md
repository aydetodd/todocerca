# Reestructura del Reloj checador digital

## Cambios visibles
- Mover «Reloj checador digital» a Inicio como un botón grande con el mismo formato de QaRd, Rutas y Consultar QaRd; quitar el acceso duplicado dentro de QaRd y hacer que el regreso lleve a Inicio.
- Conservar `QardTarjeta` para empleados, con el mismo fondo, QR, número, interruptor y acciones. Mostrar en el espacio de saldo las horas cerradas del día, sin convertir asistencia en dinero.
- Agregar RFC al alta y edición, conservando Nombre completo, Puesto, Departamento y Turno con los campos existentes.
- Agregar importación Excel/CSV con vista previa y validación por fila. Aceptar Nombre completo, RFC, Puesto, Departamento y, opcionalmente, Turno y QaRd Personal 00.
- Compartir filtros Global / Departamento / Empleado entre Jornada, Reportes y la nueva pestaña Movimientos.
- Mostrar Movimientos como una lista cronológica con empleado, departamento, acción, fecha y hora, siguiendo el formato de listas ya usado.

## Datos y permisos
- Agregar RFC a empleados sin invalidar registros existentes.
- Extender alta/edición para validar RFC también en servidor.
- Crear una importación atómica e idempotente: si una fila es inválida, no se guarda ninguna; los espacios nuevos siguen pendientes de activación y los vínculos QaRd Personal 00 siguen gratis.
- Mantener los permisos de dueño/RH, el aislamiento de Cuentas Eje, los eventos inmutables y la terminal de asistencia intactos.

## Verificación
- Pruebas concretas de RFC, encabezados y filas de importación, alcance de filtros y horas mostradas.
- Prueba SQL reversible de importación, validación, permisos, capacidad e idempotencia.
- Revisar Inicio, Empleados, Jornada, Reportes y Movimientos en móvil y escritorio; comprobar que no haya desbordamientos ni errores.
