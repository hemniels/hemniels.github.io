/* =========================================================
   BA-Thesis: Deep-Learning-basierte Erkennung von Sturzgefährdung
   Zwei statische Visualisierungen (keine Inferenz im Browser):
   1) Forecast auf einem Sensor-Kanal: Kontext 128 Schritte,
      Horizonte 16/32/64 Schritte (Patch-Länge 16) – Transformer
      vs. LSTM-Autoencoder.
   2) Anomalieerkennung: Rekonstruktionsfehler je Fenster mit
      Grenzwert µ+3σ – Segment-Statistiken passend zur
      Patienten-Inferenz der Arbeit (CO005 / FL020).
   Die Kurven liegen als fixe Arrays in ts-data.js. Vanilla JS.
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const BA = window.TS_DATA && window.TS_DATA.ba;
  if (!BA) return;

  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (name, attrs) => {
    const el = document.createElementNS(NS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };

  /* Farben (v4-Palette: warmes Papier + technischer Kontrast) */
  const C = {
    hist: "#b34a25",
    actual: "#26221c",
    fcT: "#3e6e8e",
    fcL: "#8e8676",
    tauT: "#3e6e8e",
    tauL: "#8e8676",
    spike: "#b34a25",
    grid: "rgba(74,66,55,0.13)",
    axis: "#8f8574",
    now: "rgba(74,66,55,0.5)"
  };
  const MONO = "'JetBrains Mono', monospace";
  const fmt = (v) => (Math.round(v * 1000) / 1000).toFixed(3);

  const mse = (a, b) => {
    let s = 0;
    for (let i = 0; i < b.length; i++) { const d = a[i] - b[i]; s += d * d; }
    return s / b.length;
  };

  /* ============ Karte 1: Forecast (Sensor-Kanal) ============ */
  const svg = document.getElementById("fcSvg");
  const W = 820, L = 56, R = 18, T = 18, B = 46, H = 330;
  let state = { win: "A", h: 64 };

  function draw() {
    if (!svg) return;
    const win = BA.windows[state.win];
    const hist = win.hist;
    const fc = win["h" + state.h];
    const HISTN = BA.ctxLen;
    const total = HISTN + state.h;
    const plotW = W - L - R;
    const plotH = H - T - B;

    let maxV = 0.1;
    for (const arr of [hist, fc.fcT, fc.fcL, win.actual]) {
      for (const v of arr) { const a = Math.abs(v); if (a > maxV) maxV = a; }
    }
    maxV = Math.ceil(maxV * 5) / 5 + 0.1;

    const x = (t) => L + (t / total) * plotW;
    const y = (v) => T + plotH - ((v + maxV) / (2 * maxV)) * plotH;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";

    // Y-Grid + Labels (Z-Score, symmetrisch um 0)
    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 2) * (i - 2);
      svg.appendChild(svgEl("line", {
        x1: L, y1: y(v), x2: W - R, y2: y(v), stroke: C.grid, "stroke-width": "1"
      }));
      const lbl = svgEl("text", {
        x: L - 8, y: y(v) + 3, "text-anchor": "end",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = fmt(v);
      svg.appendChild(lbl);
    }

    // X-Ticks (Zeitschritte)
    const xStep = 32;
    for (let t = 0; t <= total; t += xStep) {
      const lbl = svgEl("text", {
        x: x(t), y: T + plotH + 18, "text-anchor": "middle",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = String(t);
      svg.appendChild(lbl);
    }
    const xTitle = svgEl("text", {
      x: L + plotW / 2, y: H - 6, "text-anchor": "middle",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    xTitle.textContent = "Zeitschritte · Kontext links von \u201eJetzt\u201c, Forecast rechts";
    svg.appendChild(xTitle);

    // Ist-Verlauf (Evaluation)
    svg.appendChild(svgEl("polyline", {
      points: win.actual.slice(0, state.h).map((v, i) => `${x(HISTN + i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.actual, "stroke-width": "1.6",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    // Forecast LSTM-Autoencoder (gestrichelt, warmgrau)
    svg.appendChild(svgEl("polyline", {
      points: fc.fcL.map((v, i) => `${x(HISTN + i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.fcL, "stroke-width": "1.8",
      "stroke-dasharray": "2 4", "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    // Forecast Transformer (gestrichelt, blau)
    svg.appendChild(svgEl("polyline", {
      points: fc.fcT.map((v, i) => `${x(HISTN + i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.fcT, "stroke-width": "2",
      "stroke-dasharray": "6 4", "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    // Kontext (Historie)
    svg.appendChild(svgEl("polyline", {
      points: hist.map((v, i) => `${x(i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.hist, "stroke-width": "2",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    // „Jetzt"-Linie
    svg.appendChild(svgEl("line", {
      x1: x(HISTN), y1: T - 2, x2: x(HISTN), y2: T + plotH,
      stroke: C.now, "stroke-width": "1.2", "stroke-dasharray": "4 4"
    }));
    const nowLbl = svgEl("text", {
      x: x(HISTN) - 6, y: T + 8, "text-anchor": "end",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    nowLbl.textContent = "Jetzt";
    svg.appendChild(nowLbl);

    // Kennzahlen: MSE je Modell im dargestellten Fenster
    const elT = document.getElementById("statMseT");
    const elL = document.getElementById("statMseL");
    const elHor = document.getElementById("statHorizon");
    const elCap = document.getElementById("fcCaption");
    if (elT) elT.textContent = fmt(mse(win.actual.slice(0, state.h), fc.fcT));
    if (elL) elL.textContent = fmt(mse(win.actual.slice(0, state.h), fc.fcL));
    if (elHor) elHor.textContent = state.h + " Schritte";
    if (elCap) elCap.textContent = win.label + " · Horizont " + state.h + " Schritte";
  }

  /* ============ Karte 2: Anomalieerkennung (µ+3σ) ============ */
  const anSvg = document.getElementById("anSvg");
  const AW = 820, AL = 60, AR = 18, AT = 18, AB = 46, AH = 300;
  let aState = { patient: "CO005" };

  function drawAnomaly() {
    if (!anSvg) return;
    const d = BA.anomaly[aState.patient];
    const n = d.n;
    const plotW = AW - AL - AR;
    const plotH = AH - AT - AB;

    let maxV = Math.max(d.tauL, ...d.l, ...d.t) * 1.06;
    const x = (i) => AL + (i / (n - 1)) * plotW;
    const y = (v) => AT + plotH - (v / maxV) * plotH;

    anSvg.setAttribute("viewBox", `0 0 ${AW} ${AH}`);
    anSvg.innerHTML = "";

    // Y-Grid + Labels
    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 4) * i;
      anSvg.appendChild(svgEl("line", {
        x1: AL, y1: y(v), x2: AW - AR, y2: y(v), stroke: C.grid, "stroke-width": "1"
      }));
      const lbl = svgEl("text", {
        x: AL - 8, y: y(v) + 3, "text-anchor": "end",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = (Math.round(v * 10) / 10).toFixed(1);
      anSvg.appendChild(lbl);
    }

    // X-Ticks (Fenster-Index)
    const xStep = n > 1200 ? 250 : 200;
    for (let i = 0; i <= n - 1 + xStep; i += xStep) {
      if (x(i) > AW - AR + 4) break;
      const lbl = svgEl("text", {
        x: x(Math.min(i, n - 1)), y: AT + plotH + 18, "text-anchor": "middle",
        fill: C.axis, "font-size": "10", "font-family": MONO
      });
      lbl.textContent = String(Math.min(i, n - 1));
      anSvg.appendChild(lbl);
    }
    const xTitle = svgEl("text", {
      x: AL + plotW / 2, y: AH - 6, "text-anchor": "middle",
      fill: C.axis, "font-size": "10", "font-family": MONO
    });
    xTitle.textContent = "Fenster-Index (Ausschnitt) · Rekonstruktionsfehler je Fenster";
    anSvg.appendChild(xTitle);

    // Grenzwert-Linien (µ+3σ)
    anSvg.appendChild(svgEl("line", {
      x1: AL, y1: y(d.tauL), x2: AW - AR, y2: y(d.tauL),
      stroke: C.tauL, "stroke-width": "1.3", "stroke-dasharray": "7 5", opacity: "0.9"
    }));
    const tauLlbl = svgEl("text", {
      x: AW - AR - 6, y: y(d.tauL) - 5, "text-anchor": "end",
      fill: C.tauL, "font-size": "10", "font-family": MONO
    });
    tauLlbl.textContent = "τ LSTM " + d.tauL.toFixed(4);
    anSvg.appendChild(tauLlbl);

    anSvg.appendChild(svgEl("line", {
      x1: AL, y1: y(d.tauT), x2: AW - AR, y2: y(d.tauT),
      stroke: C.tauT, "stroke-width": "1.3", "stroke-dasharray": "7 5", opacity: "0.9"
    }));
    const tauTlbl = svgEl("text", {
      x: AW - AR - 6, y: y(d.tauT) - 5, "text-anchor": "end",
      fill: C.tauT, "font-size": "10", "font-family": MONO
    });
    tauTlbl.textContent = "τ Transformer " + d.tauT.toFixed(4);
    anSvg.appendChild(tauTlbl);

    // Fehlerverläufe: LSTM (warmgrau) und Transformer (blau)
    anSvg.appendChild(svgEl("polyline", {
      points: d.l.map((v, i) => `${x(i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.fcL, "stroke-width": "1.2", opacity: "0.85",
      "stroke-linejoin": "round"
    }));
    anSvg.appendChild(svgEl("polyline", {
      points: d.t.map((v, i) => `${x(i)},${y(v)}`).join(" "),
      fill: "none", stroke: C.fcT, "stroke-width": "1.4",
      "stroke-linejoin": "round"
    }));

    // Anomalien (über τ) als Punkte markieren
    for (const [arr, col] of [[d.t, C.spike], [d.l, C.spike]]) {
      arr.forEach((v, i) => {
        if (v > (arr === d.t ? d.tauT : d.tauL)) {
          anSvg.appendChild(svgEl("circle", {
            cx: x(i), cy: y(v), r: "3.4", fill: col
          }));
        }
      });
    }

    // Kennzahlen: aus dem dargestellten Segment berechnet
    const mu3s = (arr) => {
      let s = 0, s2 = 0;
      for (const v of arr) { s += v; s2 += v * v; }
      const m = s / arr.length;
      const sd = Math.sqrt(s2 / arr.length - m * m);
      return m + 3 * sd;
    };
    const cnt = (arr, tau) => arr.filter((v) => v > tau).length;
    const elTT = document.getElementById("statTauT");
    const elTL = document.getElementById("statTauL");
    const elAn = document.getElementById("statAnom");
    const elCap = document.getElementById("anCaption");
    if (elTT) elTT.textContent = mu3s(d.t).toFixed(4);
    if (elTL) elTL.textContent = mu3s(d.l).toFixed(4);
    if (elAn) elAn.textContent = "Transformer " + cnt(d.t, mu3s(d.t)) + " · LSTM " + cnt(d.l, mu3s(d.l));
    if (elCap) elCap.textContent = "Patient " + aState.patient + " · Segment mit " + n + " Fenstern";
  }

  /* ---------------- Steuerung ---------------- */
  function wireToggle(id, attr, cb, redraw) {
    const wrap = document.getElementById(id);
    if (!wrap) return;
    wrap.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        wrap.querySelectorAll("button").forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        cb(btn.dataset[attr]);
        redraw();
      });
    });
  }

  wireToggle("windowToggle", "window", (w) => { state.win = w; }, draw);
  wireToggle("horizonToggle", "h", (h) => { state.h = parseInt(h, 10); }, draw);
  wireToggle("patientToggle", "patient", (p) => { aState.patient = p; }, drawAnomaly);

  draw();
  drawAnomaly();
});
