import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./SpinningregisterTC.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/register/spinning-register-tc";

// ── Stretch-Bath: 9 rows (08:00 / 16:00 / 24:00, each followed by 2 blank rows) ──
const stretchBathRows = ["08.00", "", "", "16.00", "", "", "24.00", "", ""];

// ── Finish Bath / Soda Batch / pH: 9 rows (same time pattern) ──
const finishBathRows = ["08.00", "", "", "16.00", "", "", "24.00", "", ""];

const NUM_FINISH_BATH_RT_ROWS = 14;

const bSideMachines = [1, 2, 3, 4, 5, 6];
const aSideMachines = [1, 2, 3, 4, 5, 6];

// ── Empty row / object templates ──
const emptyBlockade = () => ({ mc: "", from: "", to: "", reasons: "" });
const emptyStretchBathRow = () => ({
  b: Array(bSideMachines.length).fill(""),
  a: Array(aSideMachines.length).fill(""),
});
const emptyFinishBathRow = () => ({
  whiteTSC: "", whitePh: "", violetTSC: "", violetPh: "",
  sodaTime: "", sodaBno: "", sodaNa2co3: "",
  phTime: "", phSample: "", phValue: "",
});
const emptyFinishBathRTRow = () => ({ time: "", tankNo: "", colour: "", tsc: "" });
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

export default function SpinningRegisterTC() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);

  const [blockade, setBlockade] = useState(emptyBlockade);
  const [stretchBath, setStretchBath] = useState(() => stretchBathRows.map(emptyStretchBathRow));
  const [finishBath, setFinishBath] = useState(() => finishBathRows.map(emptyFinishBathRow));
  const [finishBathRT, setFinishBathRT] = useState(() =>
    Array.from({ length: NUM_FINISH_BATH_RT_ROWS }, emptyFinishBathRTRow)
  );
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
          setBlockade(emptyBlockade());
          setStretchBath(stretchBathRows.map(emptyStretchBathRow));
          setFinishBath(finishBathRows.map(emptyFinishBathRow));
          setFinishBathRT(Array.from({ length: NUM_FINISH_BATH_RT_ROWS }, emptyFinishBathRTRow));
          setChemist(emptyChemist());
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((payload) => {
        if (!payload) return;
        const d = payload.data || {};
        setBlockade(d.blockade || emptyBlockade());
        setStretchBath(
          d.stretchBath?.length === stretchBathRows.length ? d.stretchBath : stretchBathRows.map(emptyStretchBathRow)
        );
        setFinishBath(
          d.finishBath?.length === finishBathRows.length ? d.finishBath : finishBathRows.map(emptyFinishBathRow)
        );
        setFinishBathRT(
          d.finishBathRT?.length === NUM_FINISH_BATH_RT_ROWS
            ? d.finishBathRT
            : Array.from({ length: NUM_FINISH_BATH_RT_ROWS }, emptyFinishBathRTRow)
        );
        setChemist(d.chemist || emptyChemist());
        setStatus(payload.status);
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }, [date]);

  function updateBlockade(field, value) {
    setBlockade((prev) => ({ ...prev, [field]: value }));
  }

  function updateStretchBath(rowIdx, side, colIdx, value) {
    setStretchBath((prev) => {
      const next = prev.map((row) => ({ b: [...row.b], a: [...row.a] }));
      next[rowIdx][side][colIdx] = value;
      return next;
    });
  }

  function updateFinishBath(rowIdx, field, value) {
    setFinishBath((prev) => {
      const next = [...prev];
      next[rowIdx] = { ...next[rowIdx], [field]: value };
      return next;
    });
  }

  function updateFinishBathRT(rowIdx, field, value) {
    setFinishBathRT((prev) => {
      const next = [...prev];
      next[rowIdx] = { ...next[rowIdx], [field]: value };
      return next;
    });
  }

  function updateChemist(shift, value) {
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
        data: { blockade, stretchBath, finishBath, finishBathRT, chemist },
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
    return { date, status, blockade, stretchBath, finishBath, finishBathRT, chemist };
  }

  function exportExcel(snap = currentSnapshot()) {
    const { date: d, status: st, blockade: bl, stretchBath: sb, finishBath: fb, finishBathRT: frt, chemist: ch } = snap;
    let csv = "GRASIM INDUSTRIES LIMITED - SPINNING REGISTER (F-32-03)\n";
    csv += `Date,${d},Status,${st}\n\n`;
    csv += "BLOCKADE\nM/c,From,To,Reasons\n";
    csv += `${bl.mc || ""},${bl.from || ""},${bl.to || ""},${bl.reasons || ""}\n\n`;

    csv += "STRETCH-BATH (%H2SO4 -> 3.30 ± 0.60)\n";
    csv += "Time," + bSideMachines.map((m) => `B${m}`).join(",") + "," + aSideMachines.map((m) => `A${m}`).join(",") + "\n";
    stretchBathRows.forEach((label, i) => {
      csv += `${label},${sb[i].b.join(",")},${sb[i].a.join(",")}\n`;
    });

    csv += "\nFINISH BATH ON M/c %TSC | SODA BATCH PREPARATION | pH\n";
    csv += "Time,White %TSC,White pH,Violet %TSC,Violet pH,Soda Time,Soda B.No.,Soda %Na2CO3,pH Time,pH Sample,pH Value\n";
    finishBathRows.forEach((label, i) => {
      const r = fb[i];
      csv += `${label},${r.whiteTSC||""},${r.whitePh||""},${r.violetTSC||""},${r.violetPh||""},${r.sodaTime||""},${r.sodaBno||""},${r.sodaNa2co3||""},${r.phTime||""},${r.phSample||""},${r.phValue||""}\n`;
    });

    csv += "\nFINISH BATH RT\nTime,Tank No.,Colour,%TSC\n";
    frt.forEach((r) => { csv += `${r.time||""},${r.tankNo||""},${r.colour||""},${r.tsc||""}\n`; });

    csv += `\nCHEMIST SIGNATURES\n'A' Shift,${ch.A||""},'B' Shift,${ch.B||""},'C' Shift,${ch.C||""}\n`;

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `SpinningRegisterTC_${d}.csv`; a.click();
  }

  function exportAllExcel() {
    let csv = "GRASIM INDUSTRIES LIMITED - ALL SPINNING REGISTER TC REPORTS\nDate,Status,Last Updated\n";
    reports.forEach((r) => { csv += `${r.date},${r.status},${r.updated_at||""}\n`; });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "SpinningRegisterTC_AllReports.csv"; a.click();
  }

  function exportPDF(snap = currentSnapshot()) {
    const { date: d, status: st, blockade: bl, stretchBath: sb, finishBath: fb, finishBathRT: frt, chemist: ch } = snap;
    const w = window.open("", "_blank");
    w.document.write(`<html><head><title>Spinning Register TC - ${d}</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:10px;padding:16px}
        h1{font-size:14px;color:#7b1e1e;margin:0}
        h2{font-size:11px;color:#444;margin:10px 0 3px}
        p{font-size:10px;color:#555;margin:2px 0}
        table{border-collapse:collapse;width:100%;margin-bottom:10px}
        th{background:#7b1e1e;color:#fff;padding:4px 6px;border:1px solid #ccc;text-align:center}
        td{border:1px solid #ccc;padding:3px 6px;text-align:center}
      </style></head><body>
      <h1>GRASIM INDUSTRIES LIMITED — SPINNING REGISTER (F-32-03)</h1>
      <p>Unit, Century Rayon | T.C. CHEMICAL LABORATORY</p>
      <p><strong>Date:</strong> ${d} &nbsp; <strong>Status:</strong> ${st}</p>

      <h2>Blockade</h2>
      <table>
        <thead><tr><th>M/c</th><th>From</th><th>To</th><th>Reasons</th></tr></thead>
        <tbody><tr><td>${bl.mc||""}</td><td>${bl.from||""}</td><td>${bl.to||""}</td><td>${bl.reasons||""}</td></tr></tbody>
      </table>

      <h2>Stretch-Bath (%H₂SO₄ → 3.30 ± 0.60)</h2>
      <table>
        <thead><tr><th>Time</th>${bSideMachines.map(m=>`<th>B${m}</th>`).join("")}${aSideMachines.map(m=>`<th>A${m}</th>`).join("")}</tr></thead>
        <tbody>${stretchBathRows.map((label,i)=>`<tr><td>${label}</td>${sb[i].b.map(v=>`<td>${v||""}</td>`).join("")}${sb[i].a.map(v=>`<td>${v||""}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>

      <h2>Finish Bath on M/c %TSC | Soda Batch Preparation | pH</h2>
      <table>
        <thead><tr><th>Time</th><th>White %TSC</th><th>White pH</th><th>Violet %TSC</th><th>Violet pH</th><th>Soda Time</th><th>Soda B.No.</th><th>Soda %Na₂CO₃</th><th>pH Time</th><th>pH Sample</th><th>pH Value</th></tr></thead>
        <tbody>${finishBathRows.map((label,i)=>{const r=fb[i];return `<tr><td>${label}</td><td>${r.whiteTSC||""}</td><td>${r.whitePh||""}</td><td>${r.violetTSC||""}</td><td>${r.violetPh||""}</td><td>${r.sodaTime||""}</td><td>${r.sodaBno||""}</td><td>${r.sodaNa2co3||""}</td><td>${r.phTime||""}</td><td>${r.phSample||""}</td><td>${r.phValue||""}</td></tr>`;}).join("")}</tbody>
      </table>

      <h2>Finish Bath RT</h2>
      <table>
        <thead><tr><th>Time</th><th>Tank No.</th><th>Colour</th><th>% TSC</th></tr></thead>
        <tbody>${frt.map(r=>`<tr><td>${r.time||""}</td><td>${r.tankNo||""}</td><td>${r.colour||""}</td><td>${r.tsc||""}</td></tr>`).join("")}</tbody>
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
          blockade: d.blockade || emptyBlockade(),
          stretchBath: d.stretchBath || stretchBathRows.map(emptyStretchBathRow),
          finishBath: d.finishBath || finishBathRows.map(emptyFinishBathRow),
          finishBathRT: d.finishBathRT || Array.from({ length: NUM_FINISH_BATH_RT_ROWS }, emptyFinishBathRTRow),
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

  /* ─── read-only render helpers for the View modal ─── */
  function roBlockade(bl) {
    return (
      <table>
        <thead><tr><th></th><th>M/c</th><th>From</th><th>To</th><th colSpan="2">Reasons</th></tr></thead>
        <tbody>
          <tr>
            <td className="row-label">Blockade</td>
            <td>{dash(bl.mc)}</td><td>{dash(bl.from)}</td><td>{dash(bl.to)}</td><td colSpan="2">{dash(bl.reasons)}</td>
          </tr>
        </tbody>
      </table>
    );
  }

  function roStretchBath(sb) {
    return (
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th colSpan="6">B-SIDE</th>
            <th colSpan="6">A-SIDE</th>
          </tr>
          <tr>
            <th>M/c</th>
            {bSideMachines.map((m) => <th key={`b-${m}`}>{m}</th>)}
            {aSideMachines.map((m) => <th key={`a-${m}`}>{m}</th>)}
          </tr>
        </thead>
        <tbody>
          {stretchBathRows.map((label, i) => (
            <tr key={i}>
              <td className="time-label">{label || "—"}</td>
              {sb[i].b.map((v, ci) => <td key={`b-${ci}`}>{dash(v)}</td>)}
              {sb[i].a.map((v, ci) => <td key={`a-${ci}`}>{dash(v)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  function roFinishBath(fb) {
    return (
      <table>
        <thead>
          <tr>
            <th colSpan="4">Finish Bath on M/c %TSC</th>
            <th colSpan="3">Soda Batch Preparation</th>
            <th colSpan="3">pH</th>
          </tr>
          <tr>
            <th>Colour</th>
            <th colSpan="2">White</th>
            <th colSpan="2">Violet</th>
            <th>Soda Time</th><th>B.No.</th><th>%Na₂CO₃</th>
            <th>pH Time</th><th>Sample</th><th>pH</th>
          </tr>
          <tr>
            <th>Time</th>
            <th>%TSC</th><th>pH</th><th>%TSC</th><th>pH</th>
            <th></th><th></th><th></th><th></th><th></th><th></th>
          </tr>
        </thead>
        <tbody>
          {finishBathRows.map((label, i) => {
            const r = fb[i];
            return (
              <tr key={i}>
                <td className="time-label">{label || "—"}</td>
                <td>{dash(r.whiteTSC)}</td><td>{dash(r.whitePh)}</td>
                <td>{dash(r.violetTSC)}</td><td>{dash(r.violetPh)}</td>
                <td>{dash(r.sodaTime)}</td><td>{dash(r.sodaBno)}</td><td>{dash(r.sodaNa2co3)}</td>
                <td>{dash(r.phTime)}</td><td>{dash(r.phSample)}</td><td>{dash(r.phValue)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  function roFinishBathRT(frt) {
    return (
      <table>
        <thead><tr><th>Time</th><th>Tank No.</th><th>Colour</th><th>% TSC</th></tr></thead>
        <tbody>
          {frt.map((r, i) => (
            <tr key={i}>
              <td>{dash(r.time)}</td><td>{dash(r.tankNo)}</td><td>{dash(r.colour)}</td><td>{dash(r.tsc)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div className="register-page-tc">

      {/* ── Header ── */}
      <div className="header">
        <div className="header-brand">
          <img src={logo} alt="Aditya Birla Logo" className="company-logo" />
          <div className="company-details">
            <h1>GRASIM INDUSTRIES LIMITED</h1>
            <p>Unit, Century Rayon</p>
            <p>T.C. CHEMICAL LABORATORY</p>
            <h2>SPINNING REGISTER</h2>
          </div>
        </div>
      </div>

      {/* ── Meta Row ── */}
      <div className="meta-row">
        <label>Date :</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        {status === "submitted" && <span className="submitted-badge">Submitted</span>}
        {loading && <span className="loading-text">Loading…</span>}
      </div>

      {message && <p className="form-message">{message}</p>}

      {/* ══════════════════════════════════════════
          BLOCKADE ROW
      ══════════════════════════════════════════ */}
      <div className="table-container" style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr><th></th><th>M/c</th><th>From</th><th>To</th><th colSpan="2">Reasons</th></tr>
          </thead>
          <tbody>
            <tr>
              <td className="row-label">Blockade</td>
              <td><input type="text" value={blockade.mc} onChange={(e) => updateBlockade("mc", e.target.value)} /></td>
              <td><input type="text" value={blockade.from} onChange={(e) => updateBlockade("from", e.target.value)} /></td>
              <td><input type="text" value={blockade.to} onChange={(e) => updateBlockade("to", e.target.value)} /></td>
              <td colSpan="2"><input type="text" value={blockade.reasons} onChange={(e) => updateBlockade("reasons", e.target.value)} /></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          SECTION 1 — Stretch-Bath
      ══════════════════════════════════════════ */}
      <div className="stretch-bath-title-row">
        <span className="note-banner">% H₂SO₄ → 3.30 ± 0.60</span>
        <span className="section-label section-label--inline">Stretch-Bath</span>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th colSpan="6">B-SIDE</th>
              <th className="group-divider" colSpan="6">A-SIDE</th>
            </tr>
            <tr>
              <th>M/c</th>
              {bSideMachines.map((m) => <th key={`b-${m}`}>{m}</th>)}
              {aSideMachines.map((m, i) => (
                <th key={`a-${m}`} className={i === 0 ? "group-divider" : ""}>{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stretchBathRows.map((label, rowIdx) => (
              <tr key={rowIdx}>
                <td className="time-label">{label}</td>
                {bSideMachines.map((m, colIdx) => (
                  <td key={`b-${rowIdx}-${m}`}>
                    <input type="text" value={stretchBath[rowIdx].b[colIdx]}
                      onChange={(e) => updateStretchBath(rowIdx, "b", colIdx, e.target.value)} />
                  </td>
                ))}
                {aSideMachines.map((m, colIdx) => (
                  <td key={`a-${rowIdx}-${m}`} className={colIdx === 0 ? "group-divider" : ""}>
                    <input type="text" value={stretchBath[rowIdx].a[colIdx]}
                      onChange={(e) => updateStretchBath(rowIdx, "a", colIdx, e.target.value)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          SECTION 2 — Finish Bath / Soda Batch / pH
      ══════════════════════════════════════════ */}
      <p className="section-label">
        Finish Bath on M/c %TSC &nbsp;|&nbsp; Soda Batch Preparation &nbsp;|&nbsp; pH
      </p>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th colSpan="4">Finish Bath on M/c %TSC</th>
              <th className="group-divider" colSpan="3">Soda Batch Preparation</th>
              <th className="group-divider" colSpan="3">pH</th>
            </tr>
            <tr>
              <th>Colour</th>
              <th colSpan="2">White</th>
              <th colSpan="2">Violet</th>
              <th className="group-divider">Time</th>
              <th>B. No.</th>
              <th>% Na₂CO₃</th>
              <th className="group-divider">Time</th>
              <th>Sample</th>
              <th>pH</th>
            </tr>
            <tr>
              <th>Time</th>
              <th>% TSC</th><th>pH</th>
              <th>% TSC</th><th>pH</th>
              <th className="group-divider"></th><th></th><th></th>
              <th className="group-divider"></th><th></th><th></th>
            </tr>
          </thead>
          <tbody>
            <tr className="limit-row">
              <td className="time-label">Limit</td>
              <td>±0.1</td><td>7.2-8.5</td>
              <td>±0.1</td><td>7.2-8.5</td>
              <td className="group-divider"></td><td></td><td>2.80±0.2</td>
              <td className="group-divider"></td><td></td><td></td>
            </tr>

            {finishBathRows.map((label, rowIdx) => (
              <tr key={rowIdx}>
                <td className="time-label">{label}</td>
                <td><input type="text" value={finishBath[rowIdx].whiteTSC} onChange={(e) => updateFinishBath(rowIdx, "whiteTSC", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].whitePh} onChange={(e) => updateFinishBath(rowIdx, "whitePh", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].violetTSC} onChange={(e) => updateFinishBath(rowIdx, "violetTSC", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].violetPh} onChange={(e) => updateFinishBath(rowIdx, "violetPh", e.target.value)} /></td>
                <td className="group-divider"><input type="time" value={finishBath[rowIdx].sodaTime} onChange={(e) => updateFinishBath(rowIdx, "sodaTime", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].sodaBno} onChange={(e) => updateFinishBath(rowIdx, "sodaBno", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].sodaNa2co3} onChange={(e) => updateFinishBath(rowIdx, "sodaNa2co3", e.target.value)} /></td>
                <td className="group-divider"><input type="time" value={finishBath[rowIdx].phTime} onChange={(e) => updateFinishBath(rowIdx, "phTime", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].phSample} onChange={(e) => updateFinishBath(rowIdx, "phSample", e.target.value)} /></td>
                <td><input type="text" value={finishBath[rowIdx].phValue} onChange={(e) => updateFinishBath(rowIdx, "phValue", e.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          SECTION 3 — Finish Bath RT
      ══════════════════════════════════════════ */}
      <p className="section-label">Finish Bath RT</p>
      <div className="table-container">
        <table>
          <thead>
            <tr><th>Time</th><th>Tank No.</th><th>Colour</th><th>% TSC</th></tr>
          </thead>
          <tbody>
            {finishBathRT.map((row, i) => (
              <tr key={i}>
                <td><input type="time" value={row.time} onChange={(e) => updateFinishBathRT(i, "time", e.target.value)} /></td>
                <td><input type="text" value={row.tankNo} onChange={(e) => updateFinishBathRT(i, "tankNo", e.target.value)} /></td>
                <td><input type="text" value={row.colour} onChange={(e) => updateFinishBathRT(i, "colour", e.target.value)} /></td>
                <td><input type="text" value={row.tsc} onChange={(e) => updateFinishBathRT(i, "tsc", e.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          Shift / Sign / Chemist footer (same pattern as CausticRegister)
      ══════════════════════════════════════════ */}
      <div className="shift-sign-block">
        <table className="shift-table">
          <tbody>
            <tr>
              <td className="shift-label">Shift :</td>
              {["A", "B", "C"].map((s) => (
                <td key={s} className="shift-col">
                  <span className="shift-letter">{s}</span>
                  <input type="text" placeholder="Name/Sign" value={chemist[s]}
                    onChange={(e) => updateChemist(s, e.target.value)} />
                </td>
              ))}
            </tr>
            <tr>
              <td className="shift-label">Sign.</td>
              {["A", "B", "C"].map((s) => <td key={s}></td>)}
            </tr>
            <tr>
              <td colSpan="4" className="chemist-footer">Chemist</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── Action Buttons (identical pattern to CausticRegister) ── */}
      <div className="actions">
        {isAdmin && (
          <>
            <button className="draft-btn"     onClick={() => saveRegister("draft")}     disabled={loading}>Save Draft</button>
            <button className="report-btn"    onClick={() => exportPDF()}               disabled={loading}>Generate Report</button>
            <button className="dashboard-btn" onClick={() => navigate("/spinning-dashboard-tc")} disabled={loading}>📊 Dashboard</button>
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
                <h2>Spinning Register TC — {formatDateDisplay(viewReport.date)}</h2>
                <span className={`status-badge ${viewReport.status}`}>{viewReport.status}</span>
              </div>
              <button className="modal-close" onClick={() => setViewReport(null)}>✕</button>
            </div>

            <div className="modal-body">
              <h4>Blockade</h4>
              {roBlockade(viewReport.blockade)}

              <h4>Stretch-Bath</h4>
              {roStretchBath(viewReport.stretchBath)}

              <h4>Finish Bath on M/c %TSC | Soda Batch Preparation | pH</h4>
              {roFinishBath(viewReport.finishBath)}

              <h4>Finish Bath RT</h4>
              {roFinishBathRT(viewReport.finishBathRT)}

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