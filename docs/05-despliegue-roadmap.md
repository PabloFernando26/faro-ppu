# Despliegue, operación y hoja de ruta

## Fases con entregables verificables

| Fase | Trabajo | Gate de salida |
| --- | --- | --- |
| 0. Descubrimiento | Finalidad, sede, base jurídica, inventario de cámaras, red, zonas, responsables y riesgos. | Documento de tratamiento aprobado; permisos de prueba; cámaras candidatas. |
| 1. Compatibilidad | Probar ONVIF/RTSP, códec, reloj, reconexión, credenciales y calidad por cámara. | Matriz modelo/firmware firmada; sin promesa “universal”. |
| 2. Datos y modelo | Captura autorizada, anotación, detector, OCR, calibración y validación chilena. | Informe de métricas por estrato e intervalos; decisión de avance. |
| 3. MVP supervisado | Borde, eventos, revisión, búsqueda exacta, roles, auditoría, retención y panel. | ASVS nivel 2 aplicable, pruebas de seguridad, respaldo/restauración y piloto sin decisiones automáticas. |
| 4. Operación | Alertas autorizadas, salud de cámaras, SLO, incidentes y solicitudes de titulares. | 30 días de operación medida; revisión de falsas alertas y accesos. |
| 5. Escala | Más cámaras, sitios e integraciones mediante adaptadores certificados. | Benchmark de carga y seguridad por incremento; aceptación del responsable. |

## Lista de preparación del sitio

- Plano de carriles y objetivos ópticos; permiso para instalar y orientar cámaras.
- Catálogo de equipos con marca, modelo, firmware, perfiles ONVIF, códec, resolución, FPS, IP, credencial de servicio y reloj.
- Segmentación de red y política de salida; no exponer cámaras a Internet.
- Medición de luz diurna/nocturna, contraluz, reflejos, velocidad y tamaño de placa en píxeles.
- Definición de finalidad, retención, señalización, derechos, contrato con encargados y procedimiento de incidentes.
- Criterios de aprobación de exportaciones y listas de interés; nadie puede añadir listas sin motivo y caducidad.
- Responsable del modelo, de seguridad, de operación y de privacidad identificados.

## Monitoreo operativo

| KPI | Vista y acción |
| --- | --- |
| Cámaras activas / esperadas | Alerta por caída, reloj desfasado, firmware obsoleto o pérdida de cuadros. |
| Calidad de imagen por cámara | Tendencia de desenfoque, exposición, tamaño de placa y oclusión; recomendación de ajuste físico. |
| Lecturas exactas en muestra auditada | Por día/noche y formato; alerta de deriva del modelo. |
| Revisión pendiente y edad p95 | Ajustar turnos, cámara o umbrales si crece la cola. |
| Falsas alertas y alertas confirmadas | Revisión obligatoria de políticas y listas. |
| Latencia y saturación del borde | Escalar sólo después de benchmark. |
| Borrados vencidos y excepciones | Cero objetos fuera de política sin expediente válido. |
| Consultas/exportaciones por usuario | Detectar acceso anómalo, inspeccionar motivo y revocar si corresponde. |

## Pruebas antes de producción

1. **Funcionales:** paso único, múltiples carriles, moto, patente no legible, duplicados, corrección, lista vencida, exportación, borrado y legal hold.
2. **Compatibilidad:** al menos un equipo de cada familia instalada, con firmware exacto; reinicio y pérdida de red.
3. **Carga:** FPS y latencia bajo pico, 24 h sostenidas, cola llena, caída de núcleo y reconciliación.
4. **Seguridad:** ASVS 5.0.0 nivel 2 aplicable, BOLA/IDOR, SSRF de URLs, autenticación, sesión, XSS, inyección, secretos y configuración.
5. **Privacidad:** ROI y máscaras, retención, búsqueda autorizada, exportación aprobada, derechos del titular y auditoría de lectura.
6. **Modelo:** dataset separado, métricas por condición, casos adversariales, calibración y regresión tras cambios.
7. **Recuperación:** backup, restauración, pérdida de borde, claves y ejercicio de incidente.

## Operación segura

Revisión de salud diaria, accesos y listas semanal, restauración mensual, permisos y retención trimestral, y reevaluación del modelo al cambiar cámara, posición, firmware o iluminación. Una actualización debe poder volver a la versión previa y mantener el historial de qué modelo generó cada evento.

## Estimación de esfuerzo

La primera fase es un **proyecto de ingeniería**, no una instalación en un clic. El costo y calendario dependen de cámaras, sitio, red, dataset, hardware y exigencias legales. No se fija presupuesto ni capacidad de GPU antes del inventario y benchmark. El prototipo incluido permite discutir pantallas y flujos sin capturar datos reales.
