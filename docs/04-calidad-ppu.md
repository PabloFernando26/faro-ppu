# Reconocimiento y calidad de PPU chilenas

## Formatos que debe distinguir el sistema

El [Decreto 53 consolidado](https://www.bcn.cl/leychile/navegar?idNorma=133287&idVersion=2026-01-16) y su [modificación de enero de 2026](https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/16/44350/01/2754777.pdf) justifican un conjunto de reglas **versionadas**, no una sola expresión regular.

| Tipo | Forma normalizada | Estado de la regla |
| --- | --- | --- |
| Auto histórico | `LLDDDD` | Admitir para vehículos existentes. |
| Auto de serie actual | `LLLLDD` | Admitir. |
| Auto siguiente | `LLLLLD` | Preparado; activar como serie emitida sólo tras verificar el acto del Registro Civil que declare agotamiento. |
| Moto histórica | `LLDDD` | Admitir para vehículos existentes. |
| Moto de serie posterior | `LLLDD` | Admitir si corresponde al inventario del sitio. |
| Moto siguiente | `LLLLD` | Preparado; mismo requisito de activación oficial. |

`L` representa un carácter alfabético y `D` un dígito. Los patrones de longitud son sólo **filtros débiles**: no prueban emisión, autenticidad ni clase del vehículo. No se bloquean letras mediante rumores o reglas no verificadas. Separadores visuales, escudo, puntos y espacios se preservan en la observación, pero se eliminan para el valor de búsqueda normalizado. Se conserva además la clase estimada, color y región de imagen. Los colores incluyen blanco, verde para ciertos eléctricos/híbridos enchufables, taxi y categorías especiales; no se infiere automáticamente legalidad por el color.

## Pipeline propuesto

1. Detectar zona de paso y vehículo; recortar ROI definida por cámara.
2. Detectar placa y evaluar tamaño mínimo, desenfoque, exposición, oclusión y ángulo.
3. Rectificar perspectiva y ejecutar OCR especializado; mantener top-3 con probabilidades calibradas.
4. Asociar cuadros por seguimiento del mismo vehículo dentro de una ventana temporal.
5. Fusionar caracteres por posición, ponderando calidad y correlación entre cuadros. Evitar contar 10 cuadros casi idénticos como 10 pruebas independientes.
6. Evaluar formatos configurados, pero no sustituir automáticamente `O/0`, `I/1` u otras ambigüedades sin evidencia visual.
7. Seleccionar estado: `confirmado`, `requiere_revision` o `sin_lectura`. Coincidencias de lista siempre pasan a revisión.
8. Guardar recorte mínimo, candidato, alternativas, versión de modelo, calidad y regla aplicada.

## Datos de evaluación

La organización debe reunir videos **propios o autorizados**. Registrar consentimiento/base, procedencia, cámara, carril, hora, clima, luz, tipo de placa, color, velocidad y distancia. Anotar placa, caja de vehículo, caja de patente y evento de paso. Dos personas revisan un subconjunto y resuelven desacuerdos. Enmascarar personas y zonas ajenas; separar los datos de entrenamiento y prueba por cámara, día y patente para evitar fuga de información.

Propuesta de piloto: al menos **2.000 pasos anotados por cámara**, con estratos explícitos de día, noche, lluvia/contraluz, vehículos de dos ruedas, placas verdes y casos ilegibles. El tamaño real debe calcularse con intervalos de confianza y prevalencia de las clases; si una clase rara carece de muestras, se reporta “evidencia insuficiente”. Las patentes sintéticas sirven para pruebas de software, **no** para medir exactitud en terreno.

## Métricas obligatorias

| Métrica | Definición | Uso |
| --- | --- | --- |
| Recall de paso | Pasos vehiculares detectados / pasos reales. | Mide vehículos omitidos. |
| Recall de placa | Pasos con placa localizada / pasos con placa visible. | Separa fallo de detector de fallo OCR. |
| Exact match OCR | Lecturas completas correctas / pasos con verdad legible. | Métrica principal de patente. |
| CER | Distancia de edición total / caracteres de referencia. | Diagnóstico por carácter y confusiones. |
| Precisión de alertas | Alertas verdaderas / alertas emitidas. | Protege contra falsas coincidencias de listas. |
| Falsas alertas por 1.000 pasos | Conteo de falsas alertas / pasos × 1.000. | Útil cuando la lista es poco prevalente. |
| Tasa de revisión | Eventos revisados / eventos totales. | Costo humano y calibración. |
| Latencia p50/p95/p99 | Tiempo cuadro→evento o alerta. | Capacidad en tiempo real. |
| Calibración | Comparación entre confianza declarada y acierto observado. | Define umbrales honestos. |

Cada métrica se desglosa por cámara, día/noche, clima, distancia, velocidad, color y formato. Reportar también intervalo de confianza y número de casos. Un promedio global no autoriza desplegar una cámara que falle de noche.

## Criterios de piloto propuestos

- No se publica una “exactitud garantizada” antes de ejecutar el protocolo.
- Para pasar de **piloto asistido** a operación supervisada: objetivo inicial de exact match ≥ 95 % en cada estrato principal con tamaño suficiente, recall de paso ≥ 98 %, latencia p95 ≤ 2 s y tasa de falsas alertas revisada con el responsable. Estos valores son **gates propuestos**, no desempeño actual ni promesa para todas las instalaciones.
- Para cualquier integración de barrera, exigir evaluación separada de seguridad física, doble factor de decisión y procedimiento de override. No automatizar con OCR como único factor.
- Si un estrato falla o la cámara se degrada, mantener revisión humana y emitir aviso de calidad, no bajar umbrales silenciosamente.

## Mantenimiento del modelo

Registrar versión y hash de pesos, licencia, datos de entrenamiento, fecha, umbrales, métricas, responsable y riesgos. Ejecutar canario por cámara, comparación contra versión anterior, rollback y reevaluación periódica. La mejora innovadora de Faro PPU es la **observabilidad de la captura**: recomendar ajustar foco, velocidad de obturación, ángulo, iluminación IR o posición cuando la causa del error es física. No entrenar de nuevo automáticamente con correcciones de operadores sin revisión y consentimiento/base documentada.
