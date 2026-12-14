"use strict";

// Prototipo de interfaz. Todos los registros son sintéticos y viven sólo en memoria.
const now = Date.now();
const minutesAgo = n => new Date(now - n * 60_000).toISOString();
const events = [
  { id: "EV-1048", plate: "RSKD24", camera: "Acceso norte", direction: "Entrada", time: minutesAgo(3), confidence: 98, quality: 94, status: "confirmado" },
  { id: "EV-1047", plate: "KTPL58", camera: "Salida poniente", direction: "Salida", time: minutesAgo(8), confidence: 92, quality: 88, status: "confirmado" },
  { id: "EV-1046", plate: "GHVB72", camera: "Acceso norte", direction: "Entrada", time: minutesAgo(12), confidence: 63, quality: 56, status: "requiere_revision", alternatives: ["GHVB72", "GHV872", "GHVB12"] },
  { id: "EV-1045", plate: "PXLC39", camera: "Portón de carga", direction: "Entrada", time: minutesAgo(22), confidence: 96, quality: 90, status: "confirmado" },
  { id: "EV-1044", plate: "BNFR65", camera: "Salida poniente", direction: "Salida", time: minutesAgo(31), confidence: 71, quality: 62, status: "requiere_revision", alternatives: ["BNFR65", "BNFP65", "BNFR85"] },
  { id: "EV-1043", plate: "WLCP18", camera: "Acceso norte", direction: "Entrada", time: minutesAgo(44), confidence: 99, quality: 95, status: "confirmado" },
  { id: "EV-1042", plate: "MVTR42", camera: "Portón de carga", direction: "Salida", time: minutesAgo(55), confidence: 87, quality: 81, status: "confirmado" },
  { id: "EV-1041", plate: "JNVP73", camera: "Acceso norte", direction: "Entrada", time: minutesAgo(67), confidence: 59, quality: 51, status: "requiere_revision", alternatives: ["JNVP73", "JNVF73", "JNVP78"] }
];
const cameras = [
  { name: "Acceso norte", zone: "Portería · Entrada", state: "Operativa", quality: 94, fps: 25, latency: 240, adapter: "ONVIF T / RTSP" },
  { name: "Salida poniente", zone: "Portería · Salida", state: "Operativa", quality: 88, fps: 25, latency: 310, adapter: "ONVIF T / RTSP" },
  { name: "Portón de carga", zone: "Bodega · Ambos", state: "Atención", quality: 62, fps: 17, latency: 810, adapter: "RTSP" }
];
const audit = [
  { time: minutesAgo(2), actor: "sistema-demo", action: "Evaluación de calidad de cámara", detail: "Portón de carga · contraste bajo", result: "Registrado" },
  { time: minutesAgo(9), actor: "operador-demo", action: "Lectura enviada a revisión", detail: "EV-1046 · baja confianza", result: "Registrado" },
  { time: minutesAgo(33), actor: "sistema-demo", action: "Política de retención verificada", detail: "Sin vencimientos pendientes", result: "Registrado" }
];
const state = { page: "resumen", role: "supervisor", selected: "EV-1046", filter: "todos", query: "", purpose: "", revealed: new Set() };
const pages = {
  resumen: ["Visión general", "Estado de accesos y calidad de captura en un solo lugar.", "◫"],
  eventos: ["Registro de pasos", "Búsqueda controlada de ingresos y salidas del recinto.", "▤"],
  revision: ["Cola de revisión", "Confirma, corrige o descarta lecturas ambiguas con motivo.", "◎"],
  camaras: ["Salud de cámaras", "Calidad de captura y conectividad por punto de acceso.", "▣"],
  auditoria: ["Registro de auditoría", "Quién consultó, revisó o cambió información.", "⌁"],
  privacidad: ["Privacidad y gobierno", "Políticas propuestas y controles antes de un despliegue real.", "◈"]
};
const label = { confirmado: "Confirmado", requiere_revision: "Requiere revisión", descartado: "Descartado", sin_lectura: "Sin lectura" };
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = value => new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const mask = p => `${p.slice(0, 2)}••${p.slice(-2)}`;
const pill = status => `<span class="pill ${status === "requiere_revision" ? "review" : status === "confirmado" ? "confirmed" : "discarded"}">${label[status] || esc(status)}</span>`;
const canReview = () => ["supervisor", "operador"].includes(state.role);
const canAudit = () => state.role !== "operador";
const canPolicy = () => ["responsable", "admin"].includes(state.role);
const canSearch = () => state.role !== "admin";
const canExport = () => state.role === "supervisor";
const roleName = () => ({ supervisor: "supervisor-demo", operador: "operador-demo", admin: "admin-demo", auditor: "auditor-demo", responsable: "responsable-demo" })[state.role];
let toastTimer;

function log(action, detail) {
  audit.unshift({ time: new Date().toISOString(), actor: roleName(), action, detail, result: "Registrado" });
}
function toast(message) {
  const box = $("#toast"); box.textContent = message; box.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove("show"), 3800);
}
function nav() {
  $("#nav").innerHTML = Object.entries(pages).map(([key, p]) => `<button type="button" data-page="${key}" class="${state.page === key ? "active" : ""}" ${state.page === key ? 'aria-current="page"' : ""}><span class="icon" aria-hidden="true">${p[2]}</span>${key === "resumen" ? "Resumen" : key === "revision" ? "Revisión" : key === "camaras" ? "Cámaras" : key === "auditoria" ? "Auditoría" : key === "privacidad" ? "Privacidad" : "Eventos"}${key === "revision" && events.some(e => e.status === "requiere_revision") ? `<span class="count">${events.filter(e => e.status === "requiere_revision").length}</span>` : ""}</button>`).join("");
}
function render() {
  nav();
  const p = pages[state.page];
  $("#breadcrumb").textContent = `CENTRO DE OPERACIONES / ${state.page.toUpperCase()}`;
  $("#page-title").textContent = p[0];
  $("#page-description").textContent = p[1];
  $("#content").innerHTML = ({ resumen, eventos: eventosPage, revision, camaras: camarasPage, auditoria: auditoriaPage, privacidad: privacidadPage })[state.page]();
}
function kpi(labelText, value, note, icon) { return `<article class="card kpi"><div class="kpi-label">${labelText}<span aria-hidden="true">${icon}</span></div><div class="kpi-value">${value}</div><div class="kpi-note">${note}</div></article>`; }
function cameraHealth() { return cameras.map(c => `<div class="health-item"><div><strong>${esc(c.name)}</strong><small>${esc(c.zone)} · Calidad ${c.quality}%</small><div class="quality-track"><div class="quality-fill ${c.quality < 70 ? "warn" : ""}" style="width:${c.quality}%"></div></div></div><span class="status ${c.state === "Operativa" ? "good" : "warn"}">${c.state}</span></div>`).join(""); }
function resumen() {
  const reviewCount = events.filter(e => e.status === "requiere_revision").length;
  const bars = [[52, 30], [66, 45], [45, 39], [74, 61], [95, 54], [63, 71], [85, 56], [57, 38], [78, 69], [92, 72], [68, 47], [77, 62]];
  return `<section class="grid kpi-grid" aria-label="Indicadores">${kpi("Pasos registrados", events.length, "Eventos sintéticos de esta sesión", "↗")}${kpi("En revisión", reviewCount, "Requieren intervención humana", "◎")}${kpi("Cámaras saludables", "2 / 3", "Una cámara requiere atención", "▣")}${kpi("Latencia p95", "1,4 s", "Dato ilustrativo de interfaz", "◷")}</section>
    <div class="section-grid"><section class="card"><div class="section-head"><div><h2>Flujo de accesos</h2><p>Entradas y salidas · serie ilustrativa</p></div><span class="tiny muted">ÚLTIMAS 12 HORAS</span></div><div class="chart-wrap"><div class="chart" role="img" aria-label="Gráfico ilustrativo de entradas y salidas por hora">${bars.map(b => `<div class="bar-pair"><i class="bar" style="height:${b[0]}%"></i><i class="bar exit" style="height:${b[1]}%"></i></div>`).join("")}</div><div class="chart-labels"><span>06:00</span><span>09:00</span><span>12:00</span><span>15:00</span><span>18:00</span></div><div class="legend"><span><i></i>Entradas</span><span><i class="exit"></i>Salidas</span></div></div></section><section class="card"><div class="section-head"><div><h2>Estado de cámaras</h2><p>Calidad antes de atribuir fallos al OCR</p></div><button class="link" data-page="camaras">Ver detalle →</button></div><div class="health-list">${cameraHealth()}</div></section></div>
    <section class="card table-card"><div class="section-head"><div><h2>Actividad reciente</h2><p>Las patentes se muestran enmascaradas por defecto</p></div><button class="link" data-page="eventos">Todos los eventos →</button></div>${eventTable(events.slice(0, 5), false)}</section>`;
}
function eventTable(rows, actions) {
  if (!rows.length) return `<div class="empty">No hay eventos para este filtro.</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>Hora</th><th>Patente</th><th>Cámara</th><th>Sentido</th><th>Confianza</th><th>Estado</th>${actions ? "<th>Acción</th>" : ""}</tr></thead><tbody>${rows.map(e => `<tr><td>${fmt(e.time)}</td><td><span class="plate">${state.revealed.has(e.id) ? esc(e.plate) : mask(e.plate)}</span></td><td>${esc(e.camera)}</td><td><span class="direction ${e.direction === "Entrada" ? "in" : "out"}">${e.direction === "Entrada" ? "↘" : "↗"} ${e.direction}</span></td><td>${e.confidence}%</td><td>${pill(e.status)}</td>${actions ? `<td><button class="btn ghost" data-detail="${e.id}">Ver detalle</button></td>` : ""}</tr>`).join("")}</tbody></table></div>`;
}
function eventosPage() {
  const query = state.query.trim().toUpperCase();
  const filtered = events.filter(e => (state.filter === "todos" || e.status === state.filter) && (!query || e.plate === query || e.id === query));
  return `<div class="notice">La búsqueda de patentes exige una finalidad documentada. En producción, el servidor debe autorizar cada consulta por rol, sede y propósito, y auditarla.</div><section class="card"><div class="section-head"><div><h2>Eventos</h2><p>${filtered.length} de ${events.length} registros de demostración</p></div><button class="btn" data-action="export" ${canExport() ? "" : "disabled title='Sólo supervisor en esta simulación'"}>Solicitar exportación</button></div><div class="toolbar"><label class="field search">Patente exacta o ID<input id="event-query" autocomplete="off" maxlength="20" placeholder="Ej. RSKD24" value="${esc(state.query)}" ${canSearch() ? "" : "disabled"}></label><label class="field">Estado<select id="event-filter"><option value="todos">Todos</option><option value="confirmado" ${state.filter === "confirmado" ? "selected" : ""}>Confirmados</option><option value="requiere_revision" ${state.filter === "requiere_revision" ? "selected" : ""}>En revisión</option><option value="descartado" ${state.filter === "descartado" ? "selected" : ""}>Descartados</option></select></label><label class="field search">Motivo de consulta<input id="search-purpose" maxlength="120" placeholder="Caso o finalidad concreta" value="${esc(state.purpose)}" ${canSearch() ? "" : "disabled"}></label><button class="btn primary" data-action="search" ${canSearch() ? "" : "disabled"}>Buscar y auditar</button><button class="btn" data-action="simulate">+ Simular paso</button></div>${eventTable(filtered, true)}</section>`;
}
function revision() {
  const pending = events.filter(e => e.status === "requiere_revision");
  if (!pending.length) return `<div class="notice mint">No quedan lecturas pendientes en esta demostración.</div><button class="btn primary" data-action="simulate">Simular nuevo paso</button>`;
  const current = pending.find(e => e.id === state.selected) || pending[0]; state.selected = current.id;
  return `<div class="notice">La imagen es una ilustración generada con CSS. No representa un cuadro real ni puede usarse como evidencia.</div><div class="review-layout"><section class="card"><div class="section-head"><div><h2>Evento ${current.id}</h2><p>Lectura ambigua · revisar antes de confirmar</p></div>${pill(current.status)}</div><div class="scene" role="img" aria-label="Ilustración sintética de un vehículo y región de patente"><span class="stamp">VISTA SINTÉTICA · SIN VIDEO</span><span class="scan"></span><span class="scene-plate">${esc(current.plate)}</span></div><dl class="detail-grid"><div><dt>Fecha y hora</dt><dd>${fmt(current.time)}</dd></div><div><dt>Cámara</dt><dd>${esc(current.camera)}</dd></div><div><dt>Dirección</dt><dd>${current.direction}</dd></div><div><dt>Calidad de imagen</dt><dd class="${current.quality < 70 ? "warning" : "positive"}">${current.quality}%</dd></div></dl><div class="section-head"><div><h2>Candidatos OCR simulados</h2><p>No se corrigen caracteres ambiguos en silencio</p></div></div><div class="candidate-list">${(current.alternatives || [current.plate]).map((a, i) => `<div class="candidate"><strong>${esc(a)}</strong><span class="muted">${Math.max(25, current.confidence - i * 19)}% · opción ${i + 1}</span></div>`).join("")}</div></section><section class="card"><div class="section-head"><div><h2>Decisión humana</h2><p>La lectura original se conserva en el historial</p></div></div><div class="review-form"><label class="field">Evento pendiente<select id="review-select">${pending.map(e => `<option value="${e.id}" ${e.id === current.id ? "selected" : ""}>${e.id} · ${mask(e.plate)} · ${esc(e.camera)}</option>`).join("")}</select></label><label class="field">Patente corregida, si corresponde<input id="corrected-plate" maxlength="8" placeholder="Ej. GHVB72" autocomplete="off"></label><label class="field">Motivo obligatorio<input id="review-reason" maxlength="180" placeholder="Ej. Verificado en dos cuadros" autocomplete="off"></label><div class="review-actions"><button class="btn primary" data-review="confirmar" ${canReview() ? "" : "disabled"}>Confirmar</button><button class="btn" data-review="corregir" ${canReview() ? "" : "disabled"}>Corregir</button><button class="btn danger" data-review="descartar" ${canReview() ? "" : "disabled"}>Descartar</button></div><p class="tiny muted">Roles habilitados en esta simulación: operador y supervisor. Este cambio de rol no es autenticación real.</p></div></section></div>`;
}
function camarasPage() {
  return `<div class="notice mint">Innovación propuesta: cada cámara recibe un semáforo de calidad. Un descenso sostenido por contraluz, desenfoque o pérdida de cuadros genera una tarea de mantenimiento antes de degradar el reconocimiento.</div><div class="grid camera-grid">${cameras.map(c => `<article class="card camera-card"><div class="camera-preview" aria-label="Vista abstracta de cámara, sin video real">▣</div><div class="camera-body"><h3>${esc(c.name)} <span class="status ${c.state === "Operativa" ? "good" : "warn"}" style="float:right">${c.state}</span></h3><p>${esc(c.zone)} · ${esc(c.adapter)}</p><div class="camera-metrics"><div><strong class="${c.quality < 70 ? "warning" : "positive"}">${c.quality}%</strong><small>Calidad</small></div><div><strong>${c.fps}</strong><small>FPS</small></div><div><strong>${c.latency} ms</strong><small>Latencia</small></div></div></div></article>`).join("")}</div><section class="card table-card"><div class="section-head"><div><h2>Regla de integración</h2><p>Compatibilidad verificada por dispositivo</p></div></div><div class="setting"><p>ONVIF Profile T y RTSP son rutas previstas; Profile M aporta metadatos de matrículas cuando el dispositivo los ofrece. USB, analógico y protocolos propietarios requieren un adaptador probado. Modelo, firmware, códec, autenticación y red se verifican antes de activar cada cámara.</p></div></section>`;
}
function auditoriaPage() {
  if (!canAudit()) return `<div class="notice">El rol operador no accede a la auditoría global. Cambia el rol de vista para explorar esta pantalla de demostración.</div>`;
  return `<div class="notice">En el diseño real, estos registros son append-only, con integridad verificable y acceso separado. Aquí sólo viven en memoria del navegador.</div><section class="card"><div class="section-head"><div><h2>Acciones registradas</h2><p>Sesión sintética actual</p></div><span class="tiny muted">${audit.length} registros</span></div><div class="audit-list">${audit.map(a => `<div class="audit-row"><small>${fmt(a.time)}</small><span class="actor">${esc(a.actor)}</span><div><strong>${esc(a.action)}</strong><br><small>${esc(a.detail)}</small></div><span class="result">${esc(a.result)}</span></div>`).join("")}</div></section>`;
}
function privacidadPage() {
  return `<div class="notice">Los plazos son propuestas de diseño para un recinto privado, no límites legales universales. El responsable del tratamiento debe aprobarlos según finalidad y evaluación jurídica.</div><div class="grid settings-grid"><section class="card setting"><h3>Minimización en el borde</h3><p>Procesar el video localmente y enviar al núcleo sólo el evento y la evidencia mínima. Zonas ajenas al acceso se enmascaran antes de persistir.</p></section><section class="card setting"><h3>Retención propuesta</h3><p>Video temporal: segundos · evidencia de evento: <strong>7 días</strong> · pasos: <strong>30 días</strong> · auditoría: <strong>180 días</strong>. Excepciones documentadas con vencimiento.</p></section><section class="card setting"><h3>Acceso por propósito</h3><p>PPU enmascarada por defecto. Consulta exacta, vista completa y exportación requieren motivo, permiso y registro de auditoría. Las exportaciones se aprueban por separado.</p></section><section class="card setting"><h3>Derechos y gobernanza</h3><p>Proceso para solicitudes de titulares, borrado verificado y revisión de legal hold. La Ley 19.628 aplica hoy; la reforma 21.719 entra en vigor el 15-10-2027.</p></section></div><section class="card table-card"><div class="section-head"><div><h2>Vista de permisos</h2><p>Simulación de rol: ${esc(roleName())}</p></div></div><div class="setting"><p>Revisar lecturas: <strong>${canReview() ? "Sí" : "No"}</strong> · Buscar PPU: <strong>${canSearch() ? "Sí" : "No"}</strong> · Solicitar exportación: <strong>${canExport() ? "Sí" : "No"}</strong> · Ver auditoría: <strong>${canAudit() ? "Sí" : "No"}</strong> · Gestionar políticas: <strong>${canPolicy() ? "Sí" : "No"}</strong>.</p></div></section>`;
}

document.addEventListener("click", event => {
  const target = event.target.closest("button"); if (!target) return;
  if (target.dataset.page) { state.page = target.dataset.page; render(); return; }
  if (target.dataset.detail) { state.selected = target.dataset.detail; state.page = "revision"; render(); if (!events.some(e => e.id === state.selected && e.status === "requiere_revision")) toast("Sólo los eventos pendientes se muestran en la cola de revisión."); return; }
  if (target.dataset.action === "simulate") {
    const samples = ["HJKL27", "PBXC64", "TDVR51", "MCFP83"]; const sample = samples[Math.floor(Math.random() * samples.length)];
    const id = `EV-${1049 + events.length - 8}`;
    events.unshift({ id, plate: sample, camera: cameras[Math.floor(Math.random() * cameras.length)].name, direction: Math.random() > .5 ? "Entrada" : "Salida", time: new Date().toISOString(), confidence: 66, quality: 59, status: "requiere_revision", alternatives: [sample, sample.slice(0, 4) + "31", sample.slice(0, 4) + "81"] });
    log("Paso sintético generado", id); render(); toast(`Paso ${id} creado para la demostración.`); return;
  }
  if (target.dataset.action === "search") {
    const query = $("#event-query").value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const purpose = $("#search-purpose").value.trim();
    if (!canSearch()) return toast("Este rol no puede buscar patentes.");
    if (query && purpose.length < 8) return toast("Escribe un motivo de al menos 8 caracteres para buscar una patente.");
    state.query = query; state.purpose = purpose;
    if (query) log("Búsqueda exacta de PPU", `Consulta ${mask(query)} · Motivo: ${purpose}`);
    render(); toast(query ? "Búsqueda registrada en auditoría de demostración." : "Filtros aplicados."); return;
  }
  if (target.dataset.action === "export") { if (!canExport()) return; const reason = prompt("Motivo y referencia del caso para solicitar exportación (mínimo 8 caracteres):"); if (reason === null) return; if (reason.trim().length < 8) return toast("La solicitud necesita un motivo de al menos 8 caracteres."); log("Solicitud de exportación", `Pendiente de aprobación · ${reason.trim().slice(0, 120)}`); toast("Solicitud simulada: pendiente de aprobación. No se descargó evidencia."); return; }
  if (target.dataset.review) {
    if (!canReview()) return toast("Este rol no puede revisar lecturas.");
    const item = events.find(e => e.id === state.selected); if (!item || item.status !== "requiere_revision") return;
    const reason = $("#review-reason").value.trim(); const corrected = $("#corrected-plate").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (reason.length < 8) return toast("Escribe un motivo de al menos 8 caracteres.");
    // Sólo comprueba la forma de series actuales o históricas; no acredita emisión ni autenticidad.
    const currentPlateShape = /^(?:[A-Z]{2}[0-9]{4}|[A-Z]{4}[0-9]{2}|[A-Z]{2}[0-9]{3}|[A-Z]{3}[0-9]{2})$/;
    if (target.dataset.review === "corregir" && !currentPlateShape.test(corrected)) return toast("La patente no coincide con una forma chilena actual o histórica configurada.");
    const original = item.plate;
    if (target.dataset.review === "corregir") item.plate = corrected;
    item.status = target.dataset.review === "descartar" ? "descartado" : "confirmado";
    log(`Revisión: ${target.dataset.review}`, `${item.id} · original ${mask(original)}${corrected ? ` · corregida ${mask(corrected)}` : ""} · ${reason.slice(0, 180)}`);
    render(); toast("Decisión guardada en esta sesión de demostración.");
  }
});
document.addEventListener("change", event => {
  if (event.target.id === "role-select") { state.role = event.target.value; log("Cambio de rol simulado", state.role); render(); toast("Rol simulado. No existe autenticación en este prototipo."); }
  if (event.target.id === "event-filter") { state.filter = event.target.value; render(); }
  if (event.target.id === "review-select") { state.selected = event.target.value; render(); }
});
$("#year").textContent = new Date().getFullYear();
render();
