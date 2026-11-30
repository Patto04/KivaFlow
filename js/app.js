/* =========================================================
   KivaFlow · Aplicación SPA (7 vistas interactivas)
   ========================================================= */
(function (global) {
  "use strict";

  const KF = (global.KF = global.KF || {});

  const STATE = {
    page: "inicio",
    inicio: "F22_C39",
    destinos: ["F05_C05", "F39_C10", "F11_C29"],
    bloqueados: [],
    perfil: "punta",
    regresar: false,
    clickModo: "Inicio",
    exploreAlg: "bfs",
    ekOrigen: "Recepción y Almacenamiento",
    ekDestino: "Empaque y Despacho",
    sim: {
      escala: "pedido",
      alg: "bfs",
      nOps: 24,
      maxProd: 3,
      hora: "punta",
      zOrigen: "Recepción y Almacenamiento",
      zDestino: "Empaque y Despacho",
      semilla: 1,
      result: null,
    },
    editor: {
      subAction: "nodo",
      congestLevel: "Alta",
      autoConnect: true,
      bulkNodes: 50,
      expandRows: 10,
      pendingEdgeFrom: null,
      lastMsg: "",
      lastMsgType: "ok",
      panelOpen: true,
      maintOpen: false,
      maintFilter: "personalizados",
      maintSearch: "",
      focusNodeId: null,
      newForm: {
        id: "",
        fila: 20,
        col: 20,
        zona: "auto",
        tipo: "Rack de almacenamiento",
        sku: "",
      },
    },
    expCache: null,
    verifCache: null,
  };

  function formatSignedDelta(n) {
    if (n > 0) return `+${KF.formatNum(n)}`;
    if (n < 0) return `−${KF.formatNum(Math.abs(n))}`;
    return "0";
  }

  function updateSidebarGraphStatus(data) {
    const cardEl = document.querySelector(".sidebar-footer .status-card");
    const metaEl = document.querySelector(".sidebar-footer .status-meta");
    if (cardEl && data) {
      cardEl.classList.toggle("is-edited", Boolean(data.isEdited));
    }
    if (metaEl && data) {
      if (data.isEdited) {
        metaEl.textContent = `${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos (data/ editada)`;
      } else {
        metaEl.textContent = `${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos`;
      }
    }
  }

  function renderDatasetLiveBadge(data) {
    if (!data) return "";
    if (!data.isEdited) {
      return `
        <button type="button" class="ds-live-badge" data-open-data-studio="1" title="Estado actual de la carpeta data/. Haz clic para añadir o quitar elementos.">
          <span class="ds-dot"></span>
          <span><strong>data/ original</strong> · ${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos</span>
        </button>
      `;
    }
    const dN = formatSignedDelta(data.addedNodes);
    const dE = formatSignedDelta(data.addedEdges);
    const synced = data.syncState === "synced_api" || data.syncState === "synced_fs" || data.syncState === "synced_disk";
    return `
      <button type="button" class="ds-live-badge is-edited" data-open-data-studio="1" title="La carpeta data/ tiene cambios activos. Clic para editar o restablecer.">
        <span class="ds-dot is-edited"></span>
        <span><strong>data/ modificada</strong> · ${KF.formatNum(data.ids.length)} nodos <span class="ds-delta-pill">${dN}</span> · ${KF.formatNum(data.aristas.length)} pasillos <span class="ds-delta-pill">${dE}</span></span>
        <span class="ds-sync-chip ${synced ? "" : "is-pending"}">${synced ? "✓ Guardado" : "Guardar"}</span>
      </button>
    `;
  }

  function invalidateGraphCaches(data) {
    STATE.expCache = null;
    STATE.verifCache = null;
    STATE.sim.result = null;
    STATE.sim.resultCmp = null;
    if (data) {
      if (!data.nodos[STATE.inicio]) {
        STATE.inicio = (data.estacionesDespacho && data.estacionesDespacho[0]) || data.ids[0];
      }
      STATE.destinos = STATE.destinos.filter((id) => Boolean(data.nodos[id]) && id !== STATE.inicio);
      STATE.bloqueados = STATE.bloqueados.filter((id) => Boolean(data.nodos[id]));
      if (STATE.editor.pendingEdgeFrom && !data.nodos[STATE.editor.pendingEdgeFrom]) {
        STATE.editor.pendingEdgeFrom = null;
      }
      updateSidebarGraphStatus(data);
    }
  }

  function renderResourcesCard(rows, data) {
    if (!rows || rows.length === 0) return "";
    const gRes = KF.estimateGraphResources ? KF.estimateGraphResources(data) : null;
    return `
      <div class="resources-card">
        <div class="row-between" style="margin-bottom:8px">
          <h3 style="margin:0">Recursos que usó cada algoritmo</h3>
          ${gRes ? `<span class="card-note">Grafo actual: ${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos (RAM grafo ≈ ${gRes.ramText})</span>` : ""}
        </div>
        <div class="table-wrap" style="border:none;border-radius:0">
          <table class="resources-table">
            <thead>
              <tr>
                <th>Algoritmo</th>
                <th>Tiempo</th>
                <th>Memoria (RAM)</th>
                <th>Almacenamiento</th>
              </tr>
            </thead>
            <tbody>
              ${rows
        .map(
          (r) => `
                <tr>
                  <td>
                    <span class="alg-dot-cell">
                      <span class="alg-dot" style="background:${r.color}"></span>
                      <span>${r.label || r.name}</span>
                      <span class="chip" style="font-weight:500">${r.complexityTime}</span>
                    </span>
                  </td>
                  <td class="mono-val">${r.timeMs.toFixed(1)} ms</td>
                  <td class="mono-val">${r.ramText}</td>
                  <td class="mono-val">${r.storageText}</td>
                </tr>`
        )
        .join("")}
            </tbody>
          </table>
        </div>
        <p class="resources-footnote">
          <strong>Tiempo:</strong> ejecución real (<code>performance.now()</code>) ·
          <strong>Memoria (RAM):</strong> estructuras en uso durante el cálculo ·
          <strong>Almacenamiento:</strong> peso en disco (CSV/JSON).
        </p>
      </div>
    `;
  }

  let activeCleanups = [];

  function saveSessionState() {
    try {
      sessionStorage.setItem(
        "kf_state_v1",
        JSON.stringify({
          inicio: STATE.inicio,
          destinos: STATE.destinos,
          bloqueados: STATE.bloqueados,
          perfil: STATE.perfil,
          regresar: STATE.regresar,
          exploreAlg: STATE.exploreAlg,
        })
      );
    } catch (_) { }
  }

  function restoreSessionState(data) {
    try {
      const raw = sessionStorage.getItem("kf_state_v1");
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.inicio && data.nodos[saved.inicio]) STATE.inicio = saved.inicio;
      if (Array.isArray(saved.destinos)) {
        const valid = saved.destinos.filter((id) => data.nodos[id] && id !== STATE.inicio);
        if (valid.length > 0) STATE.destinos = valid;
      }
      if (Array.isArray(saved.bloqueados)) {
        STATE.bloqueados = saved.bloqueados.filter((id) => data.nodos[id] && id !== STATE.inicio && !STATE.destinos.includes(id));
      }
      if (saved.perfil === "punta" || saved.perfil === "valle") STATE.perfil = saved.perfil;
      if (typeof saved.regresar === "boolean") STATE.regresar = saved.regresar;
      if (["bfs", "bellman_ford", "edmonds_karp"].includes(saved.exploreAlg)) {
        STATE.exploreAlg = saved.exploreAlg;
      }
    } catch (_) { }
  }

  function registerCleanup(fn) {
    activeCleanups.push(fn);
  }

  function runCleanups() {
    for (const fn of activeCleanups) {
      try {
        fn();
      } catch (_) { }
    }
    activeCleanups = [];
  }

  function pageHeader(title, accent, sub) {
    return `
      <header class="page-header">
        <div class="page-header-top">
          <div>
            <h1>${title} <span class="title-accent">${accent}</span></h1>
            <p class="page-sub">${sub}</p>
          </div>
          ${renderDatasetLiveBadge(KF.DATA)}
        </div>
      </header>
    `;
  }

  function renderBars(title, entries, fmt, note = "menos es mejor") {
    const maxVal = Math.max(...entries.map((e) => e.val), 0.0001);
    const rows = entries
      .map(
        (e) => `
      <div class="bar-row">
        <span>${KF.NOMBRE[e.alg]}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(100 * e.val) / maxVal}%;background:${KF.PALETA.ALGORITMO[e.alg]}"></div>
        </div>
        <span class="bar-val">${fmt(e.val)}</span>
      </div>`
      )
      .join("");
    return `
      <div class="bar-block">
        <div class="bar-header">
          <b>${title}</b>
          <span class="card-note">${note}</span>
        </div>
        ${rows}
      </div>
    `;
  }

  function renderLegend(items) {
    return `<div class="canvas-legend">${items
      .map((it) =>
        it.dot
          ? `<span class="legend-item"><span class="legend-dot" style="background:${it.color};${it.border ? `border:2px solid ${it.border}` : ""}"></span>${it.label}</span>`
          : `<span class="legend-item"><span class="legend-swatch" style="background:${it.color}"></span>${it.label}</span>`
      )
      .join("")}</div>`;
  }

  function renderSkeletonBlock(kpiCount = 4, showTable = true) {
    const kpis = Array.from({ length: kpiCount }, (_, i) => `
      <div class="card kpi-${(i % 4) + 1} sk-kpi">
        <div class="sk sk-line w-45"></div>
        <div class="sk sk-num"></div>
        <div class="sk sk-line w-80"></div>
      </div>`).join("");
    const table = showTable
      ? `<div class="card sk-box">
           <div class="sk sk-line w-40"></div>
           <div class="sk sk-table-row"></div>
           <div class="sk sk-table-row"></div>
           <div class="sk sk-table-row"></div>
           <div class="sk sk-table-row"></div>
         </div>`
      : `<div class="grid-2">
           <div class="card sk-box" style="min-height:340px"><div class="sk sk-line w-45"></div><div class="sk sk-canvas"></div></div>
           <div class="card sk-box" style="min-height:340px"><div class="sk sk-line w-45"></div><div class="sk sk-canvas"></div></div>
         </div>`;
    return `<div class="stack" aria-busy="true"><div class="grid-${kpiCount}">${kpis}</div>${table}</div>`;
  }

  /* =======================================================
     Selector interactivo de puntos + Editor de grafo (reutilizado en Explorar y Simular)
     ======================================================= */
  /* =======================================================
     Selector minimalista + Añadir/Quitar con divulgación progresiva (Heurísticas de Nielsen)
     ======================================================= */
  function getSimpleInstruction(mode, pendingEdgeFrom) {
    if (mode === "Inicio") return "Haz clic en un punto del mapa para elegir la salida.";
    if (mode === "Destino") return "Haz clic en los puntos del mapa para sumar o quitar destinos.";
    if (mode === "Bloquear") return "Haz clic en un punto del mapa para poner o quitar una avería (×).";
    if (mode === "AgregarNodo") return "Haz clic en cualquier espacio libre del mapa para añadir una ubicación en data/.";
    if (mode === "QuitarNodo") return "Haz clic sobre cualquier punto del mapa para quitar esa ubicación de data/.";
    if (mode === "AgregarPasillo") {
      return pendingEdgeFrom
        ? `Origen: ${pendingEdgeFrom} → haz clic en el segundo punto para unirlos (Esc cancela).`
        : "Haz clic en el primer punto y luego en el segundo para añadir un pasillo en data/.";
    }
    if (mode === "QuitarPasillo") {
      return pendingEdgeFrom
        ? `Extremo: ${pendingEdgeFrom} → haz clic en el punto vecino para borrar el pasillo.`
        : "Haz clic directamente sobre cualquier línea del mapa para quitar ese pasillo de data/.";
    }
    return "";
  }

  function mountPointSelector(container, data, onChange) {
    const ed = STATE.editor;
    const ic = KF.icon || (() => "");
    const isAddMode = STATE.clickModo === "AgregarNodo" || STATE.clickModo === "AgregarPasillo" || STATE.clickModo === "AgregarFilas";
    const isRemMode = STATE.clickModo === "QuitarNodo" || STATE.clickModo === "QuitarPasillo" || STATE.clickModo === "QuitarFilas";
    const isEditMode = isAddMode || isRemMode;
    const sub = ed.subAction || "nodo"; // "nodo" | "pasillo" | "filas"
    const synced = data.syncState === "synced_api" || data.syncState === "synced_fs" || data.syncState === "synced_disk";

    const adjMap = (data.graphs && data.graphs.punta && data.graphs.punta.adj) || {};
    const isolatedNodes = data.nodeList.filter((n) => !adjMap[n.id] || adjMap[n.id].length === 0);
    const customNodesCount = data.nodeList.filter((n) => n.esPersonalizado || !/^F\d{2}_C\d{2}$/.test(n.id) || n.fila >= 45 || n.col >= 40).length;

    // Barra contextual secundaria: SOLO muestra los 2-3 controles de la acción activa (Divulgación progresiva)
    let contextualBarHtml = "";
    if (!isEditMode) {
      contextualBarHtml = `
        <div class="row-between" style="gap:10px;padding-top:10px;border-top:1px solid var(--border)">
          <div class="row" style="gap:12px">
            <div class="segmented" data-seg="perfil">
              <button type="button" data-val="punta" class="${STATE.perfil === "punta" ? "active" : ""}">Hora punta</button>
              <button type="button" data-val="valle" class="${STATE.perfil === "valle" ? "active" : ""}">Hora valle</button>
            </div>
            <label class="toggle-wrap" style="padding:0">
              <input type="checkbox" id="sel-regresar" ${STATE.regresar ? "checked" : ""} />
              Volver al inicio
            </label>
          </div>
          <div class="row" style="gap:8px">
            <input type="text" id="sel-sku-input" class="input" list="kf-sku-list" placeholder="SKU (ej. SKU-0512)" style="width:150px;min-height:34px;padding:4px 10px;font-size:13.5px" />
            <datalist id="kf-sku-list">
              ${Array.from(data.skuMap.keys()).sort().map((sku) => `<option value="${sku}"></option>`).join("")}
            </datalist>
            <button type="button" id="sel-sku-add" class="btn btn-sm">${ic("plus", 14)} Añadir SKU</button>
            <input type="number" id="sel-n" class="input" min="1" step="1" value="${Math.max(1, STATE.destinos.length)}" style="width:74px;min-height:34px;padding:4px 8px;font-size:13.5px" title="Escribe cualquier cantidad de destinos al azar (sin límite fijo)" />
            <button type="button" id="sel-azar" class="btn btn-sm">${ic("shuffle", 14)} Al azar</button>
          </div>
        </div>
      `;
    } else {
      const verb = isAddMode ? "Añadir" : "Quitar";
      let subExtraHtml = "";
      if (sub === "nodo") {
        subExtraHtml = `
          <div class="row" style="gap:6px">
            <span class="card-note" style="font-size:12.5px">Cantidad libre:</span>
            <input type="number" id="ed-bulk-nodes" class="input" min="1" step="1" value="${ed.bulkNodes || 50}" placeholder="Ej. 500" style="width:92px;min-height:34px;padding:4px 8px;font-size:13.5px" title="Escribe cualquier cantidad de ubicaciones (incluso miles)" />
            <button type="button" id="${isAddMode ? "ed-bulk-add-nodes-btn" : "ed-bulk-rem-nodes-btn"}" class="btn btn-primary btn-sm">
              ${isAddMode ? `${ic("plus", 14)} Añadir N nodos` : `${ic("minus", 14)} Quitar N nodos`}
            </button>
          </div>
          ${isAddMode
            ? `<label class="toggle-wrap" style="padding:0;font-size:12.5px" title="Aplica al hacer clic individual en el mapa">
                <input type="checkbox" id="ed-autoconnect" ${ed.autoConnect ? "checked" : ""} />
                Unir clic al más cercano
              </label>`
            : ""
          }
        `;
      } else if (sub === "pasillo" && isAddMode) {
        subExtraHtml = `
          <select id="ed-congest" class="select" style="min-height:34px;padding:4px 10px;font-size:13.5px">
            <option value="Baja" ${ed.congestLevel === "Baja" ? "selected" : ""}>Tráfico Bajo (rápido)</option>
            <option value="Media" ${ed.congestLevel === "Media" ? "selected" : ""}>Tráfico Medio</option>
            <option value="Alta" ${ed.congestLevel === "Alta" ? "selected" : ""}>Tráfico Alto (lento)</option>
          </select>
        `;
      } else if (sub === "filas") {
        const curR = Math.max(1, parseInt(ed.expandRows, 10) || 10);
        subExtraHtml = `
          <div class="row" style="gap:6px">
            <span class="card-note" style="font-size:12.5px">Cantidad libre:</span>
            <input type="number" id="ed-expand-rows" class="input" min="1" step="1" value="${curR}" placeholder="Ej. 250" style="width:90px;min-height:34px;padding:4px 8px;font-size:13.5px" title="Escribe cualquier cantidad de filas (sin límite de 125 o 200)" />
            <span id="ed-rows-equiv" class="card-note" style="font-size:12.5px">filas (= ${KF.formatNum(curR * data.cols)} nodos)</span>
            <button type="button" id="${isAddMode ? "ed-expand-btn" : "ed-shrink-btn"}" class="btn btn-primary btn-sm">
              ${isAddMode ? `${ic("plus", 14)} Añadir filas ahora` : `${ic("minus", 14)} Quitar filas ahora`}
            </button>
          </div>
        `;
      }

      contextualBarHtml = `
        <div class="row-between" style="gap:10px;padding-top:10px;border-top:1px solid var(--border)">
          <div class="row" style="gap:10px">
            <span class="control-label" style="margin:0">${verb} en <code>data/</code>:</span>
            <div class="segmented" data-seg="subtipo">
              <button type="button" data-sub="nodo" class="${sub === "nodo" ? "active" : ""}">${ic("node", 14)} Ubicación</button>
              <button type="button" data-sub="pasillo" class="${sub === "pasillo" ? "active" : ""}">${ic("edge", 14)} Pasillo</button>
              <button type="button" data-sub="filas" class="${sub === "filas" ? "active" : ""}">${ic("rows", 14)} Filas completas</button>
            </div>
            ${subExtraHtml}
          </div>

          <div class="row" style="gap:6px">
            <button type="button" id="ed-reload-disk" class="btn btn-sm" title="Leer cambios hechos directamente en los archivos data/nodos.csv y data/aristas.csv">${ic("refresh", 14)} Leer de data/</button>
            ${!synced && data.isEdited
          ? `<button type="button" id="ed-sync-disk" class="btn btn-primary btn-sm">${ic("save", 14)} Guardar en data/</button>`
          : ""
        }
            <button type="button" id="ed-undo" class="btn btn-sm" ${data.undoStack.length === 0 ? "disabled" : ""} title="Deshacer (Ctrl+Z)">${ic("undo", 14)} Deshacer</button>
            <button type="button" id="ed-reset" class="btn btn-sm" ${!data.isEdited ? "disabled" : ""} title="Volver a 1 800 nodos y 3 515 pasillos">${ic("reset", 14)} Restablecer</button>
          </div>
        </div>
      `;
    }

    // Panel de Mantenimiento de Nodos (CRUD completo + validación anti-errores)
    let maintPanelHtml = "";
    if (ed.maintOpen) {
      const q = (ed.maintSearch || "").trim().toLowerCase();
      const flt = ed.maintFilter || "personalizados";
      const filteredNodes = data.nodeList
        .slice()
        .reverse()
        .filter((n) => {
          const isCustom = Boolean(n.esPersonalizado || !/^F\d{2}_C\d{2}$/.test(n.id) || n.fila >= 45 || n.col >= 40);
          const deg = (adjMap[n.id] && adjMap[n.id].length) || 0;
          if (flt === "personalizados" && !isCustom && customNodesCount > 0) return false;
          if (flt === "estaciones" && !n.esEstacion) return false;
          if (flt === "racks" && n.esEstacion) return false;
          if (flt === "aislados" && deg > 0) return false;
          if (q) {
            const hay = `${n.id} f${n.fila} c${n.col} ${n.fila},${n.col} ${n.zona} ${n.tipo} ${n.sku || ""}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

      const shownNodes = filteredNodes.slice(0, 20);
      const nf = ed.newForm || { id: "", fila: data.rows, col: 20, zona: "auto", tipo: "Rack de almacenamiento", sku: "" };

      maintPanelHtml = `
        <div class="node-maint-panel">
          <div class="row-between" style="gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border)">
            <div class="row" style="gap:10px">
              <span class="nm-title">${ic("nodes", 16)} Mantenimiento de Nodos (<code>data/nodos.csv</code>)</span>
              <span class="chip">${KF.formatNum(data.ids.length)} nodos totales</span>
              <span class="chip">${KF.formatNum(customNodesCount)} añadidos/editados</span>
              ${isolatedNodes.length === 0
                ? `<span class="ds-sync-chip">${ic("check", 13)} 0 aislados · Conexo sin errores</span>`
                : `<span class="ds-sync-chip is-pending">${isolatedNodes.length} nodo(s) sin pasillo</span>
                   <button type="button" id="nm-connect-iso" class="btn btn-primary btn-sm">${ic("link", 13)} Conectar aislados automáticamente</button>`
              }
            </div>
            <button type="button" id="nm-close-btn" class="btn btn-sm">Cerrar panel</button>
          </div>

          <div class="nm-create-row">
            <span class="control-label" style="margin:0;white-space:nowrap">${ic("plus", 14)} Insertar nodo:</span>
            <input type="text" id="nm-new-id" class="input nm-inp" placeholder="ID (auto: N${String(data.nextCustomId).padStart(4, "0")})" value="${KF.escapeHtml(nf.id || "")}" style="width:136px" title="Déjalo vacío para ID automático o escribe uno (ej. N_PROFE_1)" />
            <label class="nm-lbl">Fila <input type="number" id="nm-new-fila" class="input nm-inp" step="0.5" min="0" value="${nf.fila}" style="width:70px" /></label>
            <label class="nm-lbl">Col <input type="number" id="nm-new-col" class="input nm-inp" step="0.5" min="0" value="${nf.col}" style="width:70px" /></label>
            <select id="nm-new-zona" class="select nm-inp" style="width:178px">
              <option value="auto" ${nf.zona === "auto" ? "selected" : ""}>Zona automática por col.</option>
              ${KF.ZONAS.map((z) => `<option value="${z}" ${nf.zona === z ? "selected" : ""}>${z}</option>`).join("")}
            </select>
            <select id="nm-new-tipo" class="select nm-inp" style="width:162px">
              <option value="Rack de almacenamiento" ${nf.tipo !== "Estación de trabajo" ? "selected" : ""}>Rack de almacenamiento</option>
              <option value="Estación de trabajo" ${nf.tipo === "Estación de trabajo" ? "selected" : ""}>Estación de trabajo</option>
            </select>
            <input type="text" id="nm-new-sku" class="input nm-inp" placeholder="SKU (opcional)" value="${KF.escapeHtml(nf.sku || "")}" style="width:112px" />
            <button type="button" id="nm-add-node-btn" class="btn btn-primary btn-sm">${ic("plus", 14)} Registrar en data/</button>
          </div>

          <div class="row-between" style="gap:10px;padding-top:4px">
            <div class="row" style="gap:8px">
              <div class="segmented" id="nm-filter-seg">
                <button type="button" data-flt="personalizados" class="${flt === "personalizados" ? "active" : ""}">Nuevos / Editados (${customNodesCount})</button>
                <button type="button" data-flt="todos" class="${flt === "todos" ? "active" : ""}">Todos (${KF.formatNum(data.ids.length)})</button>
                <button type="button" data-flt="estaciones" class="${flt === "estaciones" ? "active" : ""}">Estaciones (${data.estaciones.length})</button>
                <button type="button" data-flt="racks" class="${flt === "racks" ? "active" : ""}">Racks (${KF.formatNum(data.racks.length)})</button>
                ${isolatedNodes.length > 0 ? `<button type="button" data-flt="aislados" class="${flt === "aislados" ? "active" : ""}">Sin pasillo (${isolatedNodes.length})</button>` : ""}
              </div>
            </div>
            <div class="row" style="gap:6px">
              <input type="text" id="nm-search" class="input nm-inp" placeholder="Buscar nodo por ID, fila, col, zona o SKU..." value="${KF.escapeHtml(ed.maintSearch || "")}" style="width:260px" />
              <span class="card-note" style="font-size:12px">Mostrando ${shownNodes.length} de ${KF.formatNum(filteredNodes.length)}</span>
            </div>
          </div>

          <div class="table-wrap nm-table-wrap">
            <table class="nm-table">
              <thead>
                <tr>
                  <th>Nodo (ID)</th>
                  <th>Fila</th>
                  <th>Col</th>
                  <th>Zona</th>
                  <th>Tipo de ubicación</th>
                  <th>SKU</th>
                  <th>Pasillos</th>
                  <th style="text-align:right">Acciones en mapa y data/</th>
                </tr>
              </thead>
              <tbody>
                ${shownNodes.length === 0
                  ? `<tr><td colspan="8" style="text-align:center;padding:14px;color:var(--muted)">No hay nodos que coincidan con el filtro actual.</td></tr>`
                  : shownNodes
                    .map((n) => {
                      const deg = (adjMap[n.id] && adjMap[n.id].length) || 0;
                      const isCust = Boolean(n.esPersonalizado || !/^F\d{2}_C\d{2}$/.test(n.id) || n.fila >= 45 || n.col >= 40);
                      return `
                        <tr data-nid="${KF.escapeHtml(n.id)}" class="${ed.focusNodeId === n.id ? "is-focused-row" : ""}">
                          <td>
                            <strong class="mono-val">${KF.escapeHtml(n.id)}</strong>
                            ${isCust ? `<span class="nm-badge-new">Editado</span>` : ""}
                          </td>
                          <td><input type="number" class="input nm-cell-inp" data-field="fila" data-id="${KF.escapeHtml(n.id)}" step="0.5" min="0" value="${n.fila}" style="width:62px" /></td>
                          <td><input type="number" class="input nm-cell-inp" data-field="col" data-id="${KF.escapeHtml(n.id)}" step="0.5" min="0" value="${n.col}" style="width:62px" /></td>
                          <td>
                            <select class="select nm-cell-inp" data-field="zona" data-id="${KF.escapeHtml(n.id)}" style="width:170px">
                              ${KF.ZONAS.map((z) => `<option value="${z}" ${n.zona === z ? "selected" : ""}>${z}</option>`).join("")}
                            </select>
                          </td>
                          <td>
                            <select class="select nm-cell-inp" data-field="tipo" data-id="${KF.escapeHtml(n.id)}" style="width:155px">
                              <option value="Rack de almacenamiento" ${!n.esEstacion ? "selected" : ""}>Rack de almacenamiento</option>
                              <option value="Estación de trabajo" ${n.esEstacion ? "selected" : ""}>Estación de trabajo</option>
                            </select>
                          </td>
                          <td>
                            <input type="text" class="input nm-cell-inp" data-field="sku" data-id="${KF.escapeHtml(n.id)}" value="${KF.escapeHtml(n.sku || "")}" placeholder="—" style="width:94px" />
                          </td>
                          <td>
                            ${deg > 0
                              ? `<span class="chip">${deg} ${deg === 1 ? "pasillo" : "pasillos"}</span>`
                              : `<button type="button" class="btn btn-sm nm-act-connect" data-id="${KF.escapeHtml(n.id)}" title="Conectar al nodo más cercano">${ic("link", 13)} Unir</button>`
                            }
                          </td>
                          <td style="text-align:right;white-space:nowrap">
                            <button type="button" class="btn btn-sm nm-act-focus" data-id="${KF.escapeHtml(n.id)}" title="Resaltar y centrar este nodo en el mapa">${ic("focus", 13)} Ver</button>
                            <button type="button" class="btn btn-sm nm-act-start" data-id="${KF.escapeHtml(n.id)}" title="Usar como punto de Inicio">${ic("origin", 13)}</button>
                            <button type="button" class="btn btn-sm nm-act-dest" data-id="${KF.escapeHtml(n.id)}" title="Añadir a Destinos del pedido">${ic("destination", 13)}</button>
                            <button type="button" class="btn btn-sm nm-act-del" data-id="${KF.escapeHtml(n.id)}" title="Eliminar nodo de data/nodos.csv">${ic("trash", 13)}</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    const canvasMode =
      STATE.clickModo === "AgregarFilas" || STATE.clickModo === "QuitarFilas" ? "Destino" : STATE.clickModo;

    const traceHtml = ed.lastTrace
      ? `
        <div class="data-trace-strip" role="status">
          <span><strong>1. Acción:</strong> ${ed.lastTrace.step1}</span>
          <span class="data-trace-arrow">→</span>
          <span><strong>2. Carpeta data/:</strong> ${ed.lastTrace.step2}</span>
          <span class="data-trace-arrow">→</span>
          <span><strong>3. Resultado:</strong> ${ed.lastTrace.step3}</span>
        </div>`
      : "";

    container.innerHTML = `
      <div class="stack" style="gap:10px">
        <div class="row-between" style="gap:10px">
          <div class="row" style="gap:8px">
            <div class="segmented" data-seg="modo-ruta">
              <button type="button" data-val="Inicio" class="${STATE.clickModo === "Inicio" ? "active" : ""}">${ic("origin", 14)} Inicio</button>
              <button type="button" data-val="Destino" class="${STATE.clickModo === "Destino" ? "active" : ""}">${ic("destination", 14)} Destino</button>
              <button type="button" data-val="Bloquear" class="${STATE.clickModo === "Bloquear" ? "active" : ""}">${ic("alert", 14)} Avería</button>
            </div>
            <div class="segmented" data-seg="modo-data">
              <button type="button" data-act="anadir" class="edit-btn ${isAddMode ? "active" : ""}">${ic("plus", 14)} Añadir a data/</button>
              <button type="button" data-act="quitar" class="edit-btn-rm ${isRemMode ? "active" : ""}">${ic("minus", 14)} Quitar de data/</button>
            </div>
            <button type="button" id="ed-toggle-maint" class="btn btn-sm ${ed.maintOpen ? "btn-primary" : ""}" title="Abrir tabla de Mantenimiento de Nodos (insertar, buscar, editar, validar y eliminar nodos en data/nodos.csv)">
              ${ic("nodes", 14)} Mantenimiento de nodos
            </button>
          </div>

          <div class="row" style="gap:8px;font-size:13px">
            <span class="editor-pill">
              ${KF.formatNum(data.ids.length)} nodos${data.addedNodes ? ` (${formatSignedDelta(data.addedNodes)})` : ""} ·
              ${KF.formatNum(data.aristas.length)} pasillos${data.addedEdges ? ` (${formatSignedDelta(data.addedEdges)})` : ""}
            </span>
            ${data.isEdited
        ? `<span class="ds-sync-chip ${synced ? "" : "is-pending"}">${synced ? `${ic("check", 13)} Sincronizado en data/` : "● Sin guardar"}</span>`
        : ""
      }
          </div>
        </div>

        ${contextualBarHtml}
        ${maintPanelHtml}
        ${traceHtml}

        <div class="mode-guide-bar ${isEditMode ? "is-purple" : ""}" style="padding:7px 12px;font-size:13px">
          <span id="sel-guide-txt">${getSimpleInstruction(STATE.clickModo, ed.pendingEdgeFrom)}</span>
          ${ed.pendingEdgeFrom ? `<button type="button" id="sel-cancel-edge" class="btn btn-sm">Cancelar</button>` : ""}
        </div>

        <div id="sel-sku-msg" class="card-note" aria-live="polite" hidden></div>

        <div class="canvas-card" style="padding:10px 12px">
          <div class="canvas-wrap"><canvas id="sel-canvas"></canvas></div>
        </div>

        <div class="row" style="font-size:13px">
          <span class="card-note">${ic("origin", 13)} Inicio:</span>
          <span class="chip chip-dark">${STATE.inicio}</span>
          <span class="card-note" style="margin-left:4px">${ic("destination", 13)} Destinos (${STATE.destinos.length}):</span>
          ${STATE.destinos.length
        ? STATE.destinos
          .map((d) => {
            const sku = data.nodos[d] && data.nodos[d].sku ? ` · ${data.nodos[d].sku}` : "";
            return `<span class="chip">${d}${sku}<button type="button" class="chip-remove" data-rm="${d}" title="Quitar">×</button></span>`;
          })
          .join("")
        : `<span class="card-note">— clic en el mapa para elegir</span>`
      }
          ${STATE.bloqueados.length
        ? `<span class="card-note" style="margin-left:6px">${ic("alert", 13)} Averías (${STATE.bloqueados.length}):</span>` +
        STATE.bloqueados
          .map(
            (b) =>
              `<span class="chip" style="background:var(--ek-soft);color:var(--ek)">${b}<button type="button" class="chip-remove" data-rm-blk="${b}" title="Quitar">×</button></span>`
          )
          .join("") +
        `<button type="button" id="sel-clear-blk" class="btn btn-sm">Limpiar ×</button>`
        : ""
      }
        </div>
      </div>
    `;

    function syncClickModoFromAction(isAdd, subType) {
      if (subType === "nodo") STATE.clickModo = isAdd ? "AgregarNodo" : "QuitarNodo";
      else if (subType === "pasillo") STATE.clickModo = isAdd ? "AgregarPasillo" : "QuitarPasillo";
      else STATE.clickModo = isAdd ? "AgregarFilas" : "QuitarFilas";
    }

    async function autoPersistAndRefresh(step1, step2) {
      invalidateGraphCaches(data);
      const syncRes = await data.syncToDataFolder({ pickFolder: false });
      ed.lastTrace = {
        step1: step1 || "Cambio aplicado en el mapa",
        step2: syncRes.ok
          ? `${step2 || "Archivos actualizados"} (escrito en data/)`
          : `${step2 || "Cambio en memoria"} (pulsa Guardar en data/)`,
        step3: `Grafo recalculado (${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos)`,
      };
      updateSidebarGraphStatus(data);
      onChange();
    }

    container.querySelectorAll('[data-seg="modo-ruta"] button').forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.clickModo = btn.dataset.val;
        ed.pendingEdgeFrom = null;
        ed.lastTrace = null;
        onChange();
      });
    });

    container.querySelectorAll('[data-seg="modo-data"] button').forEach((btn) => {
      btn.addEventListener("click", () => {
        const isAdd = btn.dataset.act === "anadir";
        ed.pendingEdgeFrom = null;
        syncClickModoFromAction(isAdd, ed.subAction || "nodo");
        onChange();
      });
    });

    container.querySelectorAll('[data-seg="subtipo"] button').forEach((btn) => {
      btn.addEventListener("click", () => {
        ed.subAction = btn.dataset.sub;
        ed.pendingEdgeFrom = null;
        syncClickModoFromAction(isAddMode, ed.subAction);
        onChange();
      });
    });

    const cancelBtn = container.querySelector("#sel-cancel-edge");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        ed.pendingEdgeFrom = null;
        onChange();
      });
    }

    const canvasEl = container.querySelector("#sel-canvas");
    const map = new KF.WarehouseCanvas(canvasEl, data, {
      width: 920,
      height: 540,
      interactive: true,
      editMode: canvasMode,
      onCanvasClick: ({ node, coord, edge }) => {
        if (STATE.clickModo === "AgregarNodo") {
          if (!coord) return;
          const res = data.addCustomNode(coord.fila, coord.col, {
            congestLevel: ed.congestLevel,
            autoConnect: ed.autoConnect,
          });
          autoPersistAndRefresh(
            `Se añadió ${res.node.id} (fila ${res.node.fila}, col ${res.node.col})`,
            res.edge ? `1 fila nueva en data/nodos.csv y pasillo a ${res.nearestId} en data/aristas.csv` : `1 fila nueva en data/nodos.csv`
          );
          return;
        }

        if (STATE.clickModo === "QuitarNodo") {
          if (!node) return;
          const res = data.removeNode(node.id);
          if (res.ok) {
            autoPersistAndRefresh(
              `Se quitó la ubicación ${res.node.id}`,
              `Eliminada de data/nodos.csv y ${res.removedEdgesCount} pasillos de data/aristas.csv`
            );
          }
          return;
        }

        if (STATE.clickModo === "AgregarPasillo") {
          if (!node) return;
          if (!ed.pendingEdgeFrom) {
            ed.pendingEdgeFrom = node.id;
            onChange();
          } else {
            const fromId = ed.pendingEdgeFrom;
            ed.pendingEdgeFrom = null;
            const res = data.addCustomEdge(fromId, node.id, ed.congestLevel);
            if (res.ok) {
              autoPersistAndRefresh(
                `Se unió ${fromId} ↔ ${node.id} (${res.edge.dist} m)`,
                `1 fila añadida en data/aristas.csv (tráfico ${ed.congestLevel})`
              );
            } else {
              onChange();
            }
          }
          return;
        }

        if (STATE.clickModo === "QuitarPasillo") {
          if (edge && !ed.pendingEdgeFrom) {
            const res = data.removeEdge(edge.key);
            if (res.ok) {
              autoPersistAndRefresh(
                `Se quitó el pasillo ${res.edge.u} ↔ ${res.edge.v}`,
                `1 fila eliminada de data/aristas.csv`
              );
            }
            return;
          }
          if (!node) return;
          if (!ed.pendingEdgeFrom) {
            ed.pendingEdgeFrom = node.id;
            onChange();
          } else {
            const fromId = ed.pendingEdgeFrom;
            ed.pendingEdgeFrom = null;
            const res = data.removeEdge(fromId, node.id);
            if (res.ok) {
              autoPersistAndRefresh(
                `Se quitó el pasillo ${fromId} ↔ ${node.id}`,
                `1 fila eliminada de data/aristas.csv`
              );
            } else {
              onChange();
            }
          }
          return;
        }

        if (!node) return;
        const nodeId = node.id;
        ed.lastMsg = "";
        if (STATE.clickModo === "Inicio") {
          STATE.inicio = nodeId;
          STATE.bloqueados = STATE.bloqueados.filter((b) => b !== nodeId);
        } else if (STATE.clickModo === "Bloquear") {
          const idx = STATE.bloqueados.indexOf(nodeId);
          if (idx >= 0) STATE.bloqueados.splice(idx, 1);
          else if (nodeId !== STATE.inicio && !STATE.destinos.includes(nodeId)) {
            STATE.bloqueados.push(nodeId);
          }
        } else {
          const idx = STATE.destinos.indexOf(nodeId);
          if (idx >= 0) STATE.destinos.splice(idx, 1);
          else if (nodeId !== STATE.inicio) {
            STATE.bloqueados = STATE.bloqueados.filter((b) => b !== nodeId);
            STATE.destinos.push(nodeId);
          }
        }
        saveSessionState();
        onChange();
      },
    });
    map.render({
      start: STATE.inicio,
      destinations: STATE.destinos,
      blockedList: STATE.bloqueados,
      pendingEdgeFrom: ed.pendingEdgeFrom,
      highlightNode: ed.focusNodeId,
    });

    // Eventos del panel de Mantenimiento de Nodos
    const toggleMaintBtn = container.querySelector("#ed-toggle-maint");
    if (toggleMaintBtn) {
      toggleMaintBtn.addEventListener("click", () => {
        ed.maintOpen = !ed.maintOpen;
        onChange();
      });
    }
    const closeMaintBtn = container.querySelector("#nm-close-btn");
    if (closeMaintBtn) {
      closeMaintBtn.addEventListener("click", () => {
        ed.maintOpen = false;
        onChange();
      });
    }
    const connectIsoBtn = container.querySelector("#nm-connect-iso");
    if (connectIsoBtn) {
      connectIsoBtn.addEventListener("click", () => {
        const res = data.connectIsolatedNodes(ed.congestLevel || "Media");
        autoPersistAndRefresh(
          `Se conectaron ${res.connectedCount} nodos aislados`,
          `+${res.connectedCount} pasillos añadidos en data/aristas.csv`
        );
      });
    }
    const addFormBtn = container.querySelector("#nm-add-node-btn");
    if (addFormBtn) {
      addFormBtn.addEventListener("click", () => {
        const idVal = (container.querySelector("#nm-new-id")?.value || "").trim();
        const filaVal = parseFloat(container.querySelector("#nm-new-fila")?.value || "0");
        const colVal = parseFloat(container.querySelector("#nm-new-col")?.value || "0");
        const zonaVal = container.querySelector("#nm-new-zona")?.value || "auto";
        const tipoVal = container.querySelector("#nm-new-tipo")?.value || "Rack de almacenamiento";
        const skuVal = (container.querySelector("#nm-new-sku")?.value || "").trim();

        ed.newForm = { id: "", fila: Number.isFinite(filaVal) ? filaVal : 0, col: Number.isFinite(colVal) ? colVal : 0, zona: zonaVal, tipo: tipoVal, sku: "" };
        const res = data.addCustomNode(filaVal, colVal, {
          id: idVal,
          zona: zonaVal === "auto" ? undefined : zonaVal,
          tipo: tipoVal,
          sku: skuVal,
          congestLevel: ed.congestLevel || "Media",
          autoConnect: true,
        });
        if (!res.ok) {
          ed.lastTrace = {
            step1: "Aviso de validación",
            step2: res.reason,
            step3: "Elige otro ID o edita el nodo existente en la tabla",
          };
          onChange();
          return;
        }
        ed.focusNodeId = res.node.id;
        autoPersistAndRefresh(
          `Nodo ${res.node.id} registrado (fila ${res.node.fila}, col ${res.node.col}, ${res.node.zona})`,
          res.edge ? `Guardado en data/nodos.csv y unido a ${res.nearestId} (${res.edge.dist} m) en data/aristas.csv` : `Guardado en data/nodos.csv`
        );
      });
    }
    container.querySelectorAll("#nm-filter-seg button").forEach((b) => {
      b.addEventListener("click", () => {
        ed.maintFilter = b.dataset.flt;
        onChange();
      });
    });
    const nmSearchInp = container.querySelector("#nm-search");
    if (nmSearchInp) {
      nmSearchInp.addEventListener("input", (ev) => {
        ed.maintSearch = ev.target.value;
        onChange();
        const el = container.querySelector("#nm-search");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }
    container.querySelectorAll(".nm-cell-inp").forEach((inp) => {
      inp.addEventListener("change", (ev) => {
        const nid = ev.target.dataset.id;
        const field = ev.target.dataset.field;
        const val = ev.target.value;
        const patch = {};
        if (field === "fila" || field === "col") patch[field] = parseFloat(val) || 0;
        else patch[field] = val;
        const res = data.updateNode(nid, patch);
        if (res.ok) {
          ed.focusNodeId = nid;
          autoPersistAndRefresh(
            `Nodo ${nid} editado (${field}: ${val})`,
            `Actualizado en data/nodos.csv y pasillos recalculados en data/aristas.csv`
          );
        }
      });
    });
    container.querySelectorAll(".nm-act-focus").forEach((b) => {
      b.addEventListener("click", () => {
        ed.focusNodeId = b.dataset.id;
        map.focusNode(b.dataset.id);
      });
    });
    container.querySelectorAll(".nm-act-connect").forEach((b) => {
      b.addEventListener("click", () => {
        const nid = b.dataset.id;
        const target = data.nodos[nid];
        if (!target) return;
        let best = null;
        let bestD = Infinity;
        for (const other of data.nodeList) {
          if (other.id === nid) continue;
          const d = Math.hypot((other.col - target.col) * 1.5, (other.fila - target.fila) * 2.5);
          if (d < bestD) {
            bestD = d;
            best = other;
          }
        }
        if (best) {
          const r = data.addCustomEdge(nid, best.id, ed.congestLevel || "Media");
          if (r.ok) {
            ed.focusNodeId = nid;
            autoPersistAndRefresh(
              `Nodo ${nid} conectado a ${best.id}`,
              `1 pasillo nuevo (${r.edge.dist} m) en data/aristas.csv`
            );
          }
        }
      });
    });
    container.querySelectorAll(".nm-act-start").forEach((b) => {
      b.addEventListener("click", () => {
        STATE.inicio = b.dataset.id;
        STATE.bloqueados = STATE.bloqueados.filter((x) => x !== b.dataset.id);
        ed.focusNodeId = b.dataset.id;
        saveSessionState();
        onChange();
      });
    });
    container.querySelectorAll(".nm-act-dest").forEach((b) => {
      b.addEventListener("click", () => {
        const nid = b.dataset.id;
        if (nid !== STATE.inicio && !STATE.destinos.includes(nid)) {
          STATE.destinos.push(nid);
          STATE.bloqueados = STATE.bloqueados.filter((x) => x !== nid);
          ed.focusNodeId = nid;
          saveSessionState();
          onChange();
        }
      });
    });
    container.querySelectorAll(".nm-act-del").forEach((b) => {
      b.addEventListener("click", () => {
        const nid = b.dataset.id;
        const res = data.removeNode(nid);
        if (res.ok) {
          if (ed.focusNodeId === nid) ed.focusNodeId = null;
          autoPersistAndRefresh(
            `Se eliminó el nodo ${nid}`,
            `Borrado de data/nodos.csv junto con ${res.removedEdgesCount} pasillo(s) en data/aristas.csv`
          );
        }
      });
    });

    const onKeyDown = (ev) => {
      const tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.key === "Escape" && ed.pendingEdgeFrom) {
        ev.preventDefault();
        ed.pendingEdgeFrom = null;
        onChange();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && data.undoStack.length > 0) {
        ev.preventDefault();
        const res = data.undoLastEdit();
        if (res.ok) {
          ed.lastMsg = res.message;
          autoPersistAndRefresh();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);

    registerCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      map.destroy();
    });

    container.querySelectorAll(".chip-remove[data-rm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = STATE.destinos.indexOf(btn.dataset.rm);
        if (idx >= 0) {
          STATE.destinos.splice(idx, 1);
          saveSessionState();
          onChange();
        }
      });
    });

    container.querySelectorAll(".chip-remove[data-rm-blk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = STATE.bloqueados.indexOf(btn.dataset.rmBlk);
        if (idx >= 0) {
          STATE.bloqueados.splice(idx, 1);
          saveSessionState();
          onChange();
        }
      });
    });

    const clearBlkBtn = container.querySelector("#sel-clear-blk");
    if (clearBlkBtn) {
      clearBlkBtn.addEventListener("click", () => {
        STATE.bloqueados = [];
        saveSessionState();
        onChange();
      });
    }

    container.querySelectorAll('[data-seg="perfil"] button').forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.perfil = btn.dataset.val;
        onChange();
      });
    });

    const regChk = container.querySelector("#sel-regresar");
    if (regChk) {
      regChk.addEventListener("change", (ev) => {
        STATE.regresar = ev.target.checked;
        onChange();
      });
    }

    const congestSel = container.querySelector("#ed-congest");
    if (congestSel) {
      congestSel.addEventListener("change", (ev) => {
        ed.congestLevel = ev.target.value;
      });
    }

    const autoConnChk = container.querySelector("#ed-autoconnect");
    if (autoConnChk) {
      autoConnChk.addEventListener("change", (ev) => {
        ed.autoConnect = ev.target.checked;
      });
    }

    const bulkNodesInp = container.querySelector("#ed-bulk-nodes");
    if (bulkNodesInp) {
      bulkNodesInp.addEventListener("input", (ev) => {
        const v = parseInt(ev.target.value, 10);
        if (v >= 1) ed.bulkNodes = v;
      });
    }

    const bulkAddNodesBtn = container.querySelector("#ed-bulk-add-nodes-btn");
    if (bulkAddNodesBtn) {
      bulkAddNodesBtn.addEventListener("click", () => {
        const qty = Math.max(1, parseInt(bulkNodesInp ? bulkNodesInp.value : ed.bulkNodes, 10) || 1);
        ed.bulkNodes = qty;
        const res = data.addBulkNodes(qty);
        autoPersistAndRefresh(
          `Se añadieron +${KF.formatNum(res.addedNodes)} ubicaciones al almacén`,
          `+${KF.formatNum(res.addedNodes)} filas en data/nodos.csv y +${KF.formatNum(res.addedEdges)} en data/aristas.csv`
        );
      });
    }

    const bulkRemNodesBtn = container.querySelector("#ed-bulk-rem-nodes-btn");
    if (bulkRemNodesBtn) {
      bulkRemNodesBtn.addEventListener("click", () => {
        const qty = Math.max(1, parseInt(bulkNodesInp ? bulkNodesInp.value : ed.bulkNodes, 10) || 1);
        ed.bulkNodes = qty;
        const res = data.removeBulkNodes(qty);
        if (res.ok) {
          autoPersistAndRefresh(
            `Se quitaron −${KF.formatNum(res.removedNodes)} ubicaciones del almacén`,
            `−${KF.formatNum(res.removedNodes)} filas en data/nodos.csv y −${KF.formatNum(res.removedEdges)} en data/aristas.csv`
          );
        } else {
          onChange();
        }
      });
    }

    const expandSel = container.querySelector("#ed-expand-rows");
    const equivSpan = container.querySelector("#ed-rows-equiv");
    if (expandSel) {
      expandSel.addEventListener("input", (ev) => {
        const v = Math.max(1, parseInt(ev.target.value, 10) || 1);
        ed.expandRows = v;
        if (equivSpan) {
          equivSpan.textContent = `filas (= ${KF.formatNum(v * data.cols)} nodos)`;
        }
      });
    }

    const expandBtn = container.querySelector("#ed-expand-btn");
    if (expandBtn) {
      expandBtn.addEventListener("click", () => {
        const rowsQty = Math.max(1, parseInt(expandSel ? expandSel.value : ed.expandRows, 10) || 1);
        ed.expandRows = rowsQty;
        const res = data.expandWarehouse(rowsQty);
        autoPersistAndRefresh(
          `Se añadieron +${KF.formatNum(res.addedRows)} filas al almacén`,
          `+${KF.formatNum(res.addedNodes)} filas en data/nodos.csv y +${KF.formatNum(res.addedEdges)} en data/aristas.csv`
        );
      });
    }

    const shrinkBtn = container.querySelector("#ed-shrink-btn");
    if (shrinkBtn) {
      shrinkBtn.addEventListener("click", () => {
        const rowsQty = Math.max(1, parseInt(expandSel ? expandSel.value : ed.expandRows, 10) || 1);
        ed.expandRows = rowsQty;
        const res = data.shrinkWarehouse(rowsQty);
        if (res.ok) {
          autoPersistAndRefresh(
            `Se quitaron −${KF.formatNum(res.removedRows)} filas del almacén`,
            `−${KF.formatNum(res.removedNodes)} filas en data/nodos.csv y −${KF.formatNum(res.removedEdges)} en data/aristas.csv`
          );
        } else {
          onChange();
        }
      });
    }

    const reloadDiskBtn = container.querySelector("#ed-reload-disk");
    if (reloadDiskBtn) {
      reloadDiskBtn.addEventListener("click", async () => {
        reloadDiskBtn.disabled = true;
        global.KIVAFLOW_CSV = null;
        await KF.loadDataset();
        const fresh = KF.DATA;
        ed.lastTrace = {
          step1: "Lectura directa de carpeta data/",
          step2: `Cargados data/nodos.csv (${KF.formatNum(fresh.ids.length)}) y data/aristas.csv (${KF.formatNum(fresh.aristas.length)})`,
          step3: "Mapa y algoritmos sincronizados con tus archivos CSV",
        };
        invalidateGraphCaches(fresh);
        onChange();
      });
    }

    const syncDiskBtn = container.querySelector("#ed-sync-disk");
    if (syncDiskBtn) {
      syncDiskBtn.addEventListener("click", async () => {
        const res = await data.syncToDataFolder({ pickFolder: true });
        if (!res.cancelled) {
          ed.lastTrace = {
            step1: "Guardado manual en disco",
            step2: res.message,
            step3: `Sincronizado (${KF.formatNum(data.ids.length)} nodos · ${KF.formatNum(data.aristas.length)} pasillos)`,
          };
          updateSidebarGraphStatus(data);
          onChange();
        }
      });
    }

    const undoBtn = container.querySelector("#ed-undo");
    if (undoBtn) {
      undoBtn.addEventListener("click", () => {
        const res = data.undoLastEdit();
        if (res.ok) {
          autoPersistAndRefresh("Deshacer último cambio", res.message);
        }
      });
    }

    const resetBtn = container.querySelector("#ed-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        resetBtn.disabled = true;
        await data.resetToBase();
        ed.pendingEdgeFrom = null;
        ed.lastTrace = {
          step1: "Restablecer almacén original",
          step2: "Restaurados data/nodos.csv (1 800) y data/aristas.csv (3 515)",
          step3: "Grafo vuelto a su estado inicial",
        };
        invalidateGraphCaches(KF.DATA);
        onChange();
      });
    }

    const skuInput = container.querySelector("#sel-sku-input");
    const skuMsg = container.querySelector("#sel-sku-msg");
    function addSkuTarget() {
      if (!skuInput) return;
      const val = (skuInput.value || "").trim().toUpperCase();
      if (!val) return;
      const racks = data.skuMap.get(val);
      if (!racks || racks.length === 0) {
        skuMsg.textContent = `No se encontró ${val}.`;
        skuMsg.hidden = false;
        return;
      }
      const refNode = STATE.destinos.length > 0 ? STATE.destinos[STATE.destinos.length - 1] : STATE.inicio;
      const excluded = new Set([STATE.inicio, ...STATE.destinos, ...STATE.bloqueados]);
      const chosen = data.nearestRackForSku
        ? data.nearestRackForSku(val, refNode, excluded)
        : racks.find((id) => !excluded.has(id)) || racks[0];
      if (!STATE.destinos.includes(chosen)) {
        STATE.destinos.push(chosen);
        saveSessionState();
        onChange();
      }
    }
    const skuAddBtn = container.querySelector("#sel-sku-add");
    if (skuAddBtn && skuInput) {
      skuAddBtn.addEventListener("click", addSkuTarget);
      skuInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          addSkuTarget();
        }
      });
    }

    const azarBtn = container.querySelector("#sel-azar");
    if (azarBtn) {
      azarBtn.addEventListener("click", () => {
        const nInput = container.querySelector("#sel-n");
        const pool = data.racksPicking && data.racksPicking.length ? data.racksPicking : data.racks && data.racks.length ? data.racks : data.ids;
        const muelles = data.estacionesDespacho && data.estacionesDespacho.length ? data.estacionesDespacho : data.estaciones && data.estaciones.length ? data.estaciones : data.ids;
        const maxPossible = Math.max(1, pool.length - 1);
        const n = Math.max(1, Math.min(maxPossible, parseInt(nInput ? nInput.value : "3", 10) || 3));
        STATE.inicio = muelles[Math.floor(Math.random() * muelles.length)];
        const chosen = new Set([STATE.inicio, ...STATE.bloqueados]);
        const dests = [];
        let guard = 0;
        while (dests.length < n && dests.length < pool.length && guard < pool.length * 4 + 20) {
          guard++;
          const c = pool[Math.floor(Math.random() * pool.length)];
          if (!chosen.has(c)) {
            chosen.add(c);
            dests.push(c);
          }
        }
        STATE.destinos = dests;
        saveSessionState();
        onChange();
      });
    }
  }

  /* =======================================================
     1. INICIO
     ======================================================= */
  function renderInicio(main, data) {
    const startId = data.nodos["F22_C39"]
      ? "F22_C39"
      : (data.estacionesDespacho && data.estacionesDespacho[0]) || data.ids[data.ids.length - 1];
    const destId = data.nodos["F08_C03"] && "F08_C03" !== startId
      ? "F08_C03"
      : (data.racks && data.racks.find((id) => id !== startId)) || data.ids[0];
    const { directed } = data.graphs.punta;

    // Ruta inicial con Bellman-Ford (registrando rondas reales para la animación de búsqueda)
    const initSteps = [];
    const initFull = KF.bellmanFord(data.ids, directed, startId, initSteps);
    let fullInitPath = [];
    for (let cur = destId; cur !== null && cur !== undefined; cur = initFull.parent.get(cur)) {
      fullInitPath.push(cur);
    }
    fullInitPath.reverse();
    if (fullInitPath.length < 3) {
      fullInitPath = [startId, destId];
    }

    // Elegir el incidente en el primer tramo de congestión Alta después del 25% del recorrido (coherencia operativa)
    let hitEdgeIdx = -1;
    const minIdx = Math.max(1, Math.floor(fullInitPath.length * 0.25));
    const maxIdx = Math.min(fullInitPath.length - 2, Math.floor(fullInitPath.length * 0.72));
    for (let i = minIdx; i <= maxIdx; i++) {
      const e = data.edgeMap.get(KF.edgeKey(fullInitPath[i], fullInitPath[i + 1]));
      if (e && e.frec === "Alta") {
        hitEdgeIdx = i + 1;
        break;
      }
    }
    const blockedIdx = hitEdgeIdx > 0 ? hitEdgeIdx : Math.max(1, Math.floor(fullInitPath.length * 0.48));
    // El operario avanza hasta el nodo inmediatamente anterior al bloqueo antes de detectar la avería
    const midIdx = Math.max(0, Math.min(fullInitPath.length - 1, blockedIdx - 1));
    const fromNode = fullInitPath[midIdx] || startId;
    const blockedNode = fullInitPath[Math.min(fullInitPath.length - 1, blockedIdx)] || destId;

    // Bloquear un corredor completo de 7 filas en la columna averiada para forzar un desvío real y visible
    const bn = data.nodos[blockedNode];
    const blockedCorridor = [];
    const blockedKeys = new Set();
    if (bn) {
      for (let dr = -3; dr <= 3; dr++) {
        const r = Math.round(bn.fila) + dr;
        if (r < 0 || r >= data.rows) continue;
        const nid = `F${String(r).padStart(2, "0")}_C${String(Math.round(bn.col)).padStart(2, "0")}`;
        if (nid === fromNode || nid === destId || !data.nodos[nid]) continue;
        blockedCorridor.push(nid);
        for (const nb of data.graphs.punta.adj[nid] || []) {
          blockedKeys.add(KF.edgeKey(nid, nb.to));
        }
      }
    }

    const recalcSteps = [];
    const recalcFull = KF.bellmanFord(data.ids, directed, fromNode, recalcSteps, blockedKeys);
    const recalcPath = [];
    for (let cur = destId; cur !== null && cur !== undefined; cur = recalcFull.parent.get(cur)) {
      recalcPath.push(cur);
    }
    recalcPath.reverse();

    const initMetrics = KF.medirRuta(fullInitPath, data.edgeMap, "punta");
    const finalWalkedPath = fullInitPath.slice(0, midIdx + 1).concat(recalcPath.slice(1));
    const finalMetrics = KF.medirRuta(finalWalkedPath, data.edgeMap, "punta");

    function appendSearchPhase(framesArr, rawSteps, maxFrames, baseOverlay, captionFn) {
      const stride = Math.max(1, Math.ceil(rawSteps.length / maxFrames));
      const acc = new Set();
      for (let r = 0; r < rawSteps.length; r++) {
        const improved = rawSteps[r];
        for (let k = 0; k < improved.length; k++) acc.add(improved[k]);
        const isLast = r === rawSteps.length - 1;
        if (r % stride === 0 || isLast) {
          framesArr.push(
            Object.assign({}, baseOverlay, {
              visited: new Set(acc),
              frontier: new Set(improved),
              caption: captionFn(r + 1, rawSteps.length, acc.size, isLast),
            })
          );
        }
      }
    }

    // Armar cuadros de la historia: búsqueda inicial -> caminata -> incidencia + rebúsqueda -> desvío
    const frames = [];
    appendSearchPhase(
      frames,
      initSteps,
      12,
      { phase: "search1", worker: startId, walked: [], blocked: false },
      (r, tot, n, isLast) =>
        isLast
          ? `Ruta óptima inicial calculada (${initMetrics.tiempoS} s · ${initMetrics.pasillos} pasillos). El operario inicia el recorrido.`
          : `Buscando ruta inicial con Bellman-Ford (ronda ${r}/${tot}): ${KF.formatNum(n)} ubicaciones relajadas.`
    );
    for (let i = 0; i <= midIdx; i++) {
      frames.push({
        phase: "walk1",
        worker: fullInitPath[i],
        walked: fullInitPath.slice(0, i + 1),
        blocked: false,
        caption: `Paso ${i + 1}/${fullInitPath.length - 1}: el operario avanza por la ruta óptima inicial (${startId} → ${destId}).`,
      });
    }
    // Incidencia justo frente al nodo bloqueado + onda real de rebúsqueda evitando el corredor bloqueado
    appendSearchPhase(
      frames,
      recalcSteps,
      12,
      {
        phase: "search2",
        worker: fromNode,
        walked: fullInitPath.slice(0, midIdx + 1),
        oldPlan: fullInitPath.slice(midIdx),
        blocked: true,
      },
      (r, tot, n, isLast) =>
        isLast
          ? `¡Desvío óptimo hallado desde ${fromNode}! Rodea las ${blockedCorridor.length} ubicaciones cerradas del pasillo PV${String(bn.col).padStart(2, "0")}.`
          : `¡Avería frente al operario en ${blockedNode}! Bellman-Ford explora rutas alternas desde ${fromNode} (ronda ${r}/${tot}).`
    );
    for (let i = 1; i < recalcPath.length; i++) {
      frames.push({
        phase: "walk2",
        worker: recalcPath[i],
        walked: fullInitPath.slice(0, midIdx + 1).concat(recalcPath.slice(1, i + 1)),
        oldPlan: fullInitPath.slice(midIdx),
        blocked: true,
        caption: `Desvío activo (${i}/${recalcPath.length - 1}): completando entrega hacia ${destId} (${finalMetrics.tiempoS} s totales).`,
      });
    }

    main.innerHTML = `
      ${pageHeader(
      "Bienvenido a",
      "KivaFlow",
      "Sistema de simulación basado en grafos para la optimización de rutas de picking y análisis de flujo en almacenes inteligentes tipo Amazon."
    )}

      <div class="grid-hero" style="margin-bottom:20px">
        <div class="hero-card">
          <div>
            <span class="hero-badge"><span class="hero-badge-dot"></span>Rutas · Congestión · Capacidad</span>
            <h2 class="hero-title">
              Encuentra la ruta, <span class="title-accent">entiende la congestión.</span>
            </h2>
            <p class="hero-lead">
              Modelamos un centro de cumplimiento de <strong>1 800 ubicaciones</strong> y <strong>3 515 pasillos</strong>
              para comparar caminos mínimos, penalizaciones de tráfico y cuellos de botella en tiempo real.
            </p>
          </div>

          <div class="hero-alg-list">
            <div class="hero-alg-item" style="border-left-color:${KF.PALETA.ALGORITMO.bfs}">
              <span class="hero-alg-name">BFS</span>
              <span class="hero-alg-desc">Línea base por niveles: halla el camino con menos pasillos sin ponderar tráfico.</span>
              <span class="chip">O(V + E)</span>
            </div>
            <div class="hero-alg-item" style="border-left-color:${KF.PALETA.ALGORITMO.bellman_ford}">
              <span class="hero-alg-name">Bellman-Ford</span>
              <span class="hero-alg-desc">Relaja aristas ponderadas para minimizar el tiempo de caminata y esquivar averías.</span>
              <span class="chip">O(V · E)</span>
            </div>
            <div class="hero-alg-item" style="border-left-color:${KF.PALETA.ALGORITMO.edmonds_karp}">
              <span class="hero-alg-name">Edmonds-Karp</span>
              <span class="hero-alg-desc">Calcula el flujo máximo entre zonas y localiza el corte mínimo de pasillos saturados.</span>
              <span class="chip">O(V · E²)</span>
            </div>
          </div>

          <div class="hero-telemetry">
            <div>
              <div class="hero-tel-lbl">Trayecto demo</div>
              <div class="hero-tel-val">${startId} → ${destId}</div>
            </div>
            <div>
              <div class="hero-tel-lbl">Avería en ruta</div>
              <div class="hero-tel-val">${blockedNode} (×${blockedCorridor.length})</div>
            </div>
            <div>
              <div class="hero-tel-lbl">Tiempo original / desvío</div>
              <div class="hero-tel-val">${initMetrics.tiempoS}s → ${finalMetrics.tiempoS}s</div>
            </div>
          </div>

          <div class="row">
            <a href="#simular" class="btn btn-primary" data-nav="comparar">Simular pedido</a>
            <a href="#simular" class="btn" data-nav="simular">Simular turno</a>
            <a href="#explorar" class="btn" data-nav="explorar">Explorar paso a paso</a>
          </div>
        </div>

        <div class="canvas-card">
          <div class="canvas-title">El operario que recalcula</div>
          <div class="canvas-subtitle" id="story-caption" aria-live="polite">
            Dale play: la congestión alta (naranja) es lenta pero transitable; cuando un pasillo saturado sufre una <strong>avería (×)</strong> en <strong>${blockedNode}</strong>, Bellman-Ford recalcula desde <strong>${fromNode}</strong>.
          </div>
          <div class="canvas-wrap"><canvas id="story-canvas"></canvas></div>
          ${renderLegend([
      { color: KF.PALETA.ALGORITMO.bellman_ford, label: "Ruta activa (Bellman-Ford)" },
      { color: KF.PALETA.ALGORITMO.edmonds_karp, label: "Tramo bloqueado / avería" },
      { color: KF.PALETA.CONGESTION.Alta, label: "Congestión alta" },
      { color: KF.PALETA.CONGESTION.Media, label: "Congestión media" },
    ])}
          <div id="story-controls"></div>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:18px">
        <div class="card kpi-1">
          <div class="card-label">Ubicaciones (V)</div>
          <div class="card-num">${KF.formatNum(data.ids.length)}</div>
          <div class="card-note">${data.rows} × ${data.cols} en tres zonas (${data.zoneCounts["Recepción y Almacenamiento"] || 0} / ${data.zoneCounts["Picking"] || 0} / ${data.zoneCounts["Empaque y Despacho"] || 0})</div>
        </div>
        <div class="card kpi-2">
          <div class="card-label">Pasillos (E)</div>
          <div class="card-num">${KF.formatNum(data.aristas.length)}</div>
          <div class="card-note">1.5 m horizontales · 2.5 m verticales${data.isEdited ? " · editado" : ""}</div>
        </div>
        <div class="card kpi-3">
          <div class="card-label">Algoritmos</div>
          <div class="card-num">3</div>
          <div class="card-note">BFS · Bellman-Ford · Edmonds-Karp</div>
        </div>
        <div class="card kpi-4">
          <div class="card-label">Inventario</div>
          <div class="card-num">${KF.formatNum(data.racks.length)}<small>racks</small></div>
          <div class="card-note">${data.estaciones.length} estaciones · ${data.skuMap.size} SKUs únicos</div>
        </div>
      </div>

      <div class="grid-3">
        <div class="card clickable-step-card" data-nav="comparar" title="Ir a armar un pedido en el mapa">
          <span class="step-num">01</span>
          <strong>1. Arma un pedido en el mapa</strong>
          <p class="card-note" style="margin:6px 0 10px">Elige de dónde sale el operario y qué productos debe recoger (o agrega ubicaciones y pasillos nuevos en <code>data/</code>).</p>
          <span style="font-size:13.5px;font-weight:700;color:var(--baltic)">Probar un pedido →</span>
        </div>
        <div class="card clickable-step-card" data-nav="explorar" title="Ver cómo piensa cada algoritmo paso a paso">
          <span class="step-num">02</span>
          <strong>2. Mira cómo piensa cada algoritmo</strong>
          <p class="card-note" style="margin:6px 0 10px">Avanza cuadro a cuadro viendo qué pasillos revisa BFS, cómo Bellman-Ford esquiva el tráfico y dónde se satura el almacén.</p>
          <span style="font-size:13.5px;font-weight:700;color:var(--baltic)">Explorar paso a paso →</span>
        </div>
        <div class="card clickable-step-card" data-nav="simular" title="Simular varios operarios trabajando juntos">
          <span class="step-num">03</span>
          <strong>3. Simula un turno completo</strong>
          <p class="card-note" style="margin:6px 0 10px">Pon hasta 45 operarios en simultáneo para comparar modelos, medir memoria/tiempo y detectar cuellos de botella.</p>
          <span style="font-size:13.5px;font-weight:700;color:var(--baltic)">Simular turno →</span>
        </div>
      </div>
    `;

    const canvas = new KF.WarehouseCanvas(main.querySelector("#story-canvas"), data, {
      width: 720,
      height: 410,
    });
    const captionEl = main.querySelector("#story-caption");
    const ctrl = new KF.PlaybackController(
      main.querySelector("#story-controls"),
      frames.length,
      (idx) => {
        const f = frames[idx];
        captionEl.textContent = f.caption;
        canvas.render({
          start: startId,
          destinations: [destId],
          visited: f.visited || null,
          visitedColor: KF.PALETA.ALGORITMO_CLARO.bfs,
          frontier: f.frontier || null,
          path: f.walked,
          pathColor: KF.PALETA.ALGORITMO.bellman_ford,
          secondaryPath: f.oldPlan || null,
          secondaryColor: "rgba(193, 18, 31, 0.5)",
          blockedNode: f.blocked ? blockedNode : null,
          blockedNodes: f.blocked ? blockedCorridor : null,
          workers: [{ node: f.worker, color: KF.PALETA.TINTA, radius: 6.2 }],
        });
      },
      110
    );
    registerCleanup(() => {
      ctrl.destroy();
      canvas.destroy();
    });
  }

  /* =======================================================
     2. EXPLORAR PASO A PASO
     ======================================================= */
  const ALG_PROCESS_STEPS = {
    bfs: [
      "1. Salir del punto de inicio",
      "2. Explorar pasillos vecinos por capas (sin ver tráfico)",
      "3. Trazar ruta con menos pasillos",
    ],
    bellman_ford: [
      "1. Calcular tiempo de cada pasillo según su tráfico",
      "2. Mejorar rutas por rondas buscando ahorrar segundos",
      "3. Trazar ruta más rápida en tiempo",
    ],
    edmonds_karp: [
      "1. Asignar capacidad máxima a cada pasillo (3, 2 o 1)",
      "2. Enviar flujo por caminos libres entre las 2 zonas",
      "3. Marcar en rojo los pasillos saturados (cuellos de botella)",
    ],
  };

  function renderProcessStepsBar(alg, activeStepIdx = 0) {
    const steps = ALG_PROCESS_STEPS[alg] || ALG_PROCESS_STEPS.bfs;
    return `
      <div class="process-steps-bar" id="exp-proc-bar">
        ${steps
        .map(
          (txt, i) => `
          <div class="proc-step ${i === activeStepIdx ? "active" : ""}" data-pstep="${i}">
            <span class="proc-num">${i + 1}</span>
            <span>${txt.replace(/^\d+\.\s*/, "")}</span>
          </div>`
        )
        .join("")}
      </div>
    `;
  }

  function updateProcessStepsBar(container, activeStepIdx) {
    container.querySelectorAll("#exp-proc-bar .proc-step").forEach((el) => {
      el.classList.toggle("active", parseInt(el.dataset.pstep, 10) === activeStepIdx);
    });
  }

  function renderExplorar(main, data) {
    main.innerHTML = `
      ${pageHeader(
      "Explorar",
      "paso a paso",
      "Elige un algoritmo, marca o edita puntos en el mapa y pulsa ▶ Play para ver cada etapa del proceso."
    )}

      <div class="stack">
        <div class="row-between">
          <div class="segmented" id="exp-alg-seg">
            <button type="button" data-alg="bfs" class="${STATE.exploreAlg === "bfs" ? "active" : ""}">BFS (Menos pasillos)</button>
            <button type="button" data-alg="bellman_ford" class="${STATE.exploreAlg === "bellman_ford" ? "active" : ""}">Bellman-Ford (Menor tiempo)</button>
            <button type="button" data-alg="edmonds_karp" class="${STATE.exploreAlg === "edmonds_karp" ? "active" : ""}">Edmonds-Karp (Flujo y cuellos)</button>
          </div>
          <div class="row">
            <span class="chip">${KF.COMPLEJIDAD[STATE.exploreAlg].tiempo} tiempo</span>
            <span class="chip">${KF.COMPLEJIDAD[STATE.exploreAlg].espacio} espacio</span>
          </div>
        </div>

        <div id="exp-config"></div>

        ${renderProcessStepsBar(STATE.exploreAlg, 0)}

        <div class="grid-explore">
          <div class="canvas-card">
            <div class="canvas-title" id="exp-title"></div>
            <div class="canvas-wrap"><canvas id="exp-canvas"></canvas></div>
            <div id="exp-legend"></div>
            <div id="exp-controls"></div>
          </div>

          <div class="pseudo-panel">
            <div class="row-between">
              <strong style="font-size:14px">Pseudocódigo · ${KF.NOMBRE[STATE.exploreAlg]}</strong>
              <span class="chip chip-sans" id="exp-step-badge">Paso 1</span>
            </div>
            <div class="pseudo-narration" id="exp-narration" aria-live="polite"></div>
            <div class="pseudo-code" id="exp-code"></div>
            <div class="pseudo-stats" id="exp-stats"></div>
          </div>
        </div>

        <div id="exp-resources"></div>
      </div>
    `;

    main.querySelectorAll("#exp-alg-seg button").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.exploreAlg = btn.dataset.alg;
        navigate("explorar");
      });
    });

    const configEl = main.querySelector("#exp-config");
    const codeEl = main.querySelector("#exp-code");
    const narrEl = main.querySelector("#exp-narration");
    const statsEl = main.querySelector("#exp-stats");
    const badgeEl = main.querySelector("#exp-step-badge");
    const titleEl = main.querySelector("#exp-title");
    const legendEl = main.querySelector("#exp-legend");

    const lines = KF.PSEUDO[STATE.exploreAlg];
    codeEl.innerHTML = lines
      .map(
        (ln, i) =>
          `<div class="pseudo-line" data-ln="${i}"><span class="ln">${i + 1}</span><span>${ln}</span></div>`
      )
      .join("");

    function highlightLine(idx) {
      codeEl.querySelectorAll(".pseudo-line").forEach((el) => {
        el.classList.toggle("active", parseInt(el.dataset.ln, 10) === idx);
      });
    }

    if (STATE.exploreAlg === "edmonds_karp") {
      const destOpts = KF.ZONAS.filter((z) => z !== STATE.ekOrigen);
      if (!destOpts.includes(STATE.ekDestino)) STATE.ekDestino = destOpts[destOpts.length - 1];

      configEl.innerHTML = `
        <div class="card">
          <div class="row-between">
            <div class="row" style="flex:1">
              <div class="control-group" style="flex:1;min-width:220px">
                <span class="control-label">1. Zona de salida (origen del flujo)</span>
                <select id="ek-origen" class="select">
                  ${KF.ZONAS.map((z) => `<option value="${z}" ${z === STATE.ekOrigen ? "selected" : ""}>${z}</option>`).join("")}
                </select>
              </div>
              <div class="control-group" style="flex:1;min-width:220px">
                <span class="control-label">2. Zona de llegada (destino del flujo)</span>
                <select id="ek-destino" class="select">
                  ${destOpts.map((z) => `<option value="${z}" ${z === STATE.ekDestino ? "selected" : ""}>${z}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="control-group">
              <span class="control-label">¿Quieres agregar pasillos o filas?</span>
              <button type="button" class="btn" data-open-data-studio="1">Editar almacén y data/ →</button>
            </div>
          </div>
          <p class="card-note" style="margin:10px 0 0">
            <strong>¿Qué significa la capacidad?</strong> Cada pasillo soporta cierto tráfico según su congestión:
            <strong>Baja = 3</strong>, <strong>Media = 2</strong> y <strong>Alta = 1 unidad de flujo</strong>. Las líneas rojas del final muestran exactamente dónde se forma el embudo (corte mínimo).
          </p>
        </div>
      `;

      configEl.querySelector("#ek-origen").addEventListener("change", (ev) => {
        STATE.ekOrigen = ev.target.value;
        navigate("explorar");
      });
      configEl.querySelector("#ek-destino").addEventListener("change", (ev) => {
        STATE.ekDestino = ev.target.value;
        navigate("explorar");
      });

      const caps = data.buildCapacities(null);
      const ekSteps = [];
      const tEk0 = performance.now();
      const res = KF.edmondsKarpBetweenZones(caps, data.nodos, STATE.ekOrigen, STATE.ekDestino, ekSteps);
      const ekMs = performance.now() - tEk0;

      const expResEl = main.querySelector("#exp-resources");
      if (expResEl) {
        expResEl.innerHTML = renderResourcesCard(
          [
            KF.estimateAlgorithmResources("edmonds_karp", data, ekMs, {
              cutLen: res.minCut.length,
              augPaths: ekSteps.length,
            }),
          ],
          data
        );
      }

      // Construir cuadros acumulativos
      const flowFrames = [];
      const accEdges = new Map();
      let accFlow = 0;
      flowFrames.push({
        edges: new Map(),
        aug: [],
        cut: [],
        flow: 0,
        delta: 0,
        line: 0,
        narration: `Red residual inicializada desde ${STATE.ekOrigen} hasta ${STATE.ekDestino}.`,
      });
      for (let i = 0; i < ekSteps.length; i++) {
        const st = ekSteps[i];
        accFlow += st.delta;
        for (let j = 0; j < st.path.length - 1; j++) {
          const k = KF.edgeKey(st.path[j], st.path[j + 1]);
          accEdges.set(k, (accEdges.get(k) || 0) + st.delta);
        }
        flowFrames.push({
          edges: new Map(accEdges),
          aug: st.path,
          cut: [],
          flow: accFlow,
          delta: st.delta,
          line: 4,
          narration: `Camino de aumento #${i + 1}: BFS halló una ruta de ${st.path.length - 1} pasillos con cuello δ = ${st.delta} unidades de flujo. Flujo acumulado = ${accFlow}.`,
        });
      }
      flowFrames.push({
        edges: new Map(accEdges),
        aug: [],
        cut: res.minCut,
        flow: res.maxFlow,
        delta: 0,
        line: 7,
        narration: `Sin más caminos en la red residual. Flujo máximo = ${res.maxFlow} unidades de flujo; corte mínimo = ${res.minCut.length} pasillos cuello de botella.`,
      });

      titleEl.textContent = `Edmonds-Karp · ${STATE.ekOrigen} → ${STATE.ekDestino}`;
      legendEl.innerHTML = renderLegend([
        { color: KF.PALETA.FRENTE, label: "Camino de aumento actual" },
        { color: KF.PALETA.ALGORITMO.bellman_ford, label: "Flujo acumulado" },
        { color: KF.PALETA.ALGORITMO.edmonds_karp, label: "Corte mínimo (cuellos de botella)" },
      ]);

      const canvas = new KF.WarehouseCanvas(main.querySelector("#exp-canvas"), data, {
        width: 760,
        height: 460,
      });

      const ctrl = new KF.PlaybackController(
        main.querySelector("#exp-controls"),
        flowFrames.length,
        (idx) => {
          const f = flowFrames[idx];
          const pStep = idx === 0 ? 0 : idx === flowFrames.length - 1 ? 2 : 1;
          updateProcessStepsBar(main, pStep);
          badgeEl.textContent = `Paso ${idx + 1} / ${flowFrames.length}`;
          narrEl.textContent = f.narration;
          highlightLine(f.line);
          statsEl.innerHTML = `
            <div class="pseudo-stat"><div class="card-label">Flujo acumulado</div><div class="val">${f.flow} u. flujo</div></div>
            <div class="pseudo-stat"><div class="card-label">Caminos hallados</div><div class="val">${Math.min(idx, ekSteps.length)}</div></div>
            <div class="pseudo-stat"><div class="card-label">Cuello δ actual</div><div class="val">${f.delta || "—"}</div></div>
            <div class="pseudo-stat"><div class="card-label">Aristas corte mín.</div><div class="val">${f.cut.length || "—"}</div></div>
          `;
          canvas.render({
            flowEdges: f.edges,
            augmentingPath: f.aug,
            minCut: f.cut,
          });
        },
        130
      );
      registerCleanup(() => {
        ctrl.destroy();
        canvas.destroy();
      });
      return;
    }

    // BFS o Bellman-Ford
    configEl.innerHTML = `<div class="card" id="exp-selector-inner"></div>`;
    mountPointSelector(configEl.querySelector("#exp-selector-inner"), data, () => navigate("explorar"), {
      collapsible: true,
    });

    if (!STATE.inicio || STATE.destinos.length === 0) {
      titleEl.textContent = "Marca un inicio y al menos un destino para explorar.";
      return;
    }

    const blockedSet = new Set(STATE.bloqueados);
    const tAlg0 = performance.now();
    const r = KF.rutaPedido(
      data,
      STATE.perfil,
      STATE.inicio,
      STATE.destinos,
      STATE.exploreAlg,
      true,
      STATE.regresar,
      blockedSet
    );
    const algMs = performance.now() - tAlg0;
    const frames = KF.buildSearchFrames(r.segments, STATE.exploreAlg, data, 180);
    const met = KF.medirRuta(r.path, data.edgeMap, STATE.perfil);

    const expResEl = main.querySelector("#exp-resources");
    if (expResEl) {
      expResEl.innerHTML = renderResourcesCard(
        [
          KF.estimateAlgorithmResources(STATE.exploreAlg, data, algMs, {
            pathLen: r.path.length,
            visited: r.stats.visited,
          }),
        ],
        data
      );
    }

    const orderedDests =
      r.order && r.order.length === STATE.destinos.length ? r.order : STATE.destinos;
    titleEl.textContent = r.unreachable
      ? `${KF.NOMBRE[STATE.exploreAlg]} · Ruta parcial (algunos destinos están bloqueados por ×)`
      : `${KF.NOMBRE[STATE.exploreAlg]} · ${met.tiempoS} s (${met.pasillos} pasillos · ${met.distFisica} m)`;
    legendEl.innerHTML = renderLegend([
      { color: KF.PALETA.ALGORITMO[STATE.exploreAlg], label: `Ruta ${KF.NOMBRE[STATE.exploreAlg]}` },
      { color: KF.PALETA.ALGORITMO_CLARO[STATE.exploreAlg], label: "Explorados / relajados" },
      { color: KF.PALETA.FRENTE, label: "Frente activo" },
      { dot: true, color: KF.PALETA.TINTA, label: "Inicio" },
      { dot: true, color: "#FFFFFF", border: KF.PALETA.TINTA, label: "Destinos" },
    ]);

    const canvas = new KF.WarehouseCanvas(main.querySelector("#exp-canvas"), data, {
      width: 760,
      height: 460,
    });

    const ctrl = new KF.PlaybackController(
      main.querySelector("#exp-controls"),
      frames.length,
      (idx) => {
        const f = frames[idx];
        const pStep = idx === 0 ? 0 : idx === frames.length - 1 ? 2 : 1;
        updateProcessStepsBar(main, pStep);
        badgeEl.textContent = `Cuadro ${idx + 1} / ${frames.length}`;
        narrEl.textContent = f.narration;
        highlightLine(f.line);
        const c = f.counters;
        statsEl.innerHTML =
          STATE.exploreAlg === "bfs"
            ? `
            <div class="pseudo-stat"><div class="card-label">Tramo</div><div class="val">${c.tramo}</div></div>
            <div class="pseudo-stat"><div class="card-label">Nodos visitados</div><div class="val">${KF.formatNum(c.visitados)}</div></div>
            <div class="pseudo-stat"><div class="card-label">Nivel (pasillos)</div><div class="val">${c.nivel}</div></div>
            <div class="pseudo-stat"><div class="card-label">Aristas revisadas</div><div class="val">${KF.formatNum(c.aristas)}</div></div>
          `
            : `
            <div class="pseudo-stat"><div class="card-label">Tramo</div><div class="val">${c.tramo}</div></div>
            <div class="pseudo-stat"><div class="card-label">Ronda actual</div><div class="val">${c.ronda}</div></div>
            <div class="pseudo-stat"><div class="card-label">Relajaciones</div><div class="val">${KF.formatNum(c.relajaciones)}</div></div>
            <div class="pseudo-stat"><div class="card-label">Aristas revisadas</div><div class="val">${KF.formatNum(c.aristas)}</div></div>
          `;
        canvas.render({
          start: STATE.inicio,
          destinations: orderedDests,
          blockedList: STATE.bloqueados,
          visited: f.visited,
          visitedColor: KF.PALETA.ALGORITMO_CLARO[STATE.exploreAlg],
          frontier: f.frontier,
          path: f.path,
          pathColor: KF.PALETA.ALGORITMO[STATE.exploreAlg],
        });
      },
      115
    );
    registerCleanup(() => {
      ctrl.destroy();
      canvas.destroy();
    });
  }

  /* =======================================================
     3. SIMULAR (Vista unificada: Pedido individual o Turno completo)
     ======================================================= */
  function renderUnifiedSimular(main, data) {
    const s = STATE.sim;
    s.escala = s.escala || "pedido";

    main.innerHTML = `
      ${pageHeader(
      "Simular",
      "y comparar",
      "Compara algoritmos en un pedido individual o en un turno completo de varios operarios."
    )}
      <div class="stack">
        <div class="card row-between" style="padding:14px 18px">
          <span class="control-label" style="margin:0;font-size:14px;color:var(--imperial)">¿Qué deseas simular?</span>
          <div class="segmented" id="sim-escala-seg">
            <button type="button" data-escala="pedido" class="${s.escala === "pedido" ? "active" : ""}">1. Un pedido (BFS vs. Bellman-Ford)</button>
            <button type="button" data-escala="turno" class="${s.escala === "turno" ? "active" : ""}">2. Turno completo (Varios operarios + Flujo)</button>
          </div>
        </div>
        <div id="sim-escala-body"></div>
      </div>
    `;

    main.querySelectorAll("#sim-escala-seg button").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.escala = btn.dataset.escala;
        navigate("simular");
      });
    });

    const bodyEl = main.querySelector("#sim-escala-body");
    if (s.escala === "pedido") {
      renderCompararInner(bodyEl, data);
    } else {
      renderTurnoInner(bodyEl, data);
    }
  }

  function renderCompararInner(main, data) {
    main.innerHTML = `
      <div class="stack">
        <div class="card" id="cmp-selector"></div>
        <div id="cmp-results"></div>
      </div>
    `;

    mountPointSelector(main.querySelector("#cmp-selector"), data, () => {
      STATE.sim.escala = "pedido";
      navigate("simular");
    });

    const resEl = main.querySelector("#cmp-results");
    if (!STATE.inicio || STATE.destinos.length === 0) {
      resEl.innerHTML = `
        <div class="card row-between">
          <div>
            <strong>Sin destinos seleccionados</strong>
            <div class="card-note">Marca al menos un rack en el mapa o carga un pedido de ejemplo para comparar BFS y Bellman-Ford.</div>
          </div>
          <button type="button" id="cmp-load-sample" class="btn btn-primary">Cargar pedido de ejemplo</button>
        </div>
      `;
      resEl.querySelector("#cmp-load-sample").addEventListener("click", () => {
        STATE.inicio = "F22_C39";
        STATE.destinos = ["F05_C05", "F39_C10", "F11_C29"];
        STATE.sim.escala = "pedido";
        saveSessionState();
        navigate("simular");
      });
      return;
    }

    const blockedSet = new Set(STATE.bloqueados);
    const results = {};
    for (const alg of ["bfs", "bellman_ford"]) {
      const t0 = performance.now();
      const r = KF.rutaPedido(data, STATE.perfil, STATE.inicio, STATE.destinos, alg, true, STATE.regresar, blockedSet);
      const ms = performance.now() - t0;
      const m = KF.medirRuta(r.path, data.edgeMap, STATE.perfil);
      const frames = KF.buildSearchFrames(r.segments, alg, data, 120);
      results[alg] = { r, m, ms, frames, work: frames[frames.length - 1].work };
    }

    const b = results.bfs;
    const f = results.bellman_ford;
    const ahorro = b.m.tiempoS - f.m.tiempoS;
    const pct = b.m.tiempoS > 0 ? (100 * ahorro) / b.m.tiempoS : 0;
    const veces = f.work / Math.max(1, b.work);

    const conclusion =
      b.r.unreachable || f.r.unreachable
        ? `<strong>Atención:</strong> los bloqueos (×) colocados en el mapa impiden alcanzar todos los destinos seleccionados (${b.r.order.length} de ${STATE.destinos.length} alcanzados). Quita o mueve algún bloqueo para completar el pedido.`
        : ahorro > 0.05
          ? `<strong>Bellman-Ford ahorra ${ahorro.toFixed(1)} s</strong> de caminata (${pct.toFixed(1)} %) esquivando pasillos congestionados (${f.m.alta} tramos de congestión alta frente a ${b.m.alta} de BFS), pero revisa <strong>${veces.toFixed(0)}× más aristas</strong> que BFS.`
          : `Ambas rutas cuestan prácticamente lo mismo en este trayecto (el camino mínimo en pasillos no atravesaba congestión crítica), pero Bellman-Ford revisó <strong>${veces.toFixed(0)}× más aristas</strong>.`;

    // Construir línea de tiempo en 2 fases para que AMBOS mapas tengan animación completa:
    // Fase 1 (50 cuadros): Exploración de ondas (escala progresiva donde se ve la onda completa de BFS y la de Bellman-Ford).
    // Fase 2 (45 cuadros): Carrera en tiempo real de caminata (los dos operarios recorren sus rutas según los segundos de cada pasillo).
    const searchPhaseFrames = 50;
    const walkPhaseFrames = 45;
    const totalSyncFrames = searchPhaseFrames + walkPhaseFrames;
    const maxWork = Math.max(b.work, f.work, 1);

    function frameAtWork(frames, targetWork) {
      let chosen = frames[0];
      for (let i = 0; i < frames.length; i++) {
        if (frames[i].work <= targetWork) chosen = frames[i];
        else break;
      }
      return chosen;
    }

    function buildWalkTimeline(path) {
      const cumTimes = [0];
      let acc = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const e = data.edgeMap.get(KF.edgeKey(path[i], path[i + 1]));
        const dt = e ? (STATE.perfil === "valle" ? e.tiempoValle : e.tiempoPunta) : 1.5;
        acc += dt;
        cumTimes.push(acc);
      }
      return { path, cumTimes, totalTime: acc };
    }

    function walkStateAtTime(tl, tSec) {
      if (tl.path.length <= 1) return { walked: tl.path, worker: tl.path[0], done: true };
      let idx = 0;
      while (idx < tl.cumTimes.length - 1 && tl.cumTimes[idx + 1] <= tSec) {
        idx++;
      }
      return {
        walked: tl.path.slice(0, idx + 1),
        worker: tl.path[idx],
        done: tSec >= tl.totalTime - 0.05,
        timeNow: Math.min(tSec, tl.totalTime),
      };
    }

    const tlBfs = buildWalkTimeline(b.r.path);
    const tlBf = buildWalkTimeline(f.r.path);
    const maxWalkTime = Math.max(tlBfs.totalTime, tlBf.totalTime, 1);

    resEl.innerHTML = `
      <div class="stack">
        <div class="canvas-card" style="padding:22px 24px">
          <div class="row-between" style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--border)">
            <div>
              <div class="canvas-title" style="font-size:1.35rem">Sincronizados por trabajo (aristas revisadas)</div>
              <div class="canvas-subtitle" style="margin-bottom:0">
                Ambos mapas avanzan al mismo ritmo de trabajo computacional: BFS termina casi de inmediato mientras Bellman-Ford continúa relajando pasillos.
              </div>
            </div>
            <span class="chip chip-dark" id="cmp-work-chip" style="font-size:13px;padding:5px 12px">0 aristas</span>
          </div>

          <div class="grid-2" style="gap:22px">
            ${["bfs", "bellman_ford"]
        .map((alg) => {
          const d = results[alg];
          const stId = alg === "bfs" ? "cmp-bfs-st" : "cmp-bf-st";
          const cvId = alg === "bfs" ? "cmp-bfs-canvas" : "cmp-bf-canvas";
          return `
              <div class="stack" style="gap:12px">
                <div class="row-between">
                  <div class="row">
                    <h3 style="color:${KF.PALETA.ALGORITMO[alg]}">${KF.NOMBRE[alg]}</h3>
                    <span class="chip">${KF.COMPLEJIDAD[alg].tiempo}</span>
                    <span class="chip">espacio ${KF.COMPLEJIDAD[alg].espacio}</span>
                  </div>
                  <span class="chip" id="${stId}">en curso</span>
                </div>
                <div class="mini-metrics">
                  <div class="mini-metric"><div class="card-label">Caminata</div><div class="card-num">${d.m.tiempoS} s</div></div>
                  <div class="mini-metric"><div class="card-label">Dist. ajustada</div><div class="card-num">${d.m.distAjustada} m</div></div>
                  <div class="mini-metric"><div class="card-label">Dist. física (${d.m.pasillos})</div><div class="card-num">${d.m.distFisica} m</div></div>
                  <div class="mini-metric"><div class="card-label">Cálculo</div><div class="card-num">${d.ms.toFixed(1)} ms</div></div>
                </div>
                <div class="canvas-wrap"><canvas id="${cvId}"></canvas></div>
              </div>`;
        })
        .join("")}
          </div>

          <div id="cmp-controls" style="margin-top:6px"></div>
        </div>

        <div class="card stack" style="gap:16px">
          <div class="grid-3" style="gap:22px">
            <div>
              ${renderBars(
          "Tiempo de caminata (s)",
          [
            { alg: "bfs", val: b.m.tiempoS },
            { alg: "bellman_ford", val: f.m.tiempoS },
          ],
          (v) => `${v.toFixed(1)} s`
        )}
            </div>
            <div>
              ${renderBars(
          "Aristas revisadas",
          [
            { alg: "bfs", val: b.work },
            { alg: "bellman_ford", val: f.work },
          ],
          (v) => KF.formatNum(v)
        )}
            </div>
            <div>
              ${renderBars(
          "Tiempo de cálculo (ms)",
          [
            { alg: "bfs", val: b.ms },
            { alg: "bellman_ford", val: f.ms },
          ],
          (v) => `${v.toFixed(1)} ms`,
          "depende de la PC"
        )}
            </div>
          </div>
          <div class="conclusion-box">${conclusion}</div>
        </div>

        ${renderResourcesCard(
        [
          KF.estimateAlgorithmResources("bfs", data, b.ms, {
            pathLen: b.r.path.length,
            visited: b.r.stats.visited,
          }),
          KF.estimateAlgorithmResources("bellman_ford", data, f.ms, {
            pathLen: f.r.path.length,
          }),
        ],
        data
      )}
      </div>
    `;

    const cBfs = new KF.WarehouseCanvas(resEl.querySelector("#cmp-bfs-canvas"), data, {
      width: 640,
      height: 440,
    });
    const cBf = new KF.WarehouseCanvas(resEl.querySelector("#cmp-bf-canvas"), data, {
      width: 640,
      height: 440,
    });
    const workChip = resEl.querySelector("#cmp-work-chip");
    const bfsSt = resEl.querySelector("#cmp-bfs-st");
    const bfSt = resEl.querySelector("#cmp-bf-st");

    const ctrl = new KF.PlaybackController(
      resEl.querySelector("#cmp-controls"),
      totalSyncFrames,
      (idx) => {
        const bDests = b.r.order && b.r.order.length === STATE.destinos.length ? b.r.order : STATE.destinos;
        const fDests = f.r.order && f.r.order.length === STATE.destinos.length ? f.r.order : STATE.destinos;

        if (idx < searchPhaseFrames) {
          // Fase 1: Exploración de ondas (primeros 24 cuadros muestran toda la onda de BFS paso a paso; luego B-F termina sus rondas)
          const bfsIdx = Math.min(b.frames.length - 1, Math.round((idx / 23) * (b.frames.length - 1)));
          const fb = b.frames[bfsIdx];
          const wNow =
            idx <= 23
              ? Math.round((idx / 23) * b.work)
              : Math.round(b.work + ((idx - 23) / (searchPhaseFrames - 1 - 23)) * Math.max(0, maxWork - b.work));
          const ff = frameAtWork(f.frames, Math.max(wNow, Math.round((idx / (searchPhaseFrames - 1)) * f.work)));

          workChip.textContent = `Fase 1 · Exploración: ${KF.formatNum(Math.max(fb.work, ff.work))} aristas`;
          bfsSt.textContent = idx >= 23 ? `ruta lista ✓ (${KF.formatNum(b.work)} aristas)` : `explorando · ${KF.formatNum(fb.work)} aristas`;
          bfSt.textContent = idx >= searchPhaseFrames - 1 ? `ruta lista ✓ (${KF.formatNum(f.work)} aristas)` : `relajando · ${KF.formatNum(ff.work)} aristas`;

          cBfs.render({
            start: STATE.inicio,
            destinations: bDests,
            blockedList: STATE.bloqueados,
            visited: fb.visited,
            visitedColor: KF.PALETA.ALGORITMO_CLARO.bfs,
            frontier: idx >= 23 ? null : fb.frontier,
            path: fb.path,
            pathColor: KF.PALETA.ALGORITMO.bfs,
          });
          cBf.render({
            start: STATE.inicio,
            destinations: fDests,
            blockedList: STATE.bloqueados,
            visited: ff.visited,
            visitedColor: KF.PALETA.ALGORITMO_CLARO.bellman_ford,
            frontier: idx >= searchPhaseFrames - 1 ? null : ff.frontier,
            path: ff.path,
            pathColor: KF.PALETA.ALGORITMO.bellman_ford,
          });
        } else {
          // Fase 2: Carrera en tiempo real de caminata de ambos operarios sobre las rutas calculadas
          const walkStep = idx - searchPhaseFrames;
          const tSec = (walkStep / Math.max(1, walkPhaseFrames - 1)) * maxWalkTime;
          const wb = walkStateAtTime(tlBfs, tSec);
          const wf = walkStateAtTime(tlBf, tSec);

          workChip.textContent = `Fase 2 · Caminata en vivo: ${tSec.toFixed(1)} s / ${maxWalkTime.toFixed(1)} s`;
          bfsSt.textContent = wb.done ? `llegó en ${tlBfs.totalTime.toFixed(1)} s ✓` : `caminando · ${wb.timeNow.toFixed(1)} s`;
          bfSt.textContent = wf.done ? `¡llegó en ${tlBf.totalTime.toFixed(1)} s! ✓` : `caminando · ${wf.timeNow.toFixed(1)} s`;

          cBfs.render({
            start: STATE.inicio,
            destinations: bDests,
            blockedList: STATE.bloqueados,
            secondaryPath: b.r.path,
            secondaryColor: "rgba(51, 101, 160, 0.32)",
            path: wb.walked,
            pathColor: KF.PALETA.ALGORITMO.bfs,
            workers: [{ node: wb.worker, color: KF.PALETA.ALGORITMO.bfs, radius: 6.4 }],
          });
          cBf.render({
            start: STATE.inicio,
            destinations: fDests,
            blockedList: STATE.bloqueados,
            secondaryPath: f.r.path,
            secondaryColor: "rgba(0, 41, 107, 0.25)",
            path: wf.walked,
            pathColor: KF.PALETA.ALGORITMO.bellman_ford,
            workers: [{ node: wf.worker, color: KF.PALETA.ALGORITMO.bellman_ford, radius: 6.4 }],
          });
        }
      },
      75
    );
    // Reproducir automáticamente al entrar o cambiar puntos para que ambos mapas cobren vida de inmediato
    ctrl.play(1);

    registerCleanup(() => {
      ctrl.destroy();
      cBfs.destroy();
      cBf.destroy();
    });
  }

  /* =======================================================
     Sub-modo Turno completo (Individual o Comparativa A vs B)
     ======================================================= */
  function renderTurnoInner(main, data) {
    const s = STATE.sim;
    s.modo = s.modo || "comparar";
    s.algA = s.algA || "bfs";
    s.algB = s.algB || "bellman_ford";
    s.vistaCmp = s.vistaCmp || "calor";
    const destOpts = KF.ZONAS.filter((z) => z !== s.zOrigen);
    if (!destOpts.includes(s.zDestino)) s.zDestino = destOpts[destOpts.length - 1];

    const modelos = KF.MODELOS_SIM || {
      bfs: "BFS (Menos pasillos)",
      bellman_ford: "Bellman-Ford (Menor tiempo)",
      edmonds_karp: "Edmonds-Karp + B-F (Anti-cuellos)",
    };
    const usaBf =
      (s.modo === "individual" && s.alg !== "bfs") ||
      (s.modo === "comparar" && (s.algA !== "bfs" || s.algB !== "bfs"));
    const sliderMaxOps = Math.max(usaBf ? 30 : 80, s.nOps);
    const sliderMaxProd = Math.max(15, s.maxProd);

    main.innerHTML = `
      <div class="stack">
        <div class="card stack">
          <div class="row-between" style="padding-bottom:12px;border-bottom:1px solid var(--border)">
            <div class="control-group">
              <span class="control-label">Modo de simulación</span>
              <div class="segmented" id="sim-modo">
                <button type="button" data-val="individual" class="${s.modo === "individual" ? "active" : ""}">Un solo modelo</button>
                <button type="button" data-val="comparar" class="${s.modo === "comparar" ? "active" : ""}">Comparar 2 modelos (a elección)</button>
              </div>
            </div>

            ${s.modo === "individual"
        ? `
              <div class="control-group" style="min-width:260px">
                <span class="control-label">Modelo que usan los operarios</span>
                <select id="sim-alg-select" class="select">
                  ${Object.entries(modelos)
          .map(([k, lbl]) => `<option value="${k}" ${s.alg === k ? "selected" : ""}>${lbl}</option>`)
          .join("")}
                </select>
              </div>`
        : `
              <div class="row" style="gap:12px">
                <div class="control-group" style="min-width:230px">
                  <span class="control-label">Modelo A (Izquierda)</span>
                  <select id="sim-alga" class="select">
                    ${Object.entries(modelos)
          .map(([k, lbl]) => `<option value="${k}" ${s.algA === k ? "selected" : ""}>${lbl}</option>`)
          .join("")}
                  </select>
                </div>
                <div class="control-group" style="min-width:230px">
                  <span class="control-label">Modelo B (Derecha)</span>
                  <select id="sim-algb" class="select">
                    ${Object.entries(modelos)
          .filter(([k]) => k !== s.algA)
          .map(([k, lbl]) => `<option value="${k}" ${s.algB === k ? "selected" : ""}>${lbl}</option>`)
          .join("")}
                  </select>
                </div>
              </div>`
      }
          </div>

          <div class="grid-3">
            <div class="control-group">
              <div class="row-between" style="gap:8px">
                <span class="control-label" style="margin:0">1. Cantidad de operarios:</span>
                <input type="number" id="sim-nops-input" class="input" min="1" step="1" value="${s.nOps}" style="width:84px;min-height:30px;padding:2px 8px;font-size:13.5px" title="Escribe cualquier cantidad de operarios (sin límite fijo)" />
              </div>
              <input type="range" id="sim-nops" class="range-slider" min="1" max="${sliderMaxOps}" value="${s.nOps}" />
              <span class="card-note" style="font-size:12.5px">Desliza o escribe cualquier número en la casilla.</span>
            </div>

            <div class="control-group">
              <div class="row-between" style="gap:8px">
                <span class="control-label" style="margin:0">2. Productos por operario:</span>
                <input type="number" id="sim-maxp-input" class="input" min="1" step="1" value="${s.maxProd}" style="width:78px;min-height:30px;padding:2px 8px;font-size:13.5px" title="Escribe cualquier cantidad de productos por operario (sin límite fijo)" />
              </div>
              <input type="range" id="sim-maxp" class="range-slider" min="1" max="${sliderMaxProd}" value="${s.maxProd}" />
              <span class="card-note" style="font-size:12.5px">Racks que visita cada operario (puedes escribir cualquier valor).</span>
            </div>

            <div class="control-group">
              <span class="control-label">3. Nivel de tráfico del día</span>
              <div class="segmented" id="sim-hora">
                <button type="button" data-val="punta" class="${s.hora === "punta" ? "active" : ""}">Hora punta (alto)</button>
                <button type="button" data-val="valle" class="${s.hora === "valle" ? "active" : ""}">Hora valle (moderado)</button>
              </div>
              <span class="card-note" style="font-size:12.5px">Cambia cuánto demoran los pasillos congestionados.</span>
            </div>
          </div>

          <div class="row-between">
            <div class="row" style="flex:1">
              <div class="control-group" style="min-width:210px;flex:1">
                <span class="control-label">4. Medir cuellos de botella (Edmonds-Karp) desde</span>
                <select id="sim-zo" class="select">
                  ${KF.ZONAS.map((z) => `<option value="${z}" ${z === s.zOrigen ? "selected" : ""}>${z}</option>`).join("")}
                </select>
              </div>
              <div class="control-group" style="min-width:210px;flex:1">
                <span class="control-label">hacia la zona</span>
                <select id="sim-zd" class="select">
                  ${destOpts.map((z) => `<option value="${z}" ${z === s.zDestino ? "selected" : ""}>${z}</option>`).join("")}
                </select>
              </div>
              <div class="control-group">
                <span class="control-label">Sorteo de pedidos (#)</span>
                <div class="row" style="gap:6px">
                  <input type="number" id="sim-seed" class="input" min="0" max="9999" value="${s.semilla}" style="width:86px" />
                  <button type="button" id="sim-random-seed" class="btn" title="Generar un nuevo turno aleatorio de pedidos">Otro sorteo</button>
                </div>
              </div>
            </div>
            <div class="control-group">
              <span class="control-label">&nbsp;</span>
              <button type="button" id="sim-run" class="btn btn-primary">Simular turno ahora</button>
            </div>
          </div>
        </div>

        <div id="sim-output"></div>
      </div>
    `;

    main.querySelectorAll("#sim-modo button").forEach((b) => {
      b.addEventListener("click", () => {
        s.modo = b.dataset.val;
        s.result = null;
        s.resultCmp = null;
        navigate("simular");
      });
    });

    const algSel = main.querySelector("#sim-alg-select");
    if (algSel) {
      algSel.addEventListener("change", (ev) => {
        s.alg = ev.target.value;
        s.result = null;
        navigate("simular");
      });
    }

    const algASel = main.querySelector("#sim-alga");
    const algBSel = main.querySelector("#sim-algb");
    if (algASel && algBSel) {
      algASel.addEventListener("change", (ev) => {
        s.algA = ev.target.value;
        if (s.algB === s.algA) {
          s.algB = Object.keys(modelos).find((k) => k !== s.algA) || "bellman_ford";
        }
        s.resultCmp = null;
        navigate("simular");
      });
      algBSel.addEventListener("change", (ev) => {
        s.algB = ev.target.value;
        s.resultCmp = null;
        navigate("simular");
      });
    }

    main.querySelectorAll("#sim-hora button").forEach((b) => {
      b.addEventListener("click", () => {
        s.hora = b.dataset.val;
        main.querySelectorAll("#sim-hora button").forEach((x) => x.classList.toggle("active", x === b));
      });
    });
    const nOpsSlider = main.querySelector("#sim-nops");
    const nOpsInput = main.querySelector("#sim-nops-input");
    nOpsSlider.addEventListener("input", (ev) => {
      s.nOps = Math.max(1, parseInt(ev.target.value, 10) || 1);
      if (nOpsInput) nOpsInput.value = String(s.nOps);
    });
    if (nOpsInput) {
      nOpsInput.addEventListener("input", (ev) => {
        const v = Math.max(1, parseInt(ev.target.value, 10) || 1);
        s.nOps = v;
        if (v > parseInt(nOpsSlider.max, 10)) nOpsSlider.max = String(v);
        nOpsSlider.value = String(v);
      });
    }

    const maxPSlider = main.querySelector("#sim-maxp");
    const maxPInput = main.querySelector("#sim-maxp-input");
    maxPSlider.addEventListener("input", (ev) => {
      s.maxProd = Math.max(1, parseInt(ev.target.value, 10) || 1);
      if (maxPInput) maxPInput.value = String(s.maxProd);
    });
    if (maxPInput) {
      maxPInput.addEventListener("input", (ev) => {
        const v = Math.max(1, parseInt(ev.target.value, 10) || 1);
        s.maxProd = v;
        if (v > parseInt(maxPSlider.max, 10)) maxPSlider.max = String(v);
        maxPSlider.value = String(v);
      });
    }
    main.querySelector("#sim-zo").addEventListener("change", (ev) => {
      s.zOrigen = ev.target.value;
      s.result = null;
      s.resultCmp = null;
      navigate("simular");
    });
    main.querySelector("#sim-zd").addEventListener("change", (ev) => {
      s.zDestino = ev.target.value;
    });
    main.querySelector("#sim-seed").addEventListener("change", (ev) => {
      s.semilla = parseInt(ev.target.value, 10) || 1;
    });
    const rndSeedBtn = main.querySelector("#sim-random-seed");
    if (rndSeedBtn) {
      rndSeedBtn.addEventListener("click", () => {
        s.semilla = Math.floor(1 + Math.random() * 9000);
        main.querySelector("#sim-seed").value = String(s.semilla);
        runAndShow();
      });
    }

    const outEl = main.querySelector("#sim-output");

    function runAndShow() {
      outEl.innerHTML = renderSkeletonBlock(4, false);
      setTimeout(() => {
        if (s.modo === "comparar") {
          if (s.algB === s.algA) {
            s.algB = Object.keys(modelos).find((k) => k !== s.algA) || "bellman_ford";
          }
          const tA0 = performance.now();
          const rA = KF.simularTurno(data, {
            alg: s.algA,
            nOps: s.nOps,
            maxProd: s.maxProd,
            hora: s.hora,
            zonaOrigen: s.zOrigen,
            zonaDestino: s.zDestino,
            semilla: s.semilla,
          });
          rA.elapsedMs = performance.now() - tA0;
          const tB0 = performance.now();
          const rB = KF.simularTurno(data, {
            alg: s.algB,
            nOps: s.nOps,
            maxProd: s.maxProd,
            hora: s.hora,
            zonaOrigen: s.zOrigen,
            zonaDestino: s.zDestino,
            semilla: s.semilla,
          });
          rB.elapsedMs = performance.now() - tB0;
          s.resultCmp = { rA, rB };
          renderSimCompareResult(outEl, data, s, modelos);
        } else {
          const tS0 = performance.now();
          s.result = KF.simularTurno(data, {
            alg: s.alg,
            nOps: s.nOps,
            maxProd: s.maxProd,
            hora: s.hora,
            zonaOrigen: s.zOrigen,
            zonaDestino: s.zDestino,
            semilla: s.semilla,
          });
          s.result.elapsedMs = performance.now() - tS0;
          renderSimResult(outEl, data, s);
        }
      }, 60);
    }

    main.querySelector("#sim-run").addEventListener("click", runAndShow);

    if (s.modo === "comparar" && s.resultCmp) {
      renderSimCompareResult(outEl, data, s, modelos);
    } else if (s.modo === "individual" && s.result) {
      renderSimResult(outEl, data, s);
    } else {
      runAndShow();
    }
  }

  function renderSimCompareResult(outEl, data, s, modelos) {
    const { rA, rB } = s.resultCmp;
    const nameA = modelos[s.algA] || KF.NOMBRE[s.algA];
    const nameB = modelos[s.algB] || KF.NOMBRE[s.algB];
    const colorA = KF.PALETA.ALGORITMO[s.algA] || KF.PALETA.TINTA;
    const colorB = KF.PALETA.ALGORITMO[s.algB] || KF.PALETA.ALGORITMO.bellman_ford;

    const diffTime = rA.avgTimeS - rB.avgTimeS;
    const fasterName = diffTime > 0.1 ? nameB : diffTime < -0.1 ? nameA : "Ambos";
    const betterFlowName =
      rB.flowRes.maxFlow > rA.flowRes.maxFlow
        ? `${nameB} conserva mayor capacidad (${rB.flowRes.maxFlow} vs. ${rA.flowRes.maxFlow} unidades de flujo)`
        : rA.flowRes.maxFlow > rB.flowRes.maxFlow
        ? `${nameA} conserva mayor capacidad (${rA.flowRes.maxFlow} vs. ${rB.flowRes.maxFlow} unidades de flujo)`
        : `ambos mantienen un flujo máximo de ${rA.flowRes.maxFlow} unidades de flujo`;

    const conclusion = `Sobre los mismos <strong>${rA.operators.length} pedidos</strong> (semilla #${s.semilla}): <strong>${fasterName}</strong> logra menor tiempo medio de caminata por operario (<strong>${rA.avgTimeS} s</strong> en ${KF.NOMBRE[s.algA]} vs. <strong>${rB.avgTimeS} s</strong> en ${KF.NOMBRE[s.algB]}), mientras que tras la congestión del turno <strong>${betterFlowName}</strong> entre <em>${s.zOrigen}</em> y <em>${s.zDestino}</em>.`;

    outEl.innerHTML = `
      <div class="stack">
        <div class="grid-4">
          <div class="card kpi-1">
            <div class="card-label">Caminata media / operario</div>
            <div class="card-num">${rA.avgTimeS}s<small>vs ${rB.avgTimeS}s</small></div>
            <div class="card-note">${KF.NOMBRE[s.algA]} vs. ${KF.NOMBRE[s.algB]}</div>
          </div>
          <div class="card kpi-2">
            <div class="card-label">Pasillos usados</div>
            <div class="card-num">${rA.usage.size}<small>vs ${rB.usage.size}</small></div>
            <div class="card-note">dispersión de rutas en el almacén</div>
          </div>
          <div class="card kpi-3">
            <div class="card-label">Pasillo más saturado</div>
            <div class="card-num">${rA.maxUsage}<small>vs ${rB.maxUsage}</small></div>
            <div class="card-note">cruces máximos en un solo pasillo</div>
          </div>
          <div class="card kpi-4">
            <div class="card-label">Flujo máx. (Edmonds-Karp)</div>
            <div class="card-num">${rA.flowRes.maxFlow}<small>vs ${rB.flowRes.maxFlow} u. flujo</small></div>
            <div class="card-note">capacidad base sin turno: ${rA.baseFlow} unidades de flujo</div>
          </div>
        </div>

        <div class="canvas-card" style="padding:22px 24px">
          <div class="row-between" style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--border)">
            <div>
              <div class="canvas-title" style="font-size:1.35rem">Comparación de turno en vivo: ${KF.NOMBRE[s.algA]} vs. ${KF.NOMBRE[s.algB]}</div>
              <div class="canvas-subtitle" style="margin-bottom:0">
                Los mismos ${rA.operators.length} operarios y pedidos ejecutados con dos modelos distintos. Alterna entre el mapa de calor y el corte mínimo resultante.
              </div>
            </div>
            <div class="row">
              <div class="segmented" id="sim-cmp-view">
                <button type="button" data-v="calor" class="${s.vistaCmp === "calor" ? "active" : ""}">Mapa de calor y operarios</button>
                <button type="button" data-v="corte" class="${s.vistaCmp === "corte" ? "active" : ""}">Corte mínimo (Edmonds-Karp)</button>
              </div>
              <span class="chip chip-dark" id="sim-cmp-step" style="font-size:13px;padding:5px 12px">Paso 1</span>
            </div>
          </div>

          <div class="grid-2" style="gap:22px">
            <div class="stack" style="gap:12px">
              <div class="row-between">
                <div class="row">
                  <h3 style="color:${colorA}">Modelo A · ${nameA}</h3>
                </div>
                <span class="chip" id="sim-st-a">en curso</span>
              </div>
              <div class="mini-metrics">
                <div class="mini-metric"><div class="card-label">Caminata med.</div><div class="card-num">${rA.avgTimeS} s</div></div>
                <div class="mini-metric"><div class="card-label">Pasillos</div><div class="card-num">${rA.usage.size}</div></div>
                <div class="mini-metric"><div class="card-label">Cruces máx.</div><div class="card-num">${rA.maxUsage}</div></div>
                <div class="mini-metric"><div class="card-label">Flujo E-K</div><div class="card-num">${rA.flowRes.maxFlow}</div></div>
              </div>
              <div class="canvas-wrap"><canvas id="sim-cmp-ca"></canvas></div>
            </div>

            <div class="stack" style="gap:12px">
              <div class="row-between">
                <div class="row">
                  <h3 style="color:${colorB}">Modelo B · ${nameB}</h3>
                </div>
                <span class="chip" id="sim-st-b">en curso</span>
              </div>
              <div class="mini-metrics">
                <div class="mini-metric"><div class="card-label">Caminata med.</div><div class="card-num">${rB.avgTimeS} s</div></div>
                <div class="mini-metric"><div class="card-label">Pasillos</div><div class="card-num">${rB.usage.size}</div></div>
                <div class="mini-metric"><div class="card-label">Cruces máx.</div><div class="card-num">${rB.maxUsage}</div></div>
                <div class="mini-metric"><div class="card-label">Flujo E-K</div><div class="card-num">${rB.flowRes.maxFlow}</div></div>
              </div>
              <div class="canvas-wrap"><canvas id="sim-cmp-cb"></canvas></div>
            </div>
          </div>

          <div id="sim-cmp-ctrl" style="margin-top:6px"></div>
        </div>

        <div class="card stack" style="gap:14px">
          <div class="conclusion-box">${conclusion}</div>
        </div>

        ${renderResourcesCard(
        [
          Object.assign(
            KF.estimateAlgorithmResources(s.algA, data, rA.elapsedMs || 1, {
              cutLen: rA.flowRes.minCut.length,
              augPaths: rA.ekSteps.length,
            }),
            { label: `Modelo A · ${nameA}` }
          ),
          Object.assign(
            KF.estimateAlgorithmResources(s.algB, data, rB.elapsedMs || 1, {
              cutLen: rB.flowRes.minCut.length,
              augPaths: rB.ekSteps.length,
            }),
            { label: `Modelo B · ${nameB}` }
          ),
        ],
        data
      )}
      </div>
    `;

    const cA = new KF.WarehouseCanvas(outEl.querySelector("#sim-cmp-ca"), data, {
      width: 640,
      height: 440,
      customLevels: s.vistaCmp === "corte" ? rA.dynamicLevels : null,
      strongCongestion: s.vistaCmp === "corte",
    });
    const cB = new KF.WarehouseCanvas(outEl.querySelector("#sim-cmp-cb"), data, {
      width: 640,
      height: 440,
      customLevels: s.vistaCmp === "corte" ? rB.dynamicLevels : null,
      strongCongestion: s.vistaCmp === "corte",
    });

    const stepChip = outEl.querySelector("#sim-cmp-step");
    const stA = outEl.querySelector("#sim-st-a");
    const stB = outEl.querySelector("#sim-st-b");
    const totalSteps = Math.max(2, rA.maxStep, rB.maxStep);
    const globalMaxUsage = Math.max(1, rA.maxUsage, rB.maxUsage);

    function partialTurnState(res, t, col) {
      const partialUsage = new Map();
      const workers = [];
      let active = 0;
      for (const op of res.operators) {
        const lim = Math.min(t, op.path.length - 1);
        if (t < op.path.length - 1) active++;
        workers.push({ node: op.path[lim], color: col, radius: 4.8 });
        for (let i = 0; i < lim; i++) {
          const k = KF.edgeKey(op.path[i], op.path[i + 1]);
          partialUsage.set(k, (partialUsage.get(k) || 0) + 1);
        }
      }
      return { partialUsage, workers, active };
    }

    const ctrl = new KF.PlaybackController(
      outEl.querySelector("#sim-cmp-ctrl"),
      totalSteps,
      (t) => {
        stepChip.textContent = `Paso ${t + 1} / ${totalSteps}`;
        if (s.vistaCmp === "corte") {
          stA.textContent = `corte mínimo: ${rA.flowRes.minCut.length} pasillos (${rA.flowRes.maxFlow} unidades de flujo)`;
          stB.textContent = `corte mínimo: ${rB.flowRes.minCut.length} pasillos (${rB.flowRes.maxFlow} unidades de flujo)`;
          cA.render({ minCut: rA.flowRes.minCut });
          cB.render({ minCut: rB.flowRes.minCut });
          return;
        }
        const pA = partialTurnState(rA, t, colorA);
        const pB = partialTurnState(rB, t, colorB);
        stA.textContent = pA.active === 0 ? `completado ✓ (${pA.partialUsage.size} pasillos)` : `${pA.active} en ruta · ${pA.partialUsage.size} pasillos`;
        stB.textContent = pB.active === 0 ? `completado ✓ (${pB.partialUsage.size} pasillos)` : `${pB.active} en ruta · ${pB.partialUsage.size} pasillos`;
        cA.render({ usageMap: pA.partialUsage, maxUsage: globalMaxUsage, workers: pA.workers });
        cB.render({ usageMap: pB.partialUsage, maxUsage: globalMaxUsage, workers: pB.workers });
      },
      70
    );
    ctrl.play(1);

    outEl.querySelectorAll("#sim-cmp-view button").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.vistaCmp = btn.dataset.v;
        outEl.querySelectorAll("#sim-cmp-view button").forEach((b) => b.classList.toggle("active", b === btn));
        const isCut = s.vistaCmp === "corte";
        cA.updateCustomLevels(isCut ? rA.dynamicLevels : null, isCut);
        cB.updateCustomLevels(isCut ? rB.dynamicLevels : null, isCut);
        ctrl.pause();
        ctrl.goTo(ctrl.index);
      });
    });

    registerCleanup(() => {
      ctrl.destroy();
      cA.destroy();
      cB.destroy();
    });
  }

  function renderSimResult(outEl, data, s) {
    const r = s.result;
    const ekSteps = r.ekSteps || [];

    // Precalcular cuadros acumulativos de Edmonds-Karp para sincronizarlos con el reloj del turno
    const ekFrames = [{ edges: new Map(), aug: [], cut: [], flow: 0, paths: 0 }];
    const accEdges = new Map();
    let accFlow = 0;
    for (let i = 0; i < ekSteps.length; i++) {
      const st = ekSteps[i];
      accFlow += st.delta;
      for (let j = 0; j < st.path.length - 1; j++) {
        const k = KF.edgeKey(st.path[j], st.path[j + 1]);
        accEdges.set(k, (accEdges.get(k) || 0) + st.delta);
      }
      ekFrames.push({
        edges: new Map(accEdges),
        aug: st.path,
        cut: [],
        flow: accFlow,
        paths: i + 1,
      });
    }
    ekFrames.push({
      edges: new Map(accEdges),
      aug: [],
      cut: r.flowRes.minCut,
      flow: r.flowRes.maxFlow,
      paths: ekSteps.length,
    });

    // Conteo de niveles de congestión resultantes tras el turno
    const lvlCounts = { Baja: 0, Media: 0, Alta: 0 };
    for (const lvl of r.dynamicLevels.values()) {
      lvlCounts[lvl] = (lvlCounts[lvl] || 0) + 1;
    }
    const flowDiff = r.baseFlow - r.flowRes.maxFlow;
    const simConclusion =
      flowDiff > 0
        ? `El tráfico simultáneo de <strong>${r.operators.length} operarios</strong> (${KF.NOMBRE[s.alg]}) elevó a <strong>${KF.formatNum(lvlCounts.Alta)} pasillos</strong> en congestión Alta, reduciendo la capacidad máxima entre <em>${s.zOrigen}</em> y <em>${s.zDestino}</em> de <strong>${r.baseFlow}</strong> a <strong>${r.flowRes.maxFlow} unidades de flujo</strong> (−${flowDiff} unidades de flujo) con un corte mínimo de <strong>${r.flowRes.minCut.length} pasillos</strong>.`
        : `Con <strong>${r.operators.length} operarios</strong> (${KF.NOMBRE[s.alg]}), los cruces adicionales se distribuyeron sin reducir el cuello principal entre <em>${s.zOrigen}</em> y <em>${s.zDestino}</em>, manteniendo un flujo máximo de <strong>${r.flowRes.maxFlow} unidades de flujo</strong> (${r.flowRes.minCut.length} pasillos en el corte mínimo).`;

    outEl.innerHTML = `
      <div class="stack">
        <div class="grid-4">
          <div class="card kpi-1">
            <div class="card-label">Operarios en turno</div>
            <div class="card-num">${r.operators.length}</div>
            <div class="card-note">un pedido cada uno (${KF.NOMBRE[s.alg]} · hora ${s.hora})</div>
          </div>
          <div class="card kpi-2">
            <div class="card-label">Pasillos transitados</div>
            <div class="card-num">${KF.formatNum(r.usage.size)}</div>
            <div class="card-note">de ${KF.formatNum(data.aristas.length)} pasillos totales</div>
          </div>
          <div class="card kpi-3">
            <div class="card-label">Pasillo más cruzado</div>
            <div class="card-num">${r.maxUsage}</div>
            <div class="card-note">cruces acumulados en el turno</div>
          </div>
          <div class="card kpi-4">
            <div class="card-label">Flujo máximo resultante</div>
            <div class="card-num">${r.flowRes.maxFlow}<small>u. flujo</small></div>
            <div class="card-note">capacidad base del dataset: ${r.baseFlow} unidades de flujo</div>
          </div>
        </div>

        <div class="canvas-card" style="padding:22px 24px">
          <div class="row-between" style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--border)">
            <div>
              <div class="canvas-title" style="font-size:1.35rem">Cadena operativa en vivo: Tráfico del turno → Flujo y Corte Mínimo</div>
              <div class="canvas-subtitle" style="margin-bottom:0">
                A la izquierda los operarios recorren el almacén formando el mapa de calor; a la derecha Edmonds-Karp empuja caminos de aumento y revela los cuellos de botella.
              </div>
            </div>
            <span class="chip chip-dark" id="sim-step-chip" style="font-size:13px;padding:5px 12px">Paso 1</span>
          </div>

          <div class="grid-2" style="gap:22px">
            <div class="stack" style="gap:12px">
              <div class="row-between">
                <div class="row">
                  <h3 style="color:${KF.PALETA.ALGORITMO[s.alg]}">1. Movimiento y Mapa de Calor</h3>
                  <span class="chip">${KF.NOMBRE[s.alg]}</span>
                </div>
                <span class="chip" id="sim-turn-st">en curso</span>
              </div>
              <div class="mini-metrics">
                <div class="mini-metric"><div class="card-label">Operarios</div><div class="card-num">${r.operators.length}</div></div>
                <div class="mini-metric"><div class="card-label">Pasillos usados</div><div class="card-num">${KF.formatNum(r.usage.size)}</div></div>
                <div class="mini-metric"><div class="card-label">Cruces máx.</div><div class="card-num">${r.maxUsage}</div></div>
                <div class="mini-metric"><div class="card-label">Duración</div><div class="card-num">${r.maxStep} p.</div></div>
              </div>
              <div class="canvas-wrap"><canvas id="sim-turn-canvas"></canvas></div>
              ${renderLegend([
      { dot: true, color: KF.PALETA.TINTA, label: "Operario activo" },
      { color: KF.PALETA.ALGORITMO.bfs, label: "Tráfico bajo" },
      { color: KF.PALETA.CONGESTION.Alta, label: "Tráfico medio" },
      { color: KF.PALETA.ALGORITMO.edmonds_karp, label: "Tráfico alto" },
    ])}
            </div>

            <div class="stack" style="gap:12px">
              <div class="row-between">
                <div class="row">
                  <h3 style="color:${KF.PALETA.ALGORITMO[s.alg]}">2. Edmonds-Karp · Corte Mínimo</h3>
                  <span class="chip">O(V · E²)</span>
                </div>
                <span class="chip" id="sim-flow-st">calculando</span>
              </div>
              <div class="mini-metrics">
                <div class="mini-metric"><div class="card-label">Flujo turno</div><div class="card-num">${r.flowRes.maxFlow}</div></div>
                <div class="mini-metric"><div class="card-label">Flujo base</div><div class="card-num">${r.baseFlow}</div></div>
                <div class="mini-metric"><div class="card-label">Caminos aum.</div><div class="card-num">${ekSteps.length}</div></div>
                <div class="mini-metric"><div class="card-label">Corte mín.</div><div class="card-num">${r.flowRes.minCut.length}</div></div>
              </div>
              <div class="canvas-wrap"><canvas id="sim-flow-canvas"></canvas></div>
              ${renderLegend([
      { color: KF.PALETA.ALGORITMO.edmonds_karp, label: "Corte mínimo (cuellos de botella)" },
      { color: KF.PALETA.FRENTE, label: "Camino de aumento activo" },
      { color: KF.PALETA.CONGESTION.Alta, label: "Congestión alta del turno" },
    ])}
            </div>
          </div>

          <div id="sim-turn-ctrl" style="margin-top:6px"></div>
        </div>

        <div class="card stack" style="gap:14px">
          <div class="row-between">
            <strong>Impacto del turno sobre la congestión y capacidad entre zonas (${s.zOrigen} → ${s.zDestino})</strong>
            <span class="card-note">Pasillos tras el turno: ${KF.formatNum(lvlCounts.Baja)} Baja (cap. 3) · ${KF.formatNum(lvlCounts.Media)} Media (cap. 2) · ${KF.formatNum(lvlCounts.Alta)} Alta (cap. 1)</span>
          </div>
          <div class="conclusion-box">${simConclusion}</div>
        </div>

        ${renderResourcesCard(
        [
          KF.estimateAlgorithmResources(s.alg, data, r.elapsedMs || 1, {
            cutLen: r.flowRes.minCut.length,
            augPaths: ekSteps.length,
          }),
          ...(s.alg !== "edmonds_karp"
            ? [
              KF.estimateAlgorithmResources("edmonds_karp", data, Math.max(1, (r.elapsedMs || 8) * 0.25), {
                cutLen: r.flowRes.minCut.length,
                augPaths: ekSteps.length,
              }),
            ]
            : []),
        ],
        data
      )}
      </div>
    `;

    const cTurn = new KF.WarehouseCanvas(outEl.querySelector("#sim-turn-canvas"), data, {
      width: 640,
      height: 440,
    });
    const cFlow = new KF.WarehouseCanvas(outEl.querySelector("#sim-flow-canvas"), data, {
      width: 640,
      height: 440,
      customLevels: r.dynamicLevels,
      strongCongestion: true,
    });

    const stepChip = outEl.querySelector("#sim-step-chip");
    const turnSt = outEl.querySelector("#sim-turn-st");
    const flowSt = outEl.querySelector("#sim-flow-st");

    const totalSteps = Math.max(2, r.maxStep);
    const ctrl = new KF.PlaybackController(
      outEl.querySelector("#sim-turn-ctrl"),
      totalSteps,
      (t) => {
        const partialUsage = new Map();
        const workers = [];
        let activeCount = 0;
        for (const op of r.operators) {
          const lim = Math.min(t, op.path.length - 1);
          if (t < op.path.length - 1) activeCount++;
          workers.push({ node: op.path[lim], color: KF.PALETA.TINTA, radius: 4.6 });
          for (let i = 0; i < lim; i++) {
            const k = KF.edgeKey(op.path[i], op.path[i + 1]);
            partialUsage.set(k, (partialUsage.get(k) || 0) + 1);
          }
        }

        // Sincronizar cuadro de Edmonds-Karp con el avance del turno
        const ekIdx = Math.min(
          ekFrames.length - 1,
          Math.round((t / Math.max(1, totalSteps - 1)) * (ekFrames.length - 1))
        );
        const ef = ekFrames[ekIdx];

        stepChip.textContent = `Paso ${t + 1} / ${totalSteps}`;
        turnSt.textContent =
          activeCount === 0
            ? `turno completado ✓ (${partialUsage.size} pasillos)`
            : `${activeCount} operarios en ruta · ${partialUsage.size} pasillos`;
        flowSt.textContent =
          ekIdx === ekFrames.length - 1
            ? `corte mínimo: ${ef.cut.length} pasillos (${ef.flow} unidades de flujo) ✓`
            : `flujo: ${ef.flow} unidades de flujo (camino #${ef.paths})`;

        cTurn.render({
          usageMap: partialUsage,
          maxUsage: Math.max(1, r.maxUsage),
          workers,
        });
        cFlow.render({
          flowEdges: ef.edges,
          augmentingPath: ef.aug,
          minCut: ef.cut,
        });
      },
      70
    );
    ctrl.play(1);

    registerCleanup(() => {
      ctrl.destroy();
      cTurn.destroy();
      cFlow.destroy();
    });
  }

  /* =======================================================
     5. RESULTADOS DE EXPERIMENTOS (Interactivo)
     ======================================================= */
  function renderResultados(main, data) {
    STATE.expConfig = STATE.expConfig || { perScenario: 10, seed: 42, selectedRow: 3 };
    const cfg = STATE.expConfig;

    main.innerHTML = `
      ${pageHeader(
      "Resultados",
      "del experimento",
      "Ejecuta baterías de pedidos controladas, compara escenarios de congestión y haz clic en cualquier fila de la tabla para inspeccionar sus rutas en el mapa."
    )}
      <div class="stack">
        <div class="card row-between">
          <div class="row" style="gap:18px">
            <div class="control-group">
              <span class="control-label">1. Cantidad total de pedidos a poner a prueba</span>
              <div class="row" style="gap:10px">
                <div class="segmented" id="exp-size-seg">
                  <button type="button" data-n="5" class="${cfg.perScenario === 5 ? "active" : ""}">30 (rápido)</button>
                  <button type="button" data-n="10" class="${cfg.perScenario === 10 ? "active" : ""}">60 (estándar)</button>
                  <button type="button" data-n="20" class="${cfg.perScenario === 20 ? "active" : ""}">120 (extenso)</button>
                </div>
                <div class="row" style="gap:6px">
                  <input type="number" id="exp-custom-n" class="input" min="1" step="1" value="${cfg.perScenario}" style="width:76px;min-height:36px;padding:4px 8px;font-size:13.5px" title="Escribe cualquier cantidad de pedidos por escenario (total = valor × 6 escenarios)" />
                  <span class="card-note" style="font-size:12.5px">× 6 = <strong id="exp-total-lbl">${KF.formatNum(cfg.perScenario * 6)}</strong> pedidos</span>
                </div>
              </div>
            </div>

            <div class="control-group">
              <span class="control-label">2. Sorteo de pedidos (# semilla)</span>
              <div class="row" style="gap:6px">
                <input type="number" id="exp-seed-input" class="input" min="1" max="9999" value="${cfg.seed}" style="width:88px" />
                <button type="button" id="exp-random-btn" class="btn" title="Generar otra muestra aleatoria de pedidos">Otro sorteo al azar</button>
              </div>
            </div>
          </div>

          <div class="control-group">
            <span class="control-label">&nbsp;</span>
            <button type="button" id="exp-run-btn" class="btn btn-primary">Volver a calcular</button>
          </div>
        </div>
        <div id="exp-progress-wrap" hidden>
          <div class="progress-bar"><div class="progress-fill" id="exp-progress-fill"></div></div>
        </div>
        <div id="exp-body"></div>
      </div>
    `;

    const bodyEl = main.querySelector("#exp-body");
    const progWrap = main.querySelector("#exp-progress-wrap");
    const progFill = main.querySelector("#exp-progress-fill");
    const runBtn = main.querySelector("#exp-run-btn");
    const seedInput = main.querySelector("#exp-seed-input");

    const customNInput = main.querySelector("#exp-custom-n");
    const totalLbl = main.querySelector("#exp-total-lbl");

    main.querySelectorAll("#exp-size-seg button").forEach((btn) => {
      btn.addEventListener("click", () => {
        cfg.perScenario = parseInt(btn.dataset.n, 10);
        if (customNInput) customNInput.value = String(cfg.perScenario);
        if (totalLbl) totalLbl.textContent = KF.formatNum(cfg.perScenario * 6);
        main.querySelectorAll("#exp-size-seg button").forEach((b) => b.classList.toggle("active", b === btn));
        runBtn.textContent = `Ejecutar (${KF.formatNum(cfg.perScenario * 6)} pedidos)`;
        runExperiments(cfg.perScenario, cfg.seed);
      });
    });

    if (customNInput) {
      customNInput.addEventListener("input", () => {
        const v = Math.max(1, parseInt(customNInput.value, 10) || 1);
        cfg.perScenario = v;
        if (totalLbl) totalLbl.textContent = KF.formatNum(v * 6);
        main.querySelectorAll("#exp-size-seg button").forEach((b) => b.classList.toggle("active", parseInt(b.dataset.n, 10) === v));
        runBtn.textContent = `Ejecutar (${KF.formatNum(v * 6)} pedidos)`;
      });
    }

    runBtn.addEventListener("click", () => {
      runExperiments(cfg.perScenario, cfg.seed);
    });

    seedInput.addEventListener("change", () => {
      cfg.seed = Math.max(1, parseInt(seedInput.value, 10) || 42);
    });

    main.querySelector("#exp-random-btn").addEventListener("click", () => {
      cfg.seed = Math.floor(1 + Math.random() * 9000);
      seedInput.value = String(cfg.seed);
      runExperiments(cfg.perScenario, cfg.seed);
    });

    async function runExperiments(perScenario = cfg.perScenario, seed = cfg.seed) {
      runBtn.disabled = true;
      progWrap.hidden = false;
      progFill.style.width = "5%";
      bodyEl.innerHTML = renderSkeletonBlock(3, true);

      const scenarios = [
        { hora: "valle", prod: 1 },
        { hora: "valle", prod: 5 },
        { hora: "valle", prod: 10 },
        { hora: "punta", prod: 1 },
        { hora: "punta", prod: 5 },
        { hora: "punta", prod: 10 },
      ];

      const rng = KF.mulberry32(seed);
      const muelles = data.estacionesDespacho && data.estacionesDespacho.length ? data.estacionesDespacho : data.estaciones && data.estaciones.length ? data.estaciones : data.ids;
      const racksPool = data.racksPicking && data.racksPicking.length ? data.racksPicking : data.racks && data.racks.length ? data.racks : data.ids;
      const rows = [];

      for (let sIdx = 0; sIdx < scenarios.length; sIdx++) {
        const sc = scenarios[sIdx];
        let sumPasBfs = 0,
          sumPasBf = 0,
          sumDistAdjBfs = 0,
          sumDistAdjBf = 0,
          sumTBfs = 0,
          sumTBf = 0,
          sumVisBfs = 0,
          sumRelBf = 0,
          sumMsBfs = 0,
          sumMsBf = 0;
        let bestSample = null;

        for (let k = 0; k < perScenario; k++) {
          const start = muelles[Math.floor(rng() * muelles.length)];
          const maxAvail = Math.max(1, racksPool.length - (racksPool.includes(start) ? 1 : 0));
          const targetProd = Math.min(sc.prod, maxAvail);
          const picks = [];
          const seen = new Set([start]);
          let guard = 0;
          while (picks.length < targetProd && guard < racksPool.length * 4 + 20) {
            guard++;
            const cand = racksPool[Math.floor(rng() * racksPool.length)];
            if (!seen.has(cand)) {
              seen.add(cand);
              picks.push(cand);
            }
          }

          const t0 = performance.now();
          const rb = KF.rutaPedido(data, sc.hora, start, picks, "bfs", false, true);
          sumMsBfs += performance.now() - t0;
          const mb = KF.medirRuta(rb.path, data.edgeMap, sc.hora);
          sumPasBfs += mb.pasillos;
          sumDistAdjBfs += mb.distAjustada;
          sumTBfs += mb.tiempoS;
          sumVisBfs += rb.stats.visited;

          const t1 = performance.now();
          const rf = KF.rutaPedido(data, sc.hora, start, picks, "bellman_ford", false, true);
          sumMsBf += performance.now() - t1;
          const mf = KF.medirRuta(rf.path, data.edgeMap, sc.hora);
          sumPasBf += mf.pasillos;
          sumDistAdjBf += mf.distAjustada;
          sumTBf += mf.tiempoS;
          sumRelBf += rf.stats.relaxations;

          const diff = mb.tiempoS - mf.tiempoS;
          if (!bestSample || diff > bestSample.diff) {
            bestSample = {
              start,
              picks: picks.slice(),
              bfsPath: rb.path,
              bfPath: rf.path,
              bfOrder: rf.order,
              mb,
              mf,
              diff,
            };
          }
        }

        const avgTBfs = sumTBfs / perScenario;
        const avgTBf = sumTBf / perScenario;
        rows.push({
          idx: sIdx,
          hora: sc.hora,
          prod: sc.prod,
          pasBfs: sumPasBfs / perScenario,
          pasBf: sumPasBf / perScenario,
          distAdjBfs: sumDistAdjBfs / perScenario,
          distAdjBf: sumDistAdjBf / perScenario,
          tBfs: avgTBfs,
          tBf: avgTBf,
          ahorro: ((avgTBfs - avgTBf) / avgTBfs) * 100,
          visBfs: sumVisBfs / perScenario,
          relBf: sumRelBf / perScenario,
          msBfs: sumMsBfs / perScenario,
          msBf: sumMsBf / perScenario,
          sample: bestSample,
        });

        progFill.style.width = `${Math.round(((sIdx + 1) / (scenarios.length + 1)) * 100)}%`;
        await new Promise((res) => setTimeout(res, 15));
      }

      const tEk = performance.now();
      const ekRes = KF.edmondsKarpBetweenZones(
        data.buildCapacities(null),
        data.nodos,
        "Recepción y Almacenamiento",
        "Empaque y Despacho"
      );
      const ekMs = performance.now() - tEk;

      const cutFreq = { Alta: 0, Media: 0, Baja: 0 };
      for (const c of ekRes.minCut) {
        const e = data.edgeMap.get(KF.edgeKey(c.u, c.v));
        if (e) cutFreq[e.frec] = (cutFreq[e.frec] || 0) + 1;
      }

      STATE.expCache = { rows, ekRes, ekMs, cutFreq, perScenario, seed };
      progFill.style.width = "100%";
      setTimeout(() => {
        progWrap.hidden = true;
        runBtn.disabled = false;
      }, 250);
      drawExpResults(bodyEl, data, STATE.expCache);
    }

    runBtn.addEventListener("click", () => runExperiments(cfg.perScenario, cfg.seed));

    if (STATE.expCache && STATE.expCache.perScenario === cfg.perScenario && STATE.expCache.seed === cfg.seed) {
      drawExpResults(bodyEl, data, STATE.expCache);
    } else {
      runExperiments(cfg.perScenario, cfg.seed);
    }
  }

  function drawExpResults(bodyEl, data, exp) {
    const cfg = (STATE.expConfig = STATE.expConfig || { perScenario: 10, seed: 42, selectedRow: 3 });
    const avgPuntaSave =
      exp.rows
        .filter((r) => r.hora === "punta")
        .reduce((a, r) => a + r.ahorro, 0) / 3;
    const avgValleSave =
      exp.rows
        .filter((r) => r.hora === "valle")
        .reduce((a, r) => a + r.ahorro, 0) / 3;

    bodyEl.innerHTML = `
      <div class="stack">
        <div class="grid-3">
          <div class="card kpi-1">
            <div class="card-label">Ahorro medio en hora punta</div>
            <div class="card-num">${avgPuntaSave.toFixed(1)}<small>%</small></div>
            <div class="card-note">menos tiempo de caminata con Bellman-Ford (${exp.perScenario * 6} pedidos · semilla #${exp.seed})</div>
          </div>
          <div class="card kpi-3">
            <div class="card-label">Flujo máximo (Recepción → Despacho)</div>
            <div class="card-num">${exp.ekRes.maxFlow}<small>u. flujo</small></div>
            <div class="card-note">${exp.ekRes.augmentingPaths} caminos de aumento (${exp.ekMs.toFixed(1)} ms)</div>
          </div>
          <div class="card kpi-4">
            <div class="card-label">Corte mínimo (cuellos de botella)</div>
            <div class="card-num">${exp.ekRes.minCut.length}<small>pasillos</small></div>
            <div class="card-note">Alta: ${exp.cutFreq.Alta} · Media: ${exp.cutFreq.Media} · Baja: ${exp.cutFreq.Baja}</div>
          </div>
        </div>

        <div class="row-between" style="margin-top:6px">
          <div>
            <h3>Rutas de picking: BFS vs. Bellman-Ford (promedios por pedido)</h3>
            <span class="card-note">Haz clic en cualquier fila para visualizar y comparar un pedido real de ese escenario en el mapa inferior.</span>
          </div>
          <button type="button" id="exp-csv-btn" class="btn">Exportar CSV</button>
        </div>
        <div class="table-wrap">
          <table class="data-table" id="exp-table">
            <thead>
              <tr>
                <th>Escenario</th>
                <th class="num">Productos</th>
                <th class="num">Pasillos BFS</th>
                <th class="num">Pasillos B-F</th>
                <th class="num">Dist. Aj. BFS (m)</th>
                <th class="num">Dist. Aj. B-F (m)</th>
                <th class="num">Tiempo BFS (s)</th>
                <th class="num">Tiempo B-F (s)</th>
                <th class="num">Ahorro B-F</th>
                <th class="num">Visitados BFS</th>
                <th class="num">Relajaciones B-F</th>
                <th class="num">ms BFS</th>
                <th class="num">ms B-F</th>
              </tr>
            </thead>
            <tbody>
              ${exp.rows
        .map(
          (r) => `
                <tr class="exp-row ${r.idx === cfg.selectedRow ? "active" : ""}" data-row="${r.idx}" title="Clic para inspeccionar un pedido de este escenario">
                  <td>${r.hora === "punta" ? "Dataset (punta)" : "Sensibilidad (valle)"}</td>
                  <td class="num">${r.prod}</td>
                  <td class="num">${r.pasBfs.toFixed(1)}</td>
                  <td class="num">${r.pasBf.toFixed(1)}</td>
                  <td class="num">${r.distAdjBfs.toFixed(1)}</td>
                  <td class="num">${r.distAdjBf.toFixed(1)}</td>
                  <td class="num">${r.tBfs.toFixed(1)}</td>
                  <td class="num">${r.tBf.toFixed(1)}</td>
                  <td class="num"><span class="badge-ok">${r.ahorro.toFixed(1)} %</span></td>
                  <td class="num">${KF.formatNum(r.visBfs)}</td>
                  <td class="num">${KF.formatNum(r.relBf)}</td>
                  <td class="num">${r.msBfs.toFixed(2)}</td>
                  <td class="num">${r.msBf.toFixed(1)}</td>
                </tr>`
        )
        .join("")}
            </tbody>
          </table>
        </div>

        <div class="conclusion-box">
          <strong>Interpretación de resultados (TB2):</strong> en el escenario base del dataset (<em>hora punta</em>),
          <strong>Bellman-Ford</strong> reduce el tiempo de caminata en <strong>${avgPuntaSave.toFixed(1)} %</strong> en promedio
          (y <strong>${avgValleSave.toFixed(1)} %</strong> en <em>hora valle</em>) recorriendo casi la misma cantidad de pasillos que BFS,
          ya que desvía al operario hacia pasillos de congestión Baja/Media. A cambio, BFS se ejecuta en ~1 ms porque detiene la búsqueda al tocar el primer rack, mientras Bellman-Ford relaja globalmente la red.
        </div>

        ${renderResourcesCard(
        [
          KF.estimateAlgorithmResources(
            "bfs",
            data,
            exp.rows.reduce((a, r) => a + r.msBfs, 0) / Math.max(1, exp.rows.length),
            { visited: exp.rows.reduce((a, r) => a + r.visBfs, 0) / Math.max(1, exp.rows.length) }
          ),
          KF.estimateAlgorithmResources(
            "bellman_ford",
            data,
            exp.rows.reduce((a, r) => a + r.msBf, 0) / Math.max(1, exp.rows.length),
            {}
          ),
          KF.estimateAlgorithmResources("edmonds_karp", data, exp.ekMs, {
            cutLen: exp.ekRes.minCut.length,
            augPaths: exp.ekRes.augmentingPaths,
          }),
        ],
        data
      )}

        <div class="grid-2">
          <div class="canvas-card">
            <div class="row-between" style="margin-bottom:6px">
              <div>
                <div class="canvas-title" id="exp-sample-title">Inspector del escenario seleccionado</div>
                <div class="canvas-subtitle" id="exp-sample-sub"></div>
              </div>
              <button type="button" id="exp-open-cmp" class="btn btn-sm">Abrir en Simular →</button>
            </div>
            <div class="canvas-wrap"><canvas id="res-sample-canvas"></canvas></div>
            ${renderLegend([
          { color: KF.PALETA.ALGORITMO.bellman_ford, label: "Ruta Bellman-Ford (óptima en tiempo)" },
          { color: KF.PALETA.ALGORITMO.bfs, label: "Ruta BFS (punteada, menos pasillos)" },
          { dot: true, color: KF.PALETA.TINTA, label: "Estación de despacho" },
          { dot: true, color: "#FFFFFF", border: KF.PALETA.TINTA, label: "Racks del pedido (1..k)" },
        ])}
          </div>

          <div class="canvas-card">
            <div class="canvas-title">Corte mínimo (Edmonds-Karp) · Recepción → Despacho</div>
            <div class="canvas-subtitle">Los ${exp.ekRes.minCut.length} pasillos resaltados en rojo carmesí saturan la capacidad máxima de ${exp.ekRes.maxFlow} unidades de flujo.</div>
            <div class="canvas-wrap"><canvas id="res-cut-canvas"></canvas></div>
            ${renderLegend([
          { color: KF.PALETA.ALGORITMO.edmonds_karp, label: "Corte mínimo (45 pasillos cuello de botella)" },
          { color: KF.PALETA.CONGESTION.Alta, label: "Congestión alta" },
          { color: KF.PALETA.CONGESTION.Media, label: "Congestión media" },
        ])}
          </div>
        </div>
      </div>
    `;

    const cSample = new KF.WarehouseCanvas(bodyEl.querySelector("#res-sample-canvas"), data, {
      width: 620,
      height: 410,
    });
    const cCut = new KF.WarehouseCanvas(bodyEl.querySelector("#res-cut-canvas"), data, {
      width: 620,
      height: 410,
      strongCongestion: true,
    });
    cCut.render({ minCut: exp.ekRes.minCut });
    registerCleanup(() => {
      cSample.destroy();
      cCut.destroy();
    });

    const sampleTitle = bodyEl.querySelector("#exp-sample-title");
    const sampleSub = bodyEl.querySelector("#exp-sample-sub");
    const openCmpBtn = bodyEl.querySelector("#exp-open-cmp");

    function selectScenarioRow(idx) {
      cfg.selectedRow = idx;
      const row = exp.rows[idx] || exp.rows[0];
      bodyEl.querySelectorAll("#exp-table tbody tr.exp-row").forEach((tr) => {
        tr.classList.toggle("active", parseInt(tr.dataset.row, 10) === row.idx);
      });
      const smp = row.sample;
      const escLabel = row.hora === "punta" ? "Dataset (punta)" : "Sensibilidad (valle)";
      sampleTitle.textContent = `Pedido del escenario: ${escLabel} · ${row.prod} ${row.prod === 1 ? "producto" : "productos"}`;
      sampleSub.innerHTML = `Salida y retorno en <strong>${smp.start}</strong> · BFS: <strong>${smp.mb.tiempoS} s</strong> vs. Bellman-Ford: <strong>${smp.mf.tiempoS} s</strong> (ahorra <strong>${smp.diff.toFixed(1)} s</strong>).`;
      cSample.render({
        start: smp.start,
        destinations: smp.bfOrder && smp.bfOrder.length ? smp.bfOrder : smp.picks,
        secondaryPath: smp.bfsPath,
        secondaryColor: KF.PALETA.ALGORITMO.bfs,
        path: smp.bfPath,
        pathColor: KF.PALETA.ALGORITMO.bellman_ford,
      });
    }

    bodyEl.querySelectorAll("#exp-table tbody tr.exp-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        selectScenarioRow(parseInt(tr.dataset.row, 10));
      });
    });

    openCmpBtn.addEventListener("click", () => {
      const row = exp.rows[cfg.selectedRow] || exp.rows[0];
      const smp = row.sample;
      STATE.inicio = smp.start;
      STATE.destinos = smp.picks.slice();
      STATE.perfil = row.hora;
      STATE.regresar = true;
      STATE.bloqueados = [];
      saveSessionState();
      navigate("comparar");
    });

    selectScenarioRow(cfg.selectedRow);

    bodyEl.querySelector("#exp-csv-btn").addEventListener("click", () => {
      const headers = [
        "Escenario", "Productos", "Pasillos_BFS", "Pasillos_BF",
        "Distancia_Ajustada_BFS_m", "Distancia_Ajustada_BF_m",
        "Tiempo_BFS_s", "Tiempo_BF_s", "Ahorro_BF_pct",
        "Visitados_BFS", "Relajaciones_BF", "ms_BFS", "ms_BF",
      ];
      const csvLines = [headers.join(",")].concat(
        exp.rows.map((r) => [
          r.hora, r.prod, r.pasBfs.toFixed(2), r.pasBf.toFixed(2),
          r.distAdjBfs.toFixed(2), r.distAdjBf.toFixed(2),
          r.tBfs.toFixed(2), r.tBf.toFixed(2), r.ahorro.toFixed(2),
          Math.round(r.visBfs), Math.round(r.relBf), r.msBfs.toFixed(3), r.msBf.toFixed(2),
        ].join(","))
      );
      const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kivaflow_resultados_tb2.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  /* =======================================================
     6. VERIFICACIÓN EN VIVO
     ======================================================= */
  function renderVerificar(main, data) {
    main.innerHTML = `
      ${pageHeader(
      "Resultados de",
      "la verificación",
      "Comprobación automática de integridad del grafo y corrección de BFS, Bellman-Ford y Edmonds-Karp mediante certificados matemáticos de optimalidad y el teorema flujo máximo–corte mínimo."
    )}
      <div class="stack">
        <div class="card row-between">
          <div>
            <strong>Comprobación automática de calidad (más de 90 pruebas en vivo)</strong>
            <div class="card-note">Verifica con un clic que el mapa del almacén (incluyendo tus cambios en <code>data/</code>) esté bien conectado y que los 3 algoritmos entreguen resultados matemáticos exactos.</div>
          </div>
          <button type="button" id="verif-run" class="btn btn-primary">Volver a verificar ahora</button>
        </div>
        <div id="verif-prog" hidden><div class="progress-bar"><div class="progress-fill" id="verif-fill"></div></div></div>
        <div id="verif-body"></div>
      </div>
    `;

    const bodyEl = main.querySelector("#verif-body");
    const prog = main.querySelector("#verif-prog");
    const fill = main.querySelector("#verif-fill");
    const btn = main.querySelector("#verif-run");

    async function runVerification() {
      btn.disabled = true;
      prog.hidden = false;
      fill.style.width = "10%";
      bodyEl.innerHTML = renderSkeletonBlock(4, true);
      const t0 = performance.now();

      // 1. Integridad del grafo
      const bfsConn = KF.bfs(data.graphs.punta.adj, data.ids[0], "__NONE__");
      const conexo = bfsConn.visited === data.ids.length;
      const sinAislados = data.ids.every((id) => data.graphs.punta.adj[id].length > 0);
      const pesosPos = data.aristas.every((e) => e.dist > 0 && e.tiempoPunta > 0 && e.tiempoValle > 0);
      fill.style.width = "25%";
      await new Promise((r) => setTimeout(r, 15));

      // 2. BFS (60 consultas con semilla reproducible)
      const rng = KF.mulberry32(42);
      let bfsOk = 0;
      const bfsN = 60;
      for (let i = 0; i < bfsN; i++) {
        const s = data.ids[Math.floor(rng() * data.ids.length)];
        const t = data.ids[Math.floor(rng() * data.ids.length)];
        const r = KF.bfs(data.graphs.punta.adj, s, t);
        if (r.path.length === 0) {
          const connS = KF.bfs(data.graphs.punta.adj, s, "__NONE__");
          if (connS.visited < data.ids.length) bfsOk++;
          continue;
        }
        const manhattan =
          Math.abs(data.nodos[s].fila - data.nodos[t].fila) +
          Math.abs(data.nodos[s].col - data.nodos[t].col);
        let legal =
          r.path.length >= 1 &&
          r.path[0] === s &&
          r.path[r.path.length - 1] === t &&
          (data.isEdited ? true : r.path.length - 1 === manhattan);
        for (let j = 0; legal && j < r.path.length - 1; j++) {
          if (!data.edgeMap.has(KF.edgeKey(r.path[j], r.path[j + 1]))) legal = false;
        }
        if (legal) bfsOk++;
      }
      fill.style.width = "55%";
      await new Promise((r) => setTimeout(r, 15));

      // 3. Bellman-Ford con Certificado de Optimalidad (24 consultas) + detección de ciclos negativos
      let bfOk = 0;
      let bfMaxErr = 0;
      let ciclosNeg = 0;
      const bfN = 24;
      for (let i = 0; i < bfN; i++) {
        const prof = i % 2 === 0 ? "punta" : "valle";
        const s = data.ids[Math.floor(rng() * data.ids.length)];
        const t = data.ids[Math.floor(rng() * data.ids.length)];
        try {
          const resBf = KF.bellmanFord(data.ids, data.graphs[prof].directed, s);
          const cert = KF.certificarBellmanFord(
            resBf.dist,
            resBf.parent,
            data.graphs[prof].directed,
            data.edgeMap,
            s,
            t,
            prof
          );
          if (cert.maxError > bfMaxErr) bfMaxErr = cert.maxError;
          if (cert.ok) bfOk++;
        } catch (_) {
          ciclosNeg++;
        }
      }
      fill.style.width = "85%";
      await new Promise((r) => setTimeout(r, 15));

      // 4. Edmonds-Karp en los 6 pares ordenados de zonas (Max-Flow === Min-Cut)
      const caps = data.buildCapacities(null);
      let ekOk = 0;
      const ekPairs = [];
      for (const z1 of KF.ZONAS) {
        for (const z2 of KF.ZONAS) {
          if (z1 === z2) continue;
          const r = KF.edmondsKarpBetweenZones(caps, data.nodos, z1, z2);
          const cutCap = r.minCut.reduce((a, c) => a + c.cap, 0);
          const ok = cutCap === r.maxFlow && r.maxFlow > 0;
          if (ok) ekOk++;
          ekPairs.push({ z1, z2, maxFlow: r.maxFlow, cutCap, cutEdges: r.minCut.length, ok });
        }
      }

      const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
      STATE.verifCache = {
        conexo,
        sinAislados,
        pesosPos,
        bfsOk,
        bfsN,
        bfOk,
        bfN,
        bfMaxErr,
        ciclosNeg,
        ekOk,
        ekN: 6,
        ekPairs,
        elapsed,
      };
      fill.style.width = "100%";
      setTimeout(() => {
        prog.hidden = true;
        btn.disabled = false;
      }, 200);
      drawVerification(bodyEl, STATE.verifCache);
    }

    btn.addEventListener("click", runVerification);
    if (STATE.verifCache) drawVerification(bodyEl, STATE.verifCache);
    else runVerification();
  }

  function drawVerification(bodyEl, v) {
    bodyEl.innerHTML = `
      <div class="stack">
        <div class="grid-4">
          <div class="card kpi-1">
            <div class="card-label">BFS</div>
            <div class="card-num">${v.bfsOk}<small>/ ${v.bfsN}</small></div>
            <div class="card-note">longitud exacta (= distancia Manhattan en cuadrícula) y ruta legal</div>
          </div>
          <div class="card kpi-2">
            <div class="card-label">Bellman-Ford</div>
            <div class="card-num">${v.bfOk}<small>/ ${v.bfN}</small></div>
            <div class="card-note">certificado dist[v] ≤ dist[u]+w · error máx. ${v.bfMaxErr.toExponential(1)} · ${v.ciclosNeg} ciclos neg.</div>
          </div>
          <div class="card kpi-3">
            <div class="card-label">Edmonds-Karp</div>
            <div class="card-num">${v.ekOk}<small>/ ${v.ekN}</small></div>
            <div class="card-note">teorema flujo máximo = capacidad del corte mínimo en los 6 pares de zonas</div>
          </div>
          <div class="card kpi-4">
            <div class="card-label">Integridad del grafo</div>
            <div class="card-num">${v.conexo && v.sinAislados && v.pesosPos && v.ciclosNeg === 0 ? "100 %" : "Error"}</div>
            <div class="card-note">conexo, 0 aislados, pesos positivos, 0 ciclos negativos · ${v.elapsed} s</div>
          </div>
        </div>

        <div class="conclusion-box">
          <strong>Nota metodológica (TB2 — Certificado de optimalidad):</strong> conforme a los lineamientos del curso, los tres algoritmos implementados son
          <strong>BFS</strong>, <strong>Bellman-Ford</strong> y <strong>Edmonds-Karp</strong>. Para verificar la optimalidad de Bellman-Ford sin emplear ningún otro algoritmo de caminos mínimos,
          se comprueba directamente el <em>certificado de optimalidad</em> en cada consulta: (1) factibilidad dual <code>dist[v] ≤ dist[u] + w(u,v)</code> en las 7 030 aristas dirigidas del almacén y
          (2) factibilidad primal donde la suma exacta de los pesos del camino reconstruido coincide con <code>dist[destino]</code>.
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Par de zonas (Edmonds-Karp)</th>
                <th class="num">Flujo máximo</th>
                <th class="num">Capacidad corte mínimo</th>
                <th class="num">Pasillos en el corte</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${v.ekPairs
        .map(
          (p) => `
                <tr>
                  <td>${p.z1} → ${p.z2}</td>
                  <td class="num">${p.maxFlow} unidades de flujo</td>
                  <td class="num">${p.cutCap} unidades de flujo</td>
                  <td class="num">${p.cutEdges}</td>
                  <td><span class="${p.ok ? "badge-ok" : "badge-warn"}">${p.ok ? "Verificado ✓" : "Revisar"}</span></td>
                </tr>`
        )
        .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =======================================================
     7. ACERCA (Información académica del Informe TB1)
     ======================================================= */
  function renderAcerca(main, data) {
    const algs = [
      {
        id: "bfs",
        tag: "No considera pesos",
        tec: "Recorridos y búsquedas en grafos",
        ref: "Cormen et al. (2022); Russell y Norvig (2021)",
        desc: "Línea base: calcula la ruta con el menor número de pasillos desde el operario hasta el producto.",
      },
      {
        id: "bellman_ford",
        tag: "Óptimo con pesos",
        tec: "Caminos mínimos (Bellman-Ford)",
        ref: "Bellman (1958); Cormen et al. (2022)",
        desc: "Calcula la ruta de menor tiempo considerando distancias físicas y penalizaciones por congestión.",
      },
      {
        id: "edmonds_karp",
        tag: "Óptimo en redes",
        tec: "Flujo máximo (Ford-Fulkerson / Edmonds-Karp)",
        ref: "Edmonds y Karp (1972); Ahuja et al. (1993)",
        desc: "Determina la capacidad máxima simultánea entre zonas e identifica los pasillos cuello de botella.",
      },
    ];

    main.innerHTML = `
      ${pageHeader(
      "Un laboratorio para",
      "ver pensar a los algoritmos",
      "Universidad Peruana de Ciencias Aplicadas (UPC) · Ciencias de la Computación · 1ACC0184 Complejidad Algorítmica · Sección 4834."
    )}

      <div class="stack">
        <div class="grid-3">
          ${algs
        .map(
          (a) => `
            <div class="card" style="border-top:4px solid ${KF.PALETA.ALGORITMO[a.id]}">
              <h3>${KF.NOMBRE[a.id]}</h3>
              <span class="chip chip-sans" style="margin-top:6px">${a.tag}</span>
              <p class="card-note" style="margin:10px 0 12px">${a.desc}</p>
              <div class="card-label">Técnica del curso</div>
              <div style="margin-bottom:8px">${a.tec}</div>
              <div class="card-label">Complejidad</div>
              <div style="font-family:var(--mono);font-size:13px;margin-bottom:8px">${KF.COMPLEJIDAD[a.id].tiempo} tiempo · ${KF.COMPLEJIDAD[a.id].espacio} espacio</div>
              <div class="card-label">Referencia</div>
              <div class="card-note">${a.ref}</div>
            </div>`
        )
        .join("")}
        </div>

        <div class="grid-2">
          <div class="card">
            <h3>Dataset y reglas del modelo</h3>
            <p style="margin:8px 0">
              Almacén sintético inspirado en los sistemas robóticos Kiva de Amazon (Wurman, D'Andrea y Mountz, 2008),
              modelado como una cuadrícula de <strong>45 filas × 40 columnas</strong> (<strong>1 800 nodos</strong> y
              <strong>3 515 aristas</strong>), dividida en tres zonas funcionales:
            </p>
            <ul style="margin:8px 0 12px;padding-left:20px;color:var(--muted)">
              <li><strong>Recepción y Almacenamiento</strong>: 585 nodos (columnas 0–12)</li>
              <li><strong>Picking</strong>: 630 nodos (columnas 13–26)</li>
              <li><strong>Empaque y Despacho</strong>: 585 nodos (columnas 27–39)</li>
            </ul>
            <p class="card-note" style="margin:0">
              Pasillos horizontales: <strong>1.5 m</strong> (<code>PHxx</code>); verticales: <strong>2.5 m</strong> (<code>PVxx</code>).
              Velocidad promedio: <strong>1.1 m/s</strong>. Penalizaciones de congestión en hora punta: Baja ×1.0, Media ×1.5, Alta ×2.0
              (${data.freqCounts.Baja} Baja · ${data.freqCounts.Media} Media · ${data.freqCounts.Alta} Alta).
              Capacidades para flujo máximo: 3, 2 y 1 unidades de flujo respectivamente.
            </p>
          </div>

          <div class="card" style="display:flex;flex-direction:column;justify-content:center">
            <h3>Pregunta de investigación</h3>
            <p style="margin:12px 0 0;font-family:var(--serif);font-size:1.22rem;line-height:1.5;color:var(--ink)">
              «¿Cómo podemos modelar la infraestructura de un almacén inteligente tipo Amazon como un grafo que permita
              encontrar la ruta de picking más conveniente entre múltiples ubicaciones, considerando la distancia recorrida
              y las condiciones de congestión del entorno?»
            </p>
          </div>
        </div>

        <div class="canvas-card">
          <div class="row-between" style="margin-bottom:10px">
            <div>
              <div class="canvas-title">Visualización del grafo completo y subgrafos por zona (TB2 · Sección 3)</div>
              <div class="canvas-subtitle" id="subgrafo-desc">Mostrando las 1 800 ubicaciones y 3 515 pasillos del almacén completo.</div>
            </div>
            <div class="segmented" id="subgrafo-seg">
              <button type="button" data-z="" class="active">Completo</button>
              <button type="button" data-z="Recepción y Almacenamiento">Recepción (585)</button>
              <button type="button" data-z="Picking">Picking (630)</button>
              <button type="button" data-z="Empaque y Despacho">Empaque (585)</button>
            </div>
          </div>
          <div class="canvas-wrap"><canvas id="subgrafo-canvas"></canvas></div>
        </div>
      </div>
    `;

    const subCanvas = new KF.WarehouseCanvas(main.querySelector("#subgrafo-canvas"), data, {
      width: 820,
      height: 390,
      strongCongestion: true,
    });
    subCanvas.render();
    registerCleanup(() => subCanvas.destroy());

    const subDesc = main.querySelector("#subgrafo-desc");
    main.querySelectorAll("#subgrafo-seg button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const z = btn.dataset.z || null;
        main.querySelectorAll("#subgrafo-seg button").forEach((b) => b.classList.toggle("active", b === btn));
        subCanvas.setFocusZone(z);
        subCanvas.render();
        if (!z) {
          subDesc.textContent = "Mostrando las 1 800 ubicaciones y 3 515 pasillos del almacén completo.";
        } else {
          const nZone = data.zoneCounts[z] || 0;
          const eZone = data.aristas.filter((e) => e.zonaOrigen === z && e.zonaDestino === z).length;
          subDesc.textContent = `Subgrafo ${z}: ${nZone} nodos y ${KF.formatNum(eZone)} pasillos internos.`;
        }
      });
    });
  }

  /* =======================================================
     Router y Bootstrap
     ======================================================= */
  const ROUTES = {
    inicio: renderInicio,
    explorar: renderExplorar,
    comparar: renderUnifiedSimular,
    simular: renderUnifiedSimular,
    resultados: renderResultados,
    verificar: renderVerificar,
    acerca: renderAcerca,
  };

  function navigate(page) {
    if (page === "comparar") {
      STATE.sim.escala = "pedido";
      page = "simular";
    }
    if (!ROUTES[page]) page = "inicio";
    STATE.page = page;
    if (location.hash !== `#${page}`) {
      history.replaceState(null, "", `#${page}`);
    }

    runCleanups();
    saveSessionState();
    document.querySelectorAll(".nav-link").forEach((a) => {
      const isActive = a.dataset.nav === page;
      a.classList.toggle("active", isActive);
      if (isActive) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    closeMobileMenu();

    const main = document.getElementById("app-main");
    main.classList.remove("view-enter");
    ROUTES[page](main, KF.DATA);
    void main.offsetWidth;
    main.classList.add("view-enter");
    main.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function closeMobileMenu() {
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("mobile-menu-btn");
    if (sb) sb.classList.remove("open");
    if (bd) bd.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  async function init() {
    const mobileBtn = document.getElementById("mobile-menu-btn");
    const collapseBtn = document.getElementById("sidebar-collapse-btn");
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");

    if (collapseBtn && sb) {
      const labelEl = collapseBtn.querySelector(".collapse-label");
      const applyCollapsed = (collapsed) => {
        sb.classList.toggle("collapsed", collapsed);
        collapseBtn.setAttribute("aria-expanded", String(!collapsed));
        collapseBtn.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Retraer barra lateral");
        collapseBtn.title = collapsed ? "Expandir menú" : "Retraer menú";
        if (labelEl) labelEl.textContent = collapsed ? "Expandir menú" : "Retraer menú";
      };
      try {
        if (localStorage.getItem("kf_sidebar_collapsed") === "1") applyCollapsed(true);
      } catch (_) { }
      collapseBtn.addEventListener("click", () => {
        const next = !sb.classList.contains("collapsed");
        applyCollapsed(next);
        try {
          localStorage.setItem("kf_sidebar_collapsed", next ? "1" : "0");
        } catch (_) { }
      });
    }

    if (mobileBtn) {
      mobileBtn.addEventListener("click", () => {
        const open = !sb.classList.contains("open");
        sb.classList.toggle("open", open);
        bd.hidden = !open;
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
    }
    if (bd) bd.addEventListener("click", closeMobileMenu);

    document.addEventListener("click", async (ev) => {
      const dsBtn = ev.target.closest("[data-open-data-studio]");
      if (dsBtn) {
        ev.preventDefault();
        STATE.editor.subAction = "nodo";
        STATE.clickModo = "AgregarNodo";
        if (KF.DATA && KF.DATA.isEdited && KF.DATA.syncState === "local_pending") {
          const res = await KF.DATA.syncToDataFolder({ pickFolder: true });
          if (!res.cancelled) {
            STATE.editor.lastMsg = res.message;
          }
        }
        if (STATE.page === "simular" && STATE.sim.escala === "pedido") {
          navigate("simular");
        } else {
          if (STATE.exploreAlg === "edmonds_karp") STATE.exploreAlg = "bfs";
          navigate("explorar");
        }
        return;
      }

      const link = ev.target.closest("[data-nav]");
      if (link) {
        ev.preventDefault();
        if (link.dataset.nav === "comparar") {
          STATE.sim.escala = "pedido";
          navigate("simular");
        } else if (link.dataset.nav === "simular" && link.textContent.toLowerCase().includes("turno")) {
          STATE.sim.escala = "turno";
          navigate("simular");
        } else {
          navigate(link.dataset.nav);
        }
      }
    });

    window.addEventListener("hashchange", () => {
      const target = (location.hash || "#inicio").replace("#", "");
      if (ROUTES[target] && target !== STATE.page) navigate(target);
    });

    try {
      await KF.loadDataset();
      restoreSessionState(KF.DATA);
      updateSidebarGraphStatus(KF.DATA);
      const initial = (location.hash || "#inicio").replace("#", "");
      navigate(ROUTES[initial] ? initial : "inicio");

      // Conectar con /api/estado (ya sea en el mismo servidor o en el daemon local 127.0.0.1:8501)
      const statusUrls =
        location.protocol === "http:" || location.protocol === "https:"
          ? ["/api/estado", "http://127.0.0.1:8501/api/estado"]
          : ["http://127.0.0.1:8501/api/estado"];
      (async () => {
        for (const u of statusUrls) {
          try {
            const r = await fetch(u);
            if (r.ok) {
              const st = await r.json();
              if (st && st.ok) {
                STATE.pythonApi = true;
                const statusStrong = document.querySelector(".sidebar-footer .status-row strong");
                if (statusStrong) statusStrong.textContent = "Motor Python (/api)";
                break;
              }
            }
          } catch (_) {}
        }
      })();
    } catch (err) {
      const main = document.getElementById("app-main");
      main.innerHTML = `<div class="card"><h2>Error al cargar el dataset</h2><p class="card-note" id="kf-err-msg"></p></div>`;
      main.querySelector("#kf-err-msg").textContent = err && err.message ? err.message : "Error desconocido";
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
