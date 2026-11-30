/* =========================================================
   KivaFlow · Carga y modelado del grafo (Dataset TB1)
   45 filas × 40 columnas = 1 800 nodos · 3 515 aristas
   ========================================================= */
(function (global) {
  "use strict";

  const KF = (global.KF = global.KF || {});

  KF.PALETA = {
    PAPEL: "#F3F4F6",
    TARJETA: "#FFFFFF",
    BORDE: "#DFE6EF",
    TINTA: "#00296B",
    SUAVE: "#516682",
    REJILLA: "#E3E9F1",
    ALGORITMO: {
      bfs: "#3365A0",
      bellman_ford: "#00296B",
      edmonds_karp: "#C1121F",
    },
    ALGORITMO_CLARO: {
      bfs: "#CDE0F5",
      bellman_ford: "#BCCFE8",
      edmonds_karp: "#F7CFD2",
    },
    FRENTE: "#FDC500",
    AVERIA: "#C1121F",
    CONGESTION: { Baja: "#DCE4EE", Media: "#EAB308", Alta: "#E05A2B" },
    CONGESTION_SUAVE: { Baja: "#E3EAF2", Media: "#E8C65A", Alta: "#E67E53" },
    ZONA: {
      "Recepción y Almacenamiento": "#00296B",
      Picking: "#3365A0",
      "Empaque y Despacho": "#D49B00",
    },
  };

  KF.ZONAS = [
    "Recepción y Almacenamiento",
    "Picking",
    "Empaque y Despacho",
  ];

  KF.NOMBRE = {
    bfs: "BFS",
    bellman_ford: "Bellman-Ford",
    edmonds_karp: "Edmonds-Karp",
  };

  KF.MODELOS_SIM = {
    bfs: "BFS (Menos pasillos)",
    bellman_ford: "Bellman-Ford (Menor tiempo)",
    edmonds_karp: "Edmonds-Karp + B-F (Anti-cuellos)",
  };

  KF.COMPLEJIDAD = {
    bfs: { tiempo: "O(V + E)", espacio: "O(V)" },
    bellman_ford: { tiempo: "O(V · E)", espacio: "O(V)" },
    edmonds_karp: { tiempo: "O(V · E²)", espacio: "O(V + E)" },
  };

  // Reglas del dataset TB1:
  // Distancia horizontal = 1.5 m, vertical = 2.5 m, velocidad = 1.1 m/s.
  // En hora punta (dataset base): Baja ×1.0, Media ×1.5, Alta ×2.0.
  // En hora valle (menor congestión): Baja ×1.0, Media ×1.2, Alta ×1.4.
  KF.VELOCIDAD_MS = 1.1;
  KF.PENALIZACION = {
    punta: { Baja: 1.0, Media: 1.5, Alta: 2.0 },
    valle: { Baja: 1.0, Media: 1.2, Alta: 1.4 },
  };
  KF.CAPACIDAD = { Baja: 3, Media: 2, Alta: 1 };

  KF.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  KF.edgeKey = function (u, v) {
    return u < v ? `${u}|${v}` : `${v}|${u}`;
  };

  KF.formatNum = function (n, dec = 0) {
    if (dec > 0) return n.toFixed(dec);
    return Math.round(n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  };

  KF.formatBytes = function (bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  KF.inferZone = function (col) {
    if (col <= 12.5) return "Recepción y Almacenamiento";
    if (col <= 26.5) return "Picking";
    return "Empaque y Despacho";
  };

  KF.estimateGraphResources = function (data) {
    const V = data.ids.length;
    const E = data.aristas.length;
    // Estimación transparente de RAM en JS (objetos nodo + arista + 2 grafos de adyacencia/aristas dirigidas + edgeMap)
    const ramBytes = V * 460 + E * 555;
    // Estimación de tamaño real en disco de nodos.csv + aristas.csv
    const csvNodosBytes = 64 + V * 62;
    const csvAristasBytes = 128 + E * 74;
    const csvBytes = csvNodosBytes + csvAristasBytes;
    return {
      ramBytes,
      csvBytes,
      ramText: KF.formatBytes(ramBytes),
      csvText: KF.formatBytes(csvBytes),
    };
  };

  KF.escapeHtml = function (str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  function parseCSV(text) {
    const clean = text.replace(/^\uFEFF/, "").trim();
    const lines = clean.split(/\r?\n/);
    const headers = lines[0].split(",").map((h) => h.replace(/^\uFEFF/, "").trim());
    const rows = new Array(lines.length - 1);
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");
      const obj = {};
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]] = (cols[j] || "").trim();
      }
      rows[i - 1] = obj;
    }
    return rows;
  }

  KF.loadDataset = async function () {
    let nodosText, aristasText;
    const isHttp =
      typeof location !== "undefined" &&
      (location.protocol === "http:" || location.protocol === "https:");

    // Intentar leer siempre primero directamente de la carpeta data/ vía servidor Python (mismo origen o puerto 8501)
    const apiDataUrls = isHttp
      ? ["/api/dataset/actual", "http://127.0.0.1:8501/api/dataset/actual"]
      : ["http://127.0.0.1:8501/api/dataset/actual"];
    for (const u of apiDataUrls) {
      try {
        const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" });
        if (r.ok) {
          const j = await r.json();
          if (j && j.ok && j.nodos_csv && j.aristas_csv) {
            nodosText = j.nodos_csv;
            aristasText = j.aristas_csv;
            break;
          }
        }
      } catch (_) {}
    }

    if (!nodosText || !aristasText) {
      if (isHttp) {
        try {
          const ts = Date.now();
          const [rn, ra] = await Promise.all([
            fetch(`data/nodos.csv?t=${ts}`, { cache: "no-store" }),
            fetch(`data/aristas.csv?t=${ts}`, { cache: "no-store" }),
          ]);
          if (rn.ok && ra.ok) {
            nodosText = await rn.text();
            aristasText = await ra.text();
          }
        } catch (_) {}
      }
    }

    if (!nodosText || !aristasText) {
      if (global.KIVAFLOW_CSV && global.KIVAFLOW_CSV.nodos && global.KIVAFLOW_CSV.aristas) {
        nodosText = global.KIVAFLOW_CSV.nodos;
        aristasText = global.KIVAFLOW_CSV.aristas;
      } else {
        const [rn, ra] = await Promise.all([
          fetch("data/nodos.csv"),
          fetch("data/aristas.csv"),
        ]);
        nodosText = await rn.text();
        aristasText = await ra.text();
      }
    }

    const rawNodos = parseCSV(nodosText);
    const rawAristas = parseCSV(aristasText);

    const nodos = {};
    const nodeList = [];
    const estaciones = [];
    const estacionesDespacho = [];
    const racks = [];
    const racksPicking = [];
    const skuMap = new Map();
    const zoneCounts = {};

    for (const r of rawNodos) {
      const fila = parseFloat(r.Fila);
      const col = parseFloat(r.Columna);
      const esPersonalizado = !/^F\d{2}_C\d{2}$/.test(r.Nodo) || fila >= 45 || !Number.isInteger(fila) || !Number.isInteger(col);
      const nodo = {
        id: r.Nodo,
        fila,
        col,
        zona: r.Zona,
        tipo: r.Tipo_Ubicacion,
        esEstacion: r.Tipo_Ubicacion === "Estación de trabajo",
        esPersonalizado,
        sku: r.SKU_Principal || "",
      };
      nodos[nodo.id] = nodo;
      nodeList.push(nodo);
      zoneCounts[nodo.zona] = (zoneCounts[nodo.zona] || 0) + 1;
      if (nodo.esEstacion) {
        estaciones.push(nodo.id);
        if (nodo.zona === "Empaque y Despacho") estacionesDespacho.push(nodo.id);
      } else {
        racks.push(nodo.id);
        if (nodo.zona === "Picking") racksPicking.push(nodo.id);
      }
      if (nodo.sku) {
        if (!skuMap.has(nodo.sku)) skuMap.set(nodo.sku, []);
        skuMap.get(nodo.sku).push(nodo.id);
      }
    }

    const aristas = [];
    const edgeMap = new Map();
    const freqCounts = { Baja: 0, Media: 0, Alta: 0 };

    for (const r of rawAristas) {
      const dist = parseFloat(r.Distancia_m);
      const distAdj = parseFloat(r.Distancia_Ajustada_m);
      const tiempoPunta = parseFloat(r.Tiempo_Estimado_s);
      const frec = r.Frecuencia_Pedidos;
      const penValle = KF.PENALIZACION.valle[frec] || 1.0;
      const distValle = +(dist * penValle).toFixed(3);
      const tiempoValle = +(distValle / KF.VELOCIDAD_MS).toFixed(3);

      const e = {
        u: r.Nodo_Origen,
        v: r.Nodo_Destino,
        pasillo: r.Pasillo,
        dist,
        frec,
        distAdjPunta: distAdj,
        tiempoPunta,
        distAdjValle: distValle,
        tiempoValle,
        zonaOrigen: r.Zona_Origen,
        zonaDestino: r.Zona_Destino,
        key: KF.edgeKey(r.Nodo_Origen, r.Nodo_Destino),
      };
      aristas.push(e);
      edgeMap.set(e.key, e);
      freqCounts[frec] = (freqCounts[frec] || 0) + 1;
    }

    function buildGraph(profile) {
      const adj = {};
      const directed = [];
      for (const n of nodeList) adj[n.id] = [];
      for (const e of aristas) {
        const w = profile === "valle" ? e.tiempoValle : e.tiempoPunta;
        adj[e.u].push({ to: e.v, w, edge: e });
        adj[e.v].push({ to: e.u, w, edge: e });
        directed.push([e.u, e.v, w]);
        directed.push([e.v, e.u, w]);
      }
      return { adj, directed };
    }

    const graphs = {
      punta: buildGraph("punta"),
      valle: buildGraph("valle"),
    };

    function buildCapacities(customLevels) {
      const cap = {};
      for (const n of data.nodeList) cap[n.id] = {};
      for (const e of data.aristas) {
        const lvl = customLevels ? customLevels.get(e.key) || "Baja" : e.frec;
        const c = KF.CAPACIDAD[lvl] || 2;
        if (!cap[e.u]) cap[e.u] = {};
        if (!cap[e.v]) cap[e.v] = {};
        cap[e.u][e.v] = c;
        cap[e.v][e.u] = c;
      }
      return cap;
    }

    function nearestRackForSku(sku, fromNodeId, excludedSet) {
      const candidates = skuMap.get((sku || "").trim().toUpperCase());
      if (!candidates || candidates.length === 0) return null;
      const excl = excludedSet || new Set();
      const avail = candidates.filter((id) => !excl.has(id));
      const pool = avail.length > 0 ? avail : candidates;
      const ref = nodos[fromNodeId];
      if (!ref) return pool[0];
      let bestId = pool[0];
      let bestDist = Infinity;
      for (const id of pool) {
        const n = nodos[id];
        const d = Math.abs(n.fila - ref.fila) + Math.abs(n.col - ref.col);
        if (d < bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
      return bestId;
    }

    const baseNodesCount = 1800;
    const baseEdgesCount = 3515;
    const baseCols = 40;
    let maxFilaLoaded = 44;
    let maxCustomIdx = 0;
    for (const n of nodeList) {
      if (n.fila > maxFilaLoaded) maxFilaLoaded = n.fila;
      const m = /^N(\d+)$/.exec(n.id);
      if (m) maxCustomIdx = Math.max(maxCustomIdx, parseInt(m[1], 10));
    }
    const initialRows = Math.max(45, Math.ceil(maxFilaLoaded) + 1);
    const initiallyEdited = nodeList.length !== baseNodesCount || aristas.length !== baseEdgesCount;

    function nowTimeStr() {
      const d = new Date();
      return d.toTimeString().slice(0, 8);
    }

    function pushChangeLog(kind, label, detail) {
      data.changeLog.push({ kind, label, detail, time: nowTimeStr() });
      if (data.changeLog.length > 12) data.changeLog.shift();
    }

    function rebuildDerived() {
      data.ids = data.nodeList.map((n) => n.id);
      data.graphs = {
        punta: buildGraphFrom(data.nodeList, data.aristas, "punta"),
        valle: buildGraphFrom(data.nodeList, data.aristas, "valle"),
      };
      data.addedNodes = data.nodeList.length - baseNodesCount;
      data.addedEdges = data.aristas.length - baseEdgesCount;
      data.isEdited = data.nodeList.length !== baseNodesCount || data.aristas.length !== baseEdgesCount || data.undoStack.length > 0;
      if (!data.isEdited && data.syncState !== "saving") {
        data.syncState = "base";
      }
    }

    function serializeDataset() {
      const nodosHeader = "Nodo,Fila,Columna,Zona,Tipo_Ubicacion,SKU_Principal";
      const nodosCsv = [nodosHeader]
        .concat(data.nodeList.map((n) => `${n.id},${n.fila},${n.col},${n.zona},${n.tipo},${n.sku || ""}`))
        .join("\n");
      const aristasHeader =
        "Nodo_Origen,Nodo_Destino,Pasillo,Distancia_m,Frecuencia_Pedidos,Distancia_Ajustada_m,Tiempo_Estimado_s,Zona_Origen,Zona_Destino";
      const aristasCsv = [aristasHeader]
        .concat(
          data.aristas.map(
            (e) =>
              `${e.u},${e.v},${e.pasillo},${e.dist},${e.frec},${e.distAdjPunta},${e.tiempoPunta},${e.zonaOrigen},${e.zonaDestino}`
          )
        )
        .join("\n");
      const nEsc = nodosCsv.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
      const aEsc = aristasCsv.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
      const datasetJs =
        "// Auto-generated from data/nodos.csv and data/aristas.csv for instant offline & file:// loading\n" +
        "window.KIVAFLOW_CSV = {\n" +
        `  nodos: \`${nEsc}\`,\n` +
        `  aristas: \`${aEsc}\`\n` +
        "};\n";
      const estadoObj = {
        editado: data.isEdited,
        ultima_actualizacion: new Date().toISOString(),
        total_nodos: data.ids.length,
        total_aristas: data.aristas.length,
        nodos_base: baseNodesCount,
        aristas_base: baseEdgesCount,
        delta_nodos: data.addedNodes,
        delta_aristas: data.addedEdges,
        resumen_operaciones: data.opsSummary,
        archivos_actualizados: ["data/nodos.csv", "data/aristas.csv", "data/dataset.js"],
        cambios_recientes: data.changeLog.slice(-12),
      };
      return {
        nodosCsv,
        aristasCsv,
        datasetJs,
        estadoJson: JSON.stringify(estadoObj, null, 2) + "\n",
      };
    }

    async function writeTextToHandle(dirHandle, filename, content) {
      const fh = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(content);
      await writable.close();
    }

    async function resolveDataDirHandle(pickedHandle) {
      try {
        await pickedHandle.getFileHandle("nodos.csv", { create: false });
        return pickedHandle;
      } catch (_) {
        try {
          const sub = await pickedHandle.getDirectoryHandle("data", { create: false });
          return sub;
        } catch (__) {
          return pickedHandle;
        }
      }
    }

    async function syncToDataFolder(opts = {}) {
      const { nodosCsv, aristasCsv, datasetJs, estadoJson } = serializeDataset();
      // Actualizar también el objeto en ventana por consistencia inmediata
      global.KIVAFLOW_CSV = { nodos: nodosCsv, aristas: aristasCsv };

      // 1. Intentar guardar directo en data/ vía servidor Python (/api/dataset/guardar o puerto local 8501)
      const apiPayload = JSON.stringify({
        nodos_csv: nodosCsv,
        aristas_csv: aristasCsv,
        meta: { isEdited: data.isEdited, changeLog: data.changeLog, opsSummary: data.opsSummary },
      });
      const candidateUrls = isHttp
        ? ["/api/dataset/guardar", "http://127.0.0.1:8501/api/dataset/guardar"]
        : ["http://127.0.0.1:8501/api/dataset/guardar"];

      for (const url of candidateUrls) {
        try {
          data.syncState = "saving";
          const resp = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: apiPayload,
          });
          if (resp.ok) {
            data.syncState = data.isEdited ? "synced_api" : "base";
            data.lastSavedAt = nowTimeStr();
            return {
              ok: true,
              mode: "api",
              message: "Reflejado automáticamente en data/nodos.csv, data/aristas.csv, data/dataset.js y data/estado_dataset.json.",
            };
          }
        } catch (_) {}
      }

      // 2. Si estamos en navegador local (file:// o servidor estático sin Python), usar File System Access API directo sobre data/
      if (data._dirHandle || (opts.pickFolder && typeof window !== "undefined" && window.showDirectoryPicker)) {
        try {
          if (!data._dirHandle) {
            const rawHandle = await window.showDirectoryPicker({ id: "kivaflow-data-dir", mode: "readwrite" });
            data._dirHandle = await resolveDataDirHandle(rawHandle);
          }
          // Crear respaldo en .original_backup la primera vez si aún no existe
          try {
            const bkp = await data._dirHandle.getDirectoryHandle(".original_backup", { create: true });
            try {
              await bkp.getFileHandle("nodos.csv", { create: false });
            } catch (_) {
              if (data._initialRawNodos && data._initialRawAristas) {
                await writeTextToHandle(bkp, "nodos.csv", "\uFEFF" + data._initialRawNodos.trim() + "\n");
                await writeTextToHandle(bkp, "aristas.csv", "\uFEFF" + data._initialRawAristas.trim() + "\n");
              }
            }
          } catch (_) {}

          await writeTextToHandle(data._dirHandle, "nodos.csv", "\uFEFF" + nodosCsv + "\n");
          await writeTextToHandle(data._dirHandle, "aristas.csv", "\uFEFF" + aristasCsv + "\n");
          await writeTextToHandle(data._dirHandle, "dataset.js", datasetJs);
          await writeTextToHandle(data._dirHandle, "estado_dataset.json", estadoJson);
          data.syncState = data.isEdited ? "synced_fs" : "base";
          data.lastSavedAt = nowTimeStr();
          return {
            ok: true,
            mode: "fs",
            message: "Carpeta data/ actualizada en disco (nodos.csv, aristas.csv, dataset.js y estado_dataset.json).",
          };
        } catch (err) {
          if (err && err.name === "AbortError") {
            data.syncState = data.isEdited ? "local_pending" : "base";
            return { ok: false, cancelled: true, message: "Selección de carpeta cancelada." };
          }
        }
      }

      data.syncState = data.isEdited ? "local_pending" : "base";
      return {
        ok: false,
        mode: "memory",
        message: "Cambio activo en la aplicación. Pulsa «Guardar en carpeta data/» para escribirlo en disco.",
      };
    }

    function buildGraphFrom(nodesArr, edgesArr, profile) {
      const adj = {};
      const directed = [];
      for (const n of nodesArr) adj[n.id] = [];
      for (const e of edgesArr) {
        if (!adj[e.u] || !adj[e.v]) continue;
        const w = profile === "valle" ? e.tiempoValle : e.tiempoPunta;
        adj[e.u].push({ to: e.v, w, edge: e });
        adj[e.v].push({ to: e.u, w, edge: e });
        directed.push([e.u, e.v, w]);
        directed.push([e.v, e.u, w]);
      }
      return { adj, directed };
    }

    function makeEdgeObj(uId, vId, distM, frec, pasilloLabel) {
      const nu = data.nodos[uId];
      const nv = data.nodos[vId];
      const penPunta = KF.PENALIZACION.punta[frec] || 1.0;
      const penValle = KF.PENALIZACION.valle[frec] || 1.0;
      const dist = Math.max(0.5, +distM.toFixed(2));
      const distAdjPunta = +(dist * penPunta).toFixed(3);
      const tiempoPunta = +(distAdjPunta / KF.VELOCIDAD_MS).toFixed(3);
      const distAdjValle = +(dist * penValle).toFixed(3);
      const tiempoValle = +(distAdjValle / KF.VELOCIDAD_MS).toFixed(3);
      return {
        u: uId,
        v: vId,
        pasillo: pasilloLabel || "PE_CUSTOM",
        dist,
        frec,
        distAdjPunta,
        tiempoPunta,
        distAdjValle,
        tiempoValle,
        zonaOrigen: nu.zona,
        zonaDestino: nv.zona,
        key: KF.edgeKey(uId, vId),
        esPersonalizado: true,
      };
    }

    function addCustomNode(fila, col, opts = {}) {
      const frec = opts.congestLevel || "Alta";
      const autoConnect = opts.autoConnect !== false;
      const rawF = Number.isFinite(Number(fila)) ? Number(fila) : 0;
      const rawC = Number.isFinite(Number(col)) ? Number(col) : 0;
      const fClean = +Math.max(0, rawF).toFixed(2);
      const cClean = +Math.max(0, rawC).toFixed(2);

      let id = (opts.id || "").trim().replace(/,/g, "_");
      if (id && data.nodos[id]) {
        return { ok: false, reason: `Ya existe un nodo con el identificador ${id} en data/nodos.csv.` };
      }
      if (!id) {
        do {
          id = `N${String(data.nextCustomId++).padStart(4, "0")}`;
        } while (data.nodos[id]);
      }

      if (Math.ceil(fClean) + 1 > data.rows) data.rows = Math.ceil(fClean) + 1;
      if (Math.ceil(cClean) + 1 > data.cols) data.cols = Math.ceil(cClean) + 1;

      const zona = KF.ZONAS.includes(opts.zona) ? opts.zona : KF.inferZone(cClean);
      const tipo = opts.tipo || "Rack de almacenamiento";
      const esEstacion = tipo === "Estación de trabajo";
      const sku = (opts.sku || "").trim().toUpperCase();
      const nodo = {
        id,
        fila: fClean,
        col: cClean,
        zona,
        tipo,
        esEstacion,
        esPersonalizado: true,
        sku,
      };

      // Buscar el nodo existente más cercano o el indicado por opts.connectTo
      let nearest = null;
      let nearestDistM = Infinity;
      if (opts.connectTo && data.nodos[opts.connectTo]) {
        nearest = data.nodos[opts.connectTo];
        nearestDistM = Math.hypot((nearest.col - cClean) * 1.5, (nearest.fila - fClean) * 2.5);
      } else if (autoConnect && data.nodeList.length > 0) {
        for (const other of data.nodeList) {
          const d = Math.hypot((other.col - cClean) * 1.5, (other.fila - fClean) * 2.5);
          if (d < nearestDistM) {
            nearestDistM = d;
            nearest = other;
          }
        }
      }

      data.nodos[id] = nodo;
      data.nodeList.push(nodo);
      if (esEstacion) {
        data.estaciones.push(id);
        if (zona === "Empaque y Despacho") data.estacionesDespacho.push(id);
      } else {
        data.racks.push(id);
        if (zona === "Picking") data.racksPicking.push(id);
      }
      if (sku) {
        if (!data.skuMap.has(sku)) data.skuMap.set(sku, []);
        data.skuMap.get(sku).push(id);
      }
      data.zoneCounts[zona] = (data.zoneCounts[zona] || 0) + 1;

      let createdEdge = null;
      if (nearest) {
        createdEdge = makeEdgeObj(id, nearest.id, nearestDistM, frec, `PE_${id}`);
        data.aristas.push(createdEdge);
        data.edgeMap.set(createdEdge.key, createdEdge);
        data.freqCounts[frec] = (data.freqCounts[frec] || 0) + 1;
      }

      data.opsSummary.nodosAnadidos += 1;
      if (createdEdge) data.opsSummary.pasillosAnadidos += 1;
      data.undoStack.push({
        type: "node",
        nodeId: id,
        edgeKey: createdEdge ? createdEdge.key : null,
      });
      pushChangeLog(
        "anadir_nodo",
        `+ Ubicación ${id}`,
        createdEdge ? `fila ${fClean}, col ${cClean} → unida a ${nearest.id} (${createdEdge.dist} m)` : `fila ${fClean}, col ${cClean}`
      );
      rebuildDerived();
      return {
        ok: true,
        node: nodo,
        edge: createdEdge,
        nearestId: nearest ? nearest.id : null,
        distM: createdEdge ? createdEdge.dist : 0,
      };
    }

    function updateNode(nodeId, changes = {}) {
      const id = (nodeId || "").trim();
      const target = data.nodos[id];
      if (!target) {
        return { ok: false, reason: `La ubicación ${id} no existe.` };
      }
      const oldZona = target.zona;
      const oldEsEstacion = target.esEstacion;
      const oldSku = target.sku || "";

      if (changes.fila !== undefined && Number.isFinite(Number(changes.fila))) {
        target.fila = +Math.max(0, Number(changes.fila)).toFixed(2);
        if (Math.ceil(target.fila) + 1 > data.rows) data.rows = Math.ceil(target.fila) + 1;
      }
      if (changes.col !== undefined && Number.isFinite(Number(changes.col))) {
        target.col = +Math.max(0, Number(changes.col)).toFixed(2);
        if (Math.ceil(target.col) + 1 > data.cols) data.cols = Math.ceil(target.col) + 1;
      }
      if (changes.zona && KF.ZONAS.includes(changes.zona)) {
        target.zona = changes.zona;
      }
      if (changes.tipo) {
        target.tipo = changes.tipo;
        target.esEstacion = changes.tipo === "Estación de trabajo";
      }
      if (changes.sku !== undefined) {
        target.sku = String(changes.sku || "").trim().toUpperCase();
      }
      target.esPersonalizado = true;

      if (oldZona !== target.zona) {
        data.zoneCounts[oldZona] = Math.max(0, (data.zoneCounts[oldZona] || 1) - 1);
        data.zoneCounts[target.zona] = (data.zoneCounts[target.zona] || 0) + 1;
      }
      if (oldEsEstacion !== target.esEstacion || oldZona !== target.zona) {
        data.racks = data.racks.filter((x) => x !== id);
        data.racksPicking = data.racksPicking.filter((x) => x !== id);
        data.estaciones = data.estaciones.filter((x) => x !== id);
        data.estacionesDespacho = data.estacionesDespacho.filter((x) => x !== id);
        if (target.esEstacion) {
          data.estaciones.push(id);
          if (target.zona === "Empaque y Despacho") data.estacionesDespacho.push(id);
        } else {
          data.racks.push(id);
          if (target.zona === "Picking") data.racksPicking.push(id);
        }
      }
      if (oldSku !== target.sku) {
        if (oldSku && data.skuMap.has(oldSku)) {
          const arr = data.skuMap.get(oldSku).filter((x) => x !== id);
          if (arr.length > 0) data.skuMap.set(oldSku, arr);
          else data.skuMap.delete(oldSku);
        }
        if (target.sku) {
          if (!data.skuMap.has(target.sku)) data.skuMap.set(target.sku, []);
          if (!data.skuMap.get(target.sku).includes(id)) data.skuMap.get(target.sku).push(id);
        }
      }

      // Actualizar distancias y zonas de los pasillos incidentes a este nodo
      for (const e of data.aristas) {
        if (e.u === id || e.v === id) {
          const nu = data.nodos[e.u];
          const nv = data.nodos[e.v];
          if (nu && nv) {
            e.zonaOrigen = nu.zona;
            e.zonaDestino = nv.zona;
            const distM = Math.max(0.5, +Math.hypot((nu.col - nv.col) * 1.5, (nu.fila - nv.fila) * 2.5).toFixed(2));
            e.dist = distM;
            const penP = KF.PENALIZACION.punta[e.frec] || 1.0;
            const penV = KF.PENALIZACION.valle[e.frec] || 1.0;
            e.distAdjPunta = +(distM * penP).toFixed(3);
            e.tiempoPunta = +(e.distAdjPunta / KF.VELOCIDAD_MS).toFixed(3);
            e.distAdjValle = +(distM * penV).toFixed(3);
            e.tiempoValle = +(e.distAdjValle / KF.VELOCIDAD_MS).toFixed(3);
          }
        }
      }

      pushChangeLog(
        "editar_nodo",
        `✎ Nodo ${id} actualizado`,
        `fila ${target.fila}, col ${target.col} · ${target.zona} · ${target.tipo}${target.sku ? ` · ${target.sku}` : ""}`
      );
      rebuildDerived();
      return { ok: true, node: target };
    }

    function connectIsolatedNodes(congestLevel = "Media") {
      const adj = data.graphs && data.graphs.punta ? data.graphs.punta.adj : {};
      const isolated = data.nodeList.filter((n) => !adj[n.id] || adj[n.id].length === 0);
      if (isolated.length === 0) {
        return { ok: true, connectedCount: 0 };
      }
      const connectedPool = data.nodeList.filter((n) => adj[n.id] && adj[n.id].length > 0);
      const newEdges = [];
      for (const iso of isolated) {
        let best = null;
        let bestD = Infinity;
        const pool = connectedPool.length > 0 ? connectedPool : data.nodeList;
        for (const other of pool) {
          if (other.id === iso.id) continue;
          const d = Math.hypot((other.col - iso.col) * 1.5, (other.fila - iso.fila) * 2.5);
          if (d < bestD) {
            bestD = d;
            best = other;
          }
        }
        if (best) {
          const k = KF.edgeKey(iso.id, best.id);
          if (!data.edgeMap.has(k)) {
            const e = makeEdgeObj(iso.id, best.id, bestD, congestLevel, `PE_${iso.id}`);
            data.aristas.push(e);
            data.edgeMap.set(e.key, e);
            data.freqCounts[congestLevel] = (data.freqCounts[congestLevel] || 0) + 1;
            newEdges.push(e);
            connectedPool.push(iso);
          }
        }
      }
      data.opsSummary.pasillosAnadidos += newEdges.length;
      pushChangeLog("conectar_aislados", `+${newEdges.length} pasillos de conexión`, `Se unieron ${newEdges.length} nodos aislados al grafo principal`);
      rebuildDerived();
      return { ok: true, connectedCount: newEdges.length };
    }

    function removeNode(nodeId) {
      const id = (nodeId || "").trim();
      const target = data.nodos[id];
      if (!target) {
        return { ok: false, reason: `La ubicación ${id || "(vacía)"} no existe en el almacén.` };
      }
      if (data.nodeList.length <= 2) {
        return { ok: false, reason: "El almacén debe conservar al menos 2 ubicaciones." };
      }
      const removedEdges = data.aristas.filter((e) => e.u === id || e.v === id);
      const removedEdgeKeys = new Set(removedEdges.map((e) => e.key));
      for (const e of removedEdges) {
        data.freqCounts[e.frec] = Math.max(0, (data.freqCounts[e.frec] || 1) - 1);
        data.edgeMap.delete(e.key);
      }
      data.aristas = data.aristas.filter((e) => !removedEdgeKeys.has(e.key));

      delete data.nodos[id];
      data.nodeList = data.nodeList.filter((n) => n.id !== id);
      data.racks = data.racks.filter((x) => x !== id);
      data.racksPicking = data.racksPicking.filter((x) => x !== id);
      data.estaciones = data.estaciones.filter((x) => x !== id);
      data.estacionesDespacho = data.estacionesDespacho.filter((x) => x !== id);
      data.zoneCounts[target.zona] = Math.max(0, (data.zoneCounts[target.zona] || 1) - 1);
      if (target.sku && data.skuMap.has(target.sku)) {
        const arr = data.skuMap.get(target.sku).filter((x) => x !== id);
        if (arr.length > 0) data.skuMap.set(target.sku, arr);
        else data.skuMap.delete(target.sku);
      }

      data.opsSummary.nodosQuitados += 1;
      data.opsSummary.pasillosQuitados += removedEdges.length;
      data.undoStack.push({
        type: "remove_node",
        nodeObj: Object.assign({}, target),
        edgesArr: removedEdges.map((e) => Object.assign({}, e)),
      });
      pushChangeLog(
        "quitar_nodo",
        `− Ubicación ${id}`,
        `eliminada de ${target.zona} junto con ${removedEdges.length} ${removedEdges.length === 1 ? "pasillo" : "pasillos"}`
      );
      rebuildDerived();
      return { ok: true, node: target, removedEdgesCount: removedEdges.length };
    }

    function addCustomEdge(uId, vId, congestLevel = "Alta") {
      if (!uId || !vId || uId === vId) {
        return { ok: false, reason: "Elige dos ubicaciones distintas para crear un pasillo." };
      }
      const nu = data.nodos[uId];
      const nv = data.nodos[vId];
      if (!nu || !nv) {
        return { ok: false, reason: "Una de las ubicaciones seleccionadas no existe." };
      }
      const key = KF.edgeKey(uId, vId);
      if (data.edgeMap.has(key)) {
        return { ok: false, reason: `Ya existe un pasillo directo entre ${uId} y ${vId}.` };
      }
      const distM = Math.hypot((nu.col - nv.col) * 1.5, (nu.fila - nv.fila) * 2.5);
      const edge = makeEdgeObj(uId, vId, distM, congestLevel, `PE_${data.aristas.length + 1}`);
      data.aristas.push(edge);
      data.edgeMap.set(edge.key, edge);
      data.freqCounts[congestLevel] = (data.freqCounts[congestLevel] || 0) + 1;
      data.opsSummary.pasillosAnadidos += 1;
      data.undoStack.push({ type: "edge", edgeKey: edge.key });
      pushChangeLog("anadir_pasillo", `+ Pasillo ${uId} ↔ ${vId}`, `${edge.dist} m · congestión ${congestLevel}`);
      rebuildDerived();
      return { ok: true, edge };
    }

    function removeEdge(uIdOrKey, vId) {
      const key = vId ? KF.edgeKey(uIdOrKey, vId) : uIdOrKey;
      const e = data.edgeMap.get(key);
      if (!e) {
        return { ok: false, reason: "No existe un pasillo directo entre esas ubicaciones." };
      }
      data.edgeMap.delete(key);
      data.aristas = data.aristas.filter((x) => x.key !== key);
      data.freqCounts[e.frec] = Math.max(0, (data.freqCounts[e.frec] || 1) - 1);
      data.opsSummary.pasillosQuitados += 1;
      data.undoStack.push({
        type: "remove_edge",
        edgeObj: Object.assign({}, e),
      });
      pushChangeLog("quitar_pasillo", `− Pasillo ${e.u} ↔ ${e.v}`, `${e.dist} m (${e.frec}) eliminado de data/aristas.csv`);
      rebuildDerived();
      return { ok: true, edge: e };
    }

    function addBulkNodes(count) {
      const targetAdd = Math.max(1, parseInt(count, 10) || 1);
      const prevRows = data.rows;
      const rng = KF.mulberry32(data.nodeList.length * 131 + targetAdd * 17 + 19);
      const newNodeIds = [];
      const newEdgeKeys = [];

      function pickFreq() {
        const p = rng();
        return p < 0.5 ? "Baja" : p < 0.83 ? "Media" : "Alta";
      }

      let r = Math.max(0, prevRows - 1);
      let c = 0;
      let maxRowUsed = prevRows - 1;

      while (newNodeIds.length < targetAdd) {
        const id = `F${String(r).padStart(2, "0")}_C${String(c).padStart(2, "0")}`;
        if (!data.nodos[id]) {
          const zona = KF.inferZone(c);
          const esEstacion = c === 0 || c === data.cols - 1 ? r % 3 === 0 : false;
          const nodo = {
            id,
            fila: r,
            col: c,
            zona,
            tipo: esEstacion ? "Estación de trabajo" : "Rack de almacenamiento",
            esEstacion,
            esPersonalizado: true,
            sku: "",
          };
          data.nodos[id] = nodo;
          data.nodeList.push(nodo);
          newNodeIds.push(id);
          if (r > maxRowUsed) maxRowUsed = r;
          data.zoneCounts[zona] = (data.zoneCounts[zona] || 0) + 1;
          if (esEstacion) {
            data.estaciones.push(id);
            if (zona === "Empaque y Despacho") data.estacionesDespacho.push(id);
          } else {
            data.racks.push(id);
            if (zona === "Picking") data.racksPicking.push(id);
          }

          let connected = false;
          if (r > 0) {
            const upId = `F${String(r - 1).padStart(2, "0")}_C${String(c).padStart(2, "0")}`;
            if (data.nodos[upId]) {
              const fV = pickFreq();
              const eV = makeEdgeObj(upId, id, 2.5, fV, `PV${String(c).padStart(2, "0")}`);
              data.aristas.push(eV);
              data.edgeMap.set(eV.key, eV);
              data.freqCounts[fV] = (data.freqCounts[fV] || 0) + 1;
              newEdgeKeys.push(eV.key);
              connected = true;
            }
          }
          if (c > 0) {
            const leftId = `F${String(r).padStart(2, "0")}_C${String(c - 1).padStart(2, "0")}`;
            if (data.nodos[leftId]) {
              const fH = pickFreq();
              const eH = makeEdgeObj(leftId, id, 1.5, fH, `PH${String(r).padStart(2, "0")}`);
              data.aristas.push(eH);
              data.edgeMap.set(eH.key, eH);
              data.freqCounts[fH] = (data.freqCounts[fH] || 0) + 1;
              newEdgeKeys.push(eH.key);
              connected = true;
            }
          }
          if (!connected && data.nodeList.length > 1) {
            const fallback = data.nodeList[data.nodeList.length - 2];
            if (fallback && fallback.id !== id) {
              const distM = Math.hypot((nodo.col - fallback.col) * 1.5, (nodo.fila - fallback.fila) * 2.5);
              const fC = pickFreq();
              const eC = makeEdgeObj(fallback.id, id, distM, fC, `PE_${data.aristas.length + 1}`);
              data.aristas.push(eC);
              data.edgeMap.set(eC.key, eC);
              data.freqCounts[fC] = (data.freqCounts[fC] || 0) + 1;
              newEdgeKeys.push(eC.key);
            }
          }
        }
        c++;
        if (c >= data.cols) {
          c = 0;
          r++;
        }
      }

      data.rows = Math.max(prevRows, maxRowUsed + 1);
      data.opsSummary.nodosAnadidos += newNodeIds.length;
      data.opsSummary.pasillosAnadidos += newEdgeKeys.length;
      data.undoStack.push({
        type: "expand",
        prevRows,
        nodeIds: newNodeIds,
        edgeKeys: newEdgeKeys,
      });
      pushChangeLog(
        "anadir_lote",
        `+${KF.formatNum(newNodeIds.length)} ubicaciones`,
        `+${KF.formatNum(newEdgeKeys.length)} pasillos en data/`
      );
      rebuildDerived();
      return {
        ok: true,
        addedNodes: newNodeIds.length,
        addedEdges: newEdgeKeys.length,
        totalNodes: data.ids.length,
        totalEdges: data.aristas.length,
      };
    }

    function removeBulkNodes(count) {
      const req = Math.max(1, parseInt(count, 10) || 1);
      const prevRows = data.rows;
      if (data.nodeList.length <= 2) {
        return { ok: false, reason: "El almacén ya está en el mínimo permitido (2 ubicaciones)." };
      }
      const actualCount = Math.min(req, data.nodeList.length - 2);
      const sortedDesc = data.nodeList
        .slice()
        .sort((a, b) => (b.esPersonalizado ? 1 : 0) - (a.esPersonalizado ? 1 : 0) || b.fila - a.fila || b.col - a.col);
      const removedNodes = sortedDesc.slice(0, actualCount);
      const rmIds = new Set(removedNodes.map((n) => n.id));
      const removedEdges = data.aristas.filter((e) => rmIds.has(e.u) || rmIds.has(e.v));
      const rmEdgeKeys = new Set(removedEdges.map((e) => e.key));

      for (const e of removedEdges) {
        data.freqCounts[e.frec] = Math.max(0, (data.freqCounts[e.frec] || 1) - 1);
        data.edgeMap.delete(e.key);
      }
      data.aristas = data.aristas.filter((e) => !rmEdgeKeys.has(e.key));

      for (const n of removedNodes) {
        delete data.nodos[n.id];
        data.zoneCounts[n.zona] = Math.max(0, (data.zoneCounts[n.zona] || 1) - 1);
        if (n.sku && data.skuMap.has(n.sku)) {
          const arr = data.skuMap.get(n.sku).filter((x) => x !== n.id);
          if (arr.length > 0) data.skuMap.set(n.sku, arr);
          else data.skuMap.delete(n.sku);
        }
      }
      data.nodeList = data.nodeList.filter((n) => !rmIds.has(n.id));
      data.racks = data.racks.filter((id) => !rmIds.has(id));
      data.racksPicking = data.racksPicking.filter((id) => !rmIds.has(id));
      data.estaciones = data.estaciones.filter((id) => !rmIds.has(id));
      data.estacionesDespacho = data.estacionesDespacho.filter((id) => !rmIds.has(id));

      let maxRowLeft = 0;
      for (const n of data.nodeList) {
        const rCeil = Math.floor(n.fila) + 1;
        if (rCeil > maxRowLeft) maxRowLeft = rCeil;
      }
      data.rows = Math.max(1, maxRowLeft);
      data.opsSummary.nodosQuitados += removedNodes.length;
      data.opsSummary.pasillosQuitados += removedEdges.length;
      data.undoStack.push({
        type: "shrink",
        prevRows,
        nodesArr: removedNodes.map((n) => Object.assign({}, n)),
        edgesArr: removedEdges.map((e) => Object.assign({}, e)),
      });
      pushChangeLog(
        "quitar_lote",
        `−${KF.formatNum(removedNodes.length)} ubicaciones`,
        `−${KF.formatNum(removedEdges.length)} pasillos en data/`
      );
      rebuildDerived();
      return {
        ok: true,
        removedNodes: removedNodes.length,
        removedEdges: removedEdges.length,
        totalNodes: data.ids.length,
        totalEdges: data.aristas.length,
      };
    }

    function expandWarehouse(extraRows) {
      const addR = Math.max(1, parseInt(extraRows, 10) || 1);
      const prevRows = data.rows;
      const rng = KF.mulberry32(prevRows * 131 + addR * 17 + 7);
      const newNodeIds = [];
      const newEdgeKeys = [];

      for (let r = prevRows; r < prevRows + addR; r++) {
        for (let c = 0; c < data.cols; c++) {
          const id = `F${String(r).padStart(2, "0")}_C${String(c).padStart(2, "0")}`;
          if (data.nodos[id]) continue;
          const zona = KF.inferZone(c);
          const esEstacion = c === 0 || c === data.cols - 1 ? r % 3 === 0 : false;
          const nodo = {
            id,
            fila: r,
            col: c,
            zona,
            tipo: esEstacion ? "Estación de trabajo" : "Rack de almacenamiento",
            esEstacion,
            esPersonalizado: true,
            sku: "",
          };
          data.nodos[id] = nodo;
          data.nodeList.push(nodo);
          newNodeIds.push(id);
          data.zoneCounts[zona] = (data.zoneCounts[zona] || 0) + 1;
          if (esEstacion) {
            data.estaciones.push(id);
            if (zona === "Empaque y Despacho") data.estacionesDespacho.push(id);
          } else {
            data.racks.push(id);
            if (zona === "Picking") data.racksPicking.push(id);
          }
        }
      }

      function pickFreq() {
        const p = rng();
        return p < 0.5 ? "Baja" : p < 0.83 ? "Media" : "Alta";
      }

      for (let r = prevRows; r < prevRows + addR; r++) {
        for (let c = 0; c < data.cols; c++) {
          const id = `F${String(r).padStart(2, "0")}_C${String(c).padStart(2, "0")}`;
          // Arista vertical con la fila anterior
          const upId = `F${String(r - 1).padStart(2, "0")}_C${String(c).padStart(2, "0")}`;
          if (data.nodos[upId]) {
            const fV = pickFreq();
            const eV = makeEdgeObj(upId, id, 2.5, fV, `PV${String(c).padStart(2, "0")}`);
            if (!data.edgeMap.has(eV.key)) {
              data.aristas.push(eV);
              data.edgeMap.set(eV.key, eV);
              data.freqCounts[fV] = (data.freqCounts[fV] || 0) + 1;
              newEdgeKeys.push(eV.key);
            }
          }
          // Arista horizontal con la columna izquierda
          if (c > 0) {
            const leftId = `F${String(r).padStart(2, "0")}_C${String(c - 1).padStart(2, "0")}`;
            if (data.nodos[leftId]) {
              const fH = pickFreq();
              const eH = makeEdgeObj(leftId, id, 1.5, fH, `PH${String(r).padStart(2, "0")}`);
              if (!data.edgeMap.has(eH.key)) {
                data.aristas.push(eH);
                data.edgeMap.set(eH.key, eH);
                data.freqCounts[fH] = (data.freqCounts[fH] || 0) + 1;
                newEdgeKeys.push(eH.key);
              }
            }
          }
        }
      }

      data.rows = prevRows + addR;
      data.opsSummary.nodosAnadidos += newNodeIds.length;
      data.opsSummary.pasillosAnadidos += newEdgeKeys.length;
      data.undoStack.push({
        type: "expand",
        prevRows,
        nodeIds: newNodeIds,
        edgeKeys: newEdgeKeys,
      });
      pushChangeLog(
        "ampliar",
        `+${addR} filas (${prevRows}→${data.rows})`,
        `+${KF.formatNum(newNodeIds.length)} nodos · +${KF.formatNum(newEdgeKeys.length)} pasillos`
      );
      rebuildDerived();
      return {
        addedRows: addR,
        addedNodes: newNodeIds.length,
        addedEdges: newEdgeKeys.length,
        totalNodes: data.ids.length,
        totalEdges: data.aristas.length,
      };
    }

    function shrinkWarehouse(removeRowsCount) {
      const remR = Math.max(1, parseInt(removeRowsCount, 10) || 1);
      const prevRows = data.rows;
      const minRows = 1;
      if (prevRows <= minRows) {
        return { ok: false, reason: `El almacén ya está en el mínimo permitido (${minRows} fila).` };
      }
      const targetRows = Math.max(minRows, prevRows - remR);
      const actualRemovedRows = prevRows - targetRows;
      const removedNodes = data.nodeList.filter((n) => n.fila >= targetRows);
      if (removedNodes.length === 0) {
        return { ok: false, reason: "No se encontraron ubicaciones en las filas indicadas para quitar." };
      }
      const rmIds = new Set(removedNodes.map((n) => n.id));
      const removedEdges = data.aristas.filter((e) => rmIds.has(e.u) || rmIds.has(e.v));
      const rmEdgeKeys = new Set(removedEdges.map((e) => e.key));

      for (const e of removedEdges) {
        data.freqCounts[e.frec] = Math.max(0, (data.freqCounts[e.frec] || 1) - 1);
        data.edgeMap.delete(e.key);
      }
      data.aristas = data.aristas.filter((e) => !rmEdgeKeys.has(e.key));

      for (const n of removedNodes) {
        delete data.nodos[n.id];
        data.zoneCounts[n.zona] = Math.max(0, (data.zoneCounts[n.zona] || 1) - 1);
        if (n.sku && data.skuMap.has(n.sku)) {
          const arr = data.skuMap.get(n.sku).filter((x) => x !== n.id);
          if (arr.length > 0) data.skuMap.set(n.sku, arr);
          else data.skuMap.delete(n.sku);
        }
      }
      data.nodeList = data.nodeList.filter((n) => !rmIds.has(n.id));
      data.racks = data.racks.filter((id) => !rmIds.has(id));
      data.racksPicking = data.racksPicking.filter((id) => !rmIds.has(id));
      data.estaciones = data.estaciones.filter((id) => !rmIds.has(id));
      data.estacionesDespacho = data.estacionesDespacho.filter((id) => !rmIds.has(id));

      data.rows = targetRows;
      data.opsSummary.nodosQuitados += removedNodes.length;
      data.opsSummary.pasillosQuitados += removedEdges.length;
      data.undoStack.push({
        type: "shrink",
        prevRows,
        nodesArr: removedNodes.map((n) => Object.assign({}, n)),
        edgesArr: removedEdges.map((e) => Object.assign({}, e)),
      });
      pushChangeLog(
        "quitar_filas",
        `−${actualRemovedRows} filas (${prevRows}→${targetRows})`,
        `−${KF.formatNum(removedNodes.length)} nodos · −${KF.formatNum(removedEdges.length)} pasillos`
      );
      rebuildDerived();
      return {
        ok: true,
        removedRows: actualRemovedRows,
        removedNodes: removedNodes.length,
        removedEdges: removedEdges.length,
        totalNodes: data.ids.length,
        totalEdges: data.aristas.length,
      };
    }

    function restoreNodesAndEdges(nodesArr, edgesArr) {
      for (const n of nodesArr) {
        if (data.nodos[n.id]) continue;
        data.nodos[n.id] = n;
        data.nodeList.push(n);
        data.zoneCounts[n.zona] = (data.zoneCounts[n.zona] || 0) + 1;
        if (n.esEstacion) {
          data.estaciones.push(n.id);
          if (n.zona === "Empaque y Despacho") data.estacionesDespacho.push(n.id);
        } else {
          data.racks.push(n.id);
          if (n.zona === "Picking") data.racksPicking.push(n.id);
        }
        if (n.sku) {
          if (!data.skuMap.has(n.sku)) data.skuMap.set(n.sku, []);
          data.skuMap.get(n.sku).push(n.id);
        }
      }
      for (const e of edgesArr) {
        if (data.edgeMap.has(e.key)) continue;
        data.aristas.push(e);
        data.edgeMap.set(e.key, e);
        data.freqCounts[e.frec] = (data.freqCounts[e.frec] || 0) + 1;
      }
    }

    function undoLastEdit() {
      if (!data.undoStack.length) {
        return { ok: false, message: "No hay cambios para deshacer." };
      }
      const action = data.undoStack.pop();
      if (data.changeLog.length > 0) data.changeLog.pop();

      if (action.type === "remove_node") {
        restoreNodesAndEdges([action.nodeObj], action.edgesArr);
        data.opsSummary.nodosQuitados = Math.max(0, data.opsSummary.nodosQuitados - 1);
        data.opsSummary.pasillosQuitados = Math.max(0, data.opsSummary.pasillosQuitados - action.edgesArr.length);
        rebuildDerived();
        return { ok: true, message: `Se restauró la ubicación ${action.nodeObj.id} y sus ${action.edgesArr.length} pasillos.` };
      }

      if (action.type === "remove_edge") {
        restoreNodesAndEdges([], [action.edgeObj]);
        data.opsSummary.pasillosQuitados = Math.max(0, data.opsSummary.pasillosQuitados - 1);
        rebuildDerived();
        return { ok: true, message: `Se restauró el pasillo ${action.edgeObj.u} ↔ ${action.edgeObj.v}.` };
      }

      if (action.type === "shrink") {
        restoreNodesAndEdges(action.nodesArr, action.edgesArr);
        data.rows = action.prevRows;
        data.opsSummary.nodosQuitados = Math.max(0, data.opsSummary.nodosQuitados - action.nodesArr.length);
        data.opsSummary.pasillosQuitados = Math.max(0, data.opsSummary.pasillosQuitados - action.edgesArr.length);
        rebuildDerived();
        return {
          ok: true,
          message: `Se restauraron las filas quitadas (vuelve a ${data.rows} filas · ${KF.formatNum(data.ids.length)} nodos).`,
        };
      }

      const rmNodes = new Set(
        action.type === "node" ? [action.nodeId] : action.type === "expand" ? action.nodeIds : []
      );
      const rmEdges = new Set(
        action.type === "node"
          ? action.edgeKey
            ? [action.edgeKey]
            : []
          : action.type === "edge"
            ? [action.edgeKey]
            : action.edgeKeys
      );

      for (const ek of rmEdges) {
        const e = data.edgeMap.get(ek);
        if (e) {
          data.freqCounts[e.frec] = Math.max(0, (data.freqCounts[e.frec] || 1) - 1);
          data.edgeMap.delete(ek);
        }
      }
      if (rmEdges.size > 0) {
        data.aristas = data.aristas.filter((e) => !rmEdges.has(e.key));
      }

      if (rmNodes.size > 0) {
        for (const nid of rmNodes) {
          const n = data.nodos[nid];
          if (n) {
            data.zoneCounts[n.zona] = Math.max(0, (data.zoneCounts[n.zona] || 1) - 1);
            delete data.nodos[nid];
          }
        }
        data.nodeList = data.nodeList.filter((n) => !rmNodes.has(n.id));
        data.racks = data.racks.filter((id) => !rmNodes.has(id));
        data.racksPicking = data.racksPicking.filter((id) => !rmNodes.has(id));
        data.estaciones = data.estaciones.filter((id) => !rmNodes.has(id));
        data.estacionesDespacho = data.estacionesDespacho.filter((id) => !rmNodes.has(id));
      }

      if (action.type === "expand") {
        data.rows = action.prevRows;
      }
      data.opsSummary.nodosAnadidos = Math.max(0, data.opsSummary.nodosAnadidos - rmNodes.size);
      data.opsSummary.pasillosAnadidos = Math.max(0, data.opsSummary.pasillosAnadidos - rmEdges.size);

      rebuildDerived();
      const msg =
        action.type === "node"
          ? `Se deshizo la ubicación ${action.nodeId}.`
          : action.type === "edge"
            ? `Se deshizo el último pasillo agregado.`
            : `Se deshizo la ampliación del almacén (vuelve a ${data.rows} filas · ${KF.formatNum(data.ids.length)} nodos).`;
      return { ok: true, message: msg, removedNodes: rmNodes };
    }

    async function resetToBase() {
      // 1. Intentar restablecer data/ vía servidor Python (/api/dataset/restablecer o puerto 8501)
      const rstUrls = isHttp
        ? ["/api/dataset/restablecer", "http://127.0.0.1:8501/api/dataset/restablecer"]
        : ["http://127.0.0.1:8501/api/dataset/restablecer"];
      for (const u of rstUrls) {
        try {
          const resp = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
          if (resp.ok) {
            await KF.loadDataset();
            return { ok: true, message: "Carpeta data/ y aplicación restablecidas al dataset original (1 800 nodos · 3 515 pasillos)." };
          }
        } catch (_) {}
      }

      // Si hay carpeta local vinculada con respaldo .original_backup, restaurarla
      if (data._dirHandle) {
        try {
          const bkp = await data._dirHandle.getDirectoryHandle(".original_backup", { create: false });
          const fn = await (await bkp.getFileHandle("nodos.csv")).getFile();
          const fa = await (await bkp.getFileHandle("aristas.csv")).getFile();
          const nTxt = (await fn.text()).replace(/^\uFEFF/, "").trim();
          const aTxt = (await fa.text()).replace(/^\uFEFF/, "").trim();
          global.KIVAFLOW_CSV = { nodos: nTxt, aristas: aTxt };
          const prevHandle = data._dirHandle;
          const fresh = await KF.loadDataset();
          fresh._dirHandle = prevHandle;
          await fresh.syncToDataFolder();
          return { ok: true, message: "Carpeta data/ restaurada al dataset original (1 800 nodos · 3 515 pasillos)." };
        } catch (_) {}
      }

      while (data.undoStack.length > 0) {
        undoLastEdit();
      }
      // Además limpiar cualquier nodo fuera de la cuadrícula original 45x40 en caso viniera pre-editado
      if (data.nodeList.length !== baseNodesCount || data.aristas.length !== baseEdgesCount) {
        const validBaseNode = (n) => /^F\d{2}_C\d{2}$/.test(n.id) && Number.isInteger(n.fila) && n.fila < 45 && Number.isInteger(n.col) && n.col < 40;
        const keepIds = new Set(data.nodeList.filter(validBaseNode).map((n) => n.id));
        data.nodeList = data.nodeList.filter((n) => keepIds.has(n.id));
        for (const k of Object.keys(data.nodos)) {
          if (!keepIds.has(k)) delete data.nodos[k];
        }
        data.racks = data.racks.filter((id) => keepIds.has(id));
        data.racksPicking = data.racksPicking.filter((id) => keepIds.has(id));
        data.estaciones = data.estaciones.filter((id) => keepIds.has(id));
        data.estacionesDespacho = data.estacionesDespacho.filter((id) => keepIds.has(id));
        data.aristas = data.aristas.filter((e) => keepIds.has(e.u) && keepIds.has(e.v) && !e.esPersonalizado && /^P[HV]\d{2}$/.test(e.pasillo));
        data.edgeMap = new Map(data.aristas.map((e) => [e.key, e]));
        data.zoneCounts = {};
        for (const n of data.nodeList) data.zoneCounts[n.zona] = (data.zoneCounts[n.zona] || 0) + 1;
        data.freqCounts = { Baja: 0, Media: 0, Alta: 0 };
        for (const e of data.aristas) data.freqCounts[e.frec] = (data.freqCounts[e.frec] || 0) + 1;
      }
      data.nextCustomId = 1;
      data.rows = 45;
      data.cols = baseCols;
      data.changeLog = [];
      rebuildDerived();
      await syncToDataFolder();
      return { ok: true, message: "Dataset restablecido al grafo original (1 800 nodos · 3 515 pasillos)." };
    }

    function exportGraphCSV() {
      const { nodosCsv, aristasCsv } = serializeDataset();
      function dl(name, content) {
        const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      dl("nodos.csv", nodosCsv);
      setTimeout(() => dl("aristas.csv", aristasCsv), 220);
    }

    const data = {
      nodos,
      nodeList,
      ids: nodeList.map((n) => n.id),
      aristas,
      edgeMap,
      estaciones,
      estacionesDespacho,
      racks,
      racksPicking,
      skuMap,
      nearestRackForSku,
      zoneCounts,
      freqCounts,
      graphs,
      buildCapacities,
      rows: initialRows,
      cols: baseCols,
      baseNodesCount,
      baseEdgesCount,
      addedNodes: nodeList.length - baseNodesCount,
      addedEdges: aristas.length - baseEdgesCount,
      isEdited: initiallyEdited,
      syncState: initiallyEdited ? "synced_disk" : "base",
      lastSavedAt: null,
      changeLog: [],
      opsSummary: {
        nodosAnadidos: Math.max(0, nodeList.length - baseNodesCount),
        nodosQuitados: Math.max(0, baseNodesCount - nodeList.length),
        pasillosAnadidos: Math.max(0, aristas.length - baseEdgesCount),
        pasillosQuitados: Math.max(0, baseEdgesCount - aristas.length),
      },
      nextCustomId: maxCustomIdx + 1,
      undoStack: [],
      _dirHandle: null,
      _initialRawNodos: !initiallyEdited ? nodosText : null,
      _initialRawAristas: !initiallyEdited ? aristasText : null,
      addCustomNode,
      updateNode,
      connectIsolatedNodes,
      removeNode,
      addBulkNodes,
      removeBulkNodes,
      addCustomEdge,
      removeEdge,
      expandWarehouse,
      shrinkWarehouse,
      undoLastEdit,
      resetToBase,
      exportGraphCSV,
      serializeDataset,
      syncToDataFolder,
    };
    KF.DATA = data;
    return data;
  };
})(window);
