import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./CausticRegister.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/caustic-register-csy";

// ── One combined table — Steep Lye | Dissolver Lye | Sample ──
// Matches the physical register exactly: 16 rows tall. The Lye columns
// (Steep + Dissolver) run uninterrupted for all 16 rows. The Sample
// column block on the right changes meaning partway down:
//   rows 0–8   -> "Sample / %NaOH / %Na2CO3"
//   rows 9–13  -> "Sample / %Heml"   (re-labelled sub-header at row 9)
//   rows 14–15 -> "Shift: A/B/C" + "Sign." + "Chemist" block
const NUM_ROWS = 16;

const SAMPLE_HEML_HEADER_ROW = 9; // "Sample | %Heml" re-label row
const SHIFT_ROW = 14; // "Shift:  A | B"
const SIGN_ROW = 15; // "Sign."  ... ends with "Chemist" spanning the lye columns

const emptyRow = () => ({
  steep_time: "",
  steep_bno: "",
  steep_naoh: "",
  steep_na2co3: "",
  diss_time: "",
  diss_bno: "",
  diss_naoh: "",
  diss_na2co3: "",
  sample: "",
  sample_val: "", // %NaOH/%Na2CO3 (top block) or %Heml (bottom block) depending on row
  sample_val2: "", // second value column, only used in the %NaOH/%Na2CO3 rows
});

const emptyShiftSign = () => ({ A: "", B: "", C: "" });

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

export default function CausticRegister() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate] = useState(() => searchParams.get("date") || new Date().toISOString().split("T")[0]);
  const [shiftNo, setShiftNo] = useState("");

  const [rows, setRows] = useState(() => Array.from({ length: NUM_ROWS }, emptyRow));
  const [shiftSign, setShiftSign] = useState(emptyShiftSign);

  const [status,  setStatus]  = useState("draft");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [reports, setReports] = useState([]);

  const [viewReport,  setViewReport]  = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Generate Report summary modal — condensed digest of the CURRENT live
  // form, shown before exporting (mirrors the TC register's modal).
  const [summaryReport, setSummaryReport] = useState(null);

  function loadReports() {
    return fetch(API_BASE)
      .then((r) => {
        if (!r.ok) throw new Error(`Server returned ${r.status}`);
        return r.json();
      })
      .then((d) => setReports(Array.isArray(d) ? d : []))
      .catch((err) => {
        console.error("Failed to load reports:", err);
        setMessage("Could not refresh the reports list. Is the backend running?");
      });
  }

  useEffect(() => { loadReports(); }, []);

  useEffect(() => {
    if (!date) return;
    setLoading(true);
    setMessage("");
    fetch(`${API_BASE}/${date}`)
      .then((res) => {
        if (res.status === 404) {
          setRows(Array.from({ length: NUM_ROWS }, emptyRow));
          setShiftSign(emptyShiftSign());
          setShiftNo("");
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((payload) => {
        if (!payload) return;
        const d = payload.data || {};
        setRows(d.rows?.length === NUM_ROWS ? d.rows : Array.from({ length: NUM_ROWS }, emptyRow));
        setShiftSign(d.shiftSign || emptyShiftSign());
        setShiftNo(d.shiftNo || "");
        setStatus(payload.status);
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }, [date]);

  function updateCell(rowIndex, field, value) {
    setRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
  }

  function updateShiftSign(shift, value) {
    setShiftSign((prev) => ({ ...prev, [shift]: value }));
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
        data: { shiftNo, rows, shiftSign },
      }),
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok || d.error) {
          setMessage(`Error: ${d.error || "Could not save the register."}`);
          return null;
        }
        setStatus(newStatus);
        setMessage(newStatus === "submitted" ? "Submitted successfully." : "Draft saved.");
        return loadReports();
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  // Bundles the live form's current values into the same shape a saved
  // report has, so exportExcel/exportPDF can work off either one.
  function currentSnapshot() {
    return { date, status, rows, shiftSign, shiftNo };
  }

  // Small helpers used by the summary builder below.
  function isFilled(v) {
    return v !== undefined && v !== null && String(v).trim() !== "";
  }

  function average(values) {
    const nums = values.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
    if (nums.length === 0) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  }

  function fmt(n) {
    return n === null ? "—" : n.toFixed(2);
  }

  // Builds a condensed digest of a report (current form or a saved one).
  function buildSummary(report) {
    const { date: rDate, status: rStatus, rows: rRows, shiftSign: rShiftSign, shiftNo: rShiftNo } = report;

    const steepFilled = rRows.filter((r) => isFilled(r.steep_time) || isFilled(r.steep_bno)).length;
    const dissFilled = rRows.filter((r) => isFilled(r.diss_time) || isFilled(r.diss_bno)).length;

    const steepNaohAvg = average(rRows.map((r) => r.steep_naoh));
    const steepNa2co3Avg = average(rRows.map((r) => r.steep_na2co3));
    const dissNaohAvg = average(rRows.map((r) => r.diss_naoh));
    const dissNa2co3Avg = average(rRows.map((r) => r.diss_na2co3));

    const sampleNaohRows = rRows.slice(0, SAMPLE_HEML_HEADER_ROW);
    const sampleHemlRows = rRows.slice(SAMPLE_HEML_HEADER_ROW, SHIFT_ROW);

    const sampleFilled = rRows
      .slice(0, SHIFT_ROW)
      .filter((r) => isFilled(r.sample) || isFilled(r.sample_val) || isFilled(r.sample_val2)).length;
    const sampleNaohAvg = average(sampleNaohRows.map((r) => r.sample_val));
    const sampleNa2co3Avg = average(sampleNaohRows.map((r) => r.sample_val2));
    const sampleHemlAvg = average(sampleHemlRows.map((r) => r.sample_val));

    const shiftsSigned = ["A", "B", "C"].filter((s) => isFilled(rShiftSign[s]));

    return {
      date: rDate,
      status: rStatus,
      shiftNo: rShiftNo,
      steep: { filled: steepFilled, total: rRows.length, naohAvg: steepNaohAvg, na2co3Avg: steepNa2co3Avg },
      dissolver: { filled: dissFilled, total: rRows.length, naohAvg: dissNaohAvg, na2co3Avg: dissNa2co3Avg },
      sample: {
        filled: sampleFilled,
        total: SHIFT_ROW,
        naohAvg: sampleNaohAvg,
        na2co3Avg: sampleNa2co3Avg,
        hemlAvg: sampleHemlAvg,
      },
      chemist: { shiftsSigned },
      raw: report,
    };
  }

  function openSummaryReport() {
    setSummaryReport(buildSummary(currentSnapshot()));
  }

  function closeSummaryReport() {
    setSummaryReport(null);
  }

  function exportExcel(report = currentSnapshot()) {
    const { date: rDate, status: rStatus, rows: rRows, shiftSign: rShiftSign, shiftNo: rShiftNo } = report;

    let csv = "CENTURY RAYON - CAUSTIC REGISTER (CF-32-28)\n";
    csv += `Date,${rDate},Status,${rStatus},Shift No.,${rShiftNo || ""}\n\n`;

    csv += "STEEP LYE PREPARATION,,,,DISSOLVER LYE PREPARATION,,,,SAMPLE\n";
    csv += "Time,B.No.,%NaOH,%Na2CO3,Time,B.No.,%NaOH,%Na2CO3,Sample,Value1,Value2\n";
    rRows.forEach((r, i) => {
      let sampleLabel = "%NaOH/%Na2CO3";
      if (i >= SAMPLE_HEML_HEADER_ROW && i < SHIFT_ROW) sampleLabel = "%Heml";
      if (i === SHIFT_ROW) sampleLabel = "Shift";
      if (i === SIGN_ROW) sampleLabel = "Sign./Chemist";

      csv += `${r.steep_time},${r.steep_bno},${r.steep_naoh},${r.steep_na2co3},${r.diss_time},${r.diss_bno},${r.diss_naoh},${r.diss_na2co3},${r.sample},${r.sample_val},${i < SAMPLE_HEML_HEADER_ROW ? r.sample_val2 : ""} (${sampleLabel})\n`;
    });

    csv += "\nSHIFT SIGNATURES\n";
    csv += "Shift,Sign.\n";
    ["A", "B", "C"].forEach((s) => {
      csv += `${s},${rShiftSign[s]}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `CausticRegister_CSY_${rDate}.csv`;
    a.click();
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL CAUSTIC REGISTER CSY REPORTS\nDate,Status,Last Updated\n";
    reports.forEach((r) => { csv += `${r.date},${r.status},${r.updated_at || ""}\n`; });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "CausticRegister_CSY_AllReports.csv"; a.click();
  }

  function exportPDF(report = currentSnapshot()) {
    const { date: rDate, status: rStatus, rows: rRows, shiftSign: rShiftSign, shiftNo: rShiftNo } = report;

    const bodyRows = rRows
      .map((r, i) => {
        const lyeCells = `<td>${r.steep_time}</td><td>${r.steep_bno}</td><td>${r.steep_naoh}</td><td>${r.steep_na2co3}</td><td class="group-div">${r.diss_time}</td><td>${r.diss_bno}</td><td>${r.diss_naoh}</td><td>${r.diss_na2co3}</td>`;

        if (i === SHIFT_ROW) {
          return `<tr>${lyeCells}<td class="group-div">Shift:</td><td><strong>A</strong></td><td><strong>B</strong></td></tr>`;
        }
        if (i === SIGN_ROW) {
          return `<tr>${lyeCells}<td class="group-div">Sign.</td><td>${rShiftSign.A}</td><td>${rShiftSign.B}</td></tr>`;
        }
        if (i === SAMPLE_HEML_HEADER_ROW) {
          return `<tr>${lyeCells}<td class="group-div">${r.sample}</td><td colspan="2">${r.sample_val}</td></tr>`;
        }
        if (i < SAMPLE_HEML_HEADER_ROW) {
          return `<tr>${lyeCells}<td class="group-div">${r.sample}</td><td>${r.sample_val}</td><td>${r.sample_val2}</td></tr>`;
        }
        return `<tr>${lyeCells}<td class="group-div">${r.sample}</td><td colspan="2">${r.sample_val}</td></tr>`;
      })
      .join("");

    const w = window.open("", "_blank");
    w.document.write(`
      <html><head><title>Caustic Register CSY - ${rDate}</title>
      <style>
        body { font-family: Arial, sans-serif; font-size: 11px; padding: 20px; }
        h1 { font-size: 15px; color: #7b1e1e; margin-bottom: 2px; }
        h2 { font-size: 12px; color: #444; margin: 10px 0 4px; }
        p  { font-size: 11px; color: #555; margin: 2px 0; }
        table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
        th { background: #7b1e1e; color: white; padding: 5px 8px; border: 1px solid #ccc; text-align: center; }
        td { border: 1px solid #ccc; padding: 4px 8px; text-align: center; }
        td.group-div, th.group-div { border-left: 2px solid #7b1e1e; }
      </style></head><body>
      <h1>CENTURY RAYON — CAUSTIC REGISTER (CF-32-28)</h1>
      <p>Tyre Cord Division – CSP Chemical Laboratory</p>
      <p><strong>Date:</strong> ${rDate} &nbsp;&nbsp; <strong>Status:</strong> ${rStatus} &nbsp;&nbsp; <strong>Shift No.:</strong> ${rShiftNo || "—"}</p>

      <h2>Steep Lye / Dissolver Lye Preparation &amp; Sample</h2>
      <table>
        <thead>
          <tr><th colspan="4">Steep Lye Preparation</th><th class="group-div" colspan="4">Dissolver Lye Preparation</th><th class="group-div" colspan="3">Sample</th></tr>
          <tr><th>Time</th><th>B.No.</th><th>%NaOH</th><th>%Na₂CO₃</th><th class="group-div">Time</th><th>B.No.</th><th>%NaOH</th><th>%Na₂CO₃</th><th class="group-div">Sample</th><th>%NaOH</th><th>%Na₂CO₃</th></tr>
        </thead>
        <tbody>
          ${bodyRows}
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
          shiftNo: d.shiftNo || "",
          rows: d.rows || Array.from({ length: NUM_ROWS }, emptyRow),
          shiftSign: d.shiftSign || emptyShiftSign(),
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

  // ─── Shared renderer for the combined Steep | Dissolver | Sample table.
  // `editable` toggles between live <input> cells and read-only text,
  // so the same layout logic drives both the live form and the View modal.
  function renderCombinedTable(tableRows, tableShiftSign, editable) {
    return (
      <table>
        <thead>
          <tr>
            <th colSpan="4">Steep Lye Preparation</th>
            <th className="group-divider" colSpan="4">Dissolver Lye Preparation</th>
            <th className="group-divider" colSpan="3">Sample</th>
          </tr>
          <tr>
            <th>Time</th><th>B. No.</th><th>% NaOH</th><th>% Na₂CO₃</th>
            <th className="group-divider">Time</th><th>B. No.</th><th>% NaOH</th><th>%Na₂CO₃</th>
            <th className="group-divider">Sample</th><th>% NaOH</th><th>% Na₂CO₃</th>
          </tr>
        </thead>
        <tbody>
          {tableRows.map((row, i) => (
            <tr key={i}>
              {editable ? (
                <>
                  <td><input type="time" value={row.steep_time} onChange={(e) => updateCell(i, "steep_time", e.target.value)} /></td>
                  <td><input type="text" value={row.steep_bno} onChange={(e) => updateCell(i, "steep_bno", e.target.value)} /></td>
                  <td><input type="text" value={row.steep_naoh} onChange={(e) => updateCell(i, "steep_naoh", e.target.value)} /></td>
                  <td><input type="text" value={row.steep_na2co3} onChange={(e) => updateCell(i, "steep_na2co3", e.target.value)} /></td>

                  <td className="group-divider"><input type="time" value={row.diss_time} onChange={(e) => updateCell(i, "diss_time", e.target.value)} /></td>
                  <td><input type="text" value={row.diss_bno} onChange={(e) => updateCell(i, "diss_bno", e.target.value)} /></td>
                  <td><input type="text" value={row.diss_naoh} onChange={(e) => updateCell(i, "diss_naoh", e.target.value)} /></td>
                  <td><input type="text" value={row.diss_na2co3} onChange={(e) => updateCell(i, "diss_na2co3", e.target.value)} /></td>
                </>
              ) : (
                <>
                  <td>{dash(row.steep_time)}</td><td>{dash(row.steep_bno)}</td><td>{dash(row.steep_naoh)}</td><td>{dash(row.steep_na2co3)}</td>
                  <td className="group-divider">{dash(row.diss_time)}</td><td>{dash(row.diss_bno)}</td><td>{dash(row.diss_naoh)}</td><td>{dash(row.diss_na2co3)}</td>
                </>
              )}

              {/* ── Sample column block: changes shape by row ── */}
              {i === SHIFT_ROW ? (
                <>
                  <td className="group-divider inline-subheader">Shift:</td>
                  <td className="shift-letter-cell">A</td>
                  <td className="shift-letter-cell">B</td>
                </>
              ) : i === SIGN_ROW ? (
                <>
                  <td className="group-divider inline-subheader">Sign.</td>
                  {editable ? (
                    <>
                      <td><input type="text" value={tableShiftSign.A} onChange={(e) => updateShiftSign("A", e.target.value)} /></td>
                      <td><input type="text" value={tableShiftSign.B} onChange={(e) => updateShiftSign("B", e.target.value)} /></td>
                    </>
                  ) : (
                    <>
                      <td>{dash(tableShiftSign.A)}</td>
                      <td>{dash(tableShiftSign.B)}</td>
                    </>
                  )}
                </>
              ) : i === SAMPLE_HEML_HEADER_ROW ? (
                <>
                  <td className="group-divider">
                    {editable ? <input type="text" value={row.sample} placeholder="Sample" onChange={(e) => updateCell(i, "sample", e.target.value)} /> : dash(row.sample)}
                  </td>
                  <td colSpan="2" className="inline-subheader">% Heml</td>
                </>
              ) : i < SAMPLE_HEML_HEADER_ROW ? (
                <>
                  <td className="group-divider">
                    {editable ? <input type="text" value={row.sample} onChange={(e) => updateCell(i, "sample", e.target.value)} /> : dash(row.sample)}
                  </td>
                  <td>{editable ? <input type="text" value={row.sample_val} onChange={(e) => updateCell(i, "sample_val", e.target.value)} /> : dash(row.sample_val)}</td>
                  <td>{editable ? <input type="text" value={row.sample_val2} onChange={(e) => updateCell(i, "sample_val2", e.target.value)} /> : dash(row.sample_val2)}</td>
                </>
              ) : (
                <>
                  <td className="group-divider">
                    {editable ? <input type="text" value={row.sample} onChange={(e) => updateCell(i, "sample", e.target.value)} /> : dash(row.sample)}
                  </td>
                  <td colSpan="2">{editable ? <input type="text" value={row.sample_val} onChange={(e) => updateCell(i, "sample_val", e.target.value)} /> : dash(row.sample_val)}</td>
                </>
              )}
            </tr>
          ))}
          {/* Trailing row: 'C' shift + its Sign., and the Chemist label
              spanning under the lye columns. */}
          <tr>
            <td colSpan="8" className="inline-subheader chemist-footer-label">Chemist</td>
            <td className="group-divider shift-letter-cell">C</td>
            <td colSpan="2">
              {editable ? (
                <input type="text" value={tableShiftSign.C} onChange={(e) => updateShiftSign("C", e.target.value)} />
              ) : (
                dash(tableShiftSign.C)
              )}
            </td>
          </tr>
        </tbody>
      </table>
    );
  }

  return (
    <div className="register-page-csy">

      {/* ── Header ── */}
      <div className="header">
        <div className="header-brand">
          <img src={logo} alt="Aditya Birla Logo" className="company-logo" />
          <div className="company-details">
            <h1>CENTURY RAYON</h1>
            <p>TYRE CORD DIVISION - CSP</p>
            <p>CHEMICAL LABORATORY</p>
            <h2>CAUSTIC REGISTER</h2>
          </div>
        </div>
      </div>

      {/* ── Meta Row ── */}
      <div className="meta-row">
        <label>Date :</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label style={{ marginLeft: 16 }}>Shift No. :</label>
        <input type="text" placeholder="e.g. 58" value={shiftNo}
          onChange={(e) => setShiftNo(e.target.value)} style={{ width: 80 }} />
        {status === "submitted" && <span className="submitted-badge">Submitted</span>}
        {loading && <span className="loading-text">Loading…</span>}
      </div>

      {message && <p className="form-message">{message}</p>}

      {/* ══════════════════════════════════════════
          Main Table – Steep Lye | Dissolver Lye | Sample
          One continuous table matching the physical register photo:
          the Sample column re-labels itself partway down (NaOH/Na2CO3
          -> %Heml), then folds into the Shift / Sign. / Chemist block
          for the last two rows — exactly like the printed page.
      ══════════════════════════════════════════ */}
      <div className="table-container">
        {renderCombinedTable(rows, shiftSign, true)}
      </div>

      {/* ── Action Buttons ── */}
      <div className="actions">
        {isAdmin && (
          <>
            <button className="draft-btn"     onClick={() => saveRegister("draft")}     disabled={loading}>Save Draft</button>
            <button className="report-btn"    onClick={openSummaryReport}               disabled={loading}>Generate Report</button>
            <button className="dashboard-btn" onClick={() => navigate("/caustic-register-dashboard")} disabled={loading}>📊 Dashboard</button>
            <button className="submit-btn"    onClick={() => saveRegister("submitted")} disabled={loading}>Submit</button>
          </>
        )}
        {!isAdmin && (
          <button className="report-btn" onClick={openSummaryReport} disabled={loading}>Generate Report</button>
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
            <tr>
              <th>Date</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr>
                <td colSpan={4} className="reports-empty">No reports yet. Fill and submit the register above.</td>
              </tr>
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
                    <button className="act-view"   onClick={() => openReportView(r.date)} disabled={viewLoading}>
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
          GENERATE REPORT — Summary Modal (current live form)
      ══════════════════════════════════════════ */}
      {summaryReport && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) closeSummaryReport(); }}>
          <div className="modal-content summary-modal">
            <div className="modal-header">
              <div>
                <h2>Report Summary — {formatDateDisplay(summaryReport.date)}</h2>
                <span className={`status-badge ${summaryReport.status}`}>{summaryReport.status}</span>
                {summaryReport.shiftNo && <span style={{ marginLeft: 12, fontSize: 13, color: "#ffe0a0" }}>Shift No.: {summaryReport.shiftNo}</span>}
              </div>
              <button className="modal-close" onClick={closeSummaryReport}>✕</button>
            </div>

            <div className="modal-body">
              <div className="summary-grid">
                <div className="summary-card">
                  <h4>Steep Lye</h4>
                  <p>{summaryReport.steep.filled} / {summaryReport.steep.total} rows filled</p>
                  <p>Avg %NaOH: <strong>{fmt(summaryReport.steep.naohAvg)}</strong></p>
                  <p>Avg %Na₂CO₃: <strong>{fmt(summaryReport.steep.na2co3Avg)}</strong></p>
                </div>

                <div className="summary-card">
                  <h4>Dissolver Lye</h4>
                  <p>{summaryReport.dissolver.filled} / {summaryReport.dissolver.total} rows filled</p>
                  <p>Avg %NaOH: <strong>{fmt(summaryReport.dissolver.naohAvg)}</strong></p>
                  <p>Avg %Na₂CO₃: <strong>{fmt(summaryReport.dissolver.na2co3Avg)}</strong></p>
                </div>

                <div className="summary-card">
                  <h4>Sample</h4>
                  <p>{summaryReport.sample.filled} / {summaryReport.sample.total} rows filled</p>
                  <p>Avg %NaOH: <strong>{fmt(summaryReport.sample.naohAvg)}</strong></p>
                  <p>Avg %Na₂CO₃: <strong>{fmt(summaryReport.sample.na2co3Avg)}</strong></p>
                  <p>Avg %Heml: <strong>{fmt(summaryReport.sample.hemlAvg)}</strong></p>
                </div>

                <div className="summary-card">
                  <h4>Chemist Shifts</h4>
                  <p>
                    Signed shifts:{" "}
                    <strong>
                      {summaryReport.chemist.shiftsSigned.length > 0
                        ? summaryReport.chemist.shiftsSigned.join(", ")
                        : "None yet"}
                    </strong>
                  </p>
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button className="report-btn" onClick={() => exportPDF(summaryReport.raw)}>Export PDF</button>
              <button className="draft-btn" onClick={() => exportExcel(summaryReport.raw)}>Export Excel</button>
              <button className="submit-btn" onClick={closeSummaryReport}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════
          VIEW MODAL — Read-only report
      ══════════════════════════════════════════ */}
      {viewReport && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setViewReport(null); }}>
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h2>Caustic Register — {formatDateDisplay(viewReport.date)}</h2>
                <span className={`status-badge ${viewReport.status}`}>{viewReport.status}</span>
                {viewReport.shiftNo && <span style={{ marginLeft: 12, fontSize: 13 }}>Shift No.: {viewReport.shiftNo}</span>}
              </div>
              <button className="modal-close" onClick={() => setViewReport(null)}>✕</button>
            </div>

            <div className="modal-body">
              <h4>Steep Lye / Dissolver Lye Preparation &amp; Sample</h4>
              <div className="table-container">
                {renderCombinedTable(viewReport.rows, viewReport.shiftSign, false)}
              </div>
            </div>

            <div className="modal-actions">
              <button className="report-btn" onClick={() => exportPDF({
                date: viewReport.date, status: viewReport.status,
                rows: viewReport.rows, shiftSign: viewReport.shiftSign, shiftNo: viewReport.shiftNo,
              })}>Export PDF</button>
              <button className="draft-btn" onClick={() => exportExcel({
                date: viewReport.date, status: viewReport.status,
                rows: viewReport.rows, shiftSign: viewReport.shiftSign, shiftNo: viewReport.shiftNo,
              })}>Export Excel</button>
              <button className="submit-btn" onClick={() => setViewReport(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}