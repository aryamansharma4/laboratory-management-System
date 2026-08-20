import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const STORAGE_KEY = "csy-register-reports";

const SERIES = [
  { key: "spgr", label: "Sp. Gravity", color: "#7b1e1e" },
  { key: "h2so4", label: "% H2SO4", color: "#e67e22" },
  { key: "znso4", label: "% ZnSO4", color: "#e67e22" },
  { key: "ph", label: "pH", color: "#1a9d5c" },
];

const VISCOSE_SERIES = [
  { key: "kasslerViscosity", label: "Kassler Viscosity", color: "#7b1e1e" },
  { key: "spinningViscosity", label: "Spinning Viscosity", color: "#2f7bc4" },
  { key: "spinningNaoh", label: "Spinning % NaOH", color: "#e67e22" },
  { key: "spinningCell", label: "Spinning % Cell", color: "#1a9d5c" },
  { key: "tankViscosity", label: "Tank 2.2 Viscosity", color: "#9b59b6" },
  { key: "dissolverNaoh", label: "Dissolver % NaOH", color: "#c0392b" },
];

function safeUser() {
  try {
    const stored = localStorage.getItem("user") || localStorage.getItem("currentUser");
    return stored ? JSON.parse(stored) : { name: "Admin", role: "admin" };
  } catch {
    return { name: "Admin", role: "admin" };
  }
}

function loadReports() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function toIso(d) {
  return d.toISOString().split("T")[0];
}

function fmtShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function num(value) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

function avg(arr) {
  const vals = arr.filter((v) => v !== null && v !== undefined);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

const FEED_ROW_COUNT = 27;
const ZNSO_ROW_COUNT = 4;
const FINISH_ROW_COUNT = 4;
const WATER_ROW_COUNT = 5;

/**
 * Pull every relevant time-slot reading out of a single saved report and
 * collapse it into one row of daily figures for the dashboard.
 */
function extractDayMetrics(report) {
  const process = report?.processFields || {};

  const spgrVals = [];
  const h2so4Vals = [];
  const znso4Vals = [];
  const phVals = [];
  let filledSlots = 0;

  // Header-level single readings for the day
  const headerSpgr = num(process.process_spgr);
  const headerH2so4 = num(process.process_h2so4);
  const headerZnso4 = num(process.process_znso4);
  if (headerSpgr !== null) spgrVals.push(headerSpgr);
  if (headerH2so4 !== null) h2so4Vals.push(headerH2so4);
  if (headerZnso4 !== null) znso4Vals.push(headerZnso4);
  if (headerSpgr !== null || headerH2so4 !== null || headerZnso4 !== null) filledSlots += 1;

  // Spinbath feed-to-machines rows (per-hour readings through the day)
  for (let i = 0; i < FEED_ROW_COUNT; i += 1) {
    const spgr = num(process[`feed_${i}_spgr`]);
    const h2so4 = num(process[`feed_${i}_h2so4`]);
    const znso4 = num(process[`feed_${i}_znso4`]);
    if (spgr !== null) spgrVals.push(spgr);
    if (h2so4 !== null) h2so4Vals.push(h2so4);
    if (znso4 !== null) znso4Vals.push(znso4);
    if (spgr !== null || h2so4 !== null || znso4 !== null) filledSlots += 1;
  }

  // %ZnSO4 solution rows
  for (let i = 0; i < ZNSO_ROW_COUNT; i += 1) {
    const h2so4 = num(process[`znso_${i}_h2so4`]);
    const znso4 = num(process[`znso_${i}_znso4`]);
    if (h2so4 !== null) h2so4Vals.push(h2so4);
    if (znso4 !== null) znso4Vals.push(znso4);
    if (h2so4 !== null || znso4 !== null) filledSlots += 1;
  }

  // Finish solution pH rows
  for (let i = 0; i < FINISH_ROW_COUNT; i += 1) {
    const ph = num(process[`finish_${i}_ph`]);
    if (ph !== null) phVals.push(ph);
    if (ph !== null) filledSlots += 1;
  }

  // Super heated / soft water pH rows
  for (let i = 0; i < WATER_ROW_COUNT; i += 1) {
    const ph = num(process[`water_${i}_ph`]);
    const softPh = num(process[`water_${i}_soft_ph`]);
    if (ph !== null) phVals.push(ph);
    if (softPh !== null) phVals.push(softPh);
    if (ph !== null || softPh !== null) filledSlots += 1;
  }

  return {
    date: report.date,
    status: report.status || "draft",
    spgr: avg(spgrVals),
    h2so4: avg(h2so4Vals),
    znso4: avg(znso4Vals),
    ph: avg(phVals),
    filledSlots: Math.min(filledSlots, 12),
    entriesOf12: Math.min(filledSlots, 12),
  };
}

function rangePreset(days) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  return { from: toIso(from), to: toIso(to) };
}

const VISCOSE_TIME_ROW_COUNT = 7; // 08:00, 10:00, 16:00, 18:00, 24:00, 02:00, Avg.
const TANK_ROW_COUNT = 4; // 07.30, 15.30, 23.30, Avg.

/**
 * Pull the viscose / spinning quality readings (the right-hand register
 * page: Kassler Mixer, Spinning Viscose, Tank 2.2 Analysis, Dissolver
 * Viscose Analysis) out of a single saved report and collapse them into
 * one row of daily averages.
 */
function extractViscoseMetrics(report) {
  const viscose = Array.isArray(report?.viscoseRows) ? report.viscoseRows : [];
  const tank = Array.isArray(report?.tankRows) ? report.tankRows : [];
  const dissolver = Array.isArray(report?.dissolverRows) ? report.dissolverRows : [];

  const kasslerViscosityVals = [];
  const kasslerRiVals = [];
  const spinningViscosityVals = [];
  const spinningRiVals = [];
  const spinningNaohVals = [];
  const spinningCellVals = [];
  const spinningTsVals = [];
  let filledSlots = 0;

  for (let i = 0; i < VISCOSE_TIME_ROW_COUNT; i += 1) {
    const row = viscose[i] || {};
    const kv = num(row.kassler_viscosity);
    const kr = num(row.kassler_ri);
    const sv = num(row.spinning_viscosity);
    const sr = num(row.spinning_ri);
    const sn = num(row.spinning_naoh);
    const sc = num(row.spinning_cell);
    const st = num(row.spinning_ts);
    if (kv !== null) kasslerViscosityVals.push(kv);
    if (kr !== null) kasslerRiVals.push(kr);
    if (sv !== null) spinningViscosityVals.push(sv);
    if (sr !== null) spinningRiVals.push(sr);
    if (sn !== null) spinningNaohVals.push(sn);
    if (sc !== null) spinningCellVals.push(sc);
    if (st !== null) spinningTsVals.push(st);
    if ([kv, kr, sv, sr, sn, sc, st].some((v) => v !== null)) filledSlots += 1;
  }

  const tankViscosityVals = [];
  const tankNaohVals = [];
  const tankCellVals = [];
  const tankTsVals = [];

  for (let i = 0; i < TANK_ROW_COUNT; i += 1) {
    const row = tank[i] || {};
    const v = num(row.viscosity);
    const n = num(row.naoh);
    const c = num(row.cell);
    const t = num(row.ts);
    if (v !== null) tankViscosityVals.push(v);
    if (n !== null) tankNaohVals.push(n);
    if (c !== null) tankCellVals.push(c);
    if (t !== null) tankTsVals.push(t);
    if ([v, n, c, t].some((val) => val !== null)) filledSlots += 1;
  }

  const dissolverNaohVals = [];
  const dissolverCellVals = [];
  const dissolverTsVals = [];

  dissolver.forEach((row) => {
    const n = num(row?.naoh);
    const c = num(row?.cell);
    const t = num(row?.ts);
    if (n !== null) dissolverNaohVals.push(n);
    if (c !== null) dissolverCellVals.push(c);
    if (t !== null) dissolverTsVals.push(t);
    if ([n, c, t].some((val) => val !== null)) filledSlots += 1;
  });

  return {
    date: report.date,
    status: report.status || "draft",
    kasslerViscosity: avg(kasslerViscosityVals),
    kasslerRi: avg(kasslerRiVals),
    spinningViscosity: avg(spinningViscosityVals),
    spinningRi: avg(spinningRiVals),
    spinningNaoh: avg(spinningNaohVals),
    spinningCell: avg(spinningCellVals),
    spinningTs: avg(spinningTsVals),
    tankViscosity: avg(tankViscosityVals),
    tankNaoh: avg(tankNaohVals),
    tankCell: avg(tankCellVals),
    tankTs: avg(tankTsVals),
    dissolverNaoh: avg(dissolverNaohVals),
    dissolverCell: avg(dissolverCellVals),
    dissolverTs: avg(dissolverTsVals),
    entriesOf11: Math.min(filledSlots, 11),
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadXLSX() {
  if (window.XLSX) return window.XLSX;
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = () => resolve(window.XLSX);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

export default function Dashboard() {
  const navigate = useNavigate();
  const user = safeUser();

  const [reports, setReports] = useState([]);
  const [fromDate, setFromDate] = useState(() => rangePreset(30).from);
  const [toDate, setToDate] = useState(() => rangePreset(30).to);
  const [appliedFrom, setAppliedFrom] = useState(fromDate);
  const [appliedTo, setAppliedTo] = useState(toDate);
  const [tab, setTab] = useState("spinbath");

  useEffect(() => {
    setReports(loadReports());
  }, []);

  function applyPreset(days) {
    const { from, to } = days === 0 ? { from: toIso(new Date()), to: toIso(new Date()) } : rangePreset(days);
    setFromDate(from);
    setToDate(to);
    setAppliedFrom(from);
    setAppliedTo(to);
  }

  function handleApply() {
    setAppliedFrom(fromDate);
    setAppliedTo(toDate);
  }

  const dayRows = useMemo(() => {
    const filtered = reports.filter((r) => r.date && r.date >= appliedFrom && r.date <= appliedTo);
    return filtered.map(extractDayMetrics).sort((a, b) => (a.date > b.date ? 1 : -1));
  }, [reports, appliedFrom, appliedTo]);

  const viscoseDayRows = useMemo(() => {
    const filtered = reports.filter((r) => r.date && r.date >= appliedFrom && r.date <= appliedTo);
    return filtered.map(extractViscoseMetrics).sort((a, b) => (a.date > b.date ? 1 : -1));
  }, [reports, appliedFrom, appliedTo]);

  const daysInRangeCount = useMemo(() => {
    const from = new Date(appliedFrom);
    const to = new Date(appliedTo);
    const diff = Math.round((to - from) / 86400000) + 1;
    return Math.max(diff, 0);
  }, [appliedFrom, appliedTo]);

  const submittedCount = dayRows.filter((r) => r.status === "submitted").length;
  const draftCount = dayRows.length - submittedCount;

  const avgEntriesPerDay = useMemo(() => {
    if (!dayRows.length) return 0;
    return avg(dayRows.map((r) => r.entriesOf12)) || 0;
  }, [dayRows]);

  const overallAvg = (field) => avg(dayRows.map((r) => r[field]));
  const viscoseAvg = (field) => avg(viscoseDayRows.map((r) => r[field]));

  const kpis = [
    { label: "Days in Range", value: daysInRangeCount, accent: "blue", sub: `${submittedCount} submitted · ${draftCount} draft`, isCount: true },
    { label: "Avg Entries / Day", value: avgEntriesPerDay, accent: "green", sub: "across all shifts", suffix: "/12" },
    { label: "Avg Sp. Gravity", value: overallAvg("spgr"), accent: "maroon", sub: "range average" },
    { label: "Avg % H2SO4", value: overallAvg("h2so4"), accent: "orange", sub: "range average" },
    { label: "Avg % ZnSO4", value: overallAvg("znso4"), accent: "orange", sub: "range average" },
    { label: "Avg pH", value: overallAvg("ph"), accent: "green", sub: "range average" },
  ];

  const viscoseKpis = [
    { label: "Avg Kassler Viscosity", value: viscoseAvg("kasslerViscosity"), accent: "maroon", sub: "Kassler Mixer @20°C" },
    { label: "Avg Spinning Viscosity", value: viscoseAvg("spinningViscosity"), accent: "blue", sub: "Spinning Viscose @20°C" },
    { label: "Avg Spinning % NaOH", value: viscoseAvg("spinningNaoh"), accent: "orange", sub: "Spinning Viscose" },
    { label: "Avg Spinning % Cell", value: viscoseAvg("spinningCell"), accent: "green", sub: "Spinning Viscose" },
    { label: "Avg Tank 2.2 Viscosity", value: viscoseAvg("tankViscosity"), accent: "maroon", sub: "Tank 2.2 Analysis" },
    { label: "Avg Dissolver % NaOH", value: viscoseAvg("dissolverNaoh"), accent: "orange", sub: "Dissolver Viscose Analysis" },
  ];

  const chartWidth = 1000;
  const chartHeight = 260;

  const seriesMax = useMemo(() => {
    const maxes = {};
    SERIES.forEach(({ key }) => {
      const vals = dayRows.map((r) => r[key]).filter((v) => v !== null);
      maxes[key] = vals.length ? Math.max(...vals) * 1.15 || 1 : 1;
    });
    return maxes;
  }, [dayRows]);

  const viscoseSeriesMax = useMemo(() => {
    const maxes = {};
    VISCOSE_SERIES.forEach(({ key }) => {
      const vals = viscoseDayRows.map((r) => r[key]).filter((v) => v !== null);
      maxes[key] = vals.length ? Math.max(...vals) * 1.15 || 1 : 1;
    });
    return maxes;
  }, [viscoseDayRows]);

  function exportExcel() {
    loadXLSX().then((XLSX) => {
      const wb = XLSX.utils.book_new();
      const header = ["Date", "Status", "Avg Sp. Gravity", "Avg % H2SO4", "Avg % ZnSO4", "Avg pH", "Entries"];
      const data = [
        ["GRASIM INDUSTRIES LIMITED — Receiver Sample Analytics Dashboard"],
        [`Range: ${fmtShort(appliedFrom)} to ${fmtShort(appliedTo)}`],
        [],
        header,
        ...dayRows.map((r) => [
          fmtShort(r.date),
          r.status === "submitted" ? "Submitted" : "Draft",
          r.spgr !== null ? r.spgr.toFixed(3) : "—",
          r.h2so4 !== null ? r.h2so4.toFixed(3) : "—",
          r.znso4 !== null ? r.znso4.toFixed(3) : "—",
          r.ph !== null ? r.ph.toFixed(3) : "—",
          `${r.entriesOf12}/12`,
        ]),
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      ws["!cols"] = header.map(() => ({ wch: 18 }));
      XLSX.utils.book_append_sheet(wb, ws, "Spinbath Process");

      const viscoseHeader = [
        "Date",
        "Status",
        "Avg Kassler Viscosity",
        "Avg Spinning Viscosity",
        "Avg Spinning % NaOH",
        "Avg Spinning % Cell",
        "Avg Tank 2.2 Viscosity",
        "Avg Dissolver % NaOH",
        "Entries",
      ];
      const fmt3 = (v) => (v !== null && v !== undefined ? v.toFixed(3) : "—");
      const viscoseData = [
        ["GRASIM INDUSTRIES LIMITED — Viscose & Spinning Quality"],
        [`Range: ${fmtShort(appliedFrom)} to ${fmtShort(appliedTo)}`],
        [],
        viscoseHeader,
        ...viscoseDayRows.map((r) => [
          fmtShort(r.date),
          r.status === "submitted" ? "Submitted" : "Draft",
          fmt3(r.kasslerViscosity),
          fmt3(r.spinningViscosity),
          fmt3(r.spinningNaoh),
          fmt3(r.spinningCell),
          fmt3(r.tankViscosity),
          fmt3(r.dissolverNaoh),
          `${r.entriesOf11}/11`,
        ]),
      ];
      const viscoseWs = XLSX.utils.aoa_to_sheet(viscoseData);
      viscoseWs["!cols"] = viscoseHeader.map(() => ({ wch: 20 }));
      XLSX.utils.book_append_sheet(wb, viscoseWs, "Viscose & Spinning");

      XLSX.writeFile(wb, `CSY_Dashboard_${appliedFrom}_to_${appliedTo}.xlsx`);
    });
  }

  function exportPdf() {
    const printWindow = window.open("", "_blank", "width=1200,height=850");
    if (!printWindow) return;
    const fmt3 = (v) => (v !== null && v !== undefined ? v.toFixed(3) : "—");
    const rowsHtml = dayRows
      .map(
        (r) => `<tr>
          <td>${escapeHtml(fmtShort(r.date))}</td>
          <td>${r.status === "submitted" ? "Submitted" : "Draft"}</td>
          <td>${fmt3(r.spgr)}</td>
          <td>${fmt3(r.h2so4)}</td>
          <td>${fmt3(r.znso4)}</td>
          <td>${fmt3(r.ph)}</td>
          <td>${r.entriesOf12}/12</td>
        </tr>`
      )
      .join("");
    const viscoseRowsHtml = viscoseDayRows
      .map(
        (r) => `<tr>
          <td>${escapeHtml(fmtShort(r.date))}</td>
          <td>${r.status === "submitted" ? "Submitted" : "Draft"}</td>
          <td>${fmt3(r.kasslerViscosity)}</td>
          <td>${fmt3(r.spinningViscosity)}</td>
          <td>${fmt3(r.spinningNaoh)}</td>
          <td>${fmt3(r.spinningCell)}</td>
          <td>${fmt3(r.tankViscosity)}</td>
          <td>${fmt3(r.dissolverNaoh)}</td>
          <td>${r.entriesOf11}/11</td>
        </tr>`
      )
      .join("");
    printWindow.document.write(`<!doctype html>
<html><head><meta charset="UTF-8"><title>CSY Dashboard Report</title>
<style>
  body { font-family: Arial, sans-serif; padding: 24px; color: #222; }
  h1 { color: #7b1e1e; margin-bottom: 4px; }
  h2 { color: #7b1e1e; font-size: 15px; margin: 26px 0 4px; }
  p.sub { color: #666; margin-top: 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; font-size: 12px; text-align: left; }
  th { background: #7b1e1e; color: #fff; }
  tr:nth-child(even) { background: #fbf3ef; }
</style></head>
<body>
  <h1>GRASIM INDUSTRIES LIMITED</h1>
  <p class="sub">Unit: Century Rayon Shahad — Receiver Sample Analytics Dashboard</p>
  <p class="sub">Range: ${escapeHtml(fmtShort(appliedFrom))} to ${escapeHtml(fmtShort(appliedTo))}</p>

  <h2>Spinbath Process — Daily Averages</h2>
  <table>
    <thead><tr><th>Date</th><th>Status</th><th>Avg Sp. Gravity</th><th>Avg % H2SO4</th><th>Avg % ZnSO4</th><th>Avg pH</th><th>Entries</th></tr></thead>
    <tbody>${rowsHtml || '<tr><td colspan="7">No data in this range.</td></tr>'}</tbody>
  </table>

  <h2>Viscose &amp; Spinning Quality — Daily Averages</h2>
  <table>
    <thead><tr><th>Date</th><th>Status</th><th>Avg Kassler Viscosity</th><th>Avg Spinning Viscosity</th><th>Avg Spinning % NaOH</th><th>Avg Spinning % Cell</th><th>Avg Tank 2.2 Viscosity</th><th>Avg Dissolver % NaOH</th><th>Entries</th></tr></thead>
    <tbody>${viscoseRowsHtml || '<tr><td colspan="9">No data in this range.</td></tr>'}</tbody>
  </table>
</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 350);
  }

  return (
    <div className="dash-page">
      <div className="dash-header">
        <div className="dash-header-left">
          <div className="dash-logo" aria-label="Aditya Birla Grasim logo">
            <span className="dash-logo-top">ADITYA BIRLA</span>
            <span className="dash-logo-mark" />
            <span className="dash-logo-bottom">GRASIM</span>
          </div>
          <div className="dash-title-block">
            <h1>GRASIM INDUSTRIES LIMITED</h1>
            <p>Unit : Century Rayon Shahad — Tyre Cord Plant Chemical Lab</p>
            <p className="dash-title-strong">Receiver Sample — Analytics Dashboard</p>
          </div>
        </div>
        <div className="dash-header-right">
          <span className="dash-role-badge">{user?.role === "admin" ? "Lab Admin" : user?.name || "User"}</span>
          <button type="button" className="dash-btn-ghost" onClick={() => navigate(-1)}>
            ← Register
          </button>
          <button
            type="button"
            className="dash-btn-ghost"
            onClick={() => {
              localStorage.removeItem("user");
              localStorage.removeItem("currentUser");
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="dash-controls">
        <div className="dash-date-field">
          <label>From</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </div>
        <div className="dash-date-field">
          <label>To</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
        <button type="button" className="dash-chip" onClick={() => applyPreset(0)}>
          Today
        </button>
        <button type="button" className="dash-chip" onClick={() => applyPreset(7)}>
          Last 7 Days
        </button>
        <button type="button" className="dash-chip" onClick={() => applyPreset(30)}>
          Last 30 Days
        </button>
        <button type="button" className="dash-apply" onClick={handleApply}>
          Apply
        </button>
        <div className="dash-controls-spacer" />
        <button type="button" className="dash-export dash-export-excel" onClick={exportExcel}>
          Export Excel
        </button>
        <button type="button" className="dash-export dash-export-pdf" onClick={exportPdf}>
          Print / PDF
        </button>
      </div>

      <div className="dash-tabs">
        <button
          type="button"
          className={`dash-tab ${tab === "spinbath" ? "dash-tab--active" : ""}`}
          onClick={() => setTab("spinbath")}
        >
          Spinbath Process
        </button>
        <button
          type="button"
          className={`dash-tab ${tab === "viscose" ? "dash-tab--active" : ""}`}
          onClick={() => setTab("viscose")}
        >
          Viscose &amp; Spinning Quality
        </button>
      </div>

      {tab === "spinbath" && (
      <div className="dash-kpis">
        {kpis.map((kpi) => (
          <div className={`dash-kpi dash-kpi--${kpi.accent}`} key={kpi.label}>
            <div className="dash-kpi-label">{kpi.label}</div>
            <div className="dash-kpi-value">
              {kpi.value === null || kpi.value === undefined
                ? "—"
                : kpi.isCount
                ? kpi.value
                : kpi.value.toFixed(3)}
              {kpi.suffix && <span className="dash-kpi-suffix">{kpi.suffix}</span>}
            </div>
            <div className="dash-kpi-sub">{kpi.sub}</div>
          </div>
        ))}
      </div>
      )}

      {tab === "spinbath" && (
      <>
      <div className="dash-card">
        <div className="dash-card-title">Parameter Trends Over Time</div>
        <div className="dash-card-subtitle">
          Daily averages across all 3 shifts · {fmtShort(appliedFrom)} → {fmtShort(appliedTo)}
        </div>

        {dayRows.length === 0 ? (
          <div className="dash-empty">No data in this range yet.</div>
        ) : (
          <>
            <svg viewBox={`0 0 ${chartWidth + 60} ${chartHeight + 50}`} className="dash-trend-svg">
              <g transform="translate(50,10)">
                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                  <line
                    key={f}
                    x1={0}
                    x2={chartWidth}
                    y1={chartHeight * f}
                    y2={chartHeight * f}
                    className="dash-gridline"
                  />
                ))}
                {SERIES.map(({ key, color }) => {
                  const vals = dayRows.map((r) => r[key]);
                  const max = seriesMax[key];
                  const validIdx = vals.map((v, i) => (v !== null ? i : null)).filter((v) => v !== null);
                  if (validIdx.length === 0) return null;
                  const stepX = dayRows.length > 1 ? chartWidth / (dayRows.length - 1) : 0;
                  const path = validIdx
                    .map((i, idx) => {
                      const x = dayRows.length > 1 ? i * stepX : chartWidth / 2;
                      const y = chartHeight - (vals[i] / max) * chartHeight;
                      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(" ");
                  return (
                    <g key={key}>
                      <path d={path} fill="none" stroke={color} strokeWidth="2.5" />
                      {validIdx.map((i) => {
                        const x = dayRows.length > 1 ? i * stepX : chartWidth / 2;
                        const y = chartHeight - (vals[i] / max) * chartHeight;
                        return <circle key={i} cx={x} cy={y} r="4" fill={color} stroke="#fff" strokeWidth="1.5" />;
                      })}
                    </g>
                  );
                })}
                {dayRows.map((r, i) => {
                  const stepX = dayRows.length > 1 ? chartWidth / (dayRows.length - 1) : 0;
                  const x = dayRows.length > 1 ? i * stepX : chartWidth / 2;
                  return (
                    <text key={r.date} x={x} y={chartHeight + 22} textAnchor="middle" className="dash-axis-label">
                      {fmtShort(r.date)}
                    </text>
                  );
                })}
              </g>
            </svg>
            <div className="dash-legend">
              {SERIES.map((s) => (
                <div className="dash-legend-item" key={s.key}>
                  <span className="dash-legend-dot" style={{ background: s.color }} />
                  {s.label}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="dash-grid-2">
        {SERIES.map((s) => {
          const vals = dayRows.map((r) => r[s.key]);
          const max = Math.max(...vals.filter((v) => v !== null), 0) * 1.2 || 1;
          return (
            <div className="dash-card" key={s.key}>
              <div className="dash-card-title dash-card-title--small" style={{ color: s.color }}>
                {s.label} — Daily Avg
              </div>
              {dayRows.length === 0 ? (
                <div className="dash-empty">No data in this range yet.</div>
              ) : (
                <svg viewBox="0 0 600 220" className="dash-bar-svg">
                  <g transform="translate(40,10)">
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                      <line key={f} x1={0} x2={520} y1={170 * (1 - f)} y2={170 * (1 - f)} className="dash-gridline" />
                    ))}
                    {dayRows.map((r, i) => {
                      const v = r[s.key];
                      const barWidth = Math.min(60, (480 / dayRows.length) * 0.6);
                      const slot = 520 / dayRows.length;
                      const x = i * slot + (slot - barWidth) / 2;
                      const h = v !== null ? (v / max) * 170 : 0;
                      return (
                        <g key={r.date}>
                          <rect
                            x={x}
                            y={170 - h}
                            width={barWidth}
                            height={h}
                            fill={s.color}
                            rx="2"
                          />
                          <text x={x + barWidth / 2} y={192} textAnchor="middle" className="dash-axis-label">
                            {fmtShort(r.date)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              )}
            </div>
          );
        })}
      </div>

      <div className="dash-card">
        <div className="dash-card-title">Daily Data Completeness</div>
        <div className="dash-card-subtitle">Number of time slots filled per day (out of 12)</div>
        {dayRows.length === 0 ? (
          <div className="dash-empty">No data in this range yet.</div>
        ) : (
          <svg viewBox="0 0 1060 230" className="dash-bar-svg">
            <g transform="translate(40,10)">
              {[0, 3, 6, 9, 12].map((tick) => (
                <line
                  key={tick}
                  x1={0}
                  x2={1000}
                  y1={170 * (1 - tick / 12)}
                  y2={170 * (1 - tick / 12)}
                  className="dash-gridline"
                />
              ))}
              {dayRows.map((r, i) => {
                const slot = 1000 / dayRows.length;
                const barWidth = Math.min(70, slot * 0.55);
                const x = i * slot + (slot - barWidth) / 2;
                const h = (r.entriesOf12 / 12) * 170;
                return (
                  <g key={r.date}>
                    <rect x={x} y={170 - h} width={barWidth} height={Math.max(h, 2)} fill="#7b1e1e" rx="2" />
                    <text x={x + barWidth / 2} y={192} textAnchor="middle" className="dash-axis-label">
                      {fmtShort(r.date)}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>

      <div className="dash-card dash-table-card">
        <div className="dash-table-header">
          <div className="dash-card-title">Daily Summary Table</div>
          <span className="dash-record-count">{dayRows.length} records</span>
        </div>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Status</th>
                <th>Avg Sp. Gravity</th>
                <th>Avg % H2SO4</th>
                <th>Avg % ZnSO4</th>
                <th>Avg pH</th>
                <th>Entries</th>
              </tr>
            </thead>
            <tbody>
              {dayRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="dash-table-empty">
                    No reports found in the selected date range.
                  </td>
                </tr>
              ) : (
                dayRows.map((r) => (
                  <tr key={r.date}>
                    <td>{fmtShort(r.date)}</td>
                    <td>
                      <span className={`dash-status-pill ${r.status === "submitted" ? "dash-status-submitted" : "dash-status-draft"}`}>
                        {r.status === "submitted" ? "Submitted" : "Draft"}
                      </span>
                    </td>
                    <td>{r.spgr !== null ? r.spgr.toFixed(3) : "—"}</td>
                    <td>{r.h2so4 !== null ? r.h2so4.toFixed(3) : "—"}</td>
                    <td>{r.znso4 !== null ? r.znso4.toFixed(3) : "—"}</td>
                    <td>{r.ph !== null ? r.ph.toFixed(3) : "—"}</td>
                    <td>{r.entriesOf12}/12</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {tab === "viscose" && (
      <>
      <div className="dash-kpis">
        {viscoseKpis.map((kpi) => (
          <div className={`dash-kpi dash-kpi--${kpi.accent}`} key={kpi.label}>
            <div className="dash-kpi-label">{kpi.label}</div>
            <div className="dash-kpi-value">{kpi.value === null || kpi.value === undefined ? "—" : kpi.value.toFixed(3)}</div>
            <div className="dash-kpi-sub">{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="dash-card">
        <div className="dash-card-title">Kassler &amp; Spinning Viscose Trends</div>
        <div className="dash-card-subtitle">
          Daily averages from Kassler Mixer / Spinning Viscose readings · {fmtShort(appliedFrom)} → {fmtShort(appliedTo)}
        </div>

        {viscoseDayRows.length === 0 ? (
          <div className="dash-empty">No data in this range yet.</div>
        ) : (
          <>
            <svg viewBox={`0 0 ${chartWidth + 60} ${chartHeight + 50}`} className="dash-trend-svg">
              <g transform="translate(50,10)">
                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                  <line
                    key={f}
                    x1={0}
                    x2={chartWidth}
                    y1={chartHeight * f}
                    y2={chartHeight * f}
                    className="dash-gridline"
                  />
                ))}
                {VISCOSE_SERIES.map(({ key, color }) => {
                  const vals = viscoseDayRows.map((r) => r[key]);
                  const max = viscoseSeriesMax[key];
                  const validIdx = vals.map((v, i) => (v !== null ? i : null)).filter((v) => v !== null);
                  if (validIdx.length === 0) return null;
                  const stepX = viscoseDayRows.length > 1 ? chartWidth / (viscoseDayRows.length - 1) : 0;
                  const path = validIdx
                    .map((i, idx) => {
                      const x = viscoseDayRows.length > 1 ? i * stepX : chartWidth / 2;
                      const y = chartHeight - (vals[i] / max) * chartHeight;
                      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(" ");
                  return (
                    <g key={key}>
                      <path d={path} fill="none" stroke={color} strokeWidth="2.5" />
                      {validIdx.map((i) => {
                        const x = viscoseDayRows.length > 1 ? i * stepX : chartWidth / 2;
                        const y = chartHeight - (vals[i] / max) * chartHeight;
                        return <circle key={i} cx={x} cy={y} r="4" fill={color} stroke="#fff" strokeWidth="1.5" />;
                      })}
                    </g>
                  );
                })}
                {viscoseDayRows.map((r, i) => {
                  const stepX = viscoseDayRows.length > 1 ? chartWidth / (viscoseDayRows.length - 1) : 0;
                  const x = viscoseDayRows.length > 1 ? i * stepX : chartWidth / 2;
                  return (
                    <text key={r.date} x={x} y={chartHeight + 22} textAnchor="middle" className="dash-axis-label">
                      {fmtShort(r.date)}
                    </text>
                  );
                })}
              </g>
            </svg>
            <div className="dash-legend">
              {VISCOSE_SERIES.map((s) => (
                <div className="dash-legend-item" key={s.key}>
                  <span className="dash-legend-dot" style={{ background: s.color }} />
                  {s.label}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="dash-grid-2">
        {VISCOSE_SERIES.map((s) => {
          const vals = viscoseDayRows.map((r) => r[s.key]);
          const max = Math.max(...vals.filter((v) => v !== null), 0) * 1.2 || 1;
          return (
            <div className="dash-card" key={s.key}>
              <div className="dash-card-title dash-card-title--small" style={{ color: s.color }}>
                {s.label} — Daily Avg
              </div>
              {viscoseDayRows.length === 0 ? (
                <div className="dash-empty">No data in this range yet.</div>
              ) : (
                <svg viewBox="0 0 600 220" className="dash-bar-svg">
                  <g transform="translate(40,10)">
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                      <line key={f} x1={0} x2={520} y1={170 * (1 - f)} y2={170 * (1 - f)} className="dash-gridline" />
                    ))}
                    {viscoseDayRows.map((r, i) => {
                      const v = r[s.key];
                      const barWidth = Math.min(60, (480 / viscoseDayRows.length) * 0.6);
                      const slot = 520 / viscoseDayRows.length;
                      const x = i * slot + (slot - barWidth) / 2;
                      const h = v !== null ? (v / max) * 170 : 0;
                      return (
                        <g key={r.date}>
                          <rect x={x} y={170 - h} width={barWidth} height={h} fill={s.color} rx="2" />
                          <text x={x + barWidth / 2} y={192} textAnchor="middle" className="dash-axis-label">
                            {fmtShort(r.date)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              )}
            </div>
          );
        })}
      </div>

      <div className="dash-card dash-table-card">
        <div className="dash-table-header">
          <div className="dash-card-title">Viscose &amp; Spinning Quality — Daily Summary</div>
          <span className="dash-record-count">{viscoseDayRows.length} records</span>
        </div>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Status</th>
                <th>Avg Kassler Viscosity</th>
                <th>Avg Spinning Viscosity</th>
                <th>Avg Spinning % NaOH</th>
                <th>Avg Spinning % Cell</th>
                <th>Avg Tank 2.2 Viscosity</th>
                <th>Avg Dissolver % NaOH</th>
                <th>Entries</th>
              </tr>
            </thead>
            <tbody>
              {viscoseDayRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="dash-table-empty">
                    No reports found in the selected date range.
                  </td>
                </tr>
              ) : (
                viscoseDayRows.map((r) => (
                  <tr key={r.date}>
                    <td>{fmtShort(r.date)}</td>
                    <td>
                      <span className={`dash-status-pill ${r.status === "submitted" ? "dash-status-submitted" : "dash-status-draft"}`}>
                        {r.status === "submitted" ? "Submitted" : "Draft"}
                      </span>
                    </td>
                    <td>{r.kasslerViscosity !== null ? r.kasslerViscosity.toFixed(3) : "—"}</td>
                    <td>{r.spinningViscosity !== null ? r.spinningViscosity.toFixed(3) : "—"}</td>
                    <td>{r.spinningNaoh !== null ? r.spinningNaoh.toFixed(3) : "—"}</td>
                    <td>{r.spinningCell !== null ? r.spinningCell.toFixed(3) : "—"}</td>
                    <td>{r.tankViscosity !== null ? r.tankViscosity.toFixed(3) : "—"}</td>
                    <td>{r.dissolverNaoh !== null ? r.dissolverNaoh.toFixed(3) : "—"}</td>
                    <td>{r.entriesOf11}/11</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
