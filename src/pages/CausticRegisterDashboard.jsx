import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import "./CausticRegisterDashboard.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/caustic-register-csy";

// ⚠️ Adjust this to whatever route your router actually mounts
// <CausticRegister /> on — used by the "View" buttons below to jump
// straight to a flagged day. The register also needs to read this
// "date" query param on load (see the small addition shared alongside
// this file) for deep-linking to work.
const REGISTER_ROUTE = "/caustic-register-csy";

const DEFAULT_THRESHOLDS = {
  steepNaohMin: "", steepNaohMax: "",
  steepNa2co3Min: "", steepNa2co3Max: "",
  dissNaohMin: "", dissNaohMax: "",
  dissNa2co3Min: "", dissNa2co3Max: "",
};

function toNum(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function average(arr) {
  const nums = arr.filter((n) => n !== null);
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

function todayIso() {
  return new Date().toISOString().split("T")[0];
}

function formatDateDisplay(iso) {
  if (!iso) return "—";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function fmt(n, decimals = 2) {
  return n === null || n === undefined ? "—" : n.toFixed(decimals);
}

/* ── Reduce one saved report into the metrics the dashboard cares about ── */
function computeRecordMetrics(record) {
  const steepNaoh = average(record.steepRows.map((r) => toNum(r.naoh)));
  const steepNa2co3 = average(record.steepRows.map((r) => toNum(r.na2co3)));
  const dissNaoh = average(record.dissRows.map((r) => toNum(r.naoh)));
  const dissNa2co3 = average(record.dissRows.map((r) => toNum(r.na2co3)));
  const sampleNaoh = average(record.rightRows.slice(0, 12).map((r) => toNum(r.naoh)));
  const chemistSigned = ["A", "B", "C"].filter((s) => (record.chemist[s] || "").trim() !== "");
  return { ...record, steepNaoh, steepNa2co3, dissNaoh, dissNa2co3, sampleNaoh, chemistSigned };
}

function checkBound(list, r, label, value, min, max) {
  if (value === null) return;
  const lo = toNum(min);
  const hi = toNum(max);
  if (lo !== null && value < lo) list.push({ date: r.date, metric: label, value, bound: `below ${lo}`, type: "low" });
  if (hi !== null && value > hi) list.push({ date: r.date, metric: label, value, bound: `above ${hi}`, type: "high" });
}

/* ══════════════════════════════════════════
   Small dependency-free SVG trend chart
   (two series, e.g. Steep vs Dissolver)
══════════════════════════════════════════ */
function TrendChart({ title, unit, dates, seriesA, seriesB, labelA, labelB, colorA, colorB }) {
  const width = 640, height = 220;
  const padding = { top: 18, right: 16, bottom: 28, left: 42 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const allVals = [...seriesA, ...seriesB].filter((v) => v !== null);
  if (!allVals.length) {
    return (
      <div className="dash-chart-card">
        <div className="dash-chart-title">{title}</div>
        <div className="dash-chart-empty">No data in this date range yet.</div>
      </div>
    );
  }

  let min = Math.min(...allVals), max = Math.max(...allVals);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12;
  min -= pad; max += pad;

  const n = dates.length;
  const x = (i) => padding.left + (n <= 1 ? innerW / 2 : (innerW * i) / (n - 1));
  const y = (v) => padding.top + innerH - ((v - min) / (max - min)) * innerH;

  function pathFor(series) {
    let d = "", started = false;
    series.forEach((v, i) => {
      if (v === null) { started = false; return; }
      d += `${started ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
      started = true;
    });
    return d.trim();
  }

  const gridSteps = [0, 0.25, 0.5, 0.75, 1];
  const tickIdx = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div className="dash-chart-card">
      <div className="dash-chart-title">{title} <span className="dash-chart-unit">({unit})</span></div>
      <svg viewBox={`0 0 ${width} ${height}`} className="dash-chart-svg" preserveAspectRatio="xMidYMid meet">
        {gridSteps.map((t, i) => {
          const v = min + (max - min) * t;
          const yy = y(v);
          return (
            <g key={i}>
              <line x1={padding.left} y1={yy} x2={width - padding.right} y2={yy} className="dash-grid-line" />
              <text x={padding.left - 6} y={yy + 3} textAnchor="end" className="dash-axis-label">{v.toFixed(1)}</text>
            </g>
          );
        })}
        <path d={pathFor(seriesA)} className="dash-line" stroke={colorA} fill="none" />
        <path d={pathFor(seriesB)} className="dash-line" stroke={colorB} fill="none" />
        {seriesA.map((v, i) => (v === null ? null : <circle key={"a" + i} cx={x(i)} cy={y(v)} r="3" fill={colorA} />))}
        {seriesB.map((v, i) => (v === null ? null : <circle key={"b" + i} cx={x(i)} cy={y(v)} r="3" fill={colorB} />))}
        {tickIdx.map((i) => (
          <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className="dash-axis-label">
            {formatDateDisplay(dates[i]).replace(/\s\d{4}$/, "")}
          </text>
        ))}
      </svg>
      <div className="dash-chart-legend">
        <span><i style={{ background: colorA }} />{labelA}</span>
        <span><i style={{ background: colorB }} />{labelB}</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState(() => isoDaysAgo(30));
  const [toDate, setToDate] = useState(() => todayIso());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [records, setRecords] = useState([]);
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);

  function loadDashboard() {
    setLoading(true);
    setError("");
    fetch(API_BASE)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        const filtered = (Array.isArray(list) ? list : [])
          .filter((r) => r.date >= fromDate && r.date <= toDate)
          .sort((a, b) => a.date.localeCompare(b.date));

        if (!filtered.length) { setRecords([]); return null; }

        return Promise.all(
          filtered.map((r) =>
            fetch(`${API_BASE}/${r.date}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((payload) => {
                if (!payload) return null;
                const d = payload.data || {};
                return computeRecordMetrics({
                  date: r.date,
                  status: payload.status,
                  shiftNo: d.shiftNo || "",
                  steepRows: d.steepLyeRows || [],
                  dissRows: d.dissolverLyeRows || [],
                  rightRows: d.dissolverSamples || [],
                  chemist: d.chemist || { A: "", B: "", C: "" },
                });
              })
              .catch(() => null)
          )
        ).then((results) => setRecords(results.filter(Boolean)));
      })
      .catch(() => setError("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadDashboard(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function applyPreset(days) {
    setFromDate(isoDaysAgo(days));
    setToDate(todayIso());
  }

  const kpis = useMemo(() => {
    const total = records.length;
    const submitted = records.filter((r) => r.status === "submitted").length;
    const draft = total - submitted;
    const latest = records[records.length - 1];
    const fullySigned = records.filter((r) => r.chemistSigned.length === 3).length;
    return {
      total, submitted, draft,
      latestDate: latest?.date,
      latestSteepNaoh: latest?.steepNaoh,
      latestDissNaoh: latest?.dissNaoh,
      complianceRate: total ? Math.round((fullySigned / total) * 100) : null,
    };
  }, [records]);

  const chemistStats = useMemo(() => {
    const map = {};
    let totalSlots = 0;
    records.forEach((r) => {
      ["A", "B", "C"].forEach((s) => {
        const name = (r.chemist[s] || "").trim();
        if (!name) return;
        map[name] = (map[name] || 0) + 1;
        totalSlots += 1;
      });
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count, share: totalSlots ? Math.round((count / totalSlots) * 100) : 0 }));
  }, [records]);

  const alerts = useMemo(() => {
    const list = [];
    records.forEach((r) => {
      checkBound(list, r, "Steep %NaOH", r.steepNaoh, thresholds.steepNaohMin, thresholds.steepNaohMax);
      checkBound(list, r, "Steep %Na₂CO₃", r.steepNa2co3, thresholds.steepNa2co3Min, thresholds.steepNa2co3Max);
      checkBound(list, r, "Dissolver %NaOH", r.dissNaoh, thresholds.dissNaohMin, thresholds.dissNaohMax);
      checkBound(list, r, "Dissolver %Na₂CO₃", r.dissNa2co3, thresholds.dissNa2co3Min, thresholds.dissNa2co3Max);
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [records, thresholds]);

  const anyThresholdSet = Object.values(thresholds).some((v) => v !== "");

  function updateThreshold(key, value) {
    setThresholds((p) => ({ ...p, [key]: value }));
  }

  function openInRegister(date) {
    navigate(`${REGISTER_ROUTE}?date=${date}`);
  }

  function exportSummaryCsv() {
    let csv = "Date,Status,Steep %NaOH,Steep %Na2CO3,Dissolver %NaOH,Dissolver %Na2CO3,Sample %NaOH,Chemist A,Chemist B,Chemist C\n";
    records.forEach((r) => {
      csv += `${r.date},${r.status},${fmt(r.steepNaoh)},${fmt(r.steepNa2co3)},${fmt(r.dissNaoh)},${fmt(r.dissNa2co3)},${fmt(r.sampleNaoh)},${r.chemist.A || ""},${r.chemist.B || ""},${r.chemist.C || ""}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `CausticRegister_CSY_Dashboard_${fromDate}_to_${toDate}.csv`;
    a.click();
  }

  const dates = records.map((r) => r.date);

  return (
    <div className="dashboard-page">
      {/* ── Header ── */}
      <div className="dash-header">
        <div className="dash-header-brand">
          <img src={logo} alt="Aditya Birla Logo" className="dash-company-logo" />
          <div className="dash-company-details">
            <h1>CENTURY RAYON</h1>
            <p>TYRE CORD DIVISION - CSP &nbsp;|&nbsp; CHEMICAL LABORATORY</p>
            <h2>CAUSTIC REGISTER — DECISION DASHBOARD</h2>
          </div>
        </div>
        <button className="dash-back-btn" onClick={() => navigate(REGISTER_ROUTE)}>← Back to Register</button>
      </div>

      {/* ── Toolbar ── */}
      <div className="dash-toolbar">
        <label>From</label>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <label>To</label>
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        <button className="dash-preset-btn" onClick={() => applyPreset(7)}>7d</button>
        <button className="dash-preset-btn" onClick={() => applyPreset(30)}>30d</button>
        <button className="dash-preset-btn" onClick={() => applyPreset(90)}>90d</button>
        <button className="dash-refresh-btn" onClick={loadDashboard} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
        <button className="dash-export-btn" onClick={exportSummaryCsv} disabled={!records.length}>
          Export Summary CSV
        </button>
      </div>

      {error && <p className="dash-error">{error}</p>}

      {!loading && !error && !records.length && (
        <p className="dash-empty-msg">No reports found between {formatDateDisplay(fromDate)} and {formatDateDisplay(toDate)}.</p>
      )}

      {/* ── KPI Cards ── */}
      <div className="dash-kpi-row">
        <div className="dash-kpi-card">
          <span className="dash-kpi-label">Reports in range</span>
          <span className="dash-kpi-value">{kpis.total}</span>
          <span className="dash-kpi-sub">{kpis.submitted} submitted · {kpis.draft} draft</span>
        </div>
        <div className="dash-kpi-card">
          <span className="dash-kpi-label">Latest entry</span>
          <span className="dash-kpi-value">{formatDateDisplay(kpis.latestDate)}</span>
          <span className="dash-kpi-sub">Steep {fmt(kpis.latestSteepNaoh)}% · Diss {fmt(kpis.latestDissNaoh)}% NaOH</span>
        </div>
        <div className="dash-kpi-card">
          <span className="dash-kpi-label">Chemist sign-off</span>
          <span className="dash-kpi-value">{kpis.complianceRate === null ? "—" : `${kpis.complianceRate}%`}</span>
          <span className="dash-kpi-sub">reports with all 3 shifts signed</span>
        </div>
        <div className={`dash-kpi-card ${alerts.length ? "dash-kpi-alert" : ""}`}>
          <span className="dash-kpi-label">Out-of-spec flags</span>
          <span className="dash-kpi-value">{alerts.length}</span>
          <span className="dash-kpi-sub">{anyThresholdSet ? "in selected range" : "set thresholds below"}</span>
        </div>
      </div>

      {/* ── Spec thresholds ── */}
      <div className="dash-section">
        <p className="dash-section-label">Spec Thresholds (used to flag readings below)</p>
        <div className="dash-threshold-grid">
          <div className="dash-threshold-item">
            <span>Steep %NaOH</span>
            <input type="number" placeholder="min" value={thresholds.steepNaohMin} onChange={(e) => updateThreshold("steepNaohMin", e.target.value)} />
            <input type="number" placeholder="max" value={thresholds.steepNaohMax} onChange={(e) => updateThreshold("steepNaohMax", e.target.value)} />
          </div>
          <div className="dash-threshold-item">
            <span>Steep %Na₂CO₃</span>
            <input type="number" placeholder="min" value={thresholds.steepNa2co3Min} onChange={(e) => updateThreshold("steepNa2co3Min", e.target.value)} />
            <input type="number" placeholder="max" value={thresholds.steepNa2co3Max} onChange={(e) => updateThreshold("steepNa2co3Max", e.target.value)} />
          </div>
          <div className="dash-threshold-item">
            <span>Dissolver %NaOH</span>
            <input type="number" placeholder="min" value={thresholds.dissNaohMin} onChange={(e) => updateThreshold("dissNaohMin", e.target.value)} />
            <input type="number" placeholder="max" value={thresholds.dissNaohMax} onChange={(e) => updateThreshold("dissNaohMax", e.target.value)} />
          </div>
          <div className="dash-threshold-item">
            <span>Dissolver %Na₂CO₃</span>
            <input type="number" placeholder="min" value={thresholds.dissNa2co3Min} onChange={(e) => updateThreshold("dissNa2co3Min", e.target.value)} />
            <input type="number" placeholder="max" value={thresholds.dissNa2co3Max} onChange={(e) => updateThreshold("dissNa2co3Max", e.target.value)} />
          </div>
        </div>
      </div>

      {/* ── Trend charts ── */}
      <div className="dash-section">
        <p className="dash-section-label">Concentration Trends</p>
        <div className="dash-chart-row">
          <TrendChart
            title="% NaOH" unit="Steep vs Dissolver" dates={dates}
            seriesA={records.map((r) => r.steepNaoh)} seriesB={records.map((r) => r.dissNaoh)}
            labelA="Steep Lye" labelB="Dissolver Lye" colorA="#c44a00" colorB="#2980b9"
          />
          <TrendChart
            title="% Na₂CO₃" unit="Steep vs Dissolver" dates={dates}
            seriesA={records.map((r) => r.steepNa2co3)} seriesB={records.map((r) => r.dissNa2co3)}
            labelA="Steep Lye" labelB="Dissolver Lye" colorA="#c44a00" colorB="#2980b9"
          />
        </div>
      </div>

      {/* ── Out-of-spec alerts ── */}
      <div className="dash-section">
        <p className="dash-section-label">Out-of-Spec Alerts</p>
        {!anyThresholdSet ? (
          <p className="dash-hint">Enter at least one min/max above to start flagging out-of-range averages.</p>
        ) : !alerts.length ? (
          <p className="dash-hint">No readings outside the thresholds in this date range.</p>
        ) : (
          <table className="dash-table">
            <thead>
              <tr><th>Date</th><th>Metric</th><th>Value</th><th>Threshold</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {alerts.map((a, i) => (
                <tr key={i}>
                  <td>{formatDateDisplay(a.date)}</td>
                  <td>{a.metric}</td>
                  <td className={a.type === "low" ? "dash-low" : "dash-high"}>{fmt(a.value)}%</td>
                  <td>{a.bound}</td>
                  <td><button className="dash-view-btn" onClick={() => openInRegister(a.date)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Chemist coverage ── */}
      <div className="dash-section">
        <p className="dash-section-label">Chemist Shift Coverage</p>
        {!chemistStats.length ? (
          <p className="dash-hint">No chemist sign-offs recorded in this date range.</p>
        ) : (
          <table className="dash-table">
            <thead><tr><th>Chemist</th><th>Shifts Signed</th><th>Share of Total</th></tr></thead>
            <tbody>
              {chemistStats.map((c) => (
                <tr key={c.name}>
                  <td>{c.name}</td>
                  <td>{c.count}</td>
                  <td>
                    <div className="dash-bar-track"><div className="dash-bar-fill" style={{ width: `${c.share}%` }} /></div>
                    {c.share}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}