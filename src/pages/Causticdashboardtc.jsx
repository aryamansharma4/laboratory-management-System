import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import "./Causticdashboardtc.css";

const API_BASE = "http://127.0.0.1:5000/api/caustic-register-tc";

const LEFT_LABELS = [
  "Strong Lye",
  "Reject-Lye",
  "Sludge",
  "DL. C.T.",
  "D Mxg. 1",
  "D Mxg. 2",
  "D St 1",
  "D St 2",
];

function getCurrentUser() {
  try {
    const stored = sessionStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function getAuthHeaders() {
  const user = getCurrentUser();
  return user && user.role ? { "X-User-Role": user.role } : {};
}

// "2026-06-24" -> "24 Jun"
function shortDate(isoDate) {
  if (!isoDate) return "";
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatDateDisplay(isoDate) {
  if (!isoDate) return "";
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function todayIso() {
  return new Date().toISOString().split("T")[0];
}

function startOfWeekIso() {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().split("T")[0];
}

// Average of numeric values found at `field` across a list of rows. null if none filled.
function avgField(rows, field) {
  if (!Array.isArray(rows)) return null;
  const nums = rows
    .map((r) => parseFloat(r?.[field]))
    .filter((n) => !Number.isNaN(n));
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function round2(n) {
  return n === null || n === undefined ? null : Math.round(n * 100) / 100;
}

export default function CausticDashboardTC() {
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
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setReports(list);
        return list;
      })
      .catch(() => {
        setMessage("Could not reach the server. Is the backend running?");
        return [];
      })
      .finally(() => setLoading(false));
  }

  // Pull full data for every report so the charts can show real trends —
  // the list endpoint only gives date/status/updated_at, not the values.
  function loadTrends(list) {
    setTrendsLoading(true);
    const sorted = [...list].sort((a, b) => (a.date < b.date ? -1 : 1));
    Promise.all(
      sorted.map((r) =>
        fetch(`${API_BASE}/${r.date}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((payload) => {
            if (!payload) return null;
            const data = payload.data || {};
            const lye = Array.isArray(data.lyeRows) ? data.lyeRows : [];
            const left = Array.isArray(data.leftRows) ? data.leftRows : [];
            const right = Array.isArray(data.rightRows) ? data.rightRows : [];

            return {
              date: r.date,
              label: shortDate(r.date),
              status: r.status,
              steep_naoh: round2(avgField(lye, "steep_naoh")),
              diss_naoh: round2(avgField(lye, "diss_naoh")),
              steep_na2co3: round2(avgField(lye, "steep_na2co3")),
              diss_na2co3: round2(avgField(lye, "diss_na2co3")),
              strong_lye_gpl: round2(parseFloat(left[0]?.gpl) || null),
              reject_lye_gpl: round2(parseFloat(left[1]?.gpl) || null),
              sample_gpl: round2(avgField(right, "gpl")),
              sample_heml: round2(avgField(right, "heml")),
            };
          })
          .catch(() => null)
      )
    ).then((results) => {
      setTrendData(results.filter(Boolean));
      setTrendsLoading(false);
    });
  }

  useEffect(() => {
    loadReports().then((list) => loadTrends(list));
  }, []);

  function refreshAll() {
    loadReports().then((list) => loadTrends(list));
  }

  const stats = useMemo(() => {
    const total = reports.length;
    const submitted = reports.filter((r) => r.status === "submitted").length;
    const draft = total - submitted;
    const today = todayIso();
    const weekStart = startOfWeekIso();
    const todays = reports.find((r) => r.date === today);
    const thisWeek = reports.filter((r) => r.date >= weekStart && r.date <= today).length;
    return { total, submitted, draft, todays, thisWeek };
  }, [reports]);

  // Latest vs previous reading, for the little up/down indicators on each chart card
  const latestDeltas = useMemo(() => {
    if (trendData.length < 1) return {};
    const last = trendData[trendData.length - 1];
    const prev = trendData.length > 1 ? trendData[trendData.length - 2] : null;
    function delta(field) {
      if (last[field] == null) return null;
      if (!prev || prev[field] == null) return { value: last[field], change: null };
      return { value: last[field], change: round2(last[field] - prev[field]) };
    }
    return {
      steep_naoh: delta("steep_naoh"),
      diss_naoh: delta("diss_naoh"),
      steep_na2co3: delta("steep_na2co3"),
      diss_na2co3: delta("diss_na2co3"),
      strong_lye_gpl: delta("strong_lye_gpl"),
      reject_lye_gpl: delta("reject_lye_gpl"),
      sample_gpl: delta("sample_gpl"),
    };
  }, [trendData]);

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
      .filter((r) => (search ? r.date.includes(search) : true))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [reports, search, statusFilter]);

  function deleteReport(reportDate) {
    if (!window.confirm(`Delete report for ${reportDate}?`)) return;
    fetch(`${API_BASE}/${reportDate}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) {
          setMessage(`Error: ${data.error || "Could not delete report."}`);
          return;
        }
        setReports((prev) => prev.filter((r) => r.date !== reportDate));
        setTrendData((prev) => prev.filter((r) => r.date !== reportDate));
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"));
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL CAUSTIC REGISTER (TC) REPORTS\nDate,Status,Last Updated\n";
    filteredReports.forEach((r) => {
      csv += `${r.date},${r.status},${r.updated_at || ""}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CausticRegisterTC_AllReports.csv";
    a.click();
  }

  function exportTrendsExcel() {
    let csv = "CENTURY RAYON - CAUSTIC REGISTER (TC) TRENDS\n";
    csv += "Date,Steep NaOH,Diss NaOH,Steep Na2CO3,Diss Na2CO3,Strong Lye GPL,Reject Lye GPL,Sample GPL,Sample %Heml\n";
    trendData.forEach((t) => {
      csv += `${t.date},${t.steep_naoh ?? ""},${t.diss_naoh ?? ""},${t.steep_na2co3 ?? ""},${t.diss_na2co3 ?? ""},${t.strong_lye_gpl ?? ""},${t.reject_lye_gpl ?? ""},${t.sample_gpl ?? ""},${t.sample_heml ?? ""}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CausticRegisterTC_Trends.csv";
    a.click();
  }

  function DeltaTag({ d, suffix = "" }) {
    if (!d || d.value == null) return <span className="ctc-delta ctc-delta-flat">No data</span>;
    if (d.change == null) return <span className="ctc-delta ctc-delta-flat">{d.value}{suffix}</span>;
    if (d.change === 0) return <span className="ctc-delta ctc-delta-flat">{d.value}{suffix} · steady</span>;
    const up = d.change > 0;
    return (
      <span className="ctc-delta ctc-delta-neutral">
        {d.value}{suffix} · {up ? "▲" : "▼"} {Math.abs(d.change)}
      </span>
    );
  }

  return (
    <div className="ctc-dashboard-page">
      {/* ── Header ── */}
      <div className="ctc-dash-header">
        <div className="ctc-dash-header-left">
          <h1>Caustic Register — TC Dashboard</h1>
          <p>Tyre Cord &amp; CSY Plant – CSP Chemical Laboratory</p>
        </div>
        <button className="ctc-new-btn" onClick={() => navigate("/caustic-register-tc")}>
          + Open Register
        </button>
      </div>

      {message && <p className="ctc-dash-message">{message}</p>}

      {/* ── Stat cards ── */}
      <div className="ctc-stats-grid">
        <div className="ctc-stat-card">
          <span className="ctc-stat-value">{stats.total}</span>
          <span className="ctc-stat-label">Total Reports</span>
        </div>
        <div className="ctc-stat-card ctc-stat-submitted">
          <span className="ctc-stat-value">{stats.submitted}</span>
          <span className="ctc-stat-label">Submitted</span>
        </div>
        <div className="ctc-stat-card ctc-stat-draft">
          <span className="ctc-stat-value">{stats.draft}</span>
          <span className="ctc-stat-label">Drafts</span>
        </div>
        <div className="ctc-stat-card ctc-stat-week">
          <span className="ctc-stat-value">{stats.thisWeek}</span>
          <span className="ctc-stat-label">This Week</span>
        </div>
        <div className="ctc-stat-card ctc-stat-today">
          <span className="ctc-stat-value">
            {stats.todays ? (stats.todays.status === "submitted" ? "✓" : "…") : "—"}
          </span>
          <span className="ctc-stat-label">
            {stats.todays
              ? stats.todays.status === "submitted"
                ? "Today: Submitted"
                : "Today: Draft saved"
              : "Today: Not started"}
          </span>
        </div>
      </div>

      {/* ── Trends section ── */}
      <div className="ctc-trends-section">
        <div className="ctc-trends-header">
          <span className="ctc-reports-title">Process Trends — All Reports</span>
          <button className="ctc-excel-btn" onClick={exportTrendsExcel} disabled={trendsLoading}>
            Export Trends to Excel
          </button>
        </div>

        {trendsLoading ? (
          <p className="ctc-trends-loading">Loading trend data from all reports…</p>
        ) : trendData.length === 0 ? (
          <p className="ctc-trends-loading">
            No data yet — fill in NaOH / Na₂CO₃ / GPL values in the register to see trends here.
          </p>
        ) : (
          <>
            {/* ── %NaOH trend ── */}
            <div className="ctc-chart-card">
              <div className="ctc-chart-card-head">
                <h3>% NaOH — Steep Lye vs Dissolver Lye</h3>
                <div className="ctc-chart-deltas">
                  <span className="ctc-delta-label">Steep:</span>
                  <DeltaTag d={latestDeltas.steep_naoh} suffix="%" />
                  <span className="ctc-delta-label">Dissolver:</span>
                  <DeltaTag d={latestDeltas.diss_naoh} suffix="%" />
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trendData} margin={{ top: 8, right: 20, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} unit="%" />
                  <Tooltip
                    formatter={(v) => (v == null ? "—" : `${v}%`)}
                    labelFormatter={(_, payload) =>
                      payload?.[0] ? formatDateDisplay(payload[0].payload.date) : ""
                    }
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="steep_naoh"
                    name="Steep Lye %NaOH"
                    stroke="#7b1e1e"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="diss_naoh"
                    name="Dissolver Lye %NaOH"
                    stroke="#d35400"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* ── %Na2CO3 trend ── */}
            <div className="ctc-chart-card">
              <div className="ctc-chart-card-head">
                <h3>% Na₂CO₃ — Steep Lye vs Dissolver Lye</h3>
                <div className="ctc-chart-deltas">
                  <span className="ctc-delta-label">Steep:</span>
                  <DeltaTag d={latestDeltas.steep_na2co3} suffix="%" />
                  <span className="ctc-delta-label">Dissolver:</span>
                  <DeltaTag d={latestDeltas.diss_na2co3} suffix="%" />
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trendData} margin={{ top: 8, right: 20, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} unit="%" />
                  <Tooltip
                    formatter={(v) => (v == null ? "—" : `${v}%`)}
                    labelFormatter={(_, payload) =>
                      payload?.[0] ? formatDateDisplay(payload[0].payload.date) : ""
                    }
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="steep_na2co3"
                    name="Steep Lye %Na₂CO₃"
                    stroke="#2f7bc4"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="diss_na2co3"
                    name="Dissolver Lye %Na₂CO₃"
                    stroke="#1a6b34"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* ── GPL trend ── */}
            <div className="ctc-chart-card">
              <div className="ctc-chart-card-head">
                <h3>GPL — Strong Lye, Reject Lye &amp; Sample Analysis</h3>
                <div className="ctc-chart-deltas">
                  <span className="ctc-delta-label">Strong Lye:</span>
                  <DeltaTag d={latestDeltas.strong_lye_gpl} />
                  <span className="ctc-delta-label">Reject Lye:</span>
                  <DeltaTag d={latestDeltas.reject_lye_gpl} />
                  <span className="ctc-delta-label">Sample:</span>
                  <DeltaTag d={latestDeltas.sample_gpl} />
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trendData} margin={{ top: 8, right: 20, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip
                    formatter={(v) => (v == null ? "—" : v)}
                    labelFormatter={(_, payload) =>
                      payload?.[0] ? formatDateDisplay(payload[0].payload.date) : ""
                    }
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="strong_lye_gpl"
                    name="Strong Lye GPL"
                    stroke="#7b1e1e"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="reject_lye_gpl"
                    name="Reject Lye GPL"
                    stroke="#e67e22"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="sample_gpl"
                    name="Sample Analysis GPL (avg)"
                    stroke="#8e44ad"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* ── Submission cadence bar chart ── */}
            <div className="ctc-chart-card">
              <div className="ctc-chart-card-head">
                <h3>Reporting Cadence — Draft vs Submitted</h3>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={trendData.map((t) => ({
                    label: t.label,
                    date: t.date,
                    submitted: t.status === "submitted" ? 1 : 0,
                    draft: t.status === "submitted" ? 0 : 1,
                  }))}
                  margin={{ top: 8, right: 20, bottom: 4, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} hide />
                  <Tooltip
                    labelFormatter={(_, payload) =>
                      payload?.[0] ? formatDateDisplay(payload[0].payload.date) : ""
                    }
                    formatter={(v, name) => (v ? [name === "submitted" ? "Submitted" : "Draft", ""] : [null, null])}
                  />
                  <Bar dataKey="submitted" name="submitted" stackId="s" fill="#1a6b34" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="draft" name="draft" stackId="s" fill="#f1c40f" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>

      {/* ── Reports table ── */}
      <div className="ctc-reports-section">
        <div className="ctc-reports-header">
          <span className="ctc-reports-title">All Reports</span>
          <div className="ctc-reports-controls">
            <input
              className="ctc-search-input"
              type="text"
              placeholder="Search by date (YYYY-MM-DD)…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="ctc-status-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="draft">Draft</option>
            </select>
            <button className="ctc-refresh-btn" onClick={refreshAll} disabled={loading || trendsLoading}>
              ↻ Refresh
            </button>
            <button className="ctc-excel-btn" onClick={exportAllExcel}>
              Export All to Excel
            </button>
          </div>
        </div>

        <table className="ctc-reports-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="ctc-reports-empty">Loading reports…</td>
              </tr>
            ) : filteredReports.length === 0 ? (
              <tr>
                <td colSpan={4} className="ctc-reports-empty">
                  No reports match. Fill and submit the register to see it here.
                </td>
              </tr>
            ) : (
              filteredReports.map((r) => (
                <tr key={r.date}>
                  <td>{formatDateDisplay(r.date)}</td>
                  <td>
                    <span
                      className={`ctc-report-badge ${
                        r.status === "submitted" ? "ctc-badge-submitted" : "ctc-badge-draft"
                      }`}
                    >
                      {r.status === "submitted" ? "Submitted" : "Draft"}
                    </span>
                  </td>
                  <td>{r.updated_at || "—"}</td>
                  <td>
                    <button
                      className="ctc-act-view"
                      onClick={() => navigate(`/caustic-register-tc?date=${r.date}`)}
                    >
                      Open
                    </button>
                    {isAdmin && (
                      <button className="ctc-act-delete" onClick={() => deleteReport(r.date)}>
                        Delete
                      </button>
                    )}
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