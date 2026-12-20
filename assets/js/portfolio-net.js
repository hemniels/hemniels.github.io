/* =========================================================
   Zeitreihentransformer in der Netzwerktechnik
   Statische Visualisierung: 24-h-Netzwerkmetriken mit
   Anomalie-Scores (vorab berechnet, ts-data.js).

   Keine Inferenz im Browser – die Seite rendert nur fixe
   Arrays und schaltet zwischen Metriken um.
   Vanilla JS ohne Abhängigkeiten.
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const NET = window.TS_DATA && window.TS_DATA.net;
  if (!NET) return;

  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (name, attrs) => {
    const el = document.createElementNS(NS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };

  const C = {
    line: "#b34a25",
    score: "#c0453a",
    grid: "rgba(74,66,55,0.13)",
    axis: "#8f8574",
    night: "rgba(74,66,55,0.07)",
    segFill: "rgba(192,69,58,0.10)",
    segEdge: "rgba(192,69,58,0.65)",
    thresh: "rgba(192,69,58,0.55)"
  };
  const MONO = "'JetBrains Mono', monospace";

  let state = { metric: "volumen", anomalies: true };

  function niceMax(v) {
    const steps = [10, 20, 50, 100, 200, 250, 500, 1000, 1500, 2000, 2500, 3000];
    for (const s of steps) if (v <= s) return s;
    return Math.ceil(v / 1000) * 1000;
  }

  function hourLabel(t) {
    const h = Math.floor(t / 12), m = (t % 12) * 5;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
  }

  /* ---------------- Haupt-Chart (Metrik) ---------------- */
  const svg = document.getElementById("netSvg");
  const W = 820, L = 64, R = 18, T = 34, B = 42;

  function drawNet() {
    if (!svg) return;
    const m = NET.metrics[state.metric];
    const vals = m.values;
    const N = vals.length;
    const plotW = W - L - R;
    const H = 310;
    const plotH = H - T - B;
    const maxV = niceMax(Math.max(...vals));

    const x = (i) => L + (i / (N - 1)) * plotW;
    const y = (v) => T + plotH - (v / maxV) * plotH;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";

    // Nachtphase (00–06 Uhr) dezent hinterlegen
    svg.appendChild(svgEl("rect", {
      x: x(0), y: T, width: x(71.9) - x(0), height: plotH, fill: C.night
    }));
    const nightLbl = svgEl("text", {
      x: x(36), y: T + 14, "text-anchor": "middle",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    nightLbl.textContent = "Nacht";
    svg.appendChild(nightLbl);

    // Y-Grid + Achsenbeschriftung
    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 4) * i;
      svg.appendChild(svgEl("line", {
        x1: L, y1: y(v), x2: W - R, y2: y(v),
        stroke: C.grid, "stroke-width": "1"
      }));
      const lbl = svgEl("text", {
        x: L - 8, y: y(v) + 3, "text-anchor": "end",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = Math.round(v);
      svg.appendChild(lbl);
    }

    // X-Ticks alle 3 Stunden
    for (let t = 0; t <= N; t += 36) {
      const lbl = svgEl("text", {
        x: x(Math.min(t, N - 1)), y: T + plotH + 18, "text-anchor": "middle",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = hourLabel(Math.min(t, N - 1));
      svg.appendChild(lbl);
    }

    // Ereignisfenster
    const segs = NET.segments[state.metric] || [];
    if (state.anomalies) {
      segs.forEach((s, idx) => {
        svg.appendChild(svgEl("rect", {
          x: x(s.start), y: T, width: Math.max(6, x(s.end) - x(s.start)),
          height: plotH, fill: C.segFill, stroke: C.segEdge,
          "stroke-width": "1", "stroke-dasharray": "4 3", rx: "3"
        }));
        svg.appendChild(svgEl("circle", {
          cx: (x(s.start) + x(s.end)) / 2, cy: T - 12, r: "9",
          fill: "#c0453a", stroke: "#fbf8f2", "stroke-width": "1.2"
        }));
        const num = svgEl("text", {
          x: (x(s.start) + x(s.end)) / 2, y: T - 8, "text-anchor": "middle",
          fill: "#ffffff", "font-size": "10", "font-weight": "700", "font-family": MONO
        });
        num.textContent = String(idx + 1);
        svg.appendChild(num);
      });
    }

    // Metrik-Kurve
    svg.appendChild(svgEl("polyline", {
      points: vals.map((v, i) => `${x(i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.line, "stroke-width": "2",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    const unitLbl = svgEl("text", {
      x: W - R, y: 14, "text-anchor": "end",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    unitLbl.textContent = m.unit;
    svg.appendChild(unitLbl);
  }

  /* ---------------- Score-Chart ---------------- */
  const sSvg = document.getElementById("scoreSvg");
  const SW = 820, SL = 64, SR = 18, ST = 16, SB = 34;

  function drawScore() {
    if (!sSvg) return;
    const scores = NET.scores[state.metric];
    const N = scores.length;
    const H = 150;
    const plotW = SW - SL - SR;
    const plotH = H - ST - SB;

    const x = (i) => SL + (i / (N - 1)) * plotW;
    const y = (v) => ST + plotH - (v / 1.0) * plotH;

    sSvg.setAttribute("viewBox", `0 0 ${SW} ${H}`);
    sSvg.innerHTML = "";

    // Y-Grid (0 / 0.5 / 1)
    [0, 0.5, 1].forEach((v) => {
      sSvg.appendChild(svgEl("line", {
        x1: SL, y1: y(v), x2: SW - SR, y2: y(v),
        stroke: C.grid, "stroke-width": "1"
      }));
      const lbl = svgEl("text", {
        x: SL - 8, y: y(v) + 3, "text-anchor": "end",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = v.toFixed(1);
      sSvg.appendChild(lbl);
    });

    // Ereignisfenster auch hier markieren
    const segs = NET.segments[state.metric] || [];
    if (state.anomalies) {
      segs.forEach((s) => {
        sSvg.appendChild(svgEl("rect", {
          x: x(s.start), y: ST, width: Math.max(6, x(s.end) - x(s.start)),
          height: plotH, fill: C.segFill, rx: "3"
        }));
      });
    }

    // Schwellenlinie
    sSvg.appendChild(svgEl("line", {
      x1: SL, y1: y(NET.thresh), x2: SW - SR, y2: y(NET.thresh),
      stroke: C.thresh, "stroke-width": "1.2", "stroke-dasharray": "5 4"
    }));
    const thLbl = svgEl("text", {
      x: SW - SR, y: y(NET.thresh) - 5, "text-anchor": "end",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    thLbl.textContent = "Schwelle " + NET.thresh.toFixed(2);
    sSvg.appendChild(thLbl);

    // Score-Kurve
    sSvg.appendChild(svgEl("polyline", {
      points: scores.map((v, i) => `${x(i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.score, "stroke-width": "1.8",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    const xT = svgEl("text", {
      x: SL + plotW / 2, y: H - 4, "text-anchor": "middle",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    xT.textContent = "Anomalie-Score (normierter Prognosefehler)";
    sSvg.appendChild(xT);
  }

  /* ---------------- Ereignisliste ---------------- */
  function drawSegList() {
    const list = document.getElementById("segList");
    if (!list) return;
    const segs = NET.segments[state.metric] || [];
    list.innerHTML = "";
    segs.forEach((s, idx) => {
      const li = document.createElement("li");
      const badge = document.createElement("span");
      badge.className = "seg-badge";
      badge.textContent = String(idx + 1);
      const txt = document.createElement("span");
      txt.textContent = s.label;
      li.appendChild(badge);
      li.appendChild(txt);
      list.appendChild(li);
    });
    list.style.display = state.anomalies ? "grid" : "none";
  }

  function drawAll() {
    drawNet();
    drawScore();
    drawSegList();
  }

  /* ---------------- Steuerung ---------------- */
  const mWrap = document.getElementById("metricToggle");
  if (mWrap) {
    mWrap.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        mWrap.querySelectorAll("button").forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        state.metric = btn.dataset.metric;
        drawAll();
      });
    });
  }

  const anomBtn = document.getElementById("toggleAnom");
  if (anomBtn) {
    anomBtn.addEventListener("click", () => {
      state.anomalies = !state.anomalies;
      anomBtn.setAttribute("aria-pressed", String(state.anomalies));
      anomBtn.textContent = state.anomalies ? "Ereignisse ausblenden" : "Ereignisse einblenden";
      drawAll();
    });
  }

  drawAll();
});
