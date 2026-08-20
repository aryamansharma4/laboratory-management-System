import React, { useState, useEffect, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";
import "./Receiverdashboard.css";
import logo from "../assets/adityabirlalogo.jpg";
import { getCurrentUser, logout } from "./auth";
import { useNavigate } from "react-router-dom";

const API_BASE = "http://127.0.0.1:5000/api/receiver-sample";

const PARAMS = [
  { key: "specific_gravity", label: "Sp. Gravity", color: "#7b1e1e" },
  { key: "h2so4",            label: "% H₂SO₄",    color: "#d35400" },
  { key: "znso4",            label: "% ZnSO₄",    color: "#e67e22" },
  { key: "ph",               label: "pH",          color: "#27ae60" },
];

const rowDefs = [
  { shift: "A", time: "07:30" }, { shift: "A", time: "09:30" },
  { shift: "A", time: "11:30" }, { shift: "A", time: "13:30" },
  { shift: "A", time: "15:30" }, { shift: "B", time: "17:30" },
  { shift: "B", time: "19:30" }, { shift: "B", time: "21:30" },
  { shift: "B", time: "23:30" }, { shift: "C", time: "01:30" },
  { shift: "C", time: "03:30" }, { shift: "C", time: "05:30" },
];

// ── helpers ──────────────────────────────────────────────────────────────────

function avg(arr) {
  const nums = arr.map(Number).filter((n) => !isNaN(n) && n !== 0);
  if (!nums.length) return null;
  return (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(3);
}

function fmt(val) {
  return val === null || val === undefined || val === "" ? "—" : val;
}

function isoToDisplay(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function todayISO() {
  return new Date().toISOString().split("T")[0];
}

function nDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

// Given an array of {date, rows} objects, produce per-day avg for each PARAM
function buildTrendData(entries) {
  return entries.map(({ date, rows }) => {
    const point = { date: isoToDisplay(date) };
    PARAMS.forEach(({ key }) => {
      const vals = rows.map((r) => r[key]).filter(Boolean);
      point[key] = vals.length ? parseFloat(avg(vals)) : null;
    });
    return point;
  });
}

// ── component ─────────────────────────────────────────────────────────────────

export default function ReceiverDashboard() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  // ── date range ──
  const [fromDate, setFromDate] = useState(nDaysAgo(29));
  const [toDate, setToDate]     = useState(todayISO());

  // ── data ──
  const [allEntries, setAllEntries]     = useState([]);   // [{date, rows, status}]
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState("");

  // ── pdf/print modal ──
  const [showPDF, setShowPDF]           = useState(false);

  // ── fetch list then fetch each date's rows ──
  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const listRes = await fetch(API_BASE);
      const list    = await listRes.json();
      if (!Array.isArray(list)) throw new Error("Unexpected response");

      // Filter to date range
      const filtered = list.filter(({ date }) => date >= fromDate && date <= toDate);

      // Fetch row details in parallel (max 60 days)
      const details = await Promise.all(
        filtered.map(async ({ date, status }) => {
          const res  = await fetch(`${API_BASE}/${date}`);
          const data = await res.json();
          return { date, status, rows: data.rows || [] };
        })
      );

      details.sort((a, b) => a.date.localeCompare(b.date));
      setAllEntries(details);
    } catch {
      setError("Could not load data. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── derived analytics ──
  const trendData = buildTrendData(allEntries);

  // Bar chart: per-day fill count (how many of 12 rows have any data)
  const fillData = allEntries.map(({ date, rows }) => ({
    date: isoToDisplay(date),
    filled: rows.filter(r => r.specific_gravity || r.h2so4 || r.znso4 || r.ph).length,
    total: 12,
  }));

  // Summary cards: overall avg across the selected range
  const overallAvg = {};
  PARAMS.forEach(({ key }) => {
    const all = allEntries.flatMap(({ rows }) => rows.map(r => r[key])).filter(Boolean);
    overallAvg[key] = avg(all);
  });

  // Quick stats
  const totalDays      = allEntries.length;
  const submittedCount = allEntries.filter(e => e.status === "submitted").length;
  const draftCount     = totalDays - submittedCount;
  const avgFill        = totalDays
    ? Math.round(fillData.reduce((s, d) => s + d.filled, 0) / totalDays)
    : 0;

  // ── Excel export (range) ──
  function exportRangeToExcel() {
    const wb = XLSX.utils.book_new();

    // Sheet 1: raw data
    const rawRows = [
      ["Date", "Shift", "Time", "Specific Gravity", "% H₂SO₄", "% ZnSO₄", "pH", "Calcined Time"],
    ];
    allEntries.forEach(({ date, rows }) => {
      rows.forEach((r, i) => {
        rawRows.push([
          date,
          rowDefs[i]?.shift || "",
          rowDefs[i]?.time  || "",
          r.specific_gravity || "",
          r.h2so4            || "",
          r.znso4            || "",
          r.ph               || "",
          r.calcined_time    || "",
        ]);
      });
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rawRows), "Raw Data");

    // Sheet 2: daily averages
    const avgRows = [
      ["Date", "Avg Sp. Gravity", "Avg % H₂SO₄", "Avg % ZnSO₄", "Avg pH", "Entries Filled"],
    ];
    allEntries.forEach(({ date, rows }) => {
      avgRows.push([
        date,
        avg(rows.map(r => r.specific_gravity)),
        avg(rows.map(r => r.h2so4)),
        avg(rows.map(r => r.znso4)),
        avg(rows.map(r => r.ph)),
        rows.filter(r => r.specific_gravity || r.h2so4 || r.znso4 || r.ph).length,
      ]);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(avgRows), "Daily Averages");

    XLSX.writeFile(wb, `ReceiverSample_${fromDate}_to_${toDate}.xlsx`);
  }

  // ── PDF print: table-only ──
  function printReport() {
    setShowPDF(true);
    setTimeout(() => window.print(), 300);
  }

  return (
    <div className="dash-page">

      {/* ── HEADER ── */}
      <div className="dash-header">
        <div className="dash-header-brand">
          <img src={logo} alt="Logo" className="dash-logo" />
          <div className="dash-header-text">
            <h1>GRASIM INDUSTRIES LIMITED</h1>
            <p>Unit : Century Rayon Shahad — Tyre Cord Plant Chemical Lab</p>
            <h2>Receiver Sample — Analytics Dashboard</h2>
          </div>
        </div>
        <div className="dash-header-actions">
          <span className="dash-user-name">{user?.name}</span>
          <button className="dash-back-btn" onClick={() => navigate("/receiver-sample")}>
            ← Register
          </button>
          <button className="dash-logout-btn" onClick={() => { logout(); navigate("/login"); }}>
            Logout
          </button>
        </div>
      </div>

      {/* ── DATE RANGE FILTER ── */}
      <div className="dash-filter-bar">
        <div className="dash-filter-group">
          <label>From</label>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
        </div>
        <div className="dash-filter-group">
          <label>To</label>
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} />
        </div>
        <div className="dash-filter-presets">
          <button onClick={() => { setFromDate(todayISO()); setToDate(todayISO()); }}>Today</button>
          <button onClick={() => { setFromDate(nDaysAgo(6)); setToDate(todayISO()); }}>Last 7 Days</button>
          <button onClick={() => { setFromDate(nDaysAgo(29)); setToDate(todayISO()); }}>Last 30 Days</button>
        </div>
        <button className="dash-refresh-btn" onClick={loadData} disabled={loading}>
          {loading ? "Loading…" : "Apply"}
        </button>
        <div className="dash-export-group">
          <button className="dash-export-excel" onClick={exportRangeToExcel} disabled={!allEntries.length}>
            Export Excel
          </button>
          <button className="dash-export-pdf" onClick={printReport} disabled={!allEntries.length}>
            Print / PDF
          </button>
        </div>
      </div>

      {error && <p className="dash-error">{error}</p>}

      {/* ── SUMMARY CARDS ── */}
      <div className="dash-summary-row">
        <div className="dash-card dash-card--blue">
          <div className="dash-card-label">Days in Range</div>
          <div className="dash-card-value">{totalDays}</div>
          <div className="dash-card-sub">{submittedCount} submitted · {draftCount} draft</div>
        </div>
        <div className="dash-card dash-card--green">
          <div className="dash-card-label">Avg Entries / Day</div>
          <div className="dash-card-value">{avgFill}<span className="dash-card-denom">/12</span></div>
          <div className="dash-card-sub">across all shifts</div>
        </div>
        {PARAMS.map(({ key, label, color }) => (
          <div className="dash-card" key={key} style={{ "--accent": color }}>
            <div className="dash-card-label">Avg {label}</div>
            <div className="dash-card-value" style={{ color }}>{fmt(overallAvg[key])}</div>
            <div className="dash-card-sub">range average</div>
          </div>
        ))}
      </div>

      {allEntries.length === 0 && !loading && (
        <div className="dash-empty">No data found for the selected date range.</div>
      )}

      {allEntries.length > 0 && (
        <>
          {/* ── TREND LINE CHART ── */}
          <div className="dash-chart-card">
            <h3 className="dash-chart-title">Parameter Trends Over Time</h3>
            <p className="dash-chart-sub">Daily averages across all 3 shifts · {fromDate} → {toDate}</p>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, fontSize: 13 }}
                  formatter={(v, name) => [v ?? "—", PARAMS.find(p => p.key === name)?.label || name]}
                />
                <Legend formatter={name => PARAMS.find(p => p.key === name)?.label || name} />
                {PARAMS.map(({ key, color }) => (
                  <Line
                    key={key} type="monotone" dataKey={key}
                    stroke={color} strokeWidth={2} dot={{ r: 3 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* ── INDIVIDUAL PARAM CHARTS ── */}
          <div className="dash-chart-grid">
            {PARAMS.map(({ key, label, color }) => (
              <div className="dash-chart-card dash-chart-card--half" key={key}>
                <h3 className="dash-chart-title">{label} — Daily Avg</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={trendData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, fontSize: 12 }}
                      formatter={v => [v ?? "—", label]}
                    />
                    <Bar dataKey={key} fill={color} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ))}
          </div>

          {/* ── ENTRIES FILL BAR CHART ── */}
          <div className="dash-chart-card">
            <h3 className="dash-chart-title">Daily Data Completeness</h3>
            <p className="dash-chart-sub">Number of time slots filled per day (out of 12)</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={fillData} margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="filled" fill="#7b1e1e" radius={[4, 4, 0, 0]} name="Filled Slots" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* ── DATA TABLE ── */}
          <div className="dash-table-card">
            <div className="dash-table-header">
              <h3>Daily Summary Table</h3>
              <span className="dash-table-count">{totalDays} records</span>
            </div>
            <div className="dash-table-scroll">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Avg Sp. Gravity</th>
                    <th>Avg % H₂SO₄</th>
                    <th>Avg % ZnSO₄</th>
                    <th>Avg pH</th>
                    <th>Entries</th>
                  </tr>
                </thead>
                <tbody>
                  {allEntries.map(({ date, status, rows }) => {
                    const filled = rows.filter(r => r.specific_gravity || r.h2so4 || r.znso4 || r.ph).length;
                    return (
                      <tr key={date}>
                        <td className="dash-td-date">{isoToDisplay(date)}</td>
                        <td>
                          <span className={`dash-pill ${status}`}>
                            {status === "submitted" ? "Submitted" : "Draft"}
                          </span>
                        </td>
                        <td>{fmt(avg(rows.map(r => r.specific_gravity)))}</td>
                        <td>{fmt(avg(rows.map(r => r.h2so4)))}</td>
                        <td>{fmt(avg(rows.map(r => r.znso4)))}</td>
                        <td>{fmt(avg(rows.map(r => r.ph)))}</td>
                        <td>{filled}/12</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── PDF PRINT OVERLAY (data-table only) ── */}
      {showPDF && (
        <div className="pdf-overlay">
          <div className="pdf-modal">
            <div className="pdf-modal-header">
              <h2>Receiver Sample Report</h2>
              <button onClick={() => setShowPDF(false)} className="pdf-close-btn">×</button>
            </div>
            <div className="pdf-body">
              <div className="pdf-letterhead">
                <h1>GRASIM INDUSTRIES LIMITED</h1>
                <p>Unit: Century Rayon Shahad — Tyre Cord Plant Chemical Lab</p>
                <p className="pdf-range">
                  Period: {isoToDisplay(fromDate)} — {isoToDisplay(toDate)}
                </p>
              </div>
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Avg Sp. Gravity</th>
                    <th>Avg % H₂SO₄</th>
                    <th>Avg % ZnSO₄</th>
                    <th>Avg pH</th>
                    <th>Entries</th>
                  </tr>
                </thead>
                <tbody>
                  {allEntries.map(({ date, status, rows }) => {
                    const filled = rows.filter(r => r.specific_gravity || r.h2so4 || r.znso4 || r.ph).length;
                    return (
                      <tr key={date}>
                        <td>{isoToDisplay(date)}</td>
                        <td>{status === "submitted" ? "Submitted" : "Draft"}</td>
                        <td>{fmt(avg(rows.map(r => r.specific_gravity)))}</td>
                        <td>{fmt(avg(rows.map(r => r.h2so4)))}</td>
                        <td>{fmt(avg(rows.map(r => r.znso4)))}</td>
                        <td>{fmt(avg(rows.map(r => r.ph)))}</td>
                        <td>{filled}/12</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="pdf-footer">
                Generated on {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}
              </div>
            </div>
            <div className="pdf-actions">
              <button className="dash-export-pdf" onClick={() => window.print()}>
                Print / Save as PDF
              </button>
              <button className="dash-back-btn" onClick={() => setShowPDF(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}