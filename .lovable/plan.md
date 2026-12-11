# Pruebas y datos definitivos del Reloj checador

## Resultado
Un apartado **Pruebas** exclusivo del Apoderado, con un aviso visible en gestión y terminal: **Modo de pruebas** o **Datos reales · Registro protegido**. El estado se guarda por empresa y se comparte entre teléfonos.

## Qué se podrá borrar mientras se hacen pruebas
Antes de borrar, mostrar la empresa y las cantidades exactas, y preguntar **¿Qué quieres borrar?**:
- **Solo checadas QR de prueba:** quitar entradas, descansos, regresos y salidas de prueba, junto con sus cálculos de Banco de Tiempo y referencias dependientes. Conservar empleados, turnos y espacios.
- **Empleados de prueba:** elegir empleados y advertir cuántas checadas y verificaciones de prueba se eliminarán con ellos. Liberar sus espacios para reutilizarlos, sin perder lo comprado.
- **Verificaciones de prueba:** limpiar únicamente las revisiones de presencia seleccionadas.
- **Configuración de prueba:** elegir turnos o días personalizados del calendario; impedir borrar configuraciones necesarias para datos reales.
- **Todas las pruebas:** resumir todo lo que se eliminará y todo lo que se conservará.

La eliminación será real en la base de datos, no solo ocultar filas. Cada limpieza requiere una confirmación explícita y una respuesta de éxito con cantidades. Nunca tocar pagos, compras de espacios, cuentas eje, datos personales del usuario, invitaciones ni otros módulos.

## Pasar a datos reales
Botón **Terminar pruebas y usar datos reales**.
1. Preguntar qué pruebas se quieren limpiar antes del cierre; permitir conservar empleados y configuración ya preparados.
2. Mostrar el resumen de lo que queda. Las checadas de prueba restantes deben limpiarse o confirmarse expresamente como definitivas: nunca reclasificarlas en silencio.
3. Preguntar: **¿Estás seguro? Desde esta confirmación las checadas serán definitivas y no podrás borrarlas del libro inmutable.**
4. Guardar quién confirmó y cuándo; el cambio es irreversible para esa empresa. No ofrecer regresar a pruebas ni borrar registros reales, tampoco desde otro teléfono.

Se conservará únicamente una constancia protegida de la limpieza —responsable, fecha y cantidades—, sin copiar los datos personales eliminados.

## Registros que ya existen
No borrar ni cambiar automáticamente las checadas actuales. Falta confirmar con Martín si las de **Todocerca** son todas de prueba o si hay datos reales mezclados. Cualquier tratamiento excepcional de ese historial debe quedar delimitado por empresa y confirmado por el Apoderado antes de ejecutarse. Mientras no se aclare, permanece protegido como real.

## Detalles técnicos
- Mantener las operaciones en el despacho de asistencia existente, con autenticación, permiso de Apoderado, bloqueo por empresa e idempotencia.
- Marcar pruebas desde el servidor; no confiar en etiquetas, identificadores de dueño ni estados enviados por el teléfono.
- Mantener inmutables todos los datos reales y sus referencias; la limpieza autorizada tendrá un alcance interno limitado a datos identificados como prueba, sin desactivar protecciones globales ni otorgar DELETE al navegador.
- Eliminar dependencias de pruebas de forma atómica; impedir que un reintento de un escaneo antiguo recree datos borrados o devuelva una confirmación de un registro inexistente.
- Sincronizar limpieza y cierre con las pantallas y terminales mediante la actualización de empresa existente. Los resultados pendientes de un modo anterior no deben contaminar el nuevo modo.
- Conservar las reglas actuales de QR, duplicados, turnos, calendario, límites y precios. No usar un cupón para determinar si los datos son pruebas.

## Comprobación
Pruebas de dueño/empresa ajena/RH/guardia, borrado solo de pruebas, dependencias, espacios reutilizables, compras intactas, reintentos, limpieza simultánea con un escaneo y cierre irreversible. Verificar el flujo completo en pantalla con una sesión autenticada si está disponible; separar lo comprobado en pruebas aisladas de lo comprobado con una cuenta real.

## Fuera de este cambio
No corregir las demás observaciones de auditoría ni habilitar eliminación del historial financiero QaRd.
