# TodoCerca — reporte de avance de seguridad

Fecha: 6 de diciembre de 2026 (UTC). **No es una certificación de seguridad ni un reporte de cero avisos.** El análisis profundo terminó y reportó 104 hallazgos: 21 graves y 83 advertencias; estudió la versión guardada al iniciarlo, anterior a los cambios de esta intervención. Por ello sus resultados deben contrastarse con las correcciones posteriores, no interpretarse como 104 vulnerabilidades confirmadas todavía presentes.

## Resultado comprobado

| Revisión | Antes | Después |
|---|---:|---:|
| Avisos de seguridad del asesor de Supabase | 367 | 299 |
| Hallazgos de revisión rápida | 36 (9 errores) | 31 (4 errores) |
| Avisos de dependencias de producción | 22 | 2 moderados |
| Auditoría de todas las dependencias, incluido desarrollo | 150 en 30 paquetes | 23 en 3 paquetes |

Los conteos pertenecen a analizadores distintos: **no deben sumarse ni confundirse**. Los 367 avisos originales eran avisos de base de datos, no 367 librerías vulnerables. La reducción del asesor es de 68 avisos; la reducción del análisis rápido es de cinco hallazgos. No se ocultó ni ignoró ningún aviso para conseguir una cifra menor.

## Correcciones aplicadas

- Actualizaciones de bibliotecas compatibles, incluyendo parches críticos de Capacitor Android/iOS, navegación, validación Zod, Supabase, Forge, Vite y dependencias de PDF.
- Actualización compatible de controles visuales y herramientas de desarrollo; ajuste de tipado del guardado de pasos de apartados tras actualizar Supabase. No se modificó diseño, tarifas, horarios ni roles de asistencia.
- Funciones de automatismos internos ya no pueden invocarse directamente por visitantes ni usuarios; siguen ejecutándose por sus automatismos y servicios.
- Edición de rutas/unidades y administración específica requieren sesión; se conservan las lecturas públicas de transporte y los accesos de asistencia.
- Los usuarios no pueden aumentar directamente su saldo de boletos ni insertar sus movimientos; los servicios autorizados conservan esas escrituras.
- Numeración interna QaRd cerrada a usuarios. Reportes ciudadanos requieren autor correcto y su tabla original es de autor/administrador; votos limitados a autor/administrador.
- Registros de dependencias de Bun y npm sincronizados. No se forzaron dependencias transitivas mediante overrides.

## Pruebas y límites

- **224 pruebas locales aprobadas, cero fallos**, incluyendo asistencia, terminal de chofer, documentos QaRd, cifrado y canales de comunicación.
- Comprobaciones de permisos de solo lectura guardadas en `scripts/security-audit-invariants.sql`: boletos protegidos, servicios autorizados conservados, asistencia y transporte público accesibles, automatismos no expuestos.
- Último resultado de compilación automática: correcto.
- Navegador: inicio, acceso a asistencia, terminal de asistencia y terminal de chofer en 390×844 y 1280×1800; sin errores de ejecución ni desbordamiento horizontal.
- **Estas revisiones visuales fueron sin sesión:** no demuestran el uso del lector, empleados, revocación o reportes con una cuenta real. Supabase externo no permite obtener sesión administrada; no se solicitaron credenciales.
- No se verificó una compilación/instalación nativa ni cámara/GPS en teléfonos reales. Se conservó Capacitor 7 con sus últimos parches: la última familia 9 requiere Node 24 y migración nativa no comprobable aquí.
- React 18, Tailwind 3 y bibliotecas visuales conservan sus familias compatibles. No se afirma haber migrado cada biblioteca a su última versión mayor.
- El plugin local TCB Vault no tiene versión de registro y el analizador de dependencias no lo cubre.
- La auditoría de npm/Bun no cubre automáticamente todos los imports remotos Deno de funciones; no se afirma que estos hayan sido actualizados ni certificados.

## Pendientes reales

### Dependencias: 23 avisos

- **2 moderados de producción:** `write-excel-file` 4.1.3 usa `archiver-node` 8.0.9 y `readdir-glob` 3.0.0, ambos fijan minimatch a la familia 10; los avisos requieren una familia corregida 11. Sus versiones publicadas más recientes todavía no aceptan esa familia.
- **20 avisos en tar**, usado por Capacitor CLI 7.6.11: la versión más reciente de CLI 9.1.0 también declara tar 7.5; las correcciones requieren tar 8. No se forzó ese rango.
- **1 moderado en postcss-selector-parser**, fijado exactamente a 6.0.10 por la última typography 0.5.20; la versión corregida 6.1.5 no cumple ese rango. No se alteró el paquete de terceros.

### Asesor Supabase: 299 avisos

| Tipo | Restantes |
|---|---:|
| Tablas con aislamiento activado sin políticas (cierres intencionales: admin_pin, app_crypto_keys) | 2 |
| Extensión unaccent en esquema público | 1 |
| Funciones elevadas accesibles a visitantes | 40 |
| Funciones elevadas accesibles a usuarios registrados | 107 |
| Políticas que admiten usuarios anónimos | 147 |
| Protección contra contraseñas filtradas desactivada | 1 |
| Versión PostgreSQL con parches disponibles | 1 |

Estos avisos requieren revisión individual; algunos accesos públicos son legítimos (geografía, transporte público, invitaciones) y otros requieren correcciones de autorización. Quitarlos todos indiscriminadamente puede romper inicio de sesión, búsqueda o lecturas autorizadas. No se cambiaron los avisos a ignorados. Protección de contraseñas y actualización PostgreSQL requieren administración del proyecto Supabase, no actualización de librerías.

### Revisión rápida: cuatro errores todavía reportados

1. Lectura amplia de teléfonos de proveedores.
2. Inserción abierta en validaciones de transporte personal heredadas; existe escritura directa de un lector antiguo, por lo que exige adaptar ese flujo antes de cerrarlo.
3. Lectura amplia de comentarios de anuncios; el flujo actual es de chat público y requiere definir/proteger audiencia sin romper sus conversaciones.
4. Lectura pública de horarios de citas; se debe determinar si el catálogo público actual debe limitarse o mantenerse como dato público.

También permanecen 12 advertencias y 15 avisos informativos de este análisis. El inventario adjunto incluye todos.

### Revisión profunda

La revisión profunda terminó con **104 hallazgos: 21 graves y 83 advertencias**, frente a los 62 del inventario previo. Este aumento refleja nuevos riesgos detectados; no demuestra que las actualizaciones hayan creado esos riesgos. El análisis utilizó la versión guardada antes de las correcciones de esta intervención.

Principales familias de problemas graves reportados:
- Autorización de cambios de saldo familiar, bloqueo de tarjetas y pagos/activaciones.
- Privilegios administrativos derivados de campos editables del perfil.
- Datos de mapas que podrían ejecutar código malicioso al mostrarse.
- Verificación de dispositivos/correo y emisión de pases de empleados del transporte heredado.
- Acceso de escritura a rutas y paradas.

El resultado incluye el autoabono de boletos ya cerrado y verificado durante esta intervención, así como referencias a servicios retirados; requieren conciliación antes de contarlos como pendientes reales. No se ocultaron estos hallazgos ni se declararon corregidos en bloque. Los riesgos de mapas, permisos, redirecciones y funciones financieras no se resuelven únicamente actualizando paquetes. **El análisis terminó, pero la corrección integral sigue incompleta: no se certifica cero ni el mínimo absoluto de avisos.** El listado actualizado adjunto incluye los 104 hallazgos profundos tal como fueron reportados, además de los resultados de dependencias y revisión rápida, separados por analizador.

## Versiones directas actualizadas

| Biblioteca | Antes | Después |
|---|---|---|
| `@capacitor-community/background-geolocation` | `^1.2.26` | `^1.3.2` |
| `@capacitor/android` | `^7.4.4` | `7.6.11` |
| `@capacitor/core` | `^7.4.4` | `7.6.11` |
| `@capacitor/geolocation` | `^7.1.5` | `^7.1.8` |
| `@capacitor/ios` | `7.4.4` | `7.6.11` |
| `@hookform/resolvers` | `^3.10.0` | `7.0.12` |
| `@radix-ui/react-accordion` | `^1.2.11` | `^1.3.2` |
| `@radix-ui/react-alert-dialog` | `^1.1.14` | `^1.2.2` |
| `@radix-ui/react-aspect-ratio` | `^1.1.7` | `^1.2.1` |
| `@radix-ui/react-avatar` | `^1.1.10` | `^1.3.2` |
| `@radix-ui/react-checkbox` | `^1.3.2` | `^1.4.2` |
| `@radix-ui/react-collapsible` | `^1.1.11` | `^1.2.2` |
| `@radix-ui/react-context-menu` | `^2.2.15` | `^2.4.2` |
| `@radix-ui/react-dialog` | `^1.1.14` | `^1.3.2` |
| `@radix-ui/react-dropdown-menu` | `^2.1.15` | `^2.2.2` |
| `@radix-ui/react-hover-card` | `^1.1.14` | `^1.2.2` |
| `@radix-ui/react-label` | `^2.1.7` | `^2.1.18` |
| `@radix-ui/react-menubar` | `^1.1.15` | `^1.2.2` |
| `@radix-ui/react-navigation-menu` | `^1.2.13` | `^1.4.2` |
| `@radix-ui/react-popover` | `^1.1.14` | `^1.3.2` |
| `@radix-ui/react-progress` | `^1.1.7` | `^1.2.2` |
| `@radix-ui/react-radio-group` | `^1.3.7` | `^1.5.2` |
| `@radix-ui/react-scroll-area` | `^1.2.9` | `^1.4.1` |
| `@radix-ui/react-select` | `^2.2.5` | `^2.4.2` |
| `@radix-ui/react-separator` | `^1.1.7` | `^1.2.1` |
| `@radix-ui/react-slider` | `^1.3.5` | `^1.6.2` |
| `@radix-ui/react-slot` | `^1.2.3` | `^1.5.1` |
| `@radix-ui/react-switch` | `^1.2.5` | `^1.4.2` |
| `@radix-ui/react-tabs` | `^1.1.12` | `^1.2.2` |
| `@radix-ui/react-toast` | `^1.2.14` | `^1.3.2` |
| `@radix-ui/react-toggle` | `^1.1.9` | `^1.2.2` |
| `@radix-ui/react-toggle-group` | `^1.1.10` | `^1.2.2` |
| `@radix-ui/react-tooltip` | `^1.2.7` | `^1.4.2` |
| `@supabase/supabase-js` | `^2.57.2` | `2.120.0` |
| `@tanstack/react-query` | `^5.83.0` | `^5.108.5` |
| `@tmcw/togeojson` | `^7.1.2` | `^7.1.4` |
| `@types/leaflet` | `^1.9.20` | `^1.9.23` |
| `input-otp` | `^1.4.2` | `^1.5.0` |
| `jszip` | `^3.10.1` | `^3.10.2` |
| `node-forge` | `^1.4.2` | `1.4.4` |
| `pdfjs-dist` | `^6.4.299` | `^6.5.438` |
| `react-day-picker` | `^8.10.1` | `^8.10.2` |
| `react-hook-form` | `^7.61.1` | `^7.93.0` |
| `react-router-dom` | `^6.30.1` | `7.18.7` |
| `tailwind-merge` | `^2.6.0` | `^2.6.2` |
| `write-excel-file` | `^4.1.1` | `^4.1.3` |
| `zod` | `^3.25.76` | `4.6.7` |
| `@capacitor/cli` | `^7.4.4` | `7.6.11` |
| `@eslint/js` | `^9.32.0` | `^9.39.5` |
| `@lovable.dev/vite-plugin-dev-server-bridge` | `^1.0.2` | `1.3.3` |
| `@tailwindcss/typography` | `^0.5.16` | `^0.5.20` |
| `@types/node` | `^22.16.5` | `^22.20.7` |
| `@types/react` | `^18.3.23` | `^18.3.32` |
| `@vitejs/plugin-react-swc` | `^3.11.0` | `4.3.3` |
| `@xmldom/xmldom` | `^0.9.10` | `^0.9.12` |
| `autoprefixer` | `^10.4.21` | `^10.7.1` |
| `eslint` | `^9.32.0` | `^9.39.5` |
| `eslint-plugin-react-refresh` | `^0.4.20` | `^0.4.26` |
| `lovable-tagger` | `^1.1.9` | `1.3.5` |
| `postcss` | `^8.5.6` | `^8.5.34` |
| `tailwindcss` | `^3.4.17` | `^3.4.19` |
| `typescript` | `^5.8.3` | `^5.9.3` |
| `typescript-eslint` | `^8.38.0` | `^8.74.0` |
| `vite` | `^5.4.19` | `8.4.1` |
