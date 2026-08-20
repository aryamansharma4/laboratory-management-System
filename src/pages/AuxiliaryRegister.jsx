import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import "./AuxiliaryRegister.css";
import logo from "../assets/adityabirlalogo.jpg";

// ── Company letterhead logo (Aditya Birla / Grasim), base64-embedded so the
//    component stays self-contained with no extra asset wiring required ──
const GRASIM_LOGO_DATA_URL = "data:image/jpeg;base64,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";

// ── Backend wiring ──────────────────────────────────────────────────────────
const API_BASE = "http://127.0.0.1:5000/api/auxiliary-register";

function getCurrentUser() {
  try { return JSON.parse(sessionStorage.getItem("user") || "null"); } catch { return null; }
}
function getAuthHeaders() {
  const u = getCurrentUser();
  return u?.role ? { "X-User-Role": u.role } : {};
}

// ── Shift / time row definitions (12 entries) ──────────────────────────────
const ROW_DEFS = [
  { shift: "A", time: "07:30" }, { shift: "A", time: "09:30" },
  { shift: "A", time: "11:30" }, { shift: "A", time: "13:30" },
  { shift: "A", time: "15:30" }, { shift: "B", time: "17:30" },
  { shift: "B", time: "19:30" }, { shift: "B", time: "21:30" },
  { shift: "B", time: "23:30" }, { shift: "C", time: "01:30" },
  { shift: "C", time: "03:30" }, { shift: "C", time: "05:30" },
];

const T1_FIELDS = [
  "sample",
  "cs2_sg", "cs2_h2s", "cs2_er",
  "tc_time", "tc_sg", "tc_h2s", "tc_er", "tc_av",
  "cw_tk", "cw_alk", "cw_na", "cw_ph",
  "ct1", "ct2",
  "sw_h", "sw_ph", "sw_dh", "sw_sg", "sw_ph2",
  "lab",
];

const T2_FIELDS = [
  "db", "dl", "st", "fe",
  "a1l", "a1b", "a2l", "a2b",
  "dr", "deg",
  "cl1", "cl2",
  "vs", "va",
  "dd", "ds", "dp",
  "asp", "ah",
  "ssg", "sh2",
];

const emptyT1Row = () => Object.fromEntries(T1_FIELDS.map((f) => [f, ""]));
const emptyT2Row = () => Object.fromEntries(T2_FIELDS.map((f) => [f, ""]));

const todayISO = () => new Date().toISOString().split("T")[0];

// ── Helpers ────────────────────────────────────────────────────────────────
function formatDate(isoDate) {
  return new Date(isoDate + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
}

function Dash({ v }) {
  return v && v.trim()
    ? <span>{v}</span>
    : <span className="muted-val">—</span>;
}

function clockTime(d) {
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
function clockDate(d) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ── Plain-text column labels used for Excel / PDF export ───────────────────
const T1_LABELS = {
  sample: "Sample",
  cs2_sg: "CS2 Sp.gr", cs2_h2s: "CS2 H2S ppm", cs2_er: "CS2 ER ppm",
  tc_time: "TC Time", tc_sg: "TC Sp.gr", tc_h2s: "TC H2S ppm", tc_er: "TC ER ppm", tc_av: "TC Av.",
  cw_tk: "CW Tk.No", cw_alk: "CW Alkalinity", cw_na: "CW Na2Cr2O7", cw_ph: "CW pH",
  ct1: "CT Tk.1", ct2: "CT Tk.2",
  sw_h: "SW Hardness", sw_ph: "SW pH", sw_dh: "SW Diss.hdns", sw_sg: "SW Sp.gr", sw_ph2: "SW pH (2)",
  lab: "Lab chemist",
};

const T2_LABELS = {
  db: "Drop B (mg/L)", dl: "Drop L (mg/L)", st: "Surf. tension", fe: "Fe ppm",
  a1l: "Add1 Dope L", a1b: "Add1 Berol Kg", a2l: "Add2 Dope L", a2b: "Add2 Berol Kg",
  dr: "Dope recovered L", deg: "Degasser flushing",
  cl1: "Clarity 1", cl2: "Clarity 2",
  vs: "Sample", va: "Air in viscose",
  dd: "Decomp degree", ds: "Decomp sample", dp: "Decomp pH",
  asp: "Acid Sp.gr", ah: "Acid H2SO4 %", ssg: "Sulph Sp.gr", sh2: "Sulph H2SO4",
};

// ── Company letterhead, shown at the very top of the page. Carries a live
//    clock so the on-screen banner always reflects the current time/date ──
function CompanyHeader() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="company-header">
      <div className="company-header-topstrip" />
      <div className="company-header-band">
        <img src={logo} alt="Aditya Birla — Grasim" className="company-logo" />
        <div className="company-info">
          <h1>GRASIM INDUSTRIES LIMITED</h1>
          <p>Aditya Birla Group &nbsp;·&nbsp; Unit : Century Rayon Shahad</p>
          <p>Tyre Cord Plant Chemical Lab</p>
        </div>
        <div className="company-clock">
          <div className="clock-time">{clockTime(now)}</div>
          <div className="clock-date">{clockDate(now)}</div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
export default function AuxiliaryRegister() {
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate]           = useState(todayISO);
  const [t1Rows, setT1Rows]       = useState(() => Array(ROW_DEFS.length).fill(null).map(emptyT1Row));
  const [t2Rows, setT2Rows]       = useState(() => Array(6).fill(null).map(emptyT2Row));
  const [status, setStatus]      = useState("draft");
  const [history, setHistory]     = useState([]);
  const [toast, setToast]         = useState("");
  const [popup, setPopup]         = useState(null);
  const [loading, setLoading]     = useState(false);

  function resetForm() {
    setT1Rows(Array(ROW_DEFS.length).fill(null).map(emptyT1Row));
    setT2Rows(Array(6).fill(null).map(emptyT2Row));
  }

  function loadHistory() {
    fetch(API_BASE)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setHistory(Array.isArray(d) ? d : []))
      .catch(() => {});
  }
  useEffect(() => { loadHistory(); }, []);

  // ── Load whichever date is selected from the backend ────────────────────
  useEffect(() => {
    if (!date) return;
    setLoading(true);
    fetch(`${API_BASE}/${date}`)
      .then((res) => {
        if (res.status === 404) { resetForm(); setStatus("draft"); return null; }
        return res.json();
      })
      .then((payload) => {
        if (!payload) return;
        const d = payload.data || {};
        setT1Rows(d.t1Rows && d.t1Rows.length ? d.t1Rows : Array(ROW_DEFS.length).fill(null).map(emptyT1Row));
        setT2Rows(d.t2Rows && d.t2Rows.length ? d.t2Rows : Array(6).fill(null).map(emptyT2Row));
        setStatus(payload.status || "draft");
      })
      .catch(() => showToast("Could not reach the server."))
      .finally(() => setLoading(false));
  }, [date]);

  // ── Fetch a date's saved rows without disturbing the currently loaded form
  //    (used for popup view + Excel export of historical entries) ──────────
  async function fetchDateData(d) {
    const fallback = {
      t1Rows: Array(ROW_DEFS.length).fill(null).map(emptyT1Row),
      t2Rows: Array(6).fill(null).map(emptyT2Row),
      status: "draft",
    };
    try {
      const res = await fetch(`${API_BASE}/${d}`);
      if (!res.ok) return fallback;
      const payload = await res.json();
      const data = payload.data || {};
      return {
        t1Rows: data.t1Rows && data.t1Rows.length ? data.t1Rows : fallback.t1Rows,
        t2Rows: data.t2Rows && data.t2Rows.length ? data.t2Rows : fallback.t2Rows,
        status: payload.status || "draft",
      };
    } catch {
      return fallback;
    }
  }

  // ── Cell updaters ────────────────────────────────────────────────────────
  function updateT1(rowIdx, field, value) {
    setT1Rows((prev) => {
      const rows = [...prev];
      rows[rowIdx] = { ...rows[rowIdx], [field]: value };
      return rows;
    });
  }

  function updateT2(rowIdx, field, value) {
    setT2Rows((prev) => {
      const rows = [...prev];
      rows[rowIdx] = { ...rows[rowIdx], [field]: value };
      return rows;
    });
  }

  // ── Toast ────────────────────────────────────────────────────────────────
  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  }

  // ── Save / submit / delete — all backed by the Flask API ────────────────
  function saveRegister(nextStatus) {
    setLoading(true);
    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ date, status: nextStatus, data: { t1Rows, t2Rows } }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { showToast(`Error: ${d.error}`); return; }
        setStatus(nextStatus);
        showToast(nextStatus === "submitted" ? "Log submitted for " + date : "Draft saved for " + date);
        loadHistory();
      })
      .catch(() => showToast("Could not reach the server."))
      .finally(() => setLoading(false));
  }

  function deleteEntry(d) {
    if (!window.confirm(`Delete all records for ${d}?`)) return;
    fetch(`${API_BASE}/${d}`, { method: "DELETE", headers: getAuthHeaders() })
      .then((r) => r.json().then((data) => ({ ok: r.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) { showToast(`Error: ${data.error || "Could not delete."}`); return; }
        setHistory((prev) => prev.filter((e) => e.date !== d));
        if (popup?.date === d) setPopup(null);
        if (d === date) resetForm();
        showToast(`Entry for ${d} deleted`);
      })
      .catch(() => showToast("Could not reach the server."));
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  function saveDraft()  { saveRegister("draft"); }
  function submitLog()  { saveRegister("submitted"); }

  // ── Excel export (SheetJS) ───────────────────────────────────────────────
  function t1AoA(d, rows) {
    return [
      ["GRASIM INDUSTRIES LIMITED"],
      ["Aditya Birla Group - Unit: Century Rayon Shahad - Tyre Cord Plant Chemical Lab"],
      [`Carbon disulphide & water processing track — ${formatDate(d)}`],
      [],
      ["Date", "Shift", "Time", ...T1_FIELDS.map((f) => T1_LABELS[f])],
      ...rows.map((row, i) => [
        i === 0 ? d : "", ROW_DEFS[i].shift, ROW_DEFS[i].time,
        ...T1_FIELDS.map((f) => row?.[f] || ""),
      ]),
    ];
  }

  function t2AoA(d, rows) {
    return [
      ["GRASIM INDUSTRIES LIMITED"],
      ["Aditya Birla Group - Unit: Century Rayon Shahad - Tyre Cord Plant Chemical Lab"],
      [`Spinbath additions & chemical composition metrics — ${formatDate(d)}`],
      [],
      ["Date", "Seq", ...T2_FIELDS.map((f) => T2_LABELS[f])],
      ...rows.map((row, i) => [i === 0 ? d : "", i + 1, ...T2_FIELDS.map((f) => row?.[f] || "")]),
    ];
  }

  async function exportDateExcel(d) {
    const { t1Rows: rows1, t2Rows: rows2 } = d === date ? { t1Rows, t2Rows } : await fetchDateData(d);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t1AoA(d, rows1)), "CS2 & Water");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t2AoA(d, rows2)), "Spinbath");
    XLSX.writeFile(wb, `Grasim_AuxRegister_${d}.xlsx`);
    showToast("Excel file downloaded for " + d);
  }

  async function exportExcel() {
    if (history.length === 0) { showToast("No saved reports yet to export"); return; }
    const wb = XLSX.utils.book_new();
    const summary = XLSX.utils.aoa_to_sheet([
      ["GRASIM INDUSTRIES LIMITED — Auxiliary Parameter Logbook — All Reports"],
      [],
      ["Date", "Status", "Last updated"],
      ...history.map((e) => [e.date, e.status, e.updated_at ? new Date(e.updated_at).toLocaleString() : ""]),
    ]);
    XLSX.utils.book_append_sheet(wb, summary, "Summary");
    showToast("Gathering reports for export…");
    for (const e of history) {
      const { t1Rows: rows1, t2Rows: rows2 } = e.date === date ? { t1Rows, t2Rows } : await fetchDateData(e.date);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t1AoA(e.date, rows1)), `T1_${e.date}`.slice(0, 31));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t2AoA(e.date, rows2)), `T2_${e.date}`.slice(0, 31));
    }
    XLSX.writeFile(wb, "Grasim_AuxRegister_AllReports.xlsx");
    showToast(`Exporting ${history.length} reports to Excel… downloaded`);
  }

  // ── PDF export (jsPDF + autoTable) ──────────────────────────────────────
  function exportPopupPDF(p) {
    const t1 = p.t1Rows || [];
    const t2 = p.t2Rows || [];
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.addImage(GRASIM_LOGO_DATA_URL, "JPEG", 36, 16, 40, 42);
    doc.setFont(undefined, "bold");
    doc.setFontSize(14);
    doc.setTextColor(128, 0, 32);
    doc.text("GRASIM INDUSTRIES LIMITED", 86, 30);
    doc.setFont(undefined, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 90);
    doc.text("Aditya Birla Group  ·  Unit: Century Rayon Shahad  ·  Tyre Cord Plant Chemical Lab", 86, 41);
    doc.setFontSize(9.5);
    doc.setTextColor(40, 40, 40);
    doc.text(`Auxiliary Parameter Logbook — ${formatDate(p.date)}`, 86, 53);

    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 90);
    doc.text(`Status: ${p.status.toUpperCase()}`, pageWidth - 150, 30);
    doc.text(`Generated: ${p.generated}`, pageWidth - 150, 41);

    autoTable(doc, {
      startY: 64,
      head: [["Shift", "Time", "Sample", "CS2 Sp.gr", "CS2 H2S", "CS2 ER", "TC Sp.gr", "TC H2S", "TC ER", "TC Av.",
        "CW Tk.", "CW Alk.", "CW Na2Cr2O7", "CW pH", "CT Tk.1", "CT Tk.2", "SW Hardness", "SW pH", "SW Diss.", "SW Spg.", "Lab chemist"]],
      body: ROW_DEFS.map((def, i) => {
        const r = t1[i] || {};
        return [def.shift, def.time, r.sample || "-", r.cs2_sg || "-", r.cs2_h2s || "-", r.cs2_er || "-",
          r.tc_sg || "-", r.tc_h2s || "-", r.tc_er || "-", r.tc_av || "-", r.cw_tk || "-", r.cw_alk || "-",
          r.cw_na || "-", r.cw_ph || "-", r.ct1 || "-", r.ct2 || "-", r.sw_h || "-", r.sw_ph || "-",
          r.sw_dh || "-", r.sw_sg || "-", r.lab || "-"];
      }),
      styles: { fontSize: 6.5, cellPadding: 2 },
      headStyles: { fillColor: [128, 0, 32], textColor: 255, fontSize: 6.5 },
      theme: "grid",
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 16,
      head: [["Seq", "Drop B", "Drop L", "Surf.T", "Fe ppm", "Add1 L", "Add1 Berol", "Add2 L", "Add2 Berol",
        "Dope rec.", "Degasser", "Clarity1", "Clarity2", "Sample", "Air visc.", "Decomp deg.", "Decomp smp.",
        "Decomp pH", "Acid Sp.gr", "Acid H2SO4", "Sulph Sp.gr", "Sulph H2SO4"]],
      body: t2.map((r, i) => [i + 1, r.db || "-", r.dl || "-", r.st || "-", r.fe || "-", r.a1l || "-",
        r.a1b || "-", r.a2l || "-", r.a2b || "-", r.dr || "-", r.deg || "-", r.cl1 || "-", r.cl2 || "-",
        r.vs || "-", r.va || "-", r.dd || "-", r.ds || "-", r.dp || "-", r.asp || "-", r.ah || "-",
        r.ssg || "-", r.sh2 || "-"]),
      styles: { fontSize: 6.5, cellPadding: 2 },
      headStyles: { fillColor: [128, 0, 32], textColor: 255, fontSize: 6.5 },
      theme: "grid",
    });

    doc.save(`Grasim_AuxRegister_${p.date}.pdf`);
    showToast("PDF downloaded for " + p.date);
  }

  async function openPopup(d) {
    const { t1Rows: rows1, t2Rows: rows2, status: st } = d === date ? { t1Rows, t2Rows, status } : await fetchDateData(d);
    setPopup({ date: d, status: st, generated: new Date().toLocaleString(), t1Rows: rows1, t2Rows: rows2 });
  }

  // ── Popup data ───────────────────────────────────────────────────────────
  const popT1 = popup?.t1Rows || [];
  const popT2 = popup?.t2Rows || [];

  return (
    <div className="aux-register-page">

      {/* ── COMPANY LETTERHEAD ── */}
      <CompanyHeader />

      {/* ── TOP NAV BAR ── */}
      <div className="topbar">
        <button className="topbar-back">← Back to home</button>
        <div className="topbar-title">Grasim Industries — Auxiliary Parameter Logbook</div>
        <div className="topbar-meta">
          <span>{currentUser?.name || "User"}</span>
          <span className="role-badge">{isAdmin ? "Write access" : "View only"}</span>
          <button className="logout-btn">Logout</button>
        </div>
      </div>

      <div className="page">

        {/* ── DATE BAR ── */}
        <div className="date-bar">
          <label>Operational logging date:</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <span className={`status-chip ${status}`}>{status.toUpperCase()}</span>
        </div>

        {toast && <div className="toast">{toast}</div>}

        {/* ══ TABLE 1 — CS₂ & WATER PROCESSING ══════════════════════════════ */}
        <div className="sec-hdr">
          <h3>I. Carbon disulphide &amp; water processing track</h3>
          <span>Scroll horizontally to view full ledger →</span>
        </div>

        <div className="tbl-wrap">
          <table className="ledger">
            <thead>
              <tr>
                <th rowSpan={2} style={{ minWidth: 76 }}>Date</th>
                <th rowSpan={2} style={{ minWidth: 40 }}>Shift</th>
                <th rowSpan={2} style={{ minWidth: 52 }}>Time</th>
                <th rowSpan={2} style={{ minWidth: 60 }}>Sample</th>
                <th colSpan={3}>CS₂ plant</th>
                <th colSpan={5}>TC churn room</th>
                <th colSpan={4}>Chilled water</th>
                <th colSpan={2}>C.T. water</th>
                <th colSpan={5}>Soft-water hardness as CaCO₃ ppm</th>
                <th rowSpan={2} style={{ minWidth: 90 }}>Lab chemist</th>
              </tr>
              <tr>
                <th>Sp. gr.</th><th>H₂S ppm</th><th>ER ppm</th>
                <th>Time</th><th>Sp. gr.</th><th>H₂S ppm</th><th>ER ppm</th><th>Av.</th>
                <th>Tk. No</th><th>Alkalinity</th><th>Na₂Cr₂O₇</th><th>pH</th>
                <th>Tk. 1</th><th>Tk. 2</th>
                <th>Hardness</th><th>pH</th><th>Diss. hdns.</th><th>Spg.</th><th>pH</th>
              </tr>
            </thead>
            <tbody>
              {ROW_DEFS.map((def, i) => (
                <tr key={i}>
                  <td className="sticky">{i === 0 ? date : ""}</td>
                  <td style={{ fontWeight: 500, color: "#7b1e1e" }}>{def.shift}</td>
                  <td style={{ color: "#475569", fontWeight: 500 }}>{def.time}</td>
                  {T1_FIELDS.map((f) => (
                    <td key={f}>
                      <input
                        value={t1Rows[i]?.[f] || ""}
                        onChange={(e) => updateT1(i, f, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ══ TABLE 2 — SPINBATH ADDITIONS ═══════════════════════════════════ */}
        <div className="sec-hdr" style={{ marginTop: 6 }}>
          <h3>II. Spinbath additions &amp; chemical composition metrics</h3>
          <span>Scroll horizontally to view full ledger →</span>
        </div>

        <div className="tbl-wrap">
          <table className="ledger">
            <thead>
              <tr>
                <th rowSpan={2} style={{ minWidth: 76 }}>Date</th>
                <th rowSpan={2} style={{ minWidth: 36 }}>Seq</th>
                <th colSpan={2}>Droppers in spinbath mg/L</th>
                <th rowSpan={2} style={{ minWidth: 90 }}>Surface tension (dynes/cm)</th>
                <th rowSpan={2} style={{ minWidth: 80 }}>Fe in spinbath ppm</th>
                <th colSpan={4}>Additions of dope L &amp; Berol Kgs/day</th>
                <th rowSpan={2} style={{ minWidth: 80 }}>Dope recovered L</th>
                <th rowSpan={2} style={{ minWidth: 80 }}>Degasser flushing</th>
                <th colSpan={2}>Clarity 528 mμ</th>
                <th rowSpan={2} style={{ minWidth: 60 }}>Sample</th>
                <th rowSpan={2} style={{ minWidth: 90 }}>Air in viscose mL/100ml</th>
                <th colSpan={3}>Degree of decomp</th>
                <th colSpan={2}>Acid plant</th>
                <th colSpan={2}>Sulphuric acid TC spinbath O.M.</th>
              </tr>
              <tr>
                <th>B</th><th>L</th>
                <th>1 (L)</th><th>1 (Berol)</th><th>2 (L)</th><th>2 (Berol)</th>
                <th>1</th><th>2</th>
                <th>Degree</th><th>Sample</th><th>pH</th>
                <th>Sp. gr.</th><th>% H₂SO₄</th>
                <th>Sp. gr.</th><th>H₂SO₄</th>
              </tr>
            </thead>
            <tbody>
              {t2Rows.map((row, i) => (
                <tr key={i}>
                  <td className="sticky">{i === 0 ? date : ""}</td>
                  <td style={{ fontWeight: 500 }}>{i + 1}</td>
                  {T2_FIELDS.map((f) => (
                    <td key={f}>
                      <input
                        value={row?.[f] || ""}
                        onChange={(e) => updateT2(i, f, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── ACTION TOOLBAR ── */}
        <div className="toolbar">
          {isAdmin && <button className="btn btn-draft" onClick={saveDraft} disabled={loading}>Save draft</button>}
          <button className="btn btn-report" onClick={() => openPopup(date)}>Generate report</button>
          <button className="btn btn-dash">Dashboard</button>
          {isAdmin && <button className="btn btn-submit" onClick={submitLog} disabled={loading}>Submit</button>}
        </div>
        {!isAdmin && <p style={{ color: "#888", fontSize: 12, marginTop: 4 }}>View-only mode — you can browse reports but cannot save, submit, or delete.</p>}

        {/* ── ALL REPORTS TABLE ── */}
        <div className="reports-hdr">
          <h2>All reports</h2>
          <button className="btn-excel" onClick={exportExcel}>⬇ Export all to Excel</button>
        </div>

        <div className="rtbl-wrap">
          <table className="rtbl">
            <thead>
              <tr><th>Date</th><th>Status</th><th>Last updated</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: 20, color: "#aaa", fontSize: 12, textAlign: "center" }}>
                    No saved entries yet. Use Save draft or Submit to add records.
                  </td>
                </tr>
              ) : history.map((e) => (
                <tr key={e.date}>
                  <td style={{ fontWeight: 500 }}>{e.date}</td>
                  <td><span className={`pbadge ${e.status}`}>{e.status === "submitted" ? "Submitted" : "Draft"}</span></td>
                  <td style={{ color: "#666", fontSize: 11 }}>{e.updated_at ? new Date(e.updated_at).toLocaleString("en-GB") : "—"}</td>
                  <td>
                    <div className="act-cell">
                      <button className="vbtn" onClick={() => openPopup(e.date)}>👁 View</button>
                      {isAdmin && <button className="dbtn" onClick={() => deleteEntry(e.date)}>🗑 Delete</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>{/* end .page */}

      {/* ══ POPUP MODAL ════════════════════════════════════════════════════ */}
      {popup && (
        <div
          className="popup-overlay show"
          onClick={(e) => { if (e.target.classList.contains("popup-overlay")) setPopup(null); }}
        >
          <div className="popup-box">

            {/* Header */}
            <div className="popup-hdr">
              <div className="popup-hdr-row">
                <div className="popup-brand-row">
                  <img src={GRASIM_LOGO_DATA_URL} alt="" className="popup-logo" />
                  <div>
                    <div className="popup-brand">Century Rayon</div>
                    <div className="popup-sub">Grasim Industries Limited — Aditya Birla Group &nbsp;|&nbsp; Unit: Century Rayon Shahad</div>
                    <div className="popup-sub">CSY Chemical Laboratory Register — Daily Report</div>
                  </div>
                </div>
                <div className="popup-hdr-right">
                  <span className="popup-date-lbl">Date: <strong>{formatDate(popup.date)}</strong></span>
                  <span className={`popup-spill ${popup.status}`}>
                    {popup.status === "submitted" ? "Submitted" : "Draft"}
                  </span>
                  <button className="popup-close" onClick={() => setPopup(null)}>✕</button>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="popup-body">

              {/* Section 1 */}
              <div className="rpt-section">
                <div className="rpt-sec-bar"><h4>Carbon disulphide plant &amp; chilled water — shift log</h4></div>
                <div className="rpt-tbl-scroll">
                  <table className="rpt-tbl">
                    <thead>
                      <tr>
                        <th>Shift</th><th>Time</th><th>Sample</th>
                        <th>CS₂ Sp. gr.</th><th>CS₂ H₂S ppm</th><th>CS₂ ER ppm</th>
                        <th>TC Sp. gr.</th><th>TC H₂S</th><th>TC ER</th><th>TC Av.</th>
                        <th>CW Tk.</th><th>CW Alkalinity</th><th>CW Na₂Cr₂O₇</th><th>CW pH</th>
                        <th>CT Tk.1</th><th>CT Tk.2</th>
                        <th>SW Hardness</th><th>SW pH</th><th>SW Diss.</th><th>SW Spg.</th>
                        <th>Lab chemist</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ROW_DEFS.map((def, i) => {
                        const r = popT1[i] || emptyT1Row();
                        return (
                          <tr key={i}>
                            <td style={{ fontWeight: 500, color: "#7b1e1e" }}>{def.shift}</td>
                            <td style={{ color: "#666" }}>{def.time}</td>
                            <td><Dash v={r.sample} /></td>
                            <td><Dash v={r.cs2_sg} /></td><td><Dash v={r.cs2_h2s} /></td><td><Dash v={r.cs2_er} /></td>
                            <td><Dash v={r.tc_sg} /></td><td><Dash v={r.tc_h2s} /></td><td><Dash v={r.tc_er} /></td><td><Dash v={r.tc_av} /></td>
                            <td><Dash v={r.cw_tk} /></td><td><Dash v={r.cw_alk} /></td><td><Dash v={r.cw_na} /></td><td><Dash v={r.cw_ph} /></td>
                            <td><Dash v={r.ct1} /></td><td><Dash v={r.ct2} /></td>
                            <td><Dash v={r.sw_h} /></td><td><Dash v={r.sw_ph} /></td><td><Dash v={r.sw_dh} /></td><td><Dash v={r.sw_sg} /></td>
                            <td><Dash v={r.lab} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 2 */}
              <div className="rpt-section">
                <div className="rpt-sec-bar"><h4>Spinbath additions &amp; chemical composition metrics</h4></div>
                <div className="rpt-tbl-scroll">
                  <table className="rpt-tbl">
                    <thead>
                      <tr>
                        <th>Seq</th><th>Drop B</th><th>Drop L</th><th>Surf. tension</th><th>Fe ppm</th>
                        <th>Add 1 L</th><th>Add 1 Berol</th><th>Add 2 L</th><th>Add 2 Berol</th>
                        <th>Dope rec.</th><th>Degasser</th><th>Clarity 1</th><th>Clarity 2</th>
                        <th>Sample</th><th>Air visc.</th>
                        <th>Decomp deg.</th><th>Decomp smp.</th><th>Decomp pH</th>
                        <th>Acid Sp.gr.</th><th>Acid H₂SO₄</th><th>Sul Sp.gr.</th><th>Sul H₂SO₄</th>
                      </tr>
                    </thead>
                    <tbody>
                      {popT2.map((r, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 500 }}>{i + 1}</td>
                          <td><Dash v={r.db} /></td><td><Dash v={r.dl} /></td><td><Dash v={r.st} /></td><td><Dash v={r.fe} /></td>
                          <td><Dash v={r.a1l} /></td><td><Dash v={r.a1b} /></td><td><Dash v={r.a2l} /></td><td><Dash v={r.a2b} /></td>
                          <td><Dash v={r.dr} /></td><td><Dash v={r.deg} /></td><td><Dash v={r.cl1} /></td><td><Dash v={r.cl2} /></td>
                          <td><Dash v={r.vs} /></td><td><Dash v={r.va} /></td>
                          <td><Dash v={r.dd} /></td><td><Dash v={r.ds} /></td><td><Dash v={r.dp} /></td>
                          <td><Dash v={r.asp} /></td><td><Dash v={r.ah} /></td><td><Dash v={r.ssg} /></td><td><Dash v={r.sh2} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>{/* end popup-body */}

            {/* Footer */}
            <div className="popup-footer">
              <span className="gen-time">Generated: {popup.generated}</span>
              <div className="popup-footer-btns">
                <button className="xl-btn" onClick={() => exportDateExcel(popup.date)}>⬇ Export Excel (.xlsx)</button>
                <button className="pdf-btn" onClick={() => exportPopupPDF(popup)}>⬇ Export PDF (.pdf)</button>
              </div>
            </div>

          </div>{/* end popup-box */}
        </div>
      )}

    </div>
  );
}