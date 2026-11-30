/* =========================================================
   KivaFlow · Motor gráfico Canvas HiDPI + Reproductor
   Renderizado en 2 capas (base cacheada + capa dinámica 60fps)
   ========================================================= */
(function (global) {
  "use strict";

  const KF = (global.KF = global.KF || {});

  /* ---------- Iconografía vectorial estilo Figma UI3 / Lucide (trazo 1.75px) ---------- */
  const ICONS = {
    origin: `<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/>`,
    destination: `<path d="M8 14.2s4.4-4 4.4-7.2a4.4 4.4 0 1 0-8.8 0c0 3.2 4.4 7.2 4.4 7.2Z"/><circle cx="8" cy="7" r="1.6"/>`,
    alert: `<polygon points="5.3,2 10.7,2 14,5.3 14,10.7 10.7,14 5.3,14 2,10.7 2,5.3"/><path d="m6 6 4 4M10 6l-4 4"/>`,
    plus: `<rect x="2" y="2" width="12" height="12" rx="3"/><path d="M8 5.2v5.6M5.2 8h5.6"/>`,
    minus: `<rect x="2" y="2" width="12" height="12" rx="3"/><path d="M5.2 8h5.6"/>`,
    nodes: `<rect x="1.8" y="1.8" width="4.4" height="4.4" rx="1.1"/><rect x="9.8" y="1.8" width="4.4" height="4.4" rx="1.1"/><rect x="5.8" y="9.8" width="4.4" height="4.4" rx="1.1"/><path d="M4 6.2v1.6h8V6.2M8 7.8v2"/>`,
    node: `<circle cx="8" cy="8" r="3.2"/><path d="M8 1.6v2.6M8 11.8v2.6M1.6 8h2.6M11.8 8h2.6"/>`,
    edge: `<circle cx="3.6" cy="12.4" r="2.1"/><circle cx="12.4" cy="3.6" r="2.1"/><path d="M5.2 10.8 10.8 5.2"/>`,
    rows: `<rect x="2" y="2.3" width="12" height="2.8" rx="0.9"/><rect x="2" y="6.6" width="12" height="2.8" rx="0.9"/><rect x="2" y="10.9" width="12" height="2.8" rx="0.9"/>`,
    refresh: `<path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9L13.5 5.5"/><path d="M13.5 2.2v3.3h-3.3"/>`,
    save: `<path d="M12.5 14H3.5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h7l3 3v8a1 1 0 0 1-1 1Z"/><path d="M5.2 2v3.5h5.2V2M5.2 14V9.5h5.6V14"/>`,
    undo: `<path d="M3.5 6.5h6a3.5 3.5 0 1 1 0 7H6"/><path d="M6 4 3.5 6.5 6 9"/>`,
    reset: `<path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9L2.5 5.5"/><path d="M2.5 2.2v3.3h3.3"/>`,
    search: `<circle cx="7.2" cy="7.2" r="4.6"/><path d="m10.6 10.6 3.4 3.4"/>`,
    shuffle: `<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.5"/><circle cx="5.4" cy="5.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.6" cy="10.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/>`,
    focus: `<circle cx="8" cy="8" r="5.2"/><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/><path d="M8 1.3v2M8 12.7v2M1.3 8h2M12.7 8h2"/>`,
    trash: `<path d="M2.8 4.5h10.4M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4.4 4.5l.6 8.5a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1l.6-8.5"/>`,
    link: `<path d="M6.5 9.5 9.5 6.5"/><path d="m5.5 7-1.4 1.4a2.5 2.5 0 0 0 3.5 3.5L9 10.5M10.5 9l1.4-1.4a2.5 2.5 0 0 0-3.5-3.5L7 5.5"/>`,
    zoomIn: `<circle cx="7.2" cy="7.2" r="4.6"/><path d="m10.6 10.6 3.4 3.4M7.2 5.2v4M5.2 7.2h4"/>`,
    zoomOut: `<circle cx="7.2" cy="7.2" r="4.6"/><path d="m10.6 10.6 3.4 3.4M5.2 7.2h4"/>`,
    expand: `<path d="M10 2.3h3.7V6M6 13.7H2.3V10M13.7 2.3 9.4 6.6M2.3 13.7l4.3-4.3"/>`,
    clean: `<path d="M8 2.2 13.8 5 8 7.8 2.2 5 8 2.2Z"/><path d="m2.2 8 5.8 2.8L13.8 8"/><path d="m2.2 11 5.8 2.8 5.8-2.8"/>`,
    check: `<path d="m3.3 8.4 3.1 3.1 6.3-6.6"/>`,
    play: `<polygon points="4.8,3.2 12.6,8 4.8,12.8" fill="currentColor" stroke="none"/>`,
    pause: `<rect x="4.2" y="3.2" width="2.6" height="9.6" rx="0.8" fill="currentColor" stroke="none"/><rect x="9.2" y="3.2" width="2.6" height="9.6" rx="0.8" fill="currentColor" stroke="none"/>`,
  };

  KF.icon = function (name, size = 15) {
    const body = ICONS[name] || ICONS.node;
    return `<svg class="kf-icon" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };

  class WarehouseCanvas {
    constructor(canvas, data, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.data = data;
      this.opts = Object.assign(
        {
          width: 920,
          height: 580,
          padTop: 38,
          padBottom: 28,
          padLeft: 42,
          padRight: 24,
          strongCongestion: false,
          customLevels: null,
          focusZone: null,
          interactive: false,
          spacious: true,
          cleanBackdrop: false,
          zoom: 1,
          editMode: "Inicio",
          onNodeClick: null,
          onCanvasClick: null,
        },
        opts
      );

      this._zoom = this.opts.zoom || 1;
      this._spacious = this.opts.spacious !== false;
      this._cleanBackdrop = Boolean(this.opts.cleanBackdrop);
      this._highlightNodeId = null;

      if (!this.canvas.getAttribute("role")) this.canvas.setAttribute("role", "img");
      if (!this.canvas.getAttribute("aria-label")) {
        this.canvas.setAttribute(
          "aria-label",
          `Mapa interactivo del almacén KivaFlow (${data.ids.length} ubicaciones y ${data.aristas.length} pasillos)`
        );
      }

      this._lastOverlay = {};
      this._hoverNode = null;
      this._hoverCoord = null;
      this._baseCanvas = document.createElement("canvas");
      this._mountToolbar();
      this._resizeAndBuild();
      this._bindEvents();

      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(() => {
          const rectW = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect().width : this.canvas.getBoundingClientRect().width;
          if (rectW > 80 && Math.abs(rectW - this._wrapW) > 8) {
            this._resizeAndBuild();
            this.render(this._lastOverlay);
          }
        });
        this._ro.observe(this.canvas.parentElement || this.canvas);
      }
    }

    _mountToolbar() {
      const wrap = this.canvas.parentElement;
      if (!wrap || !wrap.classList.contains("canvas-wrap")) return;
      wrap.classList.add("has-map-toolbar");
      const oldBar = wrap.querySelector(".map-floating-toolbar");
      if (oldBar) oldBar.remove();

      const bar = document.createElement("div");
      bar.className = "map-floating-toolbar";
      bar.innerHTML = `
        <button type="button" class="map-tb-btn ${this._spacious ? "active" : ""}" data-mact="spacious" title="Alternar entre vista espaciada (filas separadas sin apretarse) y vista ajustada">
          ${KF.icon("expand", 13)} <span>${this._spacious ? "Espaciado amplio" : "Ajustado"}</span>
        </button>
        <button type="button" class="map-tb-btn ${this._cleanBackdrop ? "active" : ""}" data-mact="clean" title="Atenuar líneas de congestión de fondo para ver nodos y rutas más limpios">
          ${KF.icon("clean", 13)} <span>${this._cleanBackdrop ? "Fondo limpio" : "Tráfico"}</span>
        </button>
        <span class="map-tb-sep"></span>
        <button type="button" class="map-tb-btn" data-mact="zout" title="Alejar mapa">${KF.icon("zoomOut", 13)}</button>
        <button type="button" class="map-tb-btn map-tb-zoom-lbl" data-mact="zreset" title="Restablecer zoom a 100%">100%</button>
        <button type="button" class="map-tb-btn" data-mact="zin" title="Acercar mapa para mayor separación entre nodos">${KF.icon("zoomIn", 13)}</button>
      `;
      wrap.appendChild(bar);
      this._toolbarEl = bar;

      bar.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-mact]");
        if (!btn) return;
        ev.stopPropagation();
        const act = btn.dataset.mact;
        if (act === "spacious") {
          this._spacious = !this._spacious;
          btn.classList.toggle("active", this._spacious);
          btn.querySelector("span").textContent = this._spacious ? "Espaciado amplio" : "Ajustado";
        } else if (act === "clean") {
          this._cleanBackdrop = !this._cleanBackdrop;
          btn.classList.toggle("active", this._cleanBackdrop);
          btn.querySelector("span").textContent = this._cleanBackdrop ? "Fondo limpio" : "Tráfico";
        } else if (act === "zin") {
          this._zoom = Math.min(2.75, +(this._zoom + 0.25).toFixed(2));
        } else if (act === "zout") {
          this._zoom = Math.max(0.8, +(this._zoom - 0.25).toFixed(2));
        } else if (act === "zreset") {
          this._zoom = 1;
        }
        const zLbl = bar.querySelector(".map-tb-zoom-lbl");
        if (zLbl) zLbl.textContent = `${Math.round(this._zoom * 100)}%`;
        this._resizeAndBuild();
        this.render(this._lastOverlay);
      });
    }

    focusNode(nodeId) {
      this._highlightNodeId = nodeId;
      this.render(this._lastOverlay);
      const p = this.pos[nodeId];
      const wrap = this.canvas.parentElement;
      if (p && wrap) {
        const ratioY = p.y / this._logicalH;
        const ratioX = p.x / this._logicalW;
        wrap.scrollTo({
          top: Math.max(0, ratioY * this.canvas.clientHeight - wrap.clientHeight * 0.45),
          left: Math.max(0, ratioX * this.canvas.clientWidth - wrap.clientWidth * 0.45),
          behavior: "smooth",
        });
      }
    }

    _resizeAndBuild() {
      const wrap = this.canvas.parentElement;
      const rectW = wrap ? wrap.getBoundingClientRect().width : this.canvas.getBoundingClientRect().width;
      this._wrapW = rectW > 80 ? rectW : this.opts.width;

      // Garantizar separación generosa entre columnas y entre filas para que nunca se vea compacto
      const effectiveCols = Math.max(40, this.data.cols || 40);
      const effectiveRows = Math.max(15, this.data.rows || 45);
      const minCellH = this._spacious ? 13.5 : 8.2;
      const minCellW = this._spacious ? 22.0 : 18.0;

      this._logicalW = Math.round(Math.max(this.opts.width, this.opts.padLeft + this.opts.padRight + (effectiveCols - 1) * minCellW));
      this._logicalH = Math.round(
        this._spacious
          ? Math.max(this.opts.height, this.opts.padTop + this.opts.padBottom + (effectiveRows - 1) * minCellH)
          : Math.max(this.opts.height, 440)
      );

      this.aspect = this._logicalW / this._logicalH;
      const targetCssW = Math.round(this._wrapW * this._zoom);
      const targetCssH = Math.round(targetCssW / this.aspect);

      this.canvas.style.width = this._zoom > 1 ? `${targetCssW}px` : "100%";
      this.canvas.style.aspectRatio = `${this._logicalW} / ${this._logicalH}`;
      if (wrap && wrap.classList.contains("canvas-wrap")) {
        wrap.classList.toggle("is-scrollable-map", this._spacious && (effectiveRows > 38 || this._zoom > 1));
      }

      const baseScale = Math.min(Math.max(window.devicePixelRatio || 1, 2.0), 2.75);
      const pixelW = Math.min(3600, Math.round(Math.max(targetCssW, this._logicalW) * baseScale));
      const pixelH = Math.min(4800, Math.round(Math.max(targetCssH, this._logicalH) * baseScale));

      this.scaleX = pixelW / this._logicalW;
      this.scaleY = pixelH / this._logicalH;
      this.canvas.width = pixelW;
      this.canvas.height = pixelH;
      this._baseCanvas.width = pixelW;
      this._baseCanvas.height = pixelH;

      this.innerW = this._logicalW - this.opts.padLeft - this.opts.padRight;
      this.innerH = this._logicalH - this.opts.padTop - this.opts.padBottom;
      this.cellW = this.innerW / Math.max(1, effectiveCols - 1);
      this.cellH = this.innerH / Math.max(1, effectiveRows - 1);

      this.pos = {};
      for (const n of this.data.nodeList) {
        this.pos[n.id] = {
          x: this.opts.padLeft + n.col * this.cellW,
          y: this.opts.padTop + n.fila * this.cellH,
        };
      }
      this._buildBaseLayer();
    }

    _buildBaseLayer() {
      const ctx = this._baseCanvas.getContext("2d");
      const W = this._logicalW;
      const H = this._logicalH;
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
      ctx.fillStyle = KF.PALETA.TARJETA;
      ctx.fillRect(0, 0, W, H);

      // Bandas sutiles por zona + divisores arquitectónicos + etiquetas arriba
      const maxCol = Math.max(39, (this.data.cols || 40) - 1);
      const bands = [
        { name: "Recepción y Almacenamiento", c0: 0, c1: 12, bg: "rgba(0,41,107,0.025)" },
        { name: "Picking", c0: 13, c1: 26, bg: "rgba(51,101,160,0.032)" },
        { name: "Empaque y Despacho", c0: 27, c1: maxCol, bg: "rgba(242,232,207,0.18)" },
      ];
      for (const b of bands) {
        const x0 = this.opts.padLeft + (b.c0 - 0.42) * this.cellW;
        const x1 = this.opts.padLeft + (b.c1 + 0.42) * this.cellW;
        ctx.fillStyle = b.bg;
        ctx.fillRect(x0, this.opts.padTop - 8, x1 - x0, this.innerH + 16);
        ctx.fillStyle = KF.PALETA.TINTA;
        ctx.font = "700 11.5px Calibri, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(b.name, (x0 + x1) / 2, 19);
      }

      // Divisores verticales punteados entre zonas
      ctx.save();
      ctx.strokeStyle = "rgba(0, 41, 107, 0.14)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      for (const splitCol of [12.5, 26.5]) {
        const sx = this.opts.padLeft + splitCol * this.cellW;
        ctx.beginPath();
        ctx.moveTo(sx, this.opts.padTop - 8);
        ctx.lineTo(sx, this.opts.padTop + this.innerH + 8);
        ctx.stroke();
      }
      ctx.restore();

      // Coordenadas de plano (filas cada 5 o 10 según espaciado y columnas cada 5)
      const rowStep = this._spacious ? 5 : this.data.rows <= 55 ? 10 : 20;
      ctx.fillStyle = "rgba(81, 102, 130, 0.78)";
      ctx.font = "500 9px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let r = 0; r < this.data.rows; r += rowStep) {
        const y = this.opts.padTop + r * this.cellH;
        ctx.fillText(`F${String(r).padStart(2, "0")}`, this.opts.padLeft - 8, y);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let c = 0; c < this.data.cols; c += 5) {
        const x = this.opts.padLeft + c * this.cellW;
        ctx.fillText(`C${String(c).padStart(2, "0")}`, x, this.opts.padTop + this.innerH + 9);
      }
      ctx.textBaseline = "alphabetic";

      // Pasillos con separación visual respecto al centro del nodo (evita efecto de malla apretada)
      const palette = this.opts.strongCongestion
        ? KF.PALETA.CONGESTION
        : KF.PALETA.CONGESTION_SUAVE;
      const custom = this.opts.customLevels;
      const focus = this.opts.focusZone;
      const edgeGap = Math.min(2.6, Math.min(this.cellW, this.cellH) * 0.22);

      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = this._cleanBackdrop ? 0.28 : this.opts.strongCongestion ? 0.92 : 0.72;
      for (const level of ["Baja", "Media", "Alta"]) {
        ctx.beginPath();
        ctx.strokeStyle = palette[level];
        ctx.lineWidth = level === "Alta" ? 1.45 : level === "Media" ? 1.05 : 0.78;
        for (const e of this.data.aristas) {
          const lvl = custom ? custom.get(e.key) || "Baja" : e.frec;
          if (lvl !== level) continue;
          if (focus && (e.zonaOrigen !== focus || e.zonaDestino !== focus)) continue;
          const p1 = this.pos[e.u];
          const p2 = this.pos[e.v];
          if (!p1 || !p2) continue;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy);
          if (len <= edgeGap * 2.2) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
          } else {
            const ux = (dx / len) * edgeGap;
            const uy = (dy / len) * edgeGap;
            ctx.moveTo(p1.x + ux, p1.y + uy);
            ctx.lineTo(p2.x - ux, p2.y - uy);
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // Nodos: estaciones cuadradas uniformes en todas las filas, racks circulares nítidos, y nodos personalizados destacados
      const nodeR = Math.max(1.4, Math.min(2.3, Math.min(this.cellW, this.cellH) * 0.15));
      const stationHalf = Math.max(2.2, Math.min(3.1, Math.min(this.cellW, this.cellH) * 0.21));
      for (const n of this.data.nodeList) {
        const p = this.pos[n.id];
        if (!p) continue;
        const inFocus = !focus || n.zona === focus;
        if (n.esPersonalizado && !/^F\d+_C\d+$/.test(n.id)) {
          ctx.globalAlpha = inFocus ? 1 : 0.25;
          ctx.fillStyle = KF.PALETA.FRENTE;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.75;
          ctx.strokeStyle = KF.PALETA.TINTA;
          ctx.stroke();
        } else {
          ctx.fillStyle = KF.PALETA.ZONA[n.zona] || KF.PALETA.SUAVE;
          ctx.globalAlpha = inFocus ? (n.esEstacion ? 0.92 : 0.58) : 0.08;
          if (n.esEstacion) {
            ctx.fillRect(p.x - stationHalf, p.y - stationHalf, stationHalf * 2, stationHalf * 2);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, nodeR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    setEditMode(mode) {
      this.opts.editMode = mode || "Inicio";
      this._hoverCoord = null;
      this.render(this._lastOverlay);
    }

    refreshGraph() {
      this._resizeAndBuild();
      this.render(this._lastOverlay);
    }

    setFocusZone(zone) {
      this.opts.focusZone = zone || null;
      this._buildBaseLayer();
    }

    updateCustomLevels(levels, strong = true) {
      this.opts.customLevels = levels;
      this.opts.strongCongestion = strong;
      this._buildBaseLayer();
    }

    _canvasXY(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * (this._logicalW || this.opts.width),
        y: ((clientY - rect.top) / rect.height) * (this._logicalH || this.opts.height),
      };
    }

    _gridCoords(clientX, clientY) {
      const { x, y } = this._canvasXY(clientX, clientY);
      const rawCol = (x - this.opts.padLeft) / this.cellW;
      const rawRow = (y - this.opts.padTop) / this.cellH;
      if (rawRow < -0.6 || rawRow > this.data.rows - 0.4 || rawCol < -0.6 || rawCol > this.data.cols - 0.4) {
        return null;
      }
      const fila = Math.max(0, Math.min(this.data.rows - 1, Math.round(rawRow * 2) / 2));
      const col = Math.max(0, Math.min(this.data.cols - 1, Math.round(rawCol * 2) / 2));
      return {
        fila,
        col,
        x: this.opts.padLeft + col * this.cellW,
        y: this.opts.padTop + fila * this.cellH,
      };
    }

    _nearestNode(clientX, clientY) {
      const { x, y } = this._canvasXY(clientX, clientY);
      const rawCol = (x - this.opts.padLeft) / this.cellW;
      const rawRow = (y - this.opts.padTop) / this.cellH;
      if (rawRow < -0.6 || rawRow > this.data.rows - 0.4 || rawCol < -0.6 || rawCol > this.data.cols - 0.4) {
        return null;
      }
      let best = null;
      let bestD2 = Math.pow(Math.max(this.cellW, this.cellH) * 0.78, 2);
      const colInt = Math.max(0, Math.min(this.data.cols - 1, Math.round(rawCol)));
      const rowInt = Math.max(0, Math.min(this.data.rows - 1, Math.round(rawRow)));
      const gridId = `F${String(rowInt).padStart(2, "0")}_C${String(colInt).padStart(2, "0")}`;
      if (this.data.nodos[gridId] && this.pos[gridId]) {
        const gp = this.pos[gridId];
        const d2 = (gp.x - x) * (gp.x - x) + (gp.y - y) * (gp.y - y);
        if (d2 < bestD2) {
          best = this.data.nodos[gridId];
          bestD2 = d2;
        }
      }
      for (let i = 0; i < this.data.nodeList.length; i++) {
        const n = this.data.nodeList[i];
        if (!n.esPersonalizado && n.id === gridId) continue;
        const p = this.pos[n.id];
        if (!p) continue;
        const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d2 < bestD2) {
          bestD2 = d2;
          best = n;
        }
      }
      return best;
    }

    _nearestEdge(clientX, clientY) {
      const { x, y } = this._canvasXY(clientX, clientY);
      let bestEdge = null;
      let bestDist2 = 56; // ~7.5 px de radio de captura al pasillo
      for (let i = 0; i < this.data.aristas.length; i++) {
        const e = this.data.aristas[i];
        const p1 = this.pos[e.u];
        const p2 = this.pos[e.v];
        if (!p1 || !p2) continue;
        const vx = p2.x - p1.x;
        const vy = p2.y - p1.y;
        const len2 = vx * vx + vy * vy;
        if (len2 < 1e-6) continue;
        // Evitar capturar justo encima del centro del nodo extremo para permitir también clic en 2 nodos
        let t = ((x - p1.x) * vx + (y - p1.y) * vy) / len2;
        t = Math.max(0.12, Math.min(0.88, t));
        const px = p1.x + t * vx;
        const py = p1.y + t * vy;
        const d2 = (x - px) * (x - px) + (y - py) * (y - py);
        if (d2 < bestDist2) {
          bestDist2 = d2;
          bestEdge = e;
        }
      }
      return bestEdge;
    }

    _bindEvents() {
      const tooltip = document.getElementById("map-tooltip");

      this._onMove = (ev) => {
        const mode = this.opts.interactive ? this.opts.editMode : "Inicio";
        const isAddNode = mode === "AgregarNodo";
        const isRemNode = mode === "QuitarNodo";
        const isAddEdge = mode === "AgregarPasillo";
        const isRemEdge = mode === "QuitarPasillo";
        const edge = isRemEdge ? this._nearestEdge(ev.clientX, ev.clientY) : null;
        const node = this._nearestNode(ev.clientX, ev.clientY);
        const coord = isAddNode ? this._gridCoords(ev.clientX, ev.clientY) : null;
        const changed =
          (node ? node.id : null) !== (this._hoverNode ? this._hoverNode.id : null) ||
          (edge ? edge.key : null) !== (this._hoverEdge ? this._hoverEdge.key : null) ||
          (coord ? `${coord.fila},${coord.col}` : null) !==
            (this._hoverCoord ? `${this._hoverCoord.fila},${this._hoverCoord.col}` : null);
        this._hoverNode = node;
        this._hoverEdge = edge;
        this._hoverCoord = coord;
        if (changed) this.render(this._lastOverlay);

        const esc = KF.escapeHtml || ((s) => s);
        if (isAddNode && coord && tooltip) {
          const z = KF.inferZone ? KF.inferZone(coord.col) : "";
          tooltip.innerHTML = `<strong style="color:#FDC500">+ Añadir ubicación</strong> · fila ${coord.fila}, col ${coord.col}<br>${z} · Haz clic para crearla en data/nodos.csv`;
          tooltip.hidden = false;
        } else if (isRemEdge && edge && tooltip) {
          tooltip.innerHTML = `<strong style="color:#FFB4AB">− Quitar pasillo</strong> · ${esc(edge.u)} ↔ ${esc(edge.v)}<br>${edge.dist} m · Congestión ${esc(edge.frec)} · Clic para borrar de data/aristas.csv`;
          tooltip.hidden = false;
        } else if (node && tooltip) {
          const skuLine = node.sku ? `<br>SKU: <strong>${esc(node.sku)}</strong>` : "";
          let extraHint = "";
          if (isRemNode) {
            extraHint = `<br><span style="color:#FFB4AB">− Clic para quitar ${esc(node.id)} de data/nodos.csv</span>`;
          } else if (isAddEdge) {
            const fromId = this._lastOverlay && this._lastOverlay.pendingEdgeFrom;
            if (!fromId) {
              extraHint = `<br><span style="color:#FFE45C">Paso 1 de 2: clic para iniciar pasillo aquí</span>`;
            } else if (fromId !== node.id) {
              const fn = this.data.nodos[fromId];
              const dM = fn
                ? Math.hypot((fn.col - node.col) * 1.5, (fn.fila - node.fila) * 2.5).toFixed(2)
                : "";
              extraHint = `<br><span style="color:#FFE45C">Paso 2 de 2: unir ${esc(fromId)} ↔ ${esc(node.id)} (${dM} m)</span>`;
            }
          } else if (isRemEdge) {
            const fromId = this._lastOverlay && this._lastOverlay.pendingEdgeFrom;
            if (!fromId) {
              extraHint = `<br><span style="color:#FFB4AB">Clic en el pasillo o en sus 2 extremos para quitarlo</span>`;
            } else if (fromId !== node.id) {
              extraHint = `<br><span style="color:#FFB4AB">Paso 2 de 2: quitar pasillo ${esc(fromId)} ↔ ${esc(node.id)}</span>`;
            }
          }
          tooltip.innerHTML = `<strong>${esc(node.id)}</strong> · ${esc(node.zona)}<br>${esc(node.tipo)}${skuLine}${extraHint}`;
          tooltip.hidden = false;
        } else if (tooltip) {
          tooltip.hidden = true;
        }

        if (tooltip && !tooltip.hidden) {
          const left = Math.min(window.innerWidth - 295, ev.clientX + 14);
          const top = Math.min(window.innerHeight - 95, ev.clientY + 14);
          tooltip.style.left = `${left}px`;
          tooltip.style.top = `${top}px`;
        }
      };

      this._onLeave = () => {
        if (this._hoverNode || this._hoverCoord || this._hoverEdge) {
          this._hoverNode = null;
          this._hoverCoord = null;
          this._hoverEdge = null;
          this.render(this._lastOverlay);
        }
        if (tooltip) tooltip.hidden = true;
      };

      this._onClick = (ev) => {
        if (!this.opts.interactive) return;
        const edge = this.opts.editMode === "QuitarPasillo" ? this._nearestEdge(ev.clientX, ev.clientY) : null;
        const node = this._nearestNode(ev.clientX, ev.clientY);
        const coord = this._gridCoords(ev.clientX, ev.clientY);
        if (this.opts.onCanvasClick) {
          this.opts.onCanvasClick({ node, coord, edge });
          return;
        }
        if (node && this.opts.onNodeClick) this.opts.onNodeClick(node.id);
      };

      this.canvas.addEventListener("mousemove", this._onMove);
      this.canvas.addEventListener("mouseleave", this._onLeave);
      this.canvas.addEventListener("click", this._onClick);
    }

    destroy() {
      this.canvas.removeEventListener("mousemove", this._onMove);
      this.canvas.removeEventListener("mouseleave", this._onLeave);
      this.canvas.removeEventListener("click", this._onClick);
      if (this._ro) this._ro.disconnect();
      const tooltip = document.getElementById("map-tooltip");
      if (tooltip) tooltip.hidden = true;
    }

    render(overlay = {}) {
      this._lastOverlay = overlay;
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this._baseCanvas, 0, 0);
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);

      // 1. Mapa de calor de uso (en simulación)
      if (overlay.usageMap && overlay.maxUsage > 0) {
        for (const [key, count] of overlay.usageMap.entries()) {
          if (count <= 0) continue;
          const e = this.data.edgeMap.get(key);
          if (!e) continue;
          const ratio = Math.min(1, count / overlay.maxUsage);
          const p1 = this.pos[e.u];
          const p2 = this.pos[e.v];
          ctx.beginPath();
          ctx.strokeStyle =
            ratio > 0.66
              ? "rgba(193, 18, 31, 0.88)"
              : ratio > 0.33
              ? "rgba(224, 90, 43, 0.8)"
              : "rgba(51, 101, 160, 0.45)";
          ctx.lineWidth = 1.4 + ratio * 2.6;
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      // 2. Nodos visitados / relajados
      if (overlay.visited && overlay.visited.size > 0) {
        ctx.fillStyle = overlay.visitedColor || KF.PALETA.ALGORITMO_CLARO.bfs;
        for (const id of overlay.visited) {
          const p = this.pos[id];
          if (!p) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Frontera actual (ocre)
      if (overlay.frontier && overlay.frontier.size > 0) {
        ctx.fillStyle = KF.PALETA.FRENTE;
        for (const id of overlay.frontier) {
          const p = this.pos[id];
          if (!p) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Flujo acumulado / camino de aumento (Edmonds-Karp)
      if (overlay.flowEdges && overlay.flowEdges.size > 0) {
        ctx.lineCap = "round";
        for (const [key, amt] of overlay.flowEdges.entries()) {
          const e = this.data.edgeMap.get(key);
          if (!e) continue;
          const p1 = this.pos[e.u];
          const p2 = this.pos[e.v];
          ctx.beginPath();
          ctx.strokeStyle = "rgba(0, 41, 107, 0.55)";
          ctx.lineWidth = Math.min(4.2, 1.2 + amt * 0.9);
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      if (overlay.augmentingPath && overlay.augmentingPath.length > 1) {
        this._drawPolyline(ctx, overlay.augmentingPath, KF.PALETA.FRENTE, 3.4, false);
      }

      // 5. Corte mínimo (cuellos de botella)
      if (overlay.minCut && overlay.minCut.length > 0) {
        ctx.lineCap = "round";
        for (const c of overlay.minCut) {
          const p1 = this.pos[c.u];
          const p2 = this.pos[c.v];
          if (!p1 || !p2) continue;
          ctx.beginPath();
          ctx.strokeStyle = KF.PALETA.ALGORITMO.edmonds_karp;
          ctx.lineWidth = 4.2;
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      // 6. Rutas secundarias (ej. ruta original en historia)
      if (overlay.secondaryPath && overlay.secondaryPath.length > 1) {
        this._drawPolyline(
          ctx,
          overlay.secondaryPath,
          overlay.secondaryColor || "#A2412E",
          2.6,
          true
        );
      }

      // 7. Ruta principal
      if (overlay.path && overlay.path.length > 1) {
        this._drawPolyline(
          ctx,
          overlay.path,
          overlay.pathColor || KF.PALETA.ALGORITMO.bfs,
          3.4,
          false
        );
      }

      // 8. Operarios en movimiento (simulación o historia)
      if (overlay.workers && overlay.workers.length > 0) {
        for (const w of overlay.workers) {
          const p = this.pos[w.node];
          if (!p) continue;
          ctx.beginPath();
          ctx.fillStyle = w.color || KF.PALETA.TINTA;
          ctx.arc(p.x, p.y, w.radius || 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = "#FFFFFF";
          ctx.stroke();
        }
      }

      // 9. Corredor / nodo averiado o bloqueado
      if (overlay.blockedNodes && overlay.blockedNodes.length > 1) {
        const first = this.pos[overlay.blockedNodes[0]];
        const last = this.pos[overlay.blockedNodes[overlay.blockedNodes.length - 1]];
        if (first && last) {
          ctx.save();
          ctx.beginPath();
          ctx.strokeStyle = "rgba(193, 18, 31, 0.28)";
          ctx.lineWidth = 14;
          ctx.lineCap = "round";
          ctx.moveTo(first.x, first.y);
          ctx.lineTo(last.x, last.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.strokeStyle = KF.PALETA.ALGORITMO.edmonds_karp;
          ctx.lineWidth = 3.2;
          ctx.setLineDash([4, 4]);
          ctx.moveTo(first.x, first.y);
          ctx.lineTo(last.x, last.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      if (overlay.blockedNode && this.pos[overlay.blockedNode]) {
        this._drawBlockedBadge(ctx, this.pos[overlay.blockedNode], 8);
      }
      if (overlay.blockedList && overlay.blockedList.length > 0) {
        for (const bid of overlay.blockedList) {
          if (this.pos[bid]) this._drawBlockedBadge(ctx, this.pos[bid], 6.8);
        }
      }

      // 10. Destinos (numerados si hay varios)
      if (overlay.destinations && overlay.destinations.length > 0) {
        const showNums = overlay.destinations.length > 1;
        for (let i = 0; i < overlay.destinations.length; i++) {
          const p = this.pos[overlay.destinations[i]];
          if (!p) continue;
          ctx.save();
          ctx.shadowColor = "rgba(0, 41, 107, 0.25)";
          ctx.shadowBlur = 5;
          ctx.beginPath();
          ctx.fillStyle = "#FFFFFF";
          ctx.arc(p.x, p.y, showNums ? 7.4 : 6.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = KF.PALETA.TINTA;
          ctx.stroke();
          ctx.restore();
          if (showNums) {
            ctx.fillStyle = KF.PALETA.TINTA;
            ctx.font = "700 8.5px 'JetBrains Mono', Consolas, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(i + 1), p.x, p.y + 0.4);
            ctx.textBaseline = "alphabetic";
          }
        }
      }

      // 11. Inicio
      if (overlay.start && this.pos[overlay.start]) {
        const p = this.pos[overlay.start];
        ctx.save();
        ctx.shadowColor = "rgba(0, 41, 107, 0.35)";
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.fillStyle = KF.PALETA.TINTA;
        ctx.arc(p.x, p.y, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
        ctx.restore();
      }

      // 12. Vista previa de edición (+ Ubicación y + Pasillo) con paleta KivaFlow
      if (overlay.pendingEdgeFrom && this.pos[overlay.pendingEdgeFrom]) {
        const pFrom = this.pos[overlay.pendingEdgeFrom];
        if (this._hoverNode && this._hoverNode.id !== overlay.pendingEdgeFrom && this.pos[this._hoverNode.id]) {
          const pTo = this.pos[this._hoverNode.id];
          ctx.save();
          ctx.beginPath();
          ctx.strokeStyle = KF.PALETA.FRENTE;
          ctx.lineWidth = 4.6;
          ctx.moveTo(pFrom.x, pFrom.y);
          ctx.lineTo(pTo.x, pTo.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.strokeStyle = KF.PALETA.TINTA;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 4]);
          ctx.moveTo(pFrom.x, pFrom.y);
          ctx.lineTo(pTo.x, pTo.y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(pFrom.x, pFrom.y, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(253, 197, 0, 0.32)";
        ctx.fill();
        ctx.strokeStyle = KF.PALETA.TINTA;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      if (this.opts.interactive && this.opts.editMode === "QuitarPasillo" && this._hoverEdge) {
        const p1 = this.pos[this._hoverEdge.u];
        const p2 = this.pos[this._hoverEdge.v];
        if (p1 && p2) {
          ctx.save();
          ctx.beginPath();
          ctx.strokeStyle = "rgba(193, 18, 31, 0.28)";
          ctx.lineWidth = 9;
          ctx.lineCap = "round";
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.strokeStyle = KF.PALETA.ALGORITMO.edmonds_karp;
          ctx.lineWidth = 3.6;
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (this.opts.interactive && this.opts.editMode === "AgregarNodo" && this._hoverCoord) {
        const c = this._hoverCoord;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(253, 197, 0, 0.55)";
        ctx.fill();
        ctx.strokeStyle = KF.PALETA.TINTA;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else if (this.opts.interactive && this.opts.editMode === "QuitarNodo" && this._hoverNode && this.pos[this._hoverNode.id]) {
        const p = this.pos[this._hoverNode.id];
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(193, 18, 31, 0.22)";
        ctx.fill();
        ctx.strokeStyle = KF.PALETA.ALGORITMO.edmonds_karp;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (this._hoverNode && this.pos[this._hoverNode.id]) {
        const p = this.pos[this._hoverNode.id];
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
        ctx.strokeStyle = KF.PALETA.FRENTE;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // 13. Nodo enfocado desde la tabla de Mantenimiento de Nodos
      const focusId = overlay.highlightNode || this._highlightNodeId;
      if (focusId && this.pos[focusId] && this.data.nodos[focusId]) {
        const p = this.pos[focusId];
        const fn = this.data.nodos[focusId];
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(253, 197, 0, 0.25)";
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = KF.PALETA.FRENTE;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = KF.PALETA.FRENTE;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = KF.PALETA.TINTA;
        ctx.stroke();

        const lbl = `${fn.id} (F${fn.fila}, C${fn.col})`;
        ctx.font = "700 10.5px 'JetBrains Mono', Consolas, monospace";
        const tw = ctx.measureText(lbl).width + 14;
        const bx = Math.max(8, Math.min((this._logicalW || this.opts.width) - tw - 8, p.x - tw / 2));
        const by = p.y > 36 ? p.y - 29 : p.y + 13;
        ctx.fillStyle = KF.PALETA.TINTA;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, tw, 19, 5);
        else ctx.rect(bx, by, tw, 19);
        ctx.fill();
        ctx.fillStyle = KF.PALETA.FRENTE;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, bx + tw / 2, by + 9.5);
        ctx.restore();
      }
    }

    _drawBlockedBadge(ctx, p, r) {
      ctx.save();
      ctx.shadowColor = "rgba(193, 18, 31, 0.4)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.fillStyle = KF.PALETA.ALGORITMO.edmonds_karp;
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const d = r * 0.42;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - d, p.y - d);
      ctx.lineTo(p.x + d, p.y + d);
      ctx.moveTo(p.x + d, p.y - d);
      ctx.lineTo(p.x - d, p.y + d);
      ctx.stroke();
    }

    _drawPolyline(ctx, nodes, color, width, dashed) {
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (dashed) ctx.setLineDash([5, 5]);
      // Halo suave debajo para máxima legibilidad sobre el plano
      if (!dashed) {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
        ctx.lineWidth = width + 2.6;
        for (let i = 0; i < nodes.length; i++) {
          const p = this.pos[nodes[i]];
          if (!p) continue;
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      for (let i = 0; i < nodes.length; i++) {
        const p = this.pos[nodes[i]];
        if (!p) continue;
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- Controlador de reproducción reutilizable ---------- */
  class PlaybackController {
    constructor(container, totalFrames, onFrame, baseMs = 140) {
      this.container = container;
      this.total = Math.max(1, totalFrames);
      this.onFrame = onFrame;
      this.baseMs = baseMs;
      this.index = 0;
      this.speed = 1;
      this.playing = false;
      this.timer = null;

      this._renderUI();
      this._bindKeyboard();
      this.goTo(0);
    }

    _bindKeyboard() {
      this._onKeyDown = (ev) => {
        const tag = (ev.target && ev.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (ev.code === "Space") {
          ev.preventDefault();
          if (this.playing) this.pause();
          else this.play(this.speed || 1);
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          this.pause();
          this.goTo(this.index + 1);
        } else if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          this.pause();
          this.goTo(this.index - 1);
        } else if (ev.key === "r" || ev.key === "R") {
          this.pause();
          this.goTo(0);
        }
      };
      window.addEventListener("keydown", this._onKeyDown);
    }

    _renderUI() {
      this.container.innerHTML = `
        <div class="playback-bar">
          <div class="playback-btns">
            <button type="button" class="pb-btn" data-act="reset" title="Reiniciar (tecla R)">${KF.icon("reset", 14)}</button>
            <button type="button" class="pb-btn" data-speed="0.5">${KF.icon("play", 12)} 0.5×</button>
            <button type="button" class="pb-btn" data-speed="1" title="Reproducir / Pausar (Espacio)">${KF.icon("play", 12)} 1×</button>
            <button type="button" class="pb-btn" data-speed="2">${KF.icon("play", 12)} 2×</button>
            <button type="button" class="pb-btn" data-speed="4">${KF.icon("play", 12)} 4×</button>
            <button type="button" class="pb-btn" data-act="pause" title="Pausar (Espacio)">${KF.icon("pause", 13)}</button>
          </div>
          <input type="range" class="playback-slider" min="0" max="${this.total - 1}" value="0" aria-label="Progreso de animación" />
          <span class="playback-counter">1 / ${this.total}</span>
          <span class="pb-hint" title="Atajos: Espacio (play/pausa), ←/→ (paso), R (reiniciar)">Espacio · ← →</span>
        </div>
      `;
      this.slider = this.container.querySelector(".playback-slider");
      this.counter = this.container.querySelector(".playback-counter");
      this.speedBtns = Array.from(this.container.querySelectorAll("[data-speed]"));

      this.container.querySelector('[data-act="reset"]').addEventListener("click", () => {
        this.pause();
        this.goTo(0);
      });
      this.container.querySelector('[data-act="pause"]').addEventListener("click", () => {
        this.pause();
      });
      this.speedBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.play(parseFloat(btn.dataset.speed));
        });
      });
      this.slider.addEventListener("input", () => {
        this.pause();
        this.goTo(parseInt(this.slider.value, 10));
      });
    }

    goTo(idx) {
      this.index = Math.max(0, Math.min(this.total - 1, idx));
      this.slider.value = String(this.index);
      this.counter.textContent = `${this.index + 1} / ${this.total}`;
      this.onFrame(this.index);
    }

    play(speed = 1) {
      this.pause();
      this.speed = speed;
      this.playing = true;
      if (this.index >= this.total - 1) this.index = 0;
      this.speedBtns.forEach((b) =>
        b.classList.toggle("active", parseFloat(b.dataset.speed) === speed)
      );
      const tick = () => {
        if (!this.playing) return;
        this.goTo(this.index);
        if (this.index >= this.total - 1) {
          this.pause();
          return;
        }
        this.index++;
        this.timer = setTimeout(tick, Math.max(16, this.baseMs / this.speed));
      };
      tick();
    }

    pause() {
      this.playing = false;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.speedBtns.forEach((b) => b.classList.remove("active"));
    }

    destroy() {
      this.pause();
      if (this._onKeyDown) window.removeEventListener("keydown", this._onKeyDown);
    }
  }

  KF.WarehouseCanvas = WarehouseCanvas;
  KF.PlaybackController = PlaybackController;
})(window);
