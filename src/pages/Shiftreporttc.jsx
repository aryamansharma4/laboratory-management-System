import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./ShiftReportTC.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/register/shift-report-tc";

// ── Column groups: TC (A,B,C) + CSY (A,B,C) ──
const GROUPS = ["TC", "CSY"];
const SHIFTS = ["A", "B", "C"];
// All columns including TC sub-cols (TC_A_1/2/3 etc.) and CSY single cols
const COLS = [
  "TC_A_1","TC_A_2","TC_A_3","TC_B_1","TC_B_2","TC_B_3","TC_C_1","TC_C_2","TC_C_3",
  "CSY_A","CSY_B","CSY_C"
];

// ── Row structure, in the same order as the physical register ──
// type "single"  -> one input row
// type "sub"     -> a parent label with sub-rows (e.g. I / IV, Max/Min/Avg)
const ROW_DEFS = [
  { key: "line_production", label: "Line / Production", type: "single" },
  { key: "quality_mid_shift", label: "1 Quality Mid Shift", type: "sub", subs: ["I", "IV"] },
  { key: "total_shift", label: "Total Shift", type: "sub", subs: ["I", "IV"] },
  { key: "yarn_waste", label: "Yarn Waste Kgs.", type: "single" },
  { key: "kassler", label: "Kassler R I / Kassler Viscosity", type: "single" },
  { key: "spinning_r1", label: "Spinning R I", type: "single" },
  { key: "viscose_volume", label: "Viscose Volume M3", type: "single" },
  { key: "pulp", label: "Pulp", type: "single" },
  { key: "dissolver_viscosity", label: "Dissolver Viscosity", type: "sub", subs: ["Max", "Min", "Avg."] },
  { key: "viscosity_blender", label: "Viscosity BLENDER / Tk 2.2", type: "single" },
  { key: "viscosity_spinning", label: "Viscosity SPINNING", type: "single" },
  { key: "spinbath_h2so4", label: "Spinbath H₂SO₄", type: "sub", subs: ["Max", "Min", "Avg."] },
  { key: "working_limit", label: "Working Limit", type: "single" },
  { key: "percent_h2so4", label: "%H₂SO₄", type: "single" },
  { key: "od_strength", label: "O.D. Strength (N)", type: "single" },
];

// ── Build an empty data object: { rowKey: { colKey: value } } or { rowKey: { sub: { colKey: value } } } ──
function emptyRowData() {
  const data = {};
  ROW_DEFS.forEach((row) => {
    if (row.type === "single") {
      data[row.key] = COLS.reduce((acc, c) => ({ ...acc, [c]: "" }), {});
    } else {
      data[row.key] = {};
      row.subs.forEach((sub) => {
        data[row.key][sub] = COLS.reduce((acc, c) => ({ ...acc, [c]: "" }), {});
      });
    }
  });
  return data;
}

const emptyChemist = () => ({ A: "", B: "", C: "" });

function formatDateDisplay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function dash(v) {
  return v && String(v).trim() !== "" ? v : "—";
}

function getCurrentUser() {
  try {
    const s = sessionStorage.getItem("user");
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}

function getAuthHeaders() {
  const u = getCurrentUser();
  return u?.role ? { "X-User-Role": u.role } : {};
}

export default function ShiftReportTC() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [tyreCordLine, setTyreCordLine] = useState("");
  const [rows, setRows] = useState(emptyRowData);
  const [chemist, setChemist] = useState(emptyChemist);

  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [reports, setReports] = useState([]);

  const [viewReport, setViewReport] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  function loadReports() {
    fetch(API_BASE)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setReports(Array.isArray(d) ? d : []))
      .catch(() => {});
  }

  useEffect(() => { loadReports(); }, []);

  useEffect(() => {
    if (!date) return;
    setLoading(true);
    setMessage("");
    fetch(`${API_BASE}/${date}`)
      .then((res) => {
        if (res.status === 404) {
          setRows(emptyRowData());
          setChemist(emptyChemist());
          setTyreCordLine("");
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((payload) => {
        if (!payload) return;
        const d = payload.data || {};
        setRows(d.rows || emptyRowData());
        setChemist(d.chemist || emptyChemist());
        setTyreCordLine(d.tyreCordLine || "");
        setStatus(payload.status);
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }, [date]);

  // ── update a "single" row's value for a column ──
  function updateSingle(rowKey, col, value) {
    setRows((prev) => ({
      ...prev,
      [rowKey]: { ...prev[rowKey], [col]: value },
    }));
  }

  // ── update a "sub" row's value for a sub-label + column ──
  function updateSub(rowKey, sub, col, value) {
    setRows((prev) => ({
      ...prev,
      [rowKey]: {
        ...prev[rowKey],
        [sub]: { ...prev[rowKey][sub], [col]: value },
      },
    }));
  }

  function updateChemistShift(shift, value) {
    setChemist((prev) => ({ ...prev, [shift]: value }));
  }

  function saveRegister(newStatus) {
    setLoading(true);
    setMessage("");
    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({
        date,
        status: newStatus,
        data: { tyreCordLine, rows, chemist },
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setMessage(`Error: ${d.error}`); }
        else { setStatus(newStatus); setMessage(newStatus === "submitted" ? "Submitted successfully." : "Draft saved."); loadReports(); }
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  function currentSnapshot() {
    return { date, status, tyreCordLine, rows, chemist };
  }

  function flattenForCSV(rowsObj) {
    // Returns an array of { label, sublabel, values: {col: val} } in display order
    const lines = [];
    ROW_DEFS.forEach((rd) => {
      if (rd.type === "single") {
        lines.push({ label: rd.label, sublabel: "", values: rowsObj[rd.key] });
      } else {
        rd.subs.forEach((sub, i) => {
          lines.push({ label: i === 0 ? rd.label : "", sublabel: sub, values: rowsObj[rd.key][sub] });
        });
      }
    });
    return lines;
  }

  function exportExcel(snap = currentSnapshot()) {
    const { date: d, status: st, tyreCordLine: tcl, rows: rw, chemist: ch } = snap;
    let csv = "CENTURY RAYON - SHIFT REPORT (F-32-28)\n";
    csv += `Date,${d},Status,${st},Tyre Cord Line,${tcl}\n\n`;
    csv += "Row,Sub," + COLS.join(",") + "\n";
    flattenForCSV(rw).forEach((line) => {
      csv += `${line.label},${line.sublabel},` + COLS.map((c) => line.values[c] || "").join(",") + "\n";
    });
    csv += `\nCHEMIST SIGNATURES\n'A' Shift,${ch.A||""},'B' Shift,${ch.B||""},'C' Shift,${ch.C||""}\n`;
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `ShiftReportTC_${d}.csv`; a.click();
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL SHIFT REPORT TC REPORTS\nDate,Status,Last Updated\n";
    reports.forEach((r) => { csv += `${r.date},${r.status},${r.updated_at||""}\n`; });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "ShiftReportTC_AllReports.csv"; a.click();
  }

  function exportPDF(snap = currentSnapshot()) {
    const { date: d, status: st, tyreCordLine: tcl, rows: rw, chemist: ch } = snap;
    const w = window.open("", "_blank");
    const lines = flattenForCSV(rw);
    w.document.write(`<html><head><title>Shift Report - ${d}</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:9px;padding:16px}
        h1{font-size:14px;color:#7b1e1e;margin:0}
        h2{font-size:11px;color:#444;margin:10px 0 3px}
        p{font-size:10px;color:#555;margin:2px 0}
        table{border-collapse:collapse;width:100%;margin-bottom:10px}
        th{background:#7b1e1e;color:#fff;padding:4px 5px;border:1px solid #ccc;text-align:center}
        td{border:1px solid #ccc;padding:3px 5px;text-align:center}
        td.lbl{text-align:left;font-weight:bold}
      </style></head><body>
      <h1>CENTURY RAYON — SHIFT REPORT (F-32-28)</h1>
      <p>TYRE CORD PLANT | CHEMICAL LABORATORY</p>
      <p><strong>Date:</strong> ${d} &nbsp; <strong>Status:</strong> ${st} &nbsp; <strong>Tyre Cord Line:</strong> ${tcl||"—"}</p>
      <table>
        <thead>
          <tr><th rowspan="2">Item</th><th colspan="3">TC</th><th colspan="3">CSY</th></tr>
          <tr>${SHIFTS.map(s=>`<th>${s}</th>`).join("")}${SHIFTS.map(s=>`<th>${s}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${lines.map(l => `<tr><td class="lbl">${l.label}${l.sublabel ? " — " + l.sublabel : ""}</td>${COLS.map(c=>`<td>${l.values[c]||""}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
      <h2>Chemist Signatures</h2>
      <table>
        <thead><tr><th>Shift</th><th>Chemist</th></tr></thead>
        <tbody>
          <tr><td>'A' Shift</td><td>${ch.A||"—"}</td></tr>
          <tr><td>'B' Shift</td><td>${ch.B||"—"}</td></tr>
          <tr><td>'C' Shift</td><td>${ch.C||"—"}</td></tr>
        </tbody>
      </table>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  }

  function openReportView(reportDate) {
    setViewLoading(true);
    fetch(`${API_BASE}/${reportDate}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!payload) { setMessage("Could not find that report."); return; }
        const d = payload.data || {};
        setViewReport({
          date: reportDate,
          status: payload.status,
          tyreCordLine: d.tyreCordLine || "",
          rows: d.rows || emptyRowData(),
          chemist: d.chemist || emptyChemist(),
        });
      })
      .catch(() => setMessage("Could not reach the server."))
      .finally(() => setViewLoading(false));
  }

  function deleteReport(reportDate) {
    if (!window.confirm(`Delete report for ${reportDate}?`)) return;
    fetch(`${API_BASE}/${reportDate}`, { method: "DELETE", headers: getAuthHeaders() })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) { setMessage(`Error: ${d.error || "Could not delete."}`); return; }
        setReports((p) => p.filter((r) => r.date !== reportDate));
      })
      .catch(() => setMessage("Could not reach the server."));
  }

  /* ─── editable table (the main register grid) ─── */
  // Keys that get 3 sub-columns per TC shift (A/B/C) — only SHIFT, Line/Production, 1Quality Mid Shift, Total Shift
  const TC_SUBCOL_KEYS = new Set(["line_production", "quality_mid_shift", "total_shift"]);
  // Sub-column keys for TC: TC_A_1, TC_A_2, TC_A_3, TC_B_1 ... TC_C_3
  const TC_SUB_COLS = ["TC_A_1","TC_A_2","TC_A_3","TC_B_1","TC_B_2","TC_B_3","TC_C_1","TC_C_2","TC_C_3"];
  const CSY_COLS    = ["CSY_A","CSY_B","CSY_C"];

  function renderEditableTable() {
    return (
      <table>
        <thead>
          {/* Row 1: DATE label | TYRE CORD (6) | CSY (3) */}
          <tr>
            <th
              rowSpan="2"
              style={{ textAlign: "left", paddingLeft: 10, minWidth: 210, fontSize: 13 }}
            >
              SHIFT
            </th>
            <th
              rowSpan="2"
              style={{ minWidth: 56, fontSize: 12, background: "linear-gradient(180deg,#a83a00,#7a1a00)" }}
            ></th>
            {/* TYRE CORD — same dark-red as tc-group */}
            <th colSpan="9" className="tc-group-header">TYRE CORD</th>
            {/* CSY — same dark-red as TYRE CORD (was csy-group-header which was different colour) */}
            <th colSpan="3" className="group-divider tc-group-header">CSY</th>
          </tr>
          {/* Row 2: A(3) B(3) C(3) for TC | A B C for CSY — NO middle "A B C" combined row */}
          <tr>
            <th colSpan="3" className="tc-group">A</th>
            <th colSpan="3" className="tc-group">B</th>
            <th colSpan="3" className="tc-group">C</th>
            {/* CSY A same colour as B/C (tc-group = orange) */}
            <th className="group-divider tc-group">A</th>
            <th className="tc-group">B</th>
            <th className="tc-group">C</th>
          </tr>
        </thead>
        <tbody>
          {ROW_DEFS.map((rd) => {
            const useSubCols = TC_SUBCOL_KEYS.has(rd.key);

            if (rd.type === "single") {
              return (
                <tr key={rd.key}>
                  <td className="row-label" colSpan="2">{rd.label}</td>
                  {useSubCols ? (
                    <>
                      {TC_SUB_COLS.map((c) => (
                        <td key={c}>
                          <input type="text" value={rows[rd.key] ? (rows[rd.key][c] || "") : ""} onChange={(e) => updateSingle(rd.key, c, e.target.value)} />
                        </td>
                      ))}
                      {CSY_COLS.map((c, i) => (
                        <td key={c} className={i === 0 ? "group-divider" : ""}>
                          <input type="text" value={rows[rd.key] ? (rows[rd.key][c] || "") : ""} onChange={(e) => updateSingle(rd.key, c, e.target.value)} />
                        </td>
                      ))}
                    </>
                  ) : (
                    /* rows without sub-cols: TC A spans 3, B spans 3, C spans 3 */
                    <>
                      {SHIFTS.map((s) => (
                        <td key={`TC_${s}`} colSpan="3">
                          <input type="text" value={rows[rd.key] ? (rows[rd.key][`TC_${s}`] || "") : ""} onChange={(e) => updateSingle(rd.key, `TC_${s}`, e.target.value)} />
                        </td>
                      ))}
                      {CSY_COLS.map((c, i) => (
                        <td key={c} className={i === 0 ? "group-divider" : ""}>
                          <input type="text" value={rows[rd.key] ? (rows[rd.key][c] || "") : ""} onChange={(e) => updateSingle(rd.key, c, e.target.value)} />
                        </td>
                      ))}
                    </>
                  )}
                </tr>
              );
            }

            // sub-type rows (I/IV or Max/Min/Avg)
            return rd.subs.map((sub, si) => (
              <tr key={`${rd.key}-${sub}`}>
                {si === 0 && (
                  <td className="row-label" rowSpan={rd.subs.length}>{rd.label}</td>
                )}
                <td className="row-sublabel">{sub}</td>
                {useSubCols ? (
                  <>
                    {TC_SUB_COLS.map((c) => (
                      <td key={c}>
                        <input type="text" value={(rows[rd.key][sub] || {})[c] || ""} onChange={(e) => updateSub(rd.key, sub, c, e.target.value)} />
                      </td>
                    ))}
                    {CSY_COLS.map((c, i) => (
                      <td key={c} className={i === 0 ? "group-divider" : ""}>
                        <input type="text" value={(rows[rd.key][sub] || {})[c] || ""} onChange={(e) => updateSub(rd.key, sub, c, e.target.value)} />
                      </td>
                    ))}
                  </>
                ) : (
                  <>
                    {SHIFTS.map((s) => (
                      <td key={`TC_${s}`} colSpan="3">
                        <input type="text" value={(rows[rd.key][sub] || {})[`TC_${s}`] || ""} onChange={(e) => updateSub(rd.key, sub, `TC_${s}`, e.target.value)} />
                      </td>
                    ))}
                    {CSY_COLS.map((c, i) => (
                      <td key={c} className={i === 0 ? "group-divider" : ""}>
                        <input type="text" value={(rows[rd.key][sub] || {})[c] || ""} onChange={(e) => updateSub(rd.key, sub, c, e.target.value)} />
                      </td>
                    ))}
                  </>
                )}
              </tr>
            ));
          })}
        </tbody>
      </table>
    );
  }

  /* ─── read-only table for the View modal ─── */
  function roTable(rowsObj) {
    return (
      <table>
        <thead>
          <tr>
            <th rowSpan="2">Shift</th>
            <th colSpan="3">TC</th>
            <th colSpan="3">CSY</th>
          </tr>
          <tr>
            {SHIFTS.map((s) => <th key={`tc-${s}`}>{s}</th>)}
            {SHIFTS.map((s) => <th key={`csy-${s}`}>{s}</th>)}
          </tr>
        </thead>
        <tbody>
          {flattenForCSV(rowsObj).map((line, i) => (
            <tr key={i}>
              <td className="row-label">{line.label}{line.sublabel ? ` — ${line.sublabel}` : ""}</td>
              {COLS.map((c) => <td key={c}>{dash(line.values[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div className="register-page-shift">

      {/* ── Header ── */}
      <div className="header">
        <div className="header-brand">
          <img src={logo} alt="Aditya Birla Logo" className="company-logo" />
          <div className="company-details">
            <h1>CENTURY RAYON</h1>
            <p>(Under the Management and Operation of Grasim Industries Ltd.)</p>
            <p>TYRE CORD PLANT</p>
            <p>CHEMICAL LABORATORY</p>
            <h2>SHIFT REPORT</h2>
          </div>
        </div>
      </div>

      {/* ── Meta Row ── */}
      <div className="meta-row">
        <label>Date :</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label style={{ marginLeft: 16 }}>Tyre Cord Line :</label>
        <input type="text" placeholder="Line" value={tyreCordLine}
          onChange={(e) => setTyreCordLine(e.target.value)} style={{ width: 120 }} />
        {status === "submitted" && <span className="submitted-badge">Submitted</span>}
        {loading && <span className="loading-text">Loading…</span>}
      </div>

      {message && <p className="form-message">{message}</p>}

      {/* ══════════════════════════════════════════
          SHIFT REPORT — main grid (TC + CSY, A/B/C)
      ══════════════════════════════════════════ */}
      <p className="section-label">Shift Report — TC &amp; CSY</p>

      <div className="table-container" style={{ marginTop: 10 }}>
        {renderEditableTable()}
      </div>

      {/* ── Action Buttons (identical pattern to CausticRegister) ── */}
      <div className="actions">
        {isAdmin && (
          <>
            <button className="draft-btn"     onClick={() => saveRegister("draft")}     disabled={loading}>Save Draft</button>
            <button className="report-btn"    onClick={() => exportPDF()}               disabled={loading}>Generate Report</button>
            <button className="dashboard-btn" onClick={() => navigate("/dashboard")}    disabled={loading}>📊 Dashboard</button>
            <button className="submit-btn"    onClick={() => saveRegister("submitted")} disabled={loading}>Submit</button>
          </>
        )}
        {!isAdmin && (
          <button className="report-btn" onClick={() => exportPDF()} disabled={loading}>Generate Report</button>
        )}
      </div>

      {/* ══════════════════════════════════════════
          ALL REPORTS — Dashboard Panel
      ══════════════════════════════════════════ */}
      <div className="all-reports-section">
        <div className="all-reports-header">
          <span className="all-reports-title">All Reports</span>
          <button className="excel-btn" onClick={exportAllExcel}>Export All to Excel</button>
        </div>

        <table className="reports-table">
          <thead>
            <tr><th>Date</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr><td colSpan={4} className="reports-empty">No reports yet. Fill and submit the register above.</td></tr>
            ) : (
              reports.map((r) => (
                <tr key={r.date}>
                  <td>{formatDateDisplay(r.date)}</td>
                  <td>
                    <span className={`report-badge ${r.status === "submitted" ? "badge-submitted" : "badge-draft"}`}>
                      {r.status === "submitted" ? "Submitted" : "Draft"}
                    </span>
                  </td>
                  <td>{r.updated_at ? new Date(r.updated_at).toLocaleString("en-GB") : "—"}</td>
                  <td>
                    <button className="act-view" onClick={() => openReportView(r.date)} disabled={viewLoading}>
                      {viewLoading ? "Loading…" : "View"}
                    </button>
                    {isAdmin && (
                      <button className="act-delete" onClick={() => deleteReport(r.date)}>Delete</button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          VIEW MODAL — Read-only report
      ══════════════════════════════════════════ */}
      {viewReport && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setViewReport(null); }}>
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h2>Shift Report — {formatDateDisplay(viewReport.date)}</h2>
                <span className={`status-badge ${viewReport.status}`}>{viewReport.status}</span>
                {viewReport.tyreCordLine && <span style={{ marginLeft: 12, fontSize: 13 }}>Line: {viewReport.tyreCordLine}</span>}
              </div>
              <button className="modal-close" onClick={() => setViewReport(null)}>✕</button>
            </div>

            <div className="modal-body">
              <h4>Shift Report — TC &amp; CSY</h4>
              {roTable(viewReport.rows)}

              <h4>Chemist Signatures</h4>
              <table style={{ maxWidth: 300 }}>
                <thead><tr><th>Shift</th><th>Chemist</th></tr></thead>
                <tbody>
                  {["A", "B", "C"].map((s) => (
                    <tr key={s}><td>'{s}' Shift</td><td>{dash(viewReport.chemist[s])}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-actions">
              <button className="report-btn" onClick={() => exportPDF(viewReport)}>Export PDF</button>
              <button className="draft-btn" onClick={() => exportExcel(viewReport)}>Export Excel</button>
              <button className="submit-btn" onClick={() => setViewReport(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}