# Requerimientos del producto

## Alcance y supuestos

El caso inicial es un **acceso vehicular de un recinto privado** con cámaras instaladas por su operador. El sistema registra pasos, permite revisión humana y genera alertas sobre listas creadas por personal autorizado. Un despliegue en vía pública, municipal o policial requiere una evaluación jurídica y operativa separada. No se incorpora identificación de conductores, reconocimiento facial ni consulta de propietarios.

### Actores

| Rol | Responsabilidad | Permisos principales |
| --- | --- | --- |
| Administrador de plataforma | Configuración técnica y seguridad | Usuarios, cámaras, políticas, integraciones; sin acceso rutinario a imágenes por defecto. |
| Responsable del tratamiento | Define finalidad y retención | Aprueba bases, plazo, solicitudes de titulares y excepciones. |
| Supervisor de seguridad | Control operativo | Revisión, alertas, listas autorizadas y exportaciones justificadas. |
| Operador | Monitoriza el turno | Ve eventos asignados y corrige lecturas con motivo; no cambia políticas. |
| Auditor | Verifica cumplimiento | Consulta registros de auditoría y reportes; evidencia sólo con autorización específica. |
| Servicio de borde | Procesa video | Identidad de máquina limitada a sus cámaras, firma eventos; no consulta datos de otras sedes. |

## Requisitos funcionales

| ID | Requisito | Criterio de aceptación |
| --- | --- | --- |
| F01 | Registrar sedes, zonas, cámaras y sentido de circulación. | Cada cámara tiene responsable, ubicación, propósito, ROI y estado. |
| F02 | Probar conectividad y capacidades de cada cámara antes de activarla. | Se guardan modelo, firmware, perfil ONVIF, códec, FPS, resultado y fecha. |
| F03 | Captar video RTSP/ONVIF T en red autorizada. | Reconexión con backoff, salud visible y sin credenciales en logs. |
| F04 | Aceptar metadatos LPR ONVIF M cuando estén disponibles. | Se valida fuente, firma/transporte y se conserva procedencia. |
| F05 | Integrar USB, NVR, MJPEG o analógico mediante adaptador/gateway probado. | Ningún origen se marca compatible sin prueba funcional. |
| F06 | Definir ROI y zonas de privacidad por cámara. | Se descarta fuera de ROI y se enmascaran áreas ajenas antes de persistir. |
| F07 | Detectar vehículo y región de placa en tiempo real. | Registra versión de modelo, coordenadas y confianza; no inventa lectura ante fallo. |
| F08 | Leer top-3 candidatos OCR y fusionar cuadros de un mismo paso. | Un paso produce un evento único con alternativas y ventana temporal configurable. |
| F09 | Normalizar PPU chilena sin corregir ambiguos en silencio. | Conserva lectura original, normalizada y regla de formato aplicada. |
| F10 | Enviar lecturas ambiguas o de baja calidad a revisión. | No se presenta como confirmada antes de una decisión humana. |
| F11 | Registrar entrada/salida y asociar evidencia mínima. | Evento con cámara, sitio, hora UTC, zona horaria, sentido, calidad y hash de evidencia. |
| F12 | Buscar por patente exacta, fecha, cámara y estado. | La búsqueda se audita y limita por rol, sede y propósito. |
| F13 | Crear listas de interés autorizadas con vigencia y motivo. | Expiran automáticamente; alta y cambios requieren supervisor y auditoría. |
| F14 | Generar alertas ante coincidencias confirmadas. | No hay acción punitiva ni apertura de barrera sólo por OCR; revisión humana obligatoria. |
| F15 | Corregir o descartar una lectura con trazabilidad. | Se conserva original; actor, motivo y momento quedan en historial inmutable. |
| F16 | Mostrar video en vivo sólo a roles y cámaras autorizados. | Sesión temporal; sin URL RTSP ni secreto expuesto al navegador. |
| F17 | Exportar evidencia con justificación y autorización. | Paquete con manifiesto, hashes, rango, solicitante, aprobador y caducidad. |
| F18 | Aplicar retención por tipo de dato y borrado automático. | Vencimientos verificables, excepciones con doble aprobación y fecha de fin. |
| F19 | Gestionar solicitudes de acceso, rectificación y supresión. | Flujo de caso con recepción, revisión legal, ejecución y evidencia de respuesta. |
| F20 | Auditoría de sesiones, búsquedas, vistas, cambios y exportaciones. | Eventos append-only con identidad, recurso, motivo, resultado e integridad verificable. |
| F21 | Panel de salud de cámaras y calidad de captura. | Señala pérdida de cuadros, latencia, desenfoque, exposición y caída de stream. |
| F22 | Panel KPI de operación y calidad del modelo. | Permite desglosar por cámara, formato, día/noche y período. |
| F23 | Autenticación federada y MFA para usuarios. | No existen cuentas compartidas; cierre de sesión y revocación verificables. |
| F24 | Configurar webhooks/API de salida con destino permitido. | Retries idempotentes, firma, rate limit y ninguna imagen por defecto. |
| F25 | Modo degradado sin conexión central. | Borde encola eventos cifrados con límite, sincroniza al volver y reporta pérdidas. |

## Historias prioritarias

1. **Operador:** quiero ver sólo los eventos de mi turno y revisar una patente ilegible para evitar un registro erróneo.
2. **Supervisor:** quiero encontrar un paso por PPU y exportar evidencia con motivo y aprobación para responder a una investigación autorizada.
3. **Responsable del tratamiento:** quiero definir retención por finalidad y comprobar los borrados para limitar exposición.
4. **Administrador:** quiero saber si una cámara produce imágenes inútiles por contraluz antes de culpar al modelo OCR.
5. **Auditor:** quiero demostrar quién consultó una patente y qué hizo con el resultado.

## Requisitos no funcionales y gates

| ID | Objetivo propuesto | Cómo se verifica |
| --- | --- | --- |
| N01 | Latencia de captura a evento p95 ≤ 2 s en el piloto con hardware dimensionado. | Prueba de carga con relojes sincronizados; se informa p50/p95/p99. |
| N02 | Disponibilidad mensual objetivo ≥ 99,5 % para servicios centrales; se excluyen cortes de energía/cámara documentados. | Monitoreo por componente y reporte de SLO. |
| N03 | Pérdida de eventos confirmados = 0 durante una caída de red dentro de la capacidad de cola configurada. | Prueba de desconexión y reconciliación por ID. |
| N04 | Detección y lectura evaluadas por cámara y condición, sin promedio que oculte fallos nocturnos. | Dataset de referencia y reporte del protocolo de [calidad](04-calidad-ppu.md). |
| N05 | Ninguna decisión adversa automatizada basada sólo en PPU. | Prueba de flujo y revisión de reglas. |
| N06 | Cifrado en tránsito y reposo; secretos fuera de código, URL y logs. | Configuración, revisión de repositorio y pruebas de seguridad. |
| N07 | Autorización por rol, sede, propósito y recurso en cada endpoint. | Pruebas positivas y negativas, incluidos IDOR y exportación. |
| N08 | Borrado según política con reporte de incumplimientos. | Test de vencimiento, legal hold y restauración de backup. |
| N09 | Interfaz accesible con teclado y contrastes WCAG 2.2 AA como objetivo. | Auditoría automática y manual de tareas críticas. |
| N10 | Trazabilidad de modelo y cambios de umbral. | Cada evento señala versión del detector, OCR, calibración y regla PPU. |

Los valores N01 y N02 son **metas de ingeniería**, no resultados medidos. Se aceptan o ajustan después del piloto y su costo de infraestructura.
