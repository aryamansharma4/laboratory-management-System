import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import "./SpinbathDashboard.css";

const API_BASE = "http://127.0.0.1:5000/api/spinbath-register";

// Must match the row order in SpinBathRegister.jsx exactly — rows are positional,
// not labelled, so this is how we find "Days Avg" / "Diff." etc. in mainRows/rightRows.
const MAIN_TIMES = [
  "07:30","08:00","09:30","11:30","13:30","14:00",
  "AVG →","15:30","17:30","19:30","21:30","22:00",
  "AVG →","23:30","01:30","02:00","03:30","05:30","06:00",
  "AVG →","Days Avg","Max.","Min.","Diff."
];

function formatDateDisplay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
function num(v) {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}
function average(nums) {
  const valid = nums.filter(n => typeof n === "number" && !isNaN(n));
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}
function findRow(mainRows, rightRows, label) {
  const idx = MAIN_TIMES.indexOf(label);
  if (idx === -1) return { m: {}, r: {} };
  return { m: (mainRows || [])[idx] || {}, r: (rightRows || [])[idx] || {} };
}
// Best-effort parse of a "Working Range" string like "1.28-1.32" / "1.28 to 1.32" / "1.28–1.32"
function parseRange(str) {
  if (!str) return null;
  const matches = String(str).match(/-?\d+(\.\d+)?/g);
  if (!matches || matches.length < 2) return null;
  const nums = matches.map(Number).sort((a, b) => a - b);
  return { lo: nums[0], hi: nums[nums.length - 1] };
}

export default function SpinbathDashboard() {
  const navigate = useNavigate();

  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [trendPoints, setTrendPoints] = useState([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [rangeDays, setRangeDays] = useState(14);

  // ── Load the report list (date / status / updated_at)
  useEffect(() => {
    setReportsLoading(true);
    fetch(API_BASE)
      .then(r => (r.ok ? r.json() : []))
      .then(d => setReports(Array.isArray(d) ? d : []))
      .catch(() => setMessage("Could not reach the server."))
      .finally(() => setReportsLoading(false));
  }, []);

  // ── For analytics, pull full data for the most recent N reports
  useEffect(() => {
    if (!reports.length) { setTrendPoints([]); return; }
    const sorted = [...reports].sort((a, b) => a.date.localeCompare(b.date));
    const recent = sorted.slice(-rangeDays);
    setTrendLoading(true);
    Promise.all(
      recent.map(r =>
        fetch(`${API_BASE}/${r.date}`)
          .then(res => (res.ok ? res.json() : null))
          .catch(() => null)
      )
    )
      .then(results => {
        const pts = results.map((payload, i) => {
          const d = payload?.data || {};
          const avgRow = findRow(d.mainRows, d.rightRows, "Days Avg");
          const diffRow = findRow(d.mainRows, d.rightRows, "Diff.");
          return {
            date: recent[i].date,
            status: recent[i].status,
            workRange: d.workRange || "",
            // Standard / target values entered for the day (Central Values card)
            standard: {
              spGr35: num(d.spGr35),
              h2so4: num(d.h2so4),
              znso4: num(d.znso4),
              na2so4: num(d.na2so4),
            },
            // Actual measured day average (computed by the operator in the "Days Avg" row)
            avg: {
              spGr35: num(avgRow.m.spGr35),
              h2so4: num(avgRow.m.h2so4Feed),
              znso4: num(avgRow.m.znso4Feed),
              na2so4: num(avgRow.m.naso4Feed),
              evaporation: num(avgRow.m.evaporation),
              feedCryst: num(avgRow.m.feedCryst),
              stretchRecov: num(avgRow.m.stretchRecov),
            },
            // Daily spread (Max − Min), a process-stability signal
            diff: {
              spGr35: num(diffRow.m.spGr35),
              h2so4: num(diffRow.m.h2so4Feed),
              znso4: num(diffRow.m.znso4Feed),
              na2so4: num(diffRow.m.naso4Feed),
            },
            vol: { A: num(d.volA), B: num(d.volB), C: num(d.volC) },
          };
        });
        setTrendPoints(pts);
      })
      .finally(() => setTrendLoading(false));
  }, [reports, rangeDays]);

  const stats = useMemo(() => {
    const total = reports.length;
    const submitted = reports.filter(r => r.status === "submitted").length;
    const draft = total - submitted;
    const now = new Date();
    const thisMonth = reports.filter(r => {
      const d = new Date(`${r.date}T00:00:00`);
      return !isNaN(d) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const submissionRate = total ? Math.round((submitted / total) * 100) : 0;
    return { total, submitted, draft, thisMonth, submissionRate };
  }, [reports]);

  // Days where the measured Sp.gr average fell outside that day's Working Range
  const exceptions = useMemo(() => {
    const list = [];
    trendPoints.forEach(p => {
      const range = parseRange(p.workRange);
      if (!range || p.avg.spGr35 == null) return;
      if (p.avg.spGr35 < range.lo || p.avg.spGr35 > range.hi) {
        list.push({ date: p.date, value: p.avg.spGr35, range });
      }
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [trendPoints]);

  const avgSpread = useMemo(() => average(trendPoints.map(p => p.diff.spGr35)), [trendPoints]);

  const recentReports = useMemo(
    () => [...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    [reports]
  );
  function pointFor(date) {
    return trendPoints.find(p => p.date === date);
  }

  return (
    <div className="dash-page-spinbath">
      {/* ══ HEADER ══ */}
      <div className="dash-header">
        <div className="dash-header-text">
          <span className="dash-eyebrow">Century Rayon · Tyre Cord Chemical Laboratory</span>
          <h1>Spinbath Register Dashboard</h1>
        </div>
        <button className="dash-back-btn" onClick={() => navigate(-1)}>← Back to Register</button>
      </div>

      {message && <p className="dash-message">{message}</p>}

      {/* ══ OVERVIEW STATS ══ */}
      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-value">{reportsLoading ? "—" : stats.total}</span>
          <span className="stat-label">Total Reports</span>
        </div>
        <div className="stat-card accent-green">
          <span className="stat-value">{reportsLoading ? "—" : stats.submitted}</span>
          <span className="stat-label">Submitted</span>
        </div>
        <div className="stat-card accent-amber">
          <span className="stat-value">{reportsLoading ? "—" : stats.draft}</span>
          <span className="stat-label">Drafts</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{reportsLoading ? "—" : `${stats.submissionRate}%`}</span>
          <span className="stat-label">Submission Rate</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{reportsLoading ? "—" : stats.thisMonth}</span>
          <span className="stat-label">This Month</span>
        </div>
        <div className={`stat-card ${exceptions.length ? "accent-red" : ""}`}>
          <span className="stat-value">{trendLoading ? "—" : exceptions.length}</span>
          <span className="stat-label">Out-of-Range Days</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{trendLoading || avgSpread == null ? "—" : avgSpread.toFixed(3)}</span>
          <span className="stat-label">Avg Daily Spread (Sp.gr)</span>
        </div>
      </div>

      {/* ══ TREND RANGE SELECTOR ══ */}
      <div className="range-row">
        <span className="range-label">Analytics window:</span>
        {[7, 14, 30].map(n => (
          <button
            key={n}
            className={`range-btn ${rangeDays === n ? "active" : ""}`}
            onClick={() => setRangeDays(n)}
          >
            {n} days
          </button>
        ))}
        <span className="range-aside">Based on the {Math.min(rangeDays, trendPoints.length || rangeDays)} most recent reports</span>
      </div>

      {/* ══ SECTION: CONCENTRATION VS STANDARD ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Measured Average vs Standard (per day)</p>
        <div className="panel-wrap">
          <p className="panel-note">Solid line = actual Days-Avg reading. Dashed line = the standard value entered for that day. Gaps mean the day wasn't filled in.</p>
          <div className="chart-grid-2x2">
            <div className="chart-card">
              <p className="chart-title">Sp. gr @ 35°C</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[
                  { key: "avg.spGr35", label: "Measured Avg", color: "#c44a00" },
                  { key: "standard.spGr35", label: "Standard", color: "#c44a00", dash: true },
                ]} />
              )}
            </div>
            <div className="chart-card">
              <p className="chart-title">% H₂SO₄</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[
                  { key: "avg.h2so4", label: "Measured Avg", color: "#2980b9" },
                  { key: "standard.h2so4", label: "Standard", color: "#2980b9", dash: true },
                ]} />
              )}
            </div>
            <div className="chart-card">
              <p className="chart-title">% ZnSO₄</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[
                  { key: "avg.znso4", label: "Measured Avg", color: "#6c3483" },
                  { key: "standard.znso4", label: "Standard", color: "#6c3483", dash: true },
                ]} />
              )}
            </div>
            <div className="chart-card">
              <p className="chart-title">% Na₂SO₄</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[
                  { key: "avg.na2so4", label: "Measured Avg", color: "#1e8449" },
                  { key: "standard.na2so4", label: "Standard", color: "#1e8449", dash: true },
                ]} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ══ SECTION: PROCESS STABILITY ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Process Stability — Daily Spread (Max − Min)</p>
        <div className="panel-wrap">
          <p className="panel-note">A rising spread across days flags a process drifting out of control, even if the average still looks fine.</p>
          {trendLoading ? <p className="chart-empty">Loading…</p> : (
            <LineChart points={trendPoints} series={[
              { key: "diff.spGr35", label: "Sp.gr@35°C spread", color: "#c44a00" },
              { key: "diff.h2so4", label: "%H₂SO₄ spread", color: "#2980b9" },
            ]} />
          )}
        </div>
      </div>

      {/* ══ SECTION: PRODUCTION EFFICIENCY ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Production Efficiency Trends</p>
        <div className="panel-wrap">
          <div className="chart-grid-3">
            <div className="chart-card">
              <p className="chart-title">Evaporation (Lt/Hr)</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[{ key: "avg.evaporation", label: "Evaporation", color: "#ca6f1e" }]} />
              )}
            </div>
            <div className="chart-card">
              <p className="chart-title">Feed to Crystallizer (Lt/min)</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[{ key: "avg.feedCryst", label: "Feed Cryst.", color: "#117a65" }]} />
              )}
            </div>
            <div className="chart-card">
              <p className="chart-title">Stretch Bath Recovery (Sides)</p>
              {trendLoading ? <p className="chart-empty">Loading…</p> : (
                <LineChart points={trendPoints} series={[{ key: "avg.stretchRecov", label: "Stretch Recov.", color: "#5b2c6f" }]} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ══ SECTION: SHIFT VOLUME ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Spinbath Volume by Shift (M³)</p>
        <div className="panel-wrap">
          {trendLoading ? <p className="chart-empty">Loading…</p> : (
            <BarChart points={trendPoints} series={[
              { key: "vol.A", label: "A Shift", color: "#c44a00" },
              { key: "vol.B", label: "B Shift", color: "#2980b9" },
              { key: "vol.C", label: "C Shift", color: "#6c3483" },
            ]} />
          )}
        </div>
      </div>

      {/* ══ SECTION: EXCEPTIONS ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Out-of-Range Exceptions</p>
        <div className="table-wrap">
          <table className="dash-table">
            <thead><tr><th>Date</th><th>Measured Sp.gr Avg</th><th>Working Range</th></tr></thead>
            <tbody>
              {trendLoading ? (
                <tr><td colSpan={3} className="muted-row">Loading…</td></tr>
              ) : exceptions.length === 0 ? (
                <tr><td colSpan={3} className="muted-row">No exceptions in this window.</td></tr>
              ) : exceptions.map(e => (
                <tr key={e.date}>
                  <td>{formatDateDisplay(e.date)}</td>
                  <td className="exception-value">{e.value}</td>
                  <td>{e.range.lo} – {e.range.hi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ══ SECTION: RECENT REPORTS ══ */}
      <div className="analytics-section">
        <p className="section-label-dash">Recent Reports</p>
        <div className="table-wrap">
          <table className="dash-table">
            <thead>
              <tr><th>Date</th><th>Status</th><th>Sp.gr Avg</th><th>%H₂SO₄ Avg</th><th>Updated</th></tr>
            </thead>
            <tbody>
              {reportsLoading ? (
                <tr><td colSpan={5} className="muted-row">Loading…</td></tr>
              ) : recentReports.length === 0 ? (
                <tr><td colSpan={5} className="muted-row">No reports yet.</td></tr>
              ) : (
                recentReports.map(r => {
                  const tp = pointFor(r.date);
                  return (
                    <tr key={r.date}>
                      <td>{formatDateDisplay(r.date)}</td>
                      <td>
                        <span className={`badge ${r.status === "submitted" ? "badge-submitted" : "badge-draft"}`}>
                          {r.status === "submitted" ? "Submitted" : "Draft"}
                        </span>
                      </td>
                      <td>{tp?.avg?.spGr35 ?? "—"}</td>
                      <td>{tp?.avg?.h2so4 ?? "—"}</td>
                      <td>{r.updated_at ? new Date(r.updated_at).toLocaleString("en-GB") : "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Read a possibly nested value off a point object using a "a.b" key path
function getPath(obj, path) {
  return path.split(".").reduce((acc, k) => (acc == null ? acc : acc[k]), obj);
}

// ── Minimal dependency-free SVG line chart (handles 1..n series, dashed targets)
function LineChart({ points, series, height = 200 }) {
  const width = 600;
  const padL = 40, padR = 14, padT = 16, padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = series
    .flatMap(s => points.map(p => getPath(p, s.key)))
    .filter(v => typeof v === "number" && !isNaN(v));

  if (!allVals.length) {
    return <p className="chart-empty">Not enough numeric data yet.</p>;
  }

  let min = Math.min(...allVals);
  let max = Math.max(...allVals);
  if (min === max) { min -= 1; max += 1; }

  const xStep = points.length > 1 ? innerW / (points.length - 1) : 0;
  const xOf = i => padL + i * xStep;
  const yOf = v => padT + innerH - ((v - min) / (max - min)) * innerH;

  const pathFor = key => {
    let d = "";
    points.forEach((p, i) => {
      const v = getPath(p, key);
      if (typeof v !== "number" || isNaN(v)) return;
      d += `${d === "" ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)} `;
    });
    return d.trim();
  };

  const xLabelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg" preserveAspectRatio="xMidYMid meet">
        {[0, 0.5, 1].map((f, i) => {
          const y = padT + innerH * f;
          const val = max - (max - min) * f;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} className="grid-line" />
              <text x={padL - 6} y={y + 3} className="axis-label" textAnchor="end">{val.toFixed(2)}</text>
            </g>
          );
        })}
        {series.map(s => (
          <path
            key={s.key}
            d={pathFor(s.key)}
            fill="none"
            stroke={s.color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={s.dash ? "6,4" : undefined}
          />
        ))}
        {series.map(s =>
          !s.dash && points.map((p, i) => {
            const v = getPath(p, s.key);
            if (typeof v !== "number" || isNaN(v)) return null;
            return <circle key={`${s.key}-${i}`} cx={xOf(i)} cy={yOf(v)} r="3" fill={s.color} />;
          })
        )}
        {points.map((p, i) => i % xLabelEvery === 0 && (
          <text key={i} x={xOf(i)} y={height - 8} className="axis-label" textAnchor="middle">{p.date.slice(5)}</text>
        ))}
      </svg>
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map(s => (
            <span key={s.key} className="legend-item">
              <span className="legend-dot" style={{ background: s.color, opacity: s.dash ? 0.55 : 1 }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Minimal dependency-free SVG grouped bar chart
function BarChart({ points, series, height = 220 }) {
  const width = 700;
  const padL = 40, padR = 14, padT = 16, padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = series
    .flatMap(s => points.map(p => getPath(p, s.key)))
    .filter(v => typeof v === "number" && !isNaN(v));

  if (!allVals.length) {
    return <p className="chart-empty">Not enough numeric data yet.</p>;
  }

  const max = Math.max(...allVals, 0) || 1;
  const groupW = innerW / Math.max(points.length, 1);
  const barW = (groupW * 0.7) / series.length;
  const yOf = v => padT + innerH - (v / max) * innerH;
  const xLabelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg" preserveAspectRatio="xMidYMid meet">
        <line x1={padL} y1={padT + innerH} x2={width - padR} y2={padT + innerH} className="grid-line" />
        {points.map((p, i) => {
          const groupX = padL + i * groupW + groupW * 0.15;
          return series.map((s, si) => {
            const v = getPath(p, s.key);
            if (typeof v !== "number" || isNaN(v)) return null;
            const x = groupX + si * barW;
            const y = yOf(v);
            return (
              <rect key={`${i}-${s.key}`} x={x} y={y} width={Math.max(barW * 0.85, 1)} height={(padT + innerH) - y} fill={s.color} rx="1.5" />
            );
          });
        })}
        {points.map((p, i) => i % xLabelEvery === 0 && (
          <text key={i} x={padL + i * groupW + groupW / 2} y={height - 8} className="axis-label" textAnchor="middle">{p.date.slice(5)}</text>
        ))}
      </svg>
      <div className="chart-legend">
        {series.map(s => (
          <span key={s.key} className="legend-item">
            <span className="legend-dot" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}