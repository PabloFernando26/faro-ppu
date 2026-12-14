# Arquitectura de referencia

## Principios

1. **Borde primero:** decodificar y procesar el video en la red del recinto; enviar al núcleo únicamente eventos y evidencia necesaria.
2. **Separar observación de decisión:** los cuadros individuales son observaciones; una secuencia fusionada es un paso; una alerta o aprobación es una decisión distinta.
3. **Fallo seguro:** pérdida de OCR o de conectividad no se interpreta como “vehículo autorizado”. Nunca se abre una barrera por una sola lectura.
4. **Adaptadores explícitos:** la interfaz de cámara es intercambiable, pero cada combinación de hardware, firmware, códec y red requiere certificación.
5. **Privacidad medible:** retención, accesos, exportaciones y borrados producen evidencia de operación.

## Componentes

```mermaid
flowchart LR
  subgraph Red_de_camaras
    CAM[IP / NVR / encoder]
  end
  subgraph Borde_local
    AD[Adaptador ONVIF / RTSP / SDK]
    DEC[Decodificador + ROI + máscara]
    DET[Detector de vehículo y placa]
    OCR[OCR + fusión temporal]
    SPOOL[Cola cifrada local]
  end
  subgraph Nucleo
    ING[Ingesta autenticada]
    VAL[Reglas PPU y calidad]
    EVT[Eventos y revisión]
    POL[Políticas / alertas]
    PG[(PostgreSQL)]
    OBJ[(Objetos cifrados)]
    AUD[(Auditoría)]
    WEB[Panel web y API]
  end
  CAM --> AD --> DEC --> DET --> OCR --> SPOOL --> ING --> VAL --> EVT
  EVT --> POL
  EVT --> PG
  EVT --> OBJ
  EVT --> AUD
  PG --> WEB
  OBJ --> WEB
  AUD --> WEB
```

### Borde

- **Adaptador:** descubre capacidades ONVIF con permiso, obtiene stream o metadatos, prueba reloj, resolución, códec y autenticación. Las credenciales se resuelven desde un gestor de secretos; nunca se interpolan en una URL visible o log.
- **Decodificador:** FFmpeg/GStreamer bajo proceso aislado, límites de CPU/memoria, timeout, validación de destino de red y sin entrada arbitraria de argumentos. Extrae cuadros según FPS y movimiento, no necesariamente graba de forma continua.
- **ROI:** sólo procesa carriles autorizados; aplica máscara a áreas ajenas antes de persistir. La máscara de privacidad se versiona y audita.
- **Inferencia:** detector de vehículo/placa, rectificación geométrica, OCR top-k y fusión de 3–7 cuadros. Los modelos son reemplazables y versionados; **este repositorio no incluye pesos entrenados**.
- **Cola local:** SQLite o similar cifrado con cuota y TTL para cortes de red. Se reporta pérdida explícita si supera capacidad.

### Núcleo

- **Ingesta:** API mTLS con identidad del agente, idempotencia por `event_id` y firma/nonce para evitar replay.
- **Validador:** normaliza caracteres, evalúa formato chileno versionado y calcula calidad; formato plausible no significa patente real.
- **Evento:** agrupa observaciones, evita duplicados por cámara/ventana y conserva candidatos y procedencia.
- **Revisión:** presenta alternativas, imágenes recortadas y motivos; registra corrección sin sobrescribir OCR original.
- **Políticas:** listas autorizadas con dueño, motivo y caducidad. Una coincidencia dispara revisión; la acción externa se resuelve aparte.
- **Datos:** PostgreSQL para metadatos y objetos cifrados para recortes/evidencia. Índices por sitio, tiempo y token de búsqueda. RLS y autorización en API como capas complementarias.
- **Auditoría:** eventos append-only con cadena hash, exportación firmada y copia en almacenamiento con retención inmutable. La cadena detecta alteraciones, pero no sustituye controles de acceso ni custodia de claves.
- **Web:** API y panel con sesiones federadas; no exponen credenciales ni streams RTSP. Para video en vivo se usa un gateway temporal autorizado.

## Compatibilidad realista de cámaras

| Tipo | Estrategia | Condición para declarar soporte |
| --- | --- | --- |
| IP ONVIF Profile T | Descubrir y consumir stream seguro H.264/H.265. | Perfil y firmware registrados, conectividad, latencia, reconexión y autenticación probadas. |
| IP ONVIF Profile M | Consumir metadatos de patente cuando la función condicional exista. | Verificar `LicensePlateInfo` o evento real; validar exactitud de la analítica nativa. |
| IP ONVIF Profile S | Adaptador heredado, aislado y con fecha de retiro. | Aceptación de riesgo, segmento dedicado y credenciales/transportes más seguros disponibles. |
| RTSP sin ONVIF | Configuración manual de stream y códec. | URL aprobada, red permitida, autenticación y decodificación probadas. |
| MJPEG/HTTP o USB/UVC | Gateway local de captura. | Adaptador específico y evaluación de rendimiento. |
| Analógica, HD-TVI, AHD, CVI | DVR/encoder que entregue RTSP/ONVIF. | Se certifica **el gateway**, no la cámara analógica directamente. |
| NVR o nube propietaria | API/SDK del fabricante, si lo permite la licencia. | Contrato, controles de seguridad, límites y pruebas del conector. |

ONVIF [Profile T](https://www.onvif.org/profiles/profile-t/) cubre video IP avanzado, mientras que las funciones de patente en [Profile M](https://www.onvif.org/profiles/profile-m/) son condicionales. La declaración de conformidad se comprueba por **modelo y firmware** en el [catálogo ONVIF](https://www.onvif.org/conformant-products/). La frase “cualquier cámara” sólo es alcanzable como objetivo de integraciones progresivas, nunca como promesa automática.

## Flujo de un vehículo

1. La cámara genera cuadros con hora sincronizada.
2. El borde detecta un paso en la ROI y mantiene una ventana temporal.
3. El detector encuentra vehículo y placa; el OCR devuelve varios candidatos y confianza calibrada.
4. La fusión elige un candidato o marca la lectura como ambigua.
5. Se crea un evento idempotente con evidencia mínima, calidad, modelo y reglas aplicadas.
6. Si requiere revisión, sólo el rol asignado puede decidir; la corrección conserva el original.
7. La política de alertas revisa listas vigentes después de la validación.
8. Retención y auditoría operan independientemente del panel.

## Contratos y almacenamiento

- El contrato HTTP propuesto está en [api/openapi.yaml](../api/openapi.yaml); los eventos de borde deberían utilizar una identidad de máquina distinta de usuarios humanos.
- El [esquema SQL](../db/schema.sql) separa observaciones, pasos, revisión, listas, evidencia, retención y auditoría.
- Cada evento lleva `occurred_at` UTC y `camera_clock_offset_ms`; la UI muestra `America/Santiago`. Una cámara desincronizada queda en estado degradado.
- La PPU completa se cifra en base de datos; para búsqueda exacta se usa un HMAC con clave rotatoria y versión. Una búsqueda parcial requiere justificación y controles adicionales; el esquema inicial no la ofrece.
- Los recortes se guardan como objetos con hash SHA-256, clave de cifrado separada y vencimiento. La evidencia de investigación se bloquea con expediente y aprobación.

## Dimensionamiento inicial

La capacidad depende del modelo, resolución, FPS, número de carriles y hardware. Para un piloto se mide **por cámara**: cuadros/s, latencia de decodificación, inferencia p95/p99, VRAM, CPU, red, cola y tasa de pasos. El primer despliegue se limita a 2 cámaras y se amplía sólo si N01–N04 se cumplen. No se asigna una cifra de cámaras por GPU sin benchmark del modelo final.

## Interfaz prevista

1. **Operación:** cámaras, estado, eventos recientes y alertas por revisar.
2. **Revisión:** recorte, top-3 OCR, lectura temporal, calidad y decisión con motivo.
3. **Búsqueda:** PPU exacta, tiempo, cámara, propósito y exportación autorizada.
4. **Cámaras:** mapa de carriles, ROI, calibración, calidad y compatibilidad.
5. **Administración:** usuarios, roles, listas, retención, integraciones y cambios.
6. **Auditoría/privacidad:** accesos, exportaciones, borrados, solicitudes y excepciones.
