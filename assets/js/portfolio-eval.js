/* =========================================================
   Evaluation Suite – Visualisierungen
   1) Suite-Lauf im Terminal (typisierte Beispiel-Ausgabe)
   2) Rolling-Origin-Backtesting-Schema (SVG, Fold-Slider)
   3) Modellvergleich als Balken (SVG, Metrik-Umschalter)
   Vanilla JS ohne Abhängigkeiten; respektiert
   prefers-reduced-motion (statische Anzeige statt Typing).
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------
     1) Suite-Terminal
     --------------------------------------------------------- */
  const termBody = document.getElementById("suiteTerminal");
  const replayBtn = document.getElementById("suiteReplay");

  const C = {
    prompt: "t-prompt",
    cmd: "t-cmd",
    ok: "t-ok",
    dim: "t-dim"
  };

  const SUITE_LINES = [
    [{ c: C.prompt, t: "$ " }, { c: C.cmd, t: "eval-suite run --config backtest.yaml" }],
    [{ c: "", t: "" }],
    [{ c: "", t: "[1/4] Datensatz laden ............ ok (14.400 Punkte · 5-min-Raster)" }],
    [{ c: "", t: "[2/4] Baseline: saisonale Naiv-Prognose · MASE-Referenz gesetzt" }],
    [{ c: "", t: "[3/4] Rolling-Origin-Backtesting (8 Folds)" }],
    [{ c: "", t: "" }],
    [{ c: "", t: "  fold 1/8  MAE 0.31  RMSE 0.42  MASE 0.87  sMAPE 6.1%   ✓" }],
    [{ c: "", t: "  fold 2/8  MAE 0.29  RMSE 0.40  MASE 0.81  sMAPE 5.7%   ✓" }],
    [{ c: "", t: "  fold 3/8  MAE 0.33  RMSE 0.45  MASE 0.92  sMAPE 6.4%   ✓" }],
    [{ c: "", t: "  fold 4/8  MAE 0.30  RMSE 0.41  MASE 0.84  sMAPE 5.9%   ✓" }],
    [{ c: "", t: "  fold 5/8  MAE 0.34  RMSE 0.47  MASE 0.96  sMAPE 6.8%   ✓" }],
    [{ c: "", t: "  fold 6/8  MAE 0.31  RMSE 0.43  MASE 0.88  sMAPE 6.2%   ✓" }],
    [{ c: "", t: "  fold 7/8  MAE 0.35  RMSE 0.49  MASE 1.01  sMAPE 7.0%   ✓" }],
    [{ c: "", t: "  fold 8/8  MAE 0.32  RMSE 0.44  MASE 0.90  sMAPE 6.3%   ✓" }],
    [{ c: "", t: "" }],
    [{ c: "", t: "[4/4] Diebold-Mariano vs. Baseline ... p = 0.003" }],
    [{ c: C.ok, t: "✓ 8/8 Folds bestanden" }, { c: "", t: " · Modell schlägt Baseline signifikant" }],
    [{ c: "", t: "→ report.json · report.md geschrieben · Dauer 2.1 s" }],
    [{ c: C.dim, t: "# Beispiel-Report mit simulierten Werten zur Illustration" }]
  ];

  function renderStatic() {
    if (!termBody) return;
    termBody.innerHTML = "";
    SUITE_LINES.forEach((segs) => {
      segs.forEach((s) => {
        const span = document.createElement("span");
        if (s.c) span.className = s.c;
        // "✓" als eigenes Element einfärben, wenn in Fließtext enthalten
        if (s.c === "" && s.t.includes("✓") && !s.t.startsWith("✓")) {
          const parts = s.t.split("✓");
          span.appendChild(document.createTextNode(parts[0]));
          const okEl = document.createElement("span");
          okEl.className = C.ok;
          okEl.textContent = "✓";
          span.appendChild(okEl);
          if (parts[1]) span.appendChild(document.createTextNode(parts[1]));
        } else {
          span.textContent = s.t;
        }
        termBody.appendChild(span);
      });
      termBody.appendChild(document.createTextNode("\n"));
    });
  }

  function typeSuite() {
    if (!termBody) return;
    if (REDUCED) { renderStatic(); return; }

    let timer = null;
    termBody.innerHTML = "";
    const cursor = document.createElement("span");
    cursor.className = "typing-cursor";
    cursor.setAttribute("aria-hidden", "true");

    let li = 0;
    const nextLine = () => {
      if (li >= SUITE_LINES.length) {
        cursor.remove();
        return;
      }
      const segs = SUITE_LINES[li];
      segs.forEach((s) => {
        const span = document.createElement("span");
        if (s.c) span.className = s.c;
        span.textContent = s.t;
        termBody.appendChild(span);
      });
      // Einzelne ✓ im Fließtext einfärben
      if (segs.length === 1 && segs[0].c === "" && segs[0].t.includes("✓") && !segs[0].t.startsWith("✓")) {
        const span = termBody.lastChild;
        const parts = segs[0].t.split("✓");
        span.textContent = parts[0];
        const okEl = document.createElement("span");
        okEl.className = C.ok;
        okEl.textContent = "✓";
        span.appendChild(okEl);
        if (parts[1]) span.appendChild(document.createTextNode(parts[1]));
      }
      termBody.appendChild(document.createTextNode("\n"));
      termBody.appendChild(cursor);
      li++;
      const delay = segs.length === 1 && segs[0].t === "" ? 60 : 90 + Math.random() * 90;
      timer = setTimeout(nextLine, delay);
    };

    if (timer) clearTimeout(timer);
    nextLine();
  }

  if (termBody) {
    renderStatic();
    if (!REDUCED) {
      // Sanfter Einstieg: erst tippen, wenn die Seite kurz sichtbar war
      setTimeout(typeSuite, 400);
    }
  }
  if (replayBtn) {
    replayBtn.addEventListener("click", typeSuite);
  }

  /* ---------------------------------------------------------
     2) Rolling-Origin-Backtesting-Schema
     --------------------------------------------------------- */
  const btSvg = document.getElementById("backtestSvg");
  const foldSlider = document.getElementById("foldSlider");
  const foldValue = document.getElementById("foldValue");

  const NS = "http://www.w3.org/2000/svg";
  const BT = { N: 96, TRAIN: 48, TEST: 12, LEFT: 76, RIGHT: 16, TOP: 14, ROW_H: 30, GAP: 9 };

  function svgEl(name, attrs) {
    const el = document.createElementNS(NS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  function drawBacktest(folds) {
    if (!btSvg) return;
    const w = 800;
    const plotW = w - BT.LEFT - BT.RIGHT;
    const stride = Math.floor((BT.N - BT.TRAIN - BT.TEST) / (folds - 1));
    const rowsH = folds * (BT.ROW_H + BT.GAP) - BT.GAP;
    const height = BT.TOP + rowsH + 34;
    btSvg.setAttribute("viewBox", `0 0 ${w} ${height}`);
    btSvg.innerHTML = "";

    const x = (t) => BT.LEFT + (t / BT.N) * plotW;

    // Gridlines (Zeitachse)
    for (let t = 0; t <= BT.N; t += 24) {
      btSvg.appendChild(svgEl("line", {
        x1: x(t), y1: BT.TOP, x2: x(t), y2: BT.TOP + rowsH + 6,
        stroke: "rgba(74,66,55,0.13)", "stroke-width": "1"
      }));
      const lbl = svgEl("text", {
        x: x(t), y: BT.TOP + rowsH + 20, "text-anchor": "middle",
        fill: "#8f8574", "font-size": "10",
        "font-family": "'JetBrains Mono', monospace"
      });
      lbl.textContent = "t=" + t;
      btSvg.appendChild(lbl);
    }

    for (let i = 0; i < folds; i++) {
      const o = i * stride;
      const y = BT.TOP + i * (BT.ROW_H + BT.GAP);
      // Train
      btSvg.appendChild(svgEl("rect", {
        x: x(o), y: y, width: x(o + BT.TRAIN) - x(o), height: BT.ROW_H,
        fill: "rgba(62,110,142,0.16)", stroke: "rgba(62,110,142,0.4)",
        "stroke-width": "1", rx: "3"
      }));
      // Test
      btSvg.appendChild(svgEl("rect", {
        x: x(o + BT.TRAIN), y: y, width: x(o + BT.TEST + BT.TRAIN) - x(o + BT.TRAIN), height: BT.ROW_H,
        fill: "rgba(62,110,142,0.5)", stroke: "rgba(62,110,142,0.7)",
        "stroke-width": "1", rx: "3"
      }));
      // Origin-Marker
      btSvg.appendChild(svgEl("circle", {
        cx: x(o), cy: y + BT.ROW_H / 2, r: "4",
        fill: "#b34a25", stroke: "#fbf8f2", "stroke-width": "1.2"
      }));
      // Label
      const lbl = svgEl("text", {
        x: BT.LEFT - 12, y: y + BT.ROW_H / 2 + 4, "text-anchor": "end",
        fill: "#8f8574", "font-size": "11",
        "font-family": "'JetBrains Mono', monospace"
      });
      lbl.textContent = "Fold " + (i + 1);
      btSvg.appendChild(lbl);
    }
  }

  if (btSvg && foldSlider) {
    const update = () => {
      const k = parseInt(foldSlider.value, 10);
      if (foldValue) foldValue.textContent = String(k);
      drawBacktest(k);
    };
    foldSlider.addEventListener("input", update);
    update();
  }

  /* ---------------------------------------------------------
     3) Modellvergleich (Balken)
     --------------------------------------------------------- */
  const mSvg = document.getElementById("metricsSvg");
  const toggleWrap = document.getElementById("metricToggle");

  const MODELS = [
    { name: "Naiv (Baseline)", vals: { MAE: 0.44, RMSE: 0.58, MASE: 1.24, sMAPE: 8.9 } },
    { name: "LSTM", vals: { MAE: 0.33, RMSE: 0.45, MASE: 0.93, sMAPE: 6.6 } },
    { name: "Transformer", vals: { MAE: 0.31, RMSE: 0.42, MASE: 0.87, sMAPE: 6.1 } },
    { name: "Ensemble", vals: { MAE: 0.30, RMSE: 0.41, MASE: 0.84, sMAPE: 5.8 } }
  ];
  const METRIC_UNIT = { MAE: "", RMSE: "", MASE: "", sMAPE: " %" };

  function drawMetrics(metric) {
    if (!mSvg) return;
    const w = 800, left = 200, right = 64, top = 26, rowH = 36;
    const height = top + MODELS.length * rowH + 14;
    mSvg.setAttribute("viewBox", `0 0 ${w} ${height}`);
    mSvg.innerHTML = "";

    const maxV = Math.max(...MODELS.map((m) => m.vals[metric]));
    const bestV = Math.min(...MODELS.map((m) => m.vals[metric]));
    const plotW = w - left - right;

    // Hinweis
    const note = svgEl("text", {
      x: w - right, y: 16, "text-anchor": "end",
      fill: "#8f8574", "font-size": "10",
      "font-family": "'JetBrains Mono', monospace"
    });
    note.textContent = metric + " · niedriger = besser";
    mSvg.appendChild(note);

    MODELS.forEach((m, i) => {
      const y = top + i * rowH;
      const v = m.vals[metric];
      const isBest = v === bestV;
      const bw = Math.max(4, (v / maxV) * plotW);

      const lbl = svgEl("text", {
        x: left - 14, y: y + rowH / 2 + 4, "text-anchor": "end",
        fill: isBest ? "#b34a25" : "#8f8574", "font-size": "12",
        "font-family": "'JetBrains Mono', monospace", "font-weight": isBest ? "600" : "400"
      });
      lbl.textContent = m.name;
      mSvg.appendChild(lbl);

      mSvg.appendChild(svgEl("rect", {
        x: left, y: y + 7, width: bw, height: rowH - 16,
        fill: isBest ? "#b34a25" : "rgba(74,66,55,0.3)",
        rx: "3"
      }));

      const val = svgEl("text", {
        x: left + bw + 10, y: y + rowH / 2 + 4, "text-anchor": "start",
        fill: isBest ? "#b34a25" : "#4a4237", "font-size": "12",
        "font-family": "'JetBrains Mono', monospace", "font-weight": isBest ? "600" : "400"
      });
      val.textContent = v.toFixed(metric === "sMAPE" ? 1 : 2) + METRIC_UNIT[metric];
      mSvg.appendChild(val);
    });
  }

  if (mSvg && toggleWrap) {
    drawMetrics("MASE");
    toggleWrap.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleWrap.querySelectorAll("button").forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        drawMetrics(btn.dataset.metric);
      });
    });
  }
});
