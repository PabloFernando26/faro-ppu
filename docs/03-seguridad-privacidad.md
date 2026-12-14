# Seguridad, privacidad y gobierno

## Clasificación de datos y finalidad

Una PPU junto con hora y lugar puede vincularse indirectamente con una persona. Se trata como **dato personal potencial** junto con imágenes, identificadores de usuario, consultas y evidencia. La finalidad inicial es seguridad y control de acceso del recinto; cualquier uso distinto exige evaluación y configuración separadas. Se excluyen reconocimiento facial, análisis de personas, consulta indiscriminada de propietarios y publicación de trayectorias.

Antes de activar una cámara real deben constar: responsable, finalidad específica, fundamento jurídico, cartel/información a interesados, ubicación y campo visual, evaluación de impacto, contrato con encargados, plazo de conservación, mecanismo de derechos y contacto. En diciembre de 2026 rige la [Ley 19.628](https://www.bcn.cl/leychile/Navegar?idNorma=141599&idParte=8642681&idVersion=2026-12-01); la [reforma 21.719](https://www.bcn.cl/leychile/Navegar?idNorma=1209272&idVersion=2027-10-15), postergada por [21.855](https://www.bcn.cl/leychile/Consulta/vinculaciones/modificacion?clase_vinculacion=concordancia&fechaVigencia=2027-10-15&idNorma=1209272&itemsporpagina=10&npagina=1&sentidoVinculacion=concuerda_con), tiene vigencia principal desde el **15-10-2027**. El diseño anticipa sus principios, pero no afirma cumplimiento legal sin revisar el caso de uso.

## Acceso y decisiones

- SSO OIDC/SAML con MFA obligatorio; cuentas nominativas; credenciales de servicio separadas y rotables.
- RBAC + atributos de sede, cámara, turno y propósito. Denegación por defecto en cada lectura y escritura; no basta ocultar botones.
- Administración técnica separada del acceso rutinario a imágenes. “Romper cristal” exige motivo, segundo aprobador cuando sea posible, duración breve y alerta al auditor.
- Búsqueda exacta de PPU auditada; exportar evidencia exige motivo, expediente, aprobación y enlace temporal.
- Coincidencia con lista autorizada genera una **señal para revisión humana**, no una conclusión sobre delito, propiedad o identidad. El sistema no decide sanciones ni apertura de barreras sólo con OCR.
- Corrección humana conserva observación original, valor corregido, actor, hora y motivo.

## Controles técnicos mínimos para producción

| Riesgo | Control y verificación |
| --- | --- |
| Robo de credenciales | Gestor de secretos, rotación, MFA, TLS/mTLS, inventario de cuentas de cámaras y sin passwords en URLs/logs/código. Escaneo de secretos en CI. |
| Acceso cruzado entre sedes (IDOR/BOLA) | Autorización por recurso y tenant en API, RLS en PostgreSQL, pruebas negativas por endpoint y exportación. |
| SSRF por URL de cámara/webhook | Configuración sólo por admin, allowlist de IP/host y segmentos, resolución DNS validada al conectar, protocolos y puertos permitidos, egress restringido. [Guía OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). |
| RTSP o cámara sin cifrado | VLAN aislada, salto de borde local, sin exposición a Internet, prioridad a HTTPS/TLS y Profile T; excepción documentada para legacy. |
| Manipulación de stream/eventos | Identidad mTLS del borde, nonce, timestamp, event ID único, hash de evidencia, reconciliación y alarmas por reloj/cámara caída. |
| OCR adversarial o falso positivo | Múltiples cuadros, calidad mínima, comparación top-k, revisión humana, umbrales calibrados y pruebas por subgrupos. |
| Exfiltración desde panel | CSP, cookies `HttpOnly`/`Secure`/`SameSite`, CSRF, límites de sesión, rate limit, descarga autorizada y marcas de agua en evidencia visible. |
| Inyección / XSS / carga maliciosa | Consultas parametrizadas, validación de entrada, escape contextual, tipos MIME y tamaño controlados, antivirus/sandbox en archivos importados. |
| Fuga desde backups | Cifrado con claves separadas, restauración probada, acceso mínimo, mismas reglas de retención y borrado en ciclo de backups. |
| Borrado o alteración de auditoría | Registro append-only, hash encadenado, copia WORM/objeto con bloqueo, reloj confiable, monitoreo y revisión independiente. |
| Fallo de disponibilidad | Cola local cifrada con cuota, backup y restore, redundancia de núcleo, degradación visible, alertas, pruebas de recuperación. |
| Dependencias/modelo comprometidos | SBOM, versiones fijadas, firma de imágenes y modelos, revisión de licencias, escaneo SCA y despliegue canario con rollback. |

## Modelo de amenazas resumido

| Actor/amenaza | Activo | Escenario | Respuesta |
| --- | --- | --- | --- |
| Operador curioso | Historial PPU | Busca vecinos o compañeros sin finalidad. | Motivo obligatorio, auditoría, límites de consulta y revisión de patrones anómalos. |
| Atacante con cuenta robada | Evidencia | Descarga masiva o exporta imágenes. | MFA, autorización contextual, rate limit, doble aprobación, revocación y alertas. |
| Cámara comprometida | Red/ingesta | Envía stream falso o pivota a otros servicios. | VLAN, egress/ingress mínimos, mTLS de agente, segmentación y validación de origen. |
| Integrador malicioso | Red interna | Introduce URL RTSP que apunta a servicios internos. | Allowlist y conexión desde agente restringido, no desde API central. |
| Adversario físico | Decisión OCR | Tapa o modifica placa y fuerza lectura incorrecta. | Estado “no legible”, revisión y evidencia temporal; nunca acceso automático sólo por OCR. |
| Administrador abusivo | Políticas y logs | Extiende retención o desactiva auditoría. | Separación de funciones, cambios aprobados, logs externos e inspección periódica. |

## Retención propuesta para piloto

Estos plazos son **valores de diseño ajustables**, no plazos legales generales: cuadros no seleccionados se descartan en segundos; recortes/evidencia ordinaria a los **7 días**; metadatos de pasos a los **30 días**; auditoría operativa a los **180 días** con acceso muy restringido. Un expediente con necesidad fundada puede suspender el borrado de objetos concretos hasta fecha aprobada. Debe elegirse el mínimo compatible con la finalidad y quedar aprobado por el responsable y asesoría jurídica. La recomendación de 30 días del [Consejo para la Transparencia](https://www.consejotransparencia.cl/wp-content/uploads/2020/01/RECOMENDACIONES-Videovigilancia-en-municipios.pdf) se refiere a **videovigilancia municipal**, no a toda instalación privada.

El borrado cubre base, objetos, cachés, índices y colas; los backups requieren caducidad y procedimiento de supresión lógica hasta su expiración. El sistema emite reporte de objetos vencidos y excepciones activas.

## Referencias de controles, sin promesa de certificación

| Marco | Uso concreto | Evidencia esperada |
| --- | --- | --- |
| [ISO/IEC 27001:2022](https://www.iso.org/standard/27001) | Gestión de riesgos, activos, accesos, incidentes y mejora continua. | Alcance, matriz de riesgos, políticas, propietarios, auditorías y acciones. |
| [ISO/IEC 27002:2022](https://www.iso.org/standard/75652.html) | Selección e implementación de controles de seguridad. | Configuraciones, pruebas, registros y revisiones. |
| [ISO/IEC 27701:2025](https://www.iso.org/standard/27701?browse=ics) | Gestión de privacidad y relación responsable/encargado. | Inventario de tratamientos, DPIA, contratos, solicitudes y retención. |
| [ISO/IEC 42001:2023](https://www.iso.org/standard/42001) | Riesgos del OCR/IA, supervisión humana y mejora de modelo. | Ficha del modelo, datasets, métricas por condición, cambios y monitoreo. |
| [OWASP ASVS 5.0.0](https://asvs.owasp.org/) | Objetivo **nivel 2** para web/API. | Matriz de requisitos versionados y resultados de pruebas. |
| [OWASP API Security Top 10 2023](https://api-security.owasp.org/editions/2023/en/0x00-header/) | Revisión de BOLA, autenticación, exposición, recursos y SSRF. | Casos negativos en CI y pentest. |

La certificación ISO corresponde a una **organización y alcance auditados**, no a un repositorio. El prototipo web de esta carpeta no implementa estos controles; sirve para validar experiencia de usuario con datos inventados.

## Operación de privacidad e incidentes

1. Mantener registro de tratamientos y evaluación de impacto por sitio; reevaluar al agregar cámaras, finalidad o integración.
2. Dar un canal para solicitudes y verificar identidad sin revelar datos de terceros; suspender borrado sólo cuando proceda.
3. Registrar incidentes, preservar evidencia de seguridad y aplicar procedimiento de notificación según ley y contratos vigentes en la fecha.
4. Revisar trimestralmente permisos, listas, exportaciones, retención, calidad de OCR y actividad anómala de usuarios.
5. Cambios de modelo, ROI o umbral pasan por aprobación, prueba de regresión y rollback.
