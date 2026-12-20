#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Erzeugt das statische JS-Datenmodul `assets/js/ts-data.js` für die beiden
neuen Portfolio-Seiten (BA-Thesis LTMM-Forecast, Netzwerktechnik Atruvia).

Alle Daten sind vorab berechnete Beispielreihen (Seed 42, reproduzierbar)
und werden klar als illustrativ gekennzeichnet. Es findet KEINE Modell-
Inferenz im Browser statt – die Seite rendert nur die fixen Arrays.
"""
import numpy as np
import os

rng = np.random.default_rng(42)
OUT = "/home/z/my-project/download/portfolio-redesign/assets/js/ts-data.js"


# ---------------------------------------------------------------- Helfer ---
def ema(x, span):
    """Exponentieller Durchschnitt – wirkt wie geglättete Modellprognose."""
    a = 2.0 / (span + 1.0)
    y = np.empty_like(x)
    y[0] = x[0]
    for i in range(1, len(x)):
        y[i] = a * x[i] + (1 - a) * y[i - 1]
    return y


def band_for(fc, actual):
    """80-%-Band: Breite wächst mit dem Horizont, empirisch kalibriert
    auf ~80 % Band-Abdeckung der Ist-Werte (Multiplikator-Suche)."""
    resid = np.abs(actual - fc)
    sigma = 1.4826 * np.median(np.maximum(resid, 1e-9))
    h = len(fc)
    shape = (0.45 + 0.55 * (np.arange(1, h + 1) / h))
    best = None
    for m in [1.0, 1.15, 1.3, 1.5, 1.7, 1.9, 2.1, 2.35, 2.6, 2.9, 3.2]:
        w = 1.28 * sigma * shape * m + 0.004
        lo = np.maximum(0.004, fc - w)
        hi = fc + w
        cov = float(np.mean((actual >= lo) & (actual <= hi)))
        if best is None:
            best = (m, lo, hi, cov)
        if cov >= 0.78:
            best = (m, lo, hi, cov)
            break
    m, lo, hi, cov = best
    return lo, hi


def clean(x, nd=3):
    return [round(float(v), nd) for v in np.asarray(x).ravel()]


# ------------------------------------------------------- BA / LTMM-Daten ---
# Aktivitätsintensität: mittlere Beschleunigungsamplitude (in g) je 60-s-Fenster,
# simuliert im Stil des LTMM-Datensatzes (3D-Accelerometer, unterer Rücken).
# Ruhelage ~0.03–0.08 g, Gehen ~0.14–0.34 g, Übergänge kurz höher.

HIST = 180          # Kontextfenster: 180 min
HORIZONS = [30, 60, 120]

def sim_window(phases):
    """phases: Liste (dauer_min, kind). kind 'r' Ruhe, 'w' Gehen, 'u' unruhig."""
    vals = []
    for dur, kind in phases:
        if kind == "r":
            base = rng.uniform(0.032, 0.052)
            noise = 0.008
        elif kind == "u":
            base = rng.uniform(0.09, 0.13)
            noise = 0.03
        else:
            base = rng.uniform(0.17, 0.26)
            noise = 0.05
        # Gehen mit Schrittrhythmus-Modulation je Minute
        seg = base + noise * rng.standard_normal(dur)
        if kind == "w":
            seg += 0.02 * np.sin(2 * np.pi * np.arange(dur) / rng.uniform(2.5, 4.0))
        vals.append(seg)
    return np.concatenate(vals)


def phases_A():
    """Fenster A – strukturierter Vormittag: klarer Ruhe-/Geh-Rhythmus."""
    return [(14, "r"), (12, "w"), (8, "r"), (15, "w"), (10, "r"),
            (20, "w"), (12, "r"), (16, "w"), (11, "r"), (14, "w"),
            (18, "r"), (10, "w"), (20, "r")]


def phases_A_future(h):
    """Fortsetzung von A."""
    if h == 30:
        return [(12, "w"), (8, "r"), (10, "w")]
    if h == 60:
        return [(12, "w"), (8, "r"), (16, "w"), (9, "r"), (15, "w")]
    return [(12, "w"), (8, "r"), (16, "w"), (9, "r"), (15, "w"), (10, "r"),
            (14, "w"), (16, "r"), (12, "w"), (8, "r")]


def phases_B():
    """Fenster B – unregelmäßiger Nachmittag mit langer Gehphase am Ende."""
    return [(20, "r"), (6, "w"), (16, "r"), (9, "u"), (22, "r"),
            (14, "w"), (18, "r"), (8, "w"), (27, "r"), (12, "w"),
            (13, "r"), (15, "w")]


def phases_B_future(h):
    if h == 30:
        return [(16, "w"), (14, "r")]
    if h == 60:
        return [(16, "w"), (14, "r"), (10, "u"), (20, "r")]
    return [(16, "w"), (14, "r"), (10, "u"), (20, "r"), (12, "w"),
            (18, "r"), (10, "w"), (20, "r")]


def make_window(phases_fn, future_fn):
    hist = sim_window(phases_fn())
    assert len(hist) == HIST, len(hist)
    out = {"hist": clean(hist)}
    for h in HORIZONS:
        actual = sim_window(future_fn(h))
        assert len(actual) == h, (h, len(actual))
        # "Transformer-Prognose": Fortsetzung der Struktur, Rauschen geglättet,
        # leichter Lag typisch für autoregressive Mehrschritt-Rollouts
        smooth = ema(actual, span=max(3, h // 12))
        fc = 0.45 * actual + 0.55 * smooth
        fc = 0.9 * fc + 0.1 * ema(fc, 5)
        fc = np.maximum(0.004, fc + 0.004 * rng.standard_normal(h))
        lo, hi = band_for(fc, actual)
        cov = float(np.mean((actual >= lo) & (actual <= hi)))
        out[f"h{h}"] = {
            "actual": clean(actual),
            "fc": clean(fc),
            "lo": clean(lo),
            "hi": clean(hi),
        }
    return out


def make_rhythm():
    """72-h-Tagesrhythmik (10-min-Raster, 432 Punkte) mit Tag/Nacht-Muster."""
    n = 72 * 6
    t_h = np.linspace(0, 72, n)
    # zirkadiane Grundkomponente
    day = 0.10 + 0.11 * np.clip(np.sin((t_h - 6.2) / 24 * 2 * np.pi), 0, 1)
    # Gehphasen tagsüber, Sch(AF)laf nachts
    walk = np.zeros(n)
    for d in range(3):
        for (s, e, lvl) in [(7.5, 8.2, 0.30), (9.0, 9.5, 0.26), (10.5, 11.0, 0.24),
                            (12.0, 12.8, 0.28), (14.0, 14.6, 0.22), (16.0, 17.0, 0.30),
                            (18.5, 19.5, 0.32), (20.5, 21.0, 0.18)]:
            i0, i1 = int(s * 6) + d * 432 // 3, int(e * 6) + d * 432 // 3
            walk[i0:i1] = lvl
    v = day + walk + 0.014 * rng.standard_normal(n)
    # kurze nächtliche Aufwach-Spitzen (Tag 2, 02:30)
    v[int(26.5 * 6):int(26.7 * 6)] += 0.09
    v = np.maximum(0.018, v)
    return clean(v, 3)


# ------------------------------------------------------ Netzwerk-Daten -----
# 24 h Netzwerkmetriken im 5-min-Raster (288 Punkte) mit drei injizierten
# Ereignissen: Port-Scan (02:10), ungewöhnlicher Datentransfer (03:30-03:55),
# Lastspitze (14:30). Scores vorab berechnet (robuste Residuen-Skala).

N = 288
IDX = np.arange(N)
HOUR = IDX / 12.0

def smooth_walk(n, lo, hi):
    w = np.cumsum(rng.standard_normal(n + 20))
    w = w / max(np.abs(w).max(), 1e-9)
    core = w[20:]
    core = (core - core.min()) / (core.max() - core.min() + 1e-9)
    return lo + (hi - lo) * core

def base_day():
    v = np.zeros(N)
    for i in range(N):
        h = HOUR[i]
        if h < 6:
            b = 45
        elif h < 8:
            b = 45 + (h - 6) / 2 * 260
        elif h < 12:
            b = 320 + (h - 8) * 40
        elif h < 13:
            b = 480 - (h - 12) * 120          # Mittagstief
        elif h < 18:
            b = 470 + np.sin((h - 13) / 5 * np.pi) * 90
        elif h < 22:
            b = 500 - (h - 18) * 95
        else:
            b = 105 - (h - 22) * 12
        v[i] = b
    v += smooth_walk(N, -18, 28)
    v = np.maximum(18, v)
    return v

V_base = base_day()
drift_v = smooth_walk(N, -18, 28)
V_clean = np.maximum(18, V_base + drift_v)
F_clean = np.clip(V_clean / 5.2 + 6 + smooth_walk(N, -3, 6), 4, None)      # Flows in 1k
P_clean = np.clip(V_clean * 8.4 + smooth_walk(N, -350, 550), 150, None)    # Pakete in 1k

# Ereignisse injizieren (Indizes: 5-min-Raster) + Messrauschen
def idx_of(hour, minute=0):
    return int((hour * 60 + minute) / 5)

i_scan0, i_scan1 = idx_of(2, 10), idx_of(2, 20)      # Port-Scan, 10 min
i_exf0, i_exf1 = idx_of(3, 30), idx_of(3, 55) + 1    # Datentransfer, 25 min
i_peak0, i_peak1 = idx_of(14, 30), idx_of(14, 45)    # Lastspitze, 15 min

V = V_clean + rng.normal(0, 3.0, N)
F = F_clean + rng.normal(0, 0.8, N)
P = P_clean + rng.normal(0, 120, N)

V[i_scan0:i_scan1] += 26
F[i_scan0:i_scan1] += 34
P[i_scan0:i_scan1] += 170

exf_ramp = np.linspace(0.4, 1.0, i_exf1 - i_exf0)
V[i_exf0:i_exf1] += 150 * exf_ramp
F[i_exf0:i_exf1] += 7
P[i_exf0:i_exf1] += 420 * exf_ramp

peak_shape = np.array([0.55, 1.0, 0.72])
V[i_peak0:i_peak1] += 400 * peak_shape
F[i_peak0:i_peak1] += 22 * peak_shape
P[i_peak0:i_peak1] += 2600 * peak_shape

def score_of(x, x_clean, anomaly_idx):
    """Anomalie-Score aus normiertem Prognosefehler: Residuum gegen die
    (bekannte) Erwartungskurve, robust skaliert über Median/MAD der
    ereignisfreien Punkte – analog zur Bewertung in der Bibliothek."""
    resid = np.abs(x - x_clean)
    clean_mask = np.ones(N, dtype=bool)
    clean_mask[anomaly_idx] = False
    scale = 1.4826 * np.median(resid[clean_mask]) + 1e-9
    z = resid / scale
    return z / (z + 3.5)

ANOM_IDX = np.r_[i_scan0:i_scan1, i_exf0:i_exf1, i_peak0:i_peak1]
SCORES = {
    "volumen": score_of(V, V_clean, ANOM_IDX),
    "flows": score_of(F, F_clean, ANOM_IDX),
    "pakete": score_of(P, P_clean, ANOM_IDX),
}
THRESH = 0.5

SEGMENTS = {
    "volumen": [
        {"start": i_scan0, "end": i_scan1, "label": "Port-Scan · 02:10–02:20"},
        {"start": i_exf0, "end": i_exf1, "label": "Ungewöhnlicher Datentransfer · 03:30–03:55"},
        {"start": i_peak0, "end": i_peak1, "label": "Lastspitze · 14:30–14:45"},
    ],
    "flows": [
        {"start": i_scan0, "end": i_scan1, "label": "Port-Scan · 02:10–02:20"},
        {"start": i_peak0, "end": i_peak1, "label": "Lastspitze · 14:30–14:45"},
    ],
    "pakete": [
        {"start": i_exf0, "end": i_exf1, "label": "Ungewöhnlicher Datentransfer · 03:30–03:55"},
        {"start": i_peak0, "end": i_peak1, "label": "Lastspitze · 14:30–14:45"},
    ],
}

# Sanity: werden die Ereignisse über die Schwelle erkannt?
for k, sc in SCORES.items():
    for seg in SEGMENTS[k]:
        seg_peak = float(np.max(sc[seg["start"]:seg["end"]]))
        bg = float(np.percentile(np.delete(sc, np.r_[i_scan0:i_scan1, i_exf0:i_exf1, i_peak0:i_peak1]), 99))
        print(f"  {k:8s} {seg['label'][:36]:38s} peak={seg_peak:.2f}  bg99={bg:.2f}")

# ----------------------------------------------------------------- Output --
winA = make_window(phases_A, phases_A_future)
winB = make_window(phases_B, phases_B_future)

import json
segments_json = {k: [{"start": s["start"], "end": s["end"], "label": s["label"]} for s in v]
                 for k, v in SEGMENTS.items()}

js = f"""/* =========================================================
   ts-data.js – statische, vorab berechnete Zeitreihendaten
   Für die Portfolio-Seiten BA-Thesis (LTMM-Stil) und
   Netzwerktechnik (24-h-Netzwerkmetriken).

   WICHTIG: Illustrative Beispielreihen, deterministisch
   erzeugt (Seed 42) – keine Originaldaten der Thesis bzw.
   des Produkteinsatzes, keine Inferenz im Browser. Die Seite
   rendert ausschließlich diese fixen Arrays.
   Quelle des Generators: scripts/gen_ts_data.py
   ========================================================= */
window.TS_DATA = {{
  ba: {{
    unit: "g",
    dtMin: 60,
    histMin: {HIST},
    horizons: [{", ".join(str(h) for h in HORIZONS)}],
    windows: {{
      A: {{"label": "Fenster A – strukturierter Vormittag", "hist": {clean(winA["hist"])}, "h30": {json.dumps(winA["h30"])}, "h60": {json.dumps(winA["h60"])}, "h120": {json.dumps(winA["h120"])}}},
      B: {{"label": "Fenster B – unregelmäßiger Nachmittag", "hist": {clean(winB["hist"])}, "h30": {json.dumps(winB["h30"])}, "h60": {json.dumps(winB["h60"])}, "h120": {json.dumps(winB["h120"])}}}
    }},
    rhythm: {{"dtMin": 10, "hours": 72, "values": {clean(make_rhythm())}}}
  }},
  net: {{
    dtMin: 5,
    hours: 24,
    thresh: {THRESH},
    metrics: {{
      volumen: {{"label": "Volumen", "unit": "Mbit/s", "values": {clean(V, 1)}}},
      flows:   {{"label": "Verbindungen (Flows)", "unit": "k/Intervall", "values": {clean(F, 1)}}},
      pakete:  {{"label": "Pakete", "unit": "k/Intervall", "values": {clean(P, 0)}}}
    }},
    scores: {{
      volumen: {clean(SCORES["volumen"], 3)},
      flows: {clean(SCORES["flows"], 3)},
      pakete: {clean(SCORES["pakete"], 3)}
    }},
    segments: {json.dumps(segments_json)}
  }}
}};
"""

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(js)
print(f"\ngeschrieben: {OUT}  ({os.path.getsize(OUT)/1024:.1f} KB)")

# Qualitäts-Checks der BA-Bänder (aus denselben Objekten wie im Output)
for name, w in [("A", winA), ("B", winB)]:
    for h in HORIZONS:
        d = w[f"h{h}"]
        act = np.array(d["actual"]); lo = np.array(d["lo"]); hi = np.array(d["hi"]); fc = np.array(d["fc"])
        cov = float(np.mean((act >= lo) & (act <= hi)))
        mae = float(np.mean(np.abs(act - fc)))
        print(f"  BA {name} h={h:3d}: Band-Abdeckung {cov*100:5.1f}% · Prognose-MAE {mae:.3f} g")
