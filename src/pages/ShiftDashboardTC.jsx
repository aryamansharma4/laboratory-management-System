import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, BarChart, Bar,
} from "recharts";
import "./ShiftDashboardTC.css";

const API_BASE = "http://127.0.0.1:5000/api/register/shift-report-tc";
const TC_COLS = ["TC_A_1","TC_A_2","TC_A_3","TC_B_1","TC_B_2","TC_B_3","TC_C_1","TC_C_2","TC_C_3"];
const CSY_COLS = ["CSY_A", "CSY_B", "CSY_C"];

function getCurrentUser() {
  try { const s = sessionStorage.getItem("user"); return s ? JSON.parse(s) : null; } catch { return null; }
}
function getAuthHeaders() {
  const u = getCurrentUser();
  return u?.role ? { "X-User-Role": u.role } : {};
}
function shortDate(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function formatDateDisplay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
function todayIso() { return new Date().toISOString().split("T")[0]; }
function startOfWeekIso() {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff)).toISOString().split("T")[0];
}
function avgOf(values) {
  const nums = values.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}
function round2(n) { return n == null ? null : Math.round(n * 100) / 100; }

// Pulls a single-row's values for the given column list, or a sub-row's.
function rowAvg(rowsObj, key, cols, sub) {
  const obj = sub ? rowsObj?.[key]?.[sub] : rowsObj?.[key];
  if (!obj) return null;
  return avgOf(cols.map((c) => obj[c]));
}

export default function ShiftDashboardTC() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [reports, setReports] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  function loadReports() {
    setLoading(true);
    setMessage("");
    return fetch(API_BASE)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => { const list = Array.isArray(data) ? data : []; setReports(list); return list; })
      .catch(() => { setMessage("Could not reach the server. Is the backend running?"); return []; })
      .finally(() => setLoading(false));
  }

  function loadTrends(list) {
    setTrendsLoading(true);
    const sorted = [...list].sort((a, b) => (a.date < b.date ? -1 : 1));
    Promise.all(
      sorted.map((r) =>
        fetch(`${API_BASE}/${r.date}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((payload) => {
            if (!payload) return null;
            const rows = payload.data?.rows || {};
            return {
              date: r.date,
              label: shortDate(r.date),
              status: r.status,
              ri_tc: round2(rowAvg(rows, "spinning_r1", TC_COLS)),
              ri_csy: round2(rowAvg(rows, "spinning_r1", CSY_COLS)),
              viscose_vol_tc: round2(rowAvg(rows, "viscose_volume", TC_COLS)),
              viscose_vol_csy: round2(rowAvg(rows, "viscose_volume", CSY_COLS)),
              pulp_tc: round2(rowAvg(rows, "pulp", TC_COLS)),
              pulp_csy: round2(rowAvg(rows, "pulp", CSY_COLS)),
              diss_visc_avg_tc: round2(rowAvg(rows, "dissolver_viscosity", TC_COLS, "Avg.")),
              diss_visc_avg_csy: round2(rowAvg(rows, "dissolver_viscosity", CSY_COLS, "Avg.")),
              spinbath_h2so4_avg_tc: round2(rowAvg(rows, "spinbath_h2so4", TC_COLS, "Avg.")),
              spinbath_h2so4_avg_csy: round2(rowAvg(rows, "spinbath_h2so4", CSY_COLS, "Avg.")),
              percent_h2so4_tc: round2(rowAvg(rows, "percent_h2so4", TC_COLS)),
              percent_h2so4_csy: round2(rowAvg(rows, "percent_h2so4", CSY_COLS)),
            };
          })
          .catch(() => null)
      )
    ).then((results) => { setTrendData(results.filter(Boolean)); setTrendsLoading(false); });
  }

  useEffect(() => { loadReports().then((list) => loadTrends(list)); }, []);
  function refreshAll() { loadReports().then((list) => loadTrends(list)); }

  const stats = useMemo(() => {
    const total = reports.length;
    const submitted = reports.filter((r) => r.status === "submitted").length;
    const today = todayIso();
    const weekStart = startOfWeekIso();
    const todays = reports.find((r) => r.date === today);
    const thisWeek = reports.filter((r) => r.date >= weekStart && r.date <= today).length;
    return { total, submitted, draft: total - submitted, todays, thisWeek };
  }, [reports]);

  const deltas = useMemo(() => {
    if (trendData.length < 1) return {};
    const last = trendData[trendData.length - 1];
    const prev = trendData.length > 1 ? trendData[trendData.length - 2] : null;
    function d(field) {
      if (last[field] == null) return null;
      if (!prev || prev[field] == null) return { value: last[field], change: null };
      return { value: last[field], change: round2(last[field] - prev[field]) };
    }
    return Object.fromEntries(
      ["ri_tc","ri_csy","viscose_vol_tc","viscose_vol_csy","pulp_tc","pulp_csy",
       "diss_visc_avg_tc","diss_visc_avg_csy","spinbath_h2so4_avg_tc","spinbath_h2so4_avg_csy",
       "percent_h2so4_tc","percent_h2so4_csy"].map((f) => [f, d(f)])
    );
  }, [trendData]);

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
      .filter((r) => (search ? r.date.includes(search) : true))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [reports, search, statusFilter]);

  function deleteReport(reportDate) {
    if (!window.confirm(`Delete report for ${reportDate}?`)) return;
    fetch(`${API_BASE}/${reportDate}`, { method: "DELETE", headers: getAuthHeaders() })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) { setMessage(`Error: ${data.error || "Could not delete report."}`); return; }
        setReports((prev) => prev.filter((r) => r.date !== reportDate));
        setTrendData((prev) => prev.filter((r) => r.date !== reportDate));
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"));
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL SHIFT REPORT (TC) REPORTS\nDate,Status,Last Updated\n";
    filteredReports.forEach((r) => { csv += `${r.date},${r.status},${r.updated_at || ""}\n`; });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "ShiftReportTC_AllReports.csv"; a.click();
  }

  function exportTrendsExcel() {
    let csv = "CENTURY RAYON - SHIFT REPORT (TC) TRENDS\n";
    csv += "Date,RI TC,RI CSY,Viscose Vol TC,Viscose Vol CSY,Pulp TC,Pulp CSY,Diss Visc Avg TC,Diss Visc Avg CSY,Spinbath H2SO4 Avg TC,Spinbath H2SO4 Avg CSY,%H2SO4 TC,%H2SO4 CSY\n";
    trendData.forEach((t) => {
      csv += `${t.date},${t.ri_tc ?? ""},${t.ri_csy ?? ""},${t.viscose_vol_tc ?? ""},${t.viscose_vol_csy ?? ""},${t.pulp_tc ?? ""},${t.pulp_csy ?? ""},${t.diss_visc_avg_tc ?? ""},${t.diss_visc_avg_csy ?? ""},${t.spinbath_h2so4_avg_tc ?? ""},${t.spinbath_h2so4_avg_csy ?? ""},${t.percent_h2so4_tc ?? ""},${t.percent_h2so4_csy ?? ""}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "ShiftReportTC_Trends.csv"; a.click();
  }

  function DeltaTag({ d }) {
    if (!d || d.value == null) return <span className="srt-delta srt-delta-flat">No data</span>;
    if (d.change == null) return <span className="srt-delta srt-delta-flat">{d.value}</span>;
    if (d.change === 0) return <span className="srt-delta srt-delta-flat">{d.value} · steady</span>;
    return <span className="srt-delta srt-delta-neutral">{d.value} · {d.change > 0 ? "▲" : "▼"} {Math.abs(d.change)}</span>;
  }

  function TrendChart({ title, tcKey, csyKey, tcLabel, csyLabel }) {
    return (
      <div className="srt-chart-card">
        <div className="srt-chart-card-head">
          <h3>{title}</h3>
          <div className="srt-chart-deltas">
            <span className="srt-delta-label">TC:</span><DeltaTag d={deltas[tcKey]} />
            <span className="srt-delta-label">CSY:</span><DeltaTag d={deltas[csyKey]} />
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={trendData} margin={{ top: 8, right: 20, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip labelFormatter={(_, p) => p?.[0] ? formatDateDisplay(p[0].payload.date) : ""} />
            <Legend />
            <Line type="monotone" dataKey={tcKey} name={tcLabel} stroke="#9b3000" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
            <Line type="monotone" dataKey={csyKey} name={csyLabel} stroke="#6c3483" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="srt-dashboard-page">
      <div className="srt-dash-header">
        <div className="srt-dash-header-left">
          <h1>Shift Report — TC Dashboard</h1>
          <p>Century Rayon — Tyre Cord Plant Chemical Laboratory</p>
        </div>
        <button className="srt-new-btn" onClick={() => navigate("/shift-report-tc")}>+ Open Register</button>
      </div>

      {message && <p className="srt-dash-message">{message}</p>}

      <div className="srt-stats-grid">
        <div className="srt-stat-card"><span className="srt-stat-value">{stats.total}</span><span className="srt-stat-label">Total Reports</span></div>
        <div className="srt-stat-card srt-stat-submitted"><span className="srt-stat-value">{stats.submitted}</span><span className="srt-stat-label">Submitted</span></div>
        <div className="srt-stat-card srt-stat-draft"><span className="srt-stat-value">{stats.draft}</span><span className="srt-stat-label">Drafts</span></div>
        <div className="srt-stat-card srt-stat-week"><span className="srt-stat-value">{stats.thisWeek}</span><span className="srt-stat-label">This Week</span></div>
        <div className="srt-stat-card srt-stat-today">
          <span className="srt-stat-value">{stats.todays ? (stats.todays.status === "submitted" ? "✓" : "…") : "—"}</span>
          <span className="srt-stat-label">{stats.todays ? (stats.todays.status === "submitted" ? "Today: Submitted" : "Today: Draft saved") : "Today: Not started"}</span>
        </div>
      </div>

      <div className="srt-trends-section">
        <div className="srt-trends-header">
          <span className="srt-reports-title">Process Trends — All Reports</span>
          <button className="srt-excel-btn" onClick={exportTrendsExcel} disabled={trendsLoading}>Export Trends to Excel</button>
        </div>

        {trendsLoading ? (
          <p className="srt-trends-loading">Loading trend data from all reports…</p>
        ) : trendData.length === 0 ? (
          <p className="srt-trends-loading">No data yet — fill in the register to see trends here.</p>
        ) : (
          <>
            <TrendChart title="Spinning R.I. — TC vs CSY" tcKey="ri_tc" csyKey="ri_csy" tcLabel="TC avg R.I." csyLabel="CSY avg R.I." />
            <TrendChart title="Viscose Volume M³ — TC vs CSY" tcKey="viscose_vol_tc" csyKey="viscose_vol_csy" tcLabel="TC avg Vol" csyLabel="CSY avg Vol" />
            <TrendChart title="Pulp — TC vs CSY" tcKey="pulp_tc" csyKey="pulp_csy" tcLabel="TC avg Pulp" csyLabel="CSY avg Pulp" />
            <TrendChart title="Dissolver Viscosity (Avg.) — TC vs CSY" tcKey="diss_visc_avg_tc" csyKey="diss_visc_avg_csy" tcLabel="TC Avg." csyLabel="CSY Avg." />
            <TrendChart title="Spinbath H₂SO₄ (Avg.) — TC vs CSY" tcKey="spinbath_h2so4_avg_tc" csyKey="spinbath_h2so4_avg_csy" tcLabel="TC Avg." csyLabel="CSY Avg." />
            <TrendChart title="% H₂SO₄ — TC vs CSY" tcKey="percent_h2so4_tc" csyKey="percent_h2so4_csy" tcLabel="TC %H₂SO₄" csyLabel="CSY %H₂SO₄" />

            <div className="srt-chart-card">
              <div className="srt-chart-card-head"><h3>Reporting Cadence — Draft vs Submitted</h3></div>
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={trendData.map((t) => ({ label: t.label, date: t.date, submitted: t.status === "submitted" ? 1 : 0, draft: t.status === "submitted" ? 0 : 1 }))} margin={{ top: 8, right: 20, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} hide />
                  <Tooltip labelFormatter={(_, p) => p?.[0] ? formatDateDisplay(p[0].payload.date) : ""} />
                  <Bar dataKey="submitted" stackId="s" fill="#27ae60" radius={[3,3,0,0]} />
                  <Bar dataKey="draft" stackId="s" fill="#e67e22" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>

      <div className="srt-reports-section">
        <div className="srt-reports-header">
          <span className="srt-reports-title">All Reports</span>
          <div className="srt-reports-controls">
            <input className="srt-search-input" type="text" placeholder="Search by date (YYYY-MM-DD)…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="srt-status-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="draft">Draft</option>
            </select>
            <button className="srt-refresh-btn" onClick={refreshAll} disabled={loading || trendsLoading}>↻ Refresh</button>
            <button className="srt-excel-btn" onClick={exportAllExcel}>Export All to Excel</button>
          </div>
        </div>

        <table className="srt-reports-table">
          <thead><tr><th>Date</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="srt-reports-empty">Loading reports…</td></tr>
            ) : filteredReports.length === 0 ? (
              <tr><td colSpan={4} className="srt-reports-empty">No reports match. Fill and submit the register to see it here.</td></tr>
            ) : (
              filteredReports.map((r) => (
                <tr key={r.date}>
                  <td>{formatDateDisplay(r.date)}</td>
                  <td><span className={`srt-report-badge ${r.status === "submitted" ? "srt-badge-submitted" : "srt-badge-draft"}`}>{r.status === "submitted" ? "Submitted" : "Draft"}</span></td>
                  <td>{r.updated_at ? new Date(r.updated_at).toLocaleString("en-GB") : "—"}</td>
                  <td>
                    <button className="srt-act-view" onClick={() => navigate(`/shift-report-tc?date=${r.date}`)}>Open</button>
                    {isAdmin && <button className="srt-act-delete" onClick={() => deleteReport(r.date)}>Delete</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}