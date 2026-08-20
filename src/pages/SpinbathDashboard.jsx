import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import "./SpinbathDashboard.css";

const API_BASE = "http://127.0.0.1:5000/api/spinbath-register";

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

  // ── For the trend charts, pull full data for the most recent N reports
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
          return {
            date: recent[i].date,
            status: recent[i].status,
            spGr35: num(d.spGr35),
            h2so4: num(d.h2so4),
            znso4: num(d.znso4),
            na2so4: num(d.na2so4),
            tempC: num(d.tempC),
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

  const avgSpGr35 = useMemo(() => average(trendPoints.map(p => p.spGr35)), [trendPoints]);
  const avgH2so4 = useMemo(() => average(trendPoints.map(p => p.h2so4)), [trendPoints]);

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

      {/* ══ STAT CARDS ══ */}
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
      </div>

      {/* ══ TREND RANGE SELECTOR ══ */}
      <div className="range-row">
        <span className="range-label">Trend window:</span>
        {[7, 14, 30].map(n => (
          <button
            key={n}
            className={`range-btn ${rangeDays === n ? "active" : ""}`}
            onClick={() => setRangeDays(n)}
          >
            {n} days
          </button>
        ))}
        {avgSpGr35 != null && (
          <span className="range-aside">Avg Sp.gr@35°C: <b>{avgSpGr35.toFixed(2)}</b></span>
        )}
        {avgH2so4 != null && (
          <span className="range-aside">Avg %H₂SO₄: <b>{avgH2so4.toFixed(2)}</b></span>
        )}
      </div>

      {/* ══ CHARTS ══ */}
      <div className="chart-grid">
        <div className="chart-card">
          <p className="chart-title">Sp. gr @ 35°C</p>
          {trendLoading ? (
            <p className="chart-empty">Loading trend…</p>
          ) : (
            <LineChart points={trendPoints} series={[{ key: "spGr35", label: "Sp.gr@35°C", color: "#c44a00" }]} />
          )}
        </div>
        <div className="chart-card">
          <p className="chart-title">Acid &amp; Salt Concentration (%)</p>
          {trendLoading ? (
            <p className="chart-empty">Loading trend…</p>
          ) : (
            <LineChart
              points={trendPoints}
              series={[
                { key: "h2so4", label: "% H₂SO₄", color: "#c44a00" },
                { key: "znso4", label: "% ZnSO₄", color: "#2980b9" },
                { key: "na2so4", label: "% Na₂SO₄", color: "#6c3483" },
              ]}
            />
          )}
        </div>
      </div>

      {/* ══ RECENT REPORTS ══ */}
      <div className="recent-section">
        <p className="section-label-dash">Recent Reports</p>
        <div className="table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Date</th><th>Status</th><th>Sp.gr@35°C</th><th>%H₂SO₄</th><th>Updated</th>
              </tr>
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
                      <td>{tp?.spGr35 ?? "—"}</td>
                      <td>{tp?.h2so4 ?? "—"}</td>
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

// ── Minimal dependency-free SVG line chart (handles 1..n series)
function LineChart({ points, series, height = 200 }) {
  const width = 600;
  const padL = 38, padR = 14, padT = 16, padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = series
    .flatMap(s => points.map(p => p[s.key]))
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
      const v = p[key];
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
              <text x={padL - 6} y={y + 3} className="axis-label" textAnchor="end">{val.toFixed(1)}</text>
            </g>
          );
        })}
        {series.map(s => (
          <path key={s.key} d={pathFor(s.key)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {series.map(s =>
          points.map((p, i) => {
            const v = p[s.key];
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
              <span className="legend-dot" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}