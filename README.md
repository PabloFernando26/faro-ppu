# Faro PPU

**Diseño de un sistema de vigilancia y reconocimiento de placas patentes únicas chilenas**, pensado para accesos de bodegas, estacionamientos y recintos que cuentan con cámaras y autorización para tratar los datos captados.

> **Estado del proyecto:** investigación, especificación técnica y prototipo interactivo de interfaz. El prototipo usa exclusivamente datos sintéticos; **no conecta cámaras, no ejecuta OCR y no está listo para producción**. La precisión y la compatibilidad de cada cámara se deben validar en terreno.

## Qué aporta

- Registro de entradas y salidas con imagen de evidencia, hora, cámara, confianza y decisión humana.
- Adaptadores previstos para ONVIF/RTSP, metadatos ONVIF Profile M y equipos heredados mediante gateway.
- Reconocimiento de formatos chilenos vigentes y reglas preparadas para formatos futuros, sin asumir que ya se emiten.
- **Semáforo de calidad por cámara:** mide legibilidad, desenfoque, iluminación y pérdida de cuadros para advertir cuándo el problema es la instalación, no el modelo.
- **Revisión asistida:** agrupa varias lecturas de un mismo paso, muestra alternativas y exige confirmación humana cuando hay ambigüedad o una coincidencia con lista autorizada.
- Privacidad por defecto: procesamiento local, recorte de patente, retención limitada, acceso por propósito y auditoría.

## Probar la interfaz

Abre la [demo pública](https://pablofernando26.github.io/faro-ppu/) o el archivo [prototype/index.html](prototype/index.html) en un navegador. No requiere instalar dependencias. Puedes simular lecturas, filtrar eventos, revisar detecciones y observar el registro de auditoría de demostración. Los datos se pierden al cerrar la página.

## Documentación

| Documento | Contenido |
| --- | --- |
| [Investigación y fuentes](docs/00-investigacion.md) | Normativa chilena, formatos PPU, ONVIF, ISO y OWASP; fecha de verificación. |
| [Requerimientos](docs/01-requerimientos.md) | Actores, historias, criterios de aceptación y requisitos no funcionales. |
| [Arquitectura](docs/02-arquitectura.md) | Componentes, compatibilidad de cámaras, flujo en tiempo real, API y datos. |
| [Seguridad y privacidad](docs/03-seguridad-privacidad.md) | Modelo de amenazas, controles, roles, retención y gobierno de datos. |
| [Calidad de reconocimiento](docs/04-calidad-ppu.md) | Formatos chilenos, evaluación, métricas, umbrales y monitoreo de deriva. |
| [Despliegue y hoja de ruta](docs/05-despliegue-roadmap.md) | Piloto, operación, KPIs, pruebas y pasos para producción. |
| [Contrato API](api/openapi.yaml) | Endpoints propuestos en OpenAPI 3.1. |
| [Esquema de datos](db/schema.sql) | Modelo relacional de referencia en PostgreSQL. |
| [Política de seguridad](SECURITY.md) | Cómo reportar hallazgos sin exponer datos sensibles. |

## Arquitectura resumida

```mermaid
flowchart LR
  C[Camara / NVR] --> E[Agente local de captura]
  E --> I[Deteccion + OCR + fusion temporal]
  I --> V[Validacion PPU y calidad]
  V --> Q[Cola de revision]
  V --> API[API de eventos]
  Q --> API
  API --> DB[(PostgreSQL)]
  API --> OBJ[(Evidencia cifrada)]
  API --> UI[Panel web]
  API --> AUD[Auditoria inmutable]
```

**Decisión clave:** el video completo permanece en el borde salvo una necesidad documentada. El núcleo recibe eventos y evidencia mínima. Una lectura OCR nunca debe activar por sí sola una sanción, denuncia ni apertura de barrera.

## Qué falta para un uso real

1. Inventario de cámaras y pruebas de compatibilidad por modelo, firmware, códec y red.
2. Definir finalidad, base jurídica, señalización, retención y responsable del tratamiento para el recinto concreto.
3. Obtener imágenes autorizadas y anotadas, entrenar o seleccionar modelos y medirlos por cámara, día y noche.
4. Implementar los servicios del diseño, hacer pruebas de seguridad y ejecutar un piloto supervisado.

El uso de referencias ISO/IEC y OWASP en este repositorio define **objetivos de diseño**, no una certificación ni una declaración de conformidad.
