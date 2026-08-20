import React, { useState, useEffect, useRef } from "react";
import "./ViscoseTC.css";
import logo from "../assets/adityabirlalogo.jpg";

// ─────────────────────────────────────────────
// TABLE HELPERS
// ─────────────────────────────────────────────

function TH({ children, colSpan, rowSpan, style }) {
  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      style={{
        background: "#610c0c",
        color: "#fff",
        border: "1px solid #cbd5e1",
        padding: "3px 4px",
        fontSize: "10px",
        fontWeight: "bold",
        textAlign: "center",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </th>
  );
}

function TD({ children, style, colSpan, rowSpan, shade }) {
  return (
    <td
      colSpan={colSpan}
      rowSpan={rowSpan}
      style={{
        border: "1px solid #cbd5e1",
        padding: "1px 2px",
        background: shade ? "#fff7ed" : "#fff",
        fontSize: "10px",
        textAlign: "center",
        ...style,
      }}
    >
      {children}
    </td>
  );
}

function CellInput({ id, value, onChange, style }) {
  return (
    <input
      id={id}
      type="text"
      value={value !== undefined ? value : ""}
      onChange={onChange}
      style={{
        width: "100%",
        border: "none",
        outline: "none",
        background: "transparent",
        fontSize: "10px",
        textAlign: "center",
        padding: 0,
        ...style,
      }}
    />
  );
}

function SectionTitle({ children, left }) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #c0340a 0%, #e06820 55%, #f0921e 100%)",
        color: "#fff",
        fontWeight: "bold",
        fontSize: "11.5px",
        padding: "6px 10px",
        textAlign: left ? "left" : "center",
        marginBottom: "4px",
        borderRadius: "3px",
        letterSpacing: "0.3px",
        textShadow: "0 1px 2px rgba(0,0,0,0.18)",
      }}
    >
      {children}
    </div>
  );
}

// ─────────────────────────────────────────────
// HEADER — Grasim Industries Theme
// ─────────────────────────────────────────────

function GrasimLogo() {
  return (
    <img src={logo} style={{width:"100%",height:"100%",objectFit:"contain"}} alt="Aditya Birla Group" />
  );
}

function Header({
  companyName = "GRASIM INDUSTRIES LIMITED",
  line1 = "Aditya Birla Group · Unit : Century Rayon Shahad",
  line2 = "Tyre Cord Plant Chemical Lab",
  title = "Viscos Register",
  docCode = "",
  pageNumber,
}) {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      setTime(`${hh}:${mm}`);
      const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      setDate(`${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`);
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="header">
      {pageNumber !== undefined && (
        <span style={{ position: "absolute", top: 10, left: 20, fontSize: 12, opacity: 0.85, color: "#fff" }}>
          {pageNumber}
        </span>
      )}
      <div className="doc-code">{docCode}</div>
      <div className="header-brand">
        <div className="company-logo">
          <GrasimLogo />
        </div>
        <div className="company-details">
          <h1>{companyName}</h1>
          <p>{line1}</p>
          <p>{line2}</p>
        </div>
      </div>
      <div className="header-clock">
        <div className="live-time">{time}</div>
        <div className="live-date">{date}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// SHIFT BAR
// ─────────────────────────────────────────────

const SHIFTS = [
  { label: "Shift A", time: "07:00–15:00" },
  { label: "Shift B", time: "15:00–23:00" },
  { label: "Shift C", time: "23:00–07:00" },
];

function ShiftBar({ activeShift, setActiveShift }) {
  return (
    <div className="shift-bar">
      <div className="shift-tabs">
        {SHIFTS.map((s, i) => (
          <button
            key={i}
            className={`shift-tab${activeShift === i ? " active" : ""}`}
            onClick={() => setActiveShift(i)}
          >
            {s.label}&nbsp;&nbsp;{s.time}
          </button>
        ))}
      </div>
      <div className="shift-active-label">Active: {SHIFTS[activeShift].label}</div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TOP FORM
// ─────────────────────────────────────────────

function TopForm({ formData, setFormData }) {
  const set = (k) => (e) => setFormData((p) => ({ ...p, [k]: e.target.value }));

  // Fixed date — auto-set to today's date once, and never user-editable.
  useEffect(() => {
    if (!formData.date) {
      const today = new Date().toISOString().slice(0, 10);
      setFormData((p) => ({ ...p, date: today }));
    }
  }, []);

  return (
    <div className="top-form">
      <div className="form-field">
        <label>Date:</label>
        <input type="date" value={formData.date || ""} readOnly disabled />
      </div>
      <div className="form-field">
        <label>Working Limit:</label>
        <input type="text" value={formData.workingLimit || ""} onChange={set("workingLimit")} />
      </div>
      <div className="form-field">
        <label>Blockade No.:</label>
        <input type="text" value={formData.blockadeNo || ""} onChange={set("blockadeNo")} />
      </div>
      <div className="form-field">
        <label>From:</label>
        <input type="time" value={formData.from || ""} onChange={set("from")} />
      </div>
      <div className="form-field">
        <label>To:</label>
        <input type="time" value={formData.to || ""} onChange={set("to")} />
      </div>
      <div className="form-field">
        <label>Due to:</label>
        <input type="text" value={formData.dueTo || ""} onChange={set("dueTo")} />
      </div>
      <div className="form-field">
        <label>Viscosity:</label>
        <input type="text" value={formData.viscosity || ""} onChange={set("viscosity")} />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// LEFT PANEL
// ─────────────────────────────────────────────

const TK_NOS = ["1", "2", "3A", "3B", "4", "5", "6"];
const SHIFT_LABELS = ["A", "B", "C"];
const SHREDDER_ROWS = 14;

function ViscoseVolumeTable({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.vv?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, vv: { ...(prev.vv || {}) } };
      if (!next.vv[row]) next.vv[row] = {};
      next.vv[row][col] = val;
      return next;
    });
  };

  return (
    <div className="panel-card">
      <SectionTitle>VISCOSE VOLUME IN M³ — Century Tyre Chemical Plant</SectionTitle>
      <table className="data-table">
        <thead>
          <tr>
            <TH rowSpan={2}>Shift</TH>
            <TH rowSpan={2}>Time</TH>
            <TH rowSpan={2}>Blender</TH>
            <TH colSpan={7}>Tk. No.</TH>
            <TH rowSpan={2}>Spg. Tank</TH>
            <TH rowSpan={2}>TOTAL</TH>
            <TH rowSpan={2}>Average</TH>
          </tr>
          <tr>
            {TK_NOS.map((n) => <TH key={n}>{n}</TH>)}
          </tr>
        </thead>
        <tbody>
          {SHIFT_LABELS.map((s, r) => (
            <tr key={s}>
              <TD shade style={{ fontWeight: "bold" }}>{s}</TD>
              {Array.from({ length: 12 }, (_, c) => (
                <TD key={c}>
                  <CellInput value={getVal(r, c)} onChange={e => setVal(r, c, e.target.value)} />
                </TD>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ShredderTable({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.sh?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, sh: { ...(prev.sh || {}) } };
      if (!next.sh[row]) next.sh[row] = {};
      next.sh[row][col] = val;
      return next;
    });
  };
  const getBot = (col) => (tableData?.shBot?.[col] || "");
  const setBot = (col, val) => {
    setTableData(prev => ({ ...prev, shBot: { ...(prev.shBot || {}), [col]: val } }));
  };

  return (
    <div className="panel-card" style={{ marginTop: 10 }}>
      <SectionTitle left>Viscosity at 20°C — Shredder Log</SectionTitle>
      <table className="data-table">
        <thead>
          <tr>
            <TH rowSpan={2}>Time</TH>
            <TH rowSpan={2}>Batch No.</TH>
            <TH rowSpan={2}>Dissolver No.</TH>
            <TH colSpan={5} style={{ borderRight: "2px solid #92400e" }}>Shredder No.</TH>
            <TH rowSpan={2}>Time</TH>
            <TH rowSpan={2}>Batch No.</TH>
            <TH rowSpan={2}>Dissolver No.</TH>
            <TH colSpan={5}>Shredder No.</TH>
          </tr>
          <tr>
            {["1","2","3","4","5"].map((n) => (
              <TH key={"L"+n} style={n === "5" ? { borderRight: "2px solid #92400e" } : {}}>{n}</TH>
            ))}
            {["1","2","3","4","5"].map((n) => <TH key={"R"+n}>{n}</TH>)}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: SHREDDER_ROWS }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: 16 }, (_, c) => (
                <TD key={c} style={c === 7 ? { borderRight: "2px solid #92400e" } : {}}>
                  <CellInput value={getVal(r, c)} onChange={e => setVal(r, c, e.target.value)} />
                </TD>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <table className="data-table" style={{ marginTop: 4 }}>
        <thead>
          <tr>
            {["Spg.","Batch No.","Diss. No.","%NaOH","%Cell","%Total Sulphur","CF","Cr°"].map((h) => (
              <TH key={h}>{h}</TH>
            ))}
            <TH style={{ background: "#78350f" }}>Viscose KW =</TH>
          </tr>
        </thead>
        <tbody>
          <tr>
            {Array.from({ length: 9 }, (_, c) => (
              <TD key={c}><CellInput value={getBot(c)} onChange={e => setBot(c, e.target.value)} /></TD>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function LeftPanel({ tableData, setTableData }) {
  return (
    <div className="left-panel">
      <ViscoseVolumeTable tableData={tableData} setTableData={setTableData} />
      <ShredderTable tableData={tableData} setTableData={setTableData} />
    </div>
  );
}

// ─────────────────────────────────────────────
// RIGHT PANEL
// ─────────────────────────────────────────────

const KASSLER_HOURS = ["08","10","12","14","16","18","20","22","24","02","04","06"];
const BLENDER_TIMES = ["07.30","11.30","15.30","19.30","23.30","03.30"];

function KasslerSpinningTable({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.ks?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, ks: { ...(prev.ks || {}) } };
      if (!next.ks[row]) next.ks[row] = {};
      next.ks[row][col] = val;
      return next;
    });
  };
  return (
    <table className="rp-table">
      <thead>
        <tr>
          <TH rowSpan={2} style={{ width: 32 }}>Time</TH>
          <TH colSpan={2}>KASSLER MIXER</TH>
          <TH colSpan={5}>SPINNING VISCOSE</TH>
        </tr>
        <tr>
          <TH style={{ fontSize: 9 }}>Viscosity<br/>at 20°C</TH>
          <TH style={{ fontSize: 9 }}>Ripening<br/>Index</TH>
          <TH style={{ fontSize: 9 }}>Viscosity<br/>at 20°C</TH>
          <TH style={{ fontSize: 9 }}>Ripening<br/>Index</TH>
          <TH style={{ fontSize: 9 }}>%NaOH</TH>
          <TH style={{ fontSize: 9 }}>%Cellulose</TH>
          <TH style={{ fontSize: 9 }}>%Total<br/>Sulphur</TH>
        </tr>
      </thead>
      <tbody>
        {KASSLER_HOURS.map((h, r) => (
          <tr key={h}>
            <TD shade style={{ fontWeight: "bold" }}>{h}</TD>
            {Array.from({ length: 7 }, (_, c) => (
              <TD key={c}><CellInput value={getVal(r, c)} onChange={e => setVal(r, c, e.target.value)} /></TD>
            ))}
          </tr>
        ))}
        <tr>
          <TD colSpan={8} shade style={{ fontWeight: "bold", textAlign: "center" }}>Average</TD>
        </tr>
      </tbody>
    </table>
  );
}

function BlenderTable({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.bl?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, bl: { ...(prev.bl || {}) } };
      if (!next.bl[row]) next.bl[row] = {};
      next.bl[row][col] = val;
      return next;
    });
  };
  return (
    <table className="rp-table">
      <thead>
        <tr>
          <TH style={{ width: 44 }}>Time</TH>
          <TH colSpan={4}>BLENDER VISCOSE</TH>
        </tr>
        <tr>
          <TH style={{ fontSize: 9 }}>Time</TH>
          <TH style={{ fontSize: 9 }}>Viscosity</TH>
          <TH style={{ fontSize: 9 }}>%NaOH</TH>
          <TH style={{ fontSize: 9 }}>%Cell</TH>
          <TH style={{ fontSize: 9 }}>%TS</TH>
        </tr>
      </thead>
      <tbody>
        {BLENDER_TIMES.map((t, r) => (
          <tr key={t}>
            <TD shade style={{ fontWeight: "600" }}>{t}</TD>
            {Array.from({ length: 4 }, (_, c) => (
              <TD key={c}><CellInput value={getVal(r, c)} onChange={e => setVal(r, c, e.target.value)} /></TD>
            ))}
          </tr>
        ))}
        <tr>
          <TD colSpan={5} shade style={{ fontWeight: "bold", textAlign: "center" }}>Average</TD>
        </tr>
      </tbody>
    </table>
  );
}

function DissolverAvg({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.da?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, da: { ...(prev.da || {}) } };
      if (!next.da[row]) next.da[row] = {};
      next.da[row][col] = val;
      return next;
    });
  };
  return (
    <table className="rp-table rp-sub-table">
      <thead>
        <tr><TH colSpan={3} style={{ textAlign: "left", paddingLeft: 6 }}>Dissolver Viscosity Average</TH></tr>
        <tr>
          <TH style={{ width: 56 }}>Shift</TH>
          <TH>Pulp</TH>
          <TH>Trial</TH>
        </tr>
      </thead>
      <tbody>
        {["A Shift","B Shift","C Shift"].map((s, r) => (
          <tr key={s}>
            <TD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: "600" }}>{s}</TD>
            <TD><CellInput value={getVal(r, 0)} onChange={e => setVal(r, 0, e.target.value)} /></TD>
            <TD><CellInput value={getVal(r, 1)} onChange={e => setVal(r, 1, e.target.value)} /></TD>
          </tr>
        ))}
        <tr>
          <TD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: "bold" }}>Days Avg</TD>
          <TD><CellInput value={getVal(3, 0)} onChange={e => setVal(3, 0, e.target.value)} /></TD>
          <TD></TD>
        </tr>
      </tbody>
    </table>
  );
}

function CloggingFactor({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.cf?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, cf: { ...(prev.cf || {}) } };
      if (!next.cf[row]) next.cf[row] = {};
      next.cf[row][col] = val;
      return next;
    });
  };
  return (
    <table className="rp-table rp-sub-table">
      <thead>
        <tr><TH colSpan={3} style={{ textAlign: "left", paddingLeft: 6 }}>CLOGGING FACTOR</TH></tr>
        <tr>
          <TH style={{ width: 56 }}></TH>
          <TH>Pulp</TH>
          <TH>Trial</TH>
        </tr>
      </thead>
      <tbody>
        {["MAXIMUM","MINIMUM","AVERAGE"].map((s, r) => (
          <tr key={s}>
            <TD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: "600", fontSize: 9 }}>{s}</TD>
            <TD><CellInput value={getVal(r, 0)} onChange={e => setVal(r, 0, e.target.value)} /></TD>
            <TD><CellInput value={getVal(r, 1)} onChange={e => setVal(r, 1, e.target.value)} /></TD>
          </tr>
        ))}
        <tr>
          <TD colSpan={3} shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: "500", fontSize: 9 }}>
            Tk. No. 1.1 / 1.2
          </TD>
        </tr>
      </tbody>
    </table>
  );
}

function XanthateRatio({ tableData, setTableData }) {
  const getVal = (row, col) => (tableData?.xr?.[row]?.[col] || "");
  const setVal = (row, col, val) => {
    setTableData(prev => {
      const next = { ...prev, xr: { ...(prev.xr || {}) } };
      if (!next.xr[row]) next.xr[row] = {};
      next.xr[row][col] = val;
      return next;
    });
  };
  return (
    <table className="rp-table rp-sub-table">
      <thead>
        <tr><TH colSpan={4} style={{ textAlign: "left", paddingLeft: 6 }}>Xanthate Ratio</TH></tr>
        <tr>
          <TH>Time</TH>
          <TH>RI</TH>
          <TH>XR</TH>
          <TH>Mill Moles</TH>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 3 }, (_, r) => (
          <tr key={r}>
            {Array.from({ length: 4 }, (_, c) => (
              <TD key={c}><CellInput value={getVal(r, c)} onChange={e => setVal(r, c, e.target.value)} /></TD>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ChemistKW({ tableData, setTableData }) {
  const getVal = (row) => (tableData?.ckw?.[row] || "");
  const setVal = (row, val) => {
    setTableData(prev => ({ ...prev, ckw: { ...(prev.ckw || {}), [row]: val } }));
  };
  return (
    <table className="rp-table rp-sub-table">
      <thead>
        <tr><TH colSpan={2} style={{ textAlign: "left", paddingLeft: 6 }}>CHEMIST &nbsp;/&nbsp; KW OF VISCOSE</TH></tr>
      </thead>
      <tbody>
        {["A Shift","G Shift","B Shift","C Shift"].map((s, r) => (
          <tr key={s}>
            <TD shade style={{ width: 56, textAlign: "left", paddingLeft: 4, fontWeight: "600" }}>{s}</TD>
            <TD><CellInput value={getVal(r)} onChange={e => setVal(r, e.target.value)} /></TD>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RightPanel({ tableData, setTableData }) {
  return (
    <div className="right-panel">
      <div className="rp-title">RAYON CORD PLANT LAB — Register</div>
      <div className="rp-grid">
        <div className="rp-col-left">
          <KasslerSpinningTable tableData={tableData} setTableData={setTableData} />
        </div>
        <div className="rp-col-right">
          <BlenderTable tableData={tableData} setTableData={setTableData} />
          <DissolverAvg tableData={tableData} setTableData={setTableData} />
          <CloggingFactor tableData={tableData} setTableData={setTableData} />
          <XanthateRatio tableData={tableData} setTableData={setTableData} />
          <ChemistKW tableData={tableData} setTableData={setTableData} />
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// BACKEND WIRING
// ─────────────────────────────────────────────

const API_BASE = "http://127.0.0.1:5000/api/viscose-tc";

function getCurrentUser() {
  try { return JSON.parse(sessionStorage.getItem("user") || "null"); } catch { return null; }
}
function getAuthHeaders() {
  const u = getCurrentUser();
  return u?.role ? { "X-User-Role": u.role } : {};
}

// ─────────────────────────────────────────────
// REPORT VIEW MODAL (in-page popup, no outer header)
// ─────────────────────────────────────────────

function RTH({ children, colSpan, rowSpan, style }) {
  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      style={{
        background: "#610c0c",
        color: "#fff",
        border: "1px solid #cbd5e1",
        padding: "3px 4px",
        fontSize: "10px",
        fontWeight: "bold",
        textAlign: "center",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </th>
  );
}

function RTD({ children, colSpan, style, shade }) {
  return (
    <td
      colSpan={colSpan}
      style={{
        border: "1px solid #cbd5e1",
        padding: "2px 3px",
        textAlign: "center",
        background: shade ? "#fff7ed" : "#fff",
        fontSize: "10px",
        ...style,
      }}
    >
      {children}
    </td>
  );
}

function RSecTitle({ children, style }) {
  return (
    <div
      style={{
        background: "#610c0c",
        color: "#fff",
        fontWeight: "bold",
        fontSize: "11px",
        padding: "5px 10px",
        marginBottom: "4px",
        borderRadius: "3px",
        letterSpacing: "0.3px",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function ReportContent({ report }) {
  const fd = report.formData || {};
  const td = report.tableData || {};

  return (
    <div className="report-print-area" style={{ background: "#fff", fontFamily: "Arial, sans-serif", color: "#222" }}>
      {/* Meta row — date, working limit, etc. (no logo / company header) */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: "10px 4px", background: "#fafafa", borderBottom: "1px solid #e5e7eb", marginBottom: 12, fontSize: 11 }}>
        <div><b style={{ color: "#610c0c" }}>Date:</b> {fd.date ? new Date(fd.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</div>
        <div><b style={{ color: "#610c0c" }}>Working Limit:</b> {fd.workingLimit || "—"}</div>
        <div><b style={{ color: "#610c0c" }}>Blockade No.:</b> {fd.blockadeNo || "—"}</div>
        <div><b style={{ color: "#610c0c" }}>From:</b> {fd.from || "—"}</div>
        <div><b style={{ color: "#610c0c" }}>To:</b> {fd.to || "—"}</div>
        <div><b style={{ color: "#610c0c" }}>Due to:</b> {fd.dueTo || "—"}</div>
        <div><b style={{ color: "#610c0c" }}>Viscosity:</b> {fd.viscosity || "—"}</div>
        <div>
          <b style={{ color: "#610c0c" }}>Status:</b>{" "}
          <span style={{
            display: "inline-block", padding: "2px 10px", borderRadius: 12, fontWeight: "bold", fontSize: 10,
            background: report.status === "Submitted" ? "#d1fae5" : "#fde68a",
            color: report.status === "Submitted" ? "#065f46" : "#7c2d12",
          }}>{report.status}</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        {/* LEFT COLUMN */}
        <div style={{ flex: "1.1 1 420px", minWidth: 0 }}>
          <RSecTitle>VISCOSE VOLUME IN M³ — Century Tyre Chemical Plant</RSecTitle>
          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr>
                <RTH rowSpan={2}>Shift</RTH>
                <RTH rowSpan={2}>Time</RTH>
                <RTH rowSpan={2}>Blender</RTH>
                <RTH colSpan={7}>Tk. No.</RTH>
                <RTH rowSpan={2}>Spg. Tank</RTH>
                <RTH rowSpan={2}>TOTAL</RTH>
                <RTH rowSpan={2}>Average</RTH>
              </tr>
              <tr>{TK_NOS.map((n) => <RTH key={n}>{n}</RTH>)}</tr>
            </thead>
            <tbody>
              {SHIFT_LABELS.map((s, r) => (
                <tr key={s}>
                  <RTD shade style={{ fontWeight: "bold" }}>{s}</RTD>
                  {Array.from({ length: 11 }, (_, c) => (
                    <RTD key={c}>{td.vv?.[r]?.[c] || ""}</RTD>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <RSecTitle style={{ marginTop: 8 }}>Viscosity at 20°C — Shredder Log</RSecTitle>
          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr>
                <RTH rowSpan={2}>Time</RTH>
                <RTH rowSpan={2}>Batch No.</RTH>
                <RTH rowSpan={2}>Dissolver No.</RTH>
                <RTH colSpan={5} style={{ borderRight: "2px solid #92400e" }}>Shredder No.</RTH>
                <RTH rowSpan={2}>Time</RTH>
                <RTH rowSpan={2}>Batch No.</RTH>
                <RTH rowSpan={2}>Dissolver No.</RTH>
                <RTH colSpan={5}>Shredder No.</RTH>
              </tr>
              <tr>
                {["1","2","3","4","5"].map((n) => (
                  <RTH key={"L"+n} style={n === "5" ? { borderRight: "2px solid #92400e" } : {}}>{n}</RTH>
                ))}
                {["1","2","3","4","5"].map((n) => <RTH key={"R"+n}>{n}</RTH>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: SHREDDER_ROWS }, (_, r) => (
                <tr key={r}>
                  {Array.from({ length: 13 }, (_, c) => (
                    <RTD key={c} style={c === 7 ? { borderRight: "2px solid #92400e" } : {}}>{td.sh?.[r]?.[c] || ""}</RTD>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ flex: "0.9 1 360px", minWidth: 0 }}>
          <RSecTitle>RAYON CORD PLANT LAB — Register</RSecTitle>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr>
                <RTH rowSpan={2} style={{ width: 32 }}>Time</RTH>
                <RTH colSpan={2}>KASSLER MIXER</RTH>
                <RTH colSpan={5}>SPINNING VISCOSE</RTH>
              </tr>
              <tr>
                <RTH style={{ fontSize: 9 }}>Viscosity<br/>at 20°C</RTH>
                <RTH style={{ fontSize: 9 }}>Ripening<br/>Index</RTH>
                <RTH style={{ fontSize: 9 }}>Viscosity<br/>at 20°C</RTH>
                <RTH style={{ fontSize: 9 }}>Ripening<br/>Index</RTH>
                <RTH style={{ fontSize: 9 }}>%NaOH</RTH>
                <RTH style={{ fontSize: 9 }}>%Cellulose</RTH>
                <RTH style={{ fontSize: 9 }}>%Total<br/>Sulphur</RTH>
              </tr>
            </thead>
            <tbody>
              {KASSLER_HOURS.map((h, r) => (
                <tr key={h}>
                  <RTD shade style={{ fontWeight: "bold" }}>{h}</RTD>
                  {Array.from({ length: 7 }, (_, c) => (
                    <RTD key={c}>{td.ks?.[r]?.[c] || ""}</RTD>
                  ))}
                </tr>
              ))}
              <tr><RTD colSpan={1} shade style={{ fontWeight: "bold" }}>Average</RTD></tr>
            </tbody>
          </table>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr><RTH>Time</RTH><RTH colSpan={4}>BLENDER VISCOSE</RTH></tr>
              <tr>
                <RTH style={{ fontSize: 9 }}>Time</RTH>
                <RTH style={{ fontSize: 9 }}>Viscosity</RTH>
                <RTH style={{ fontSize: 9 }}>%NaOH</RTH>
                <RTH style={{ fontSize: 9 }}>%Cell</RTH>
                <RTH style={{ fontSize: 9 }}>%TS</RTH>
              </tr>
            </thead>
            <tbody>
              {BLENDER_TIMES.map((t, r) => (
                <tr key={t}>
                  <RTD shade style={{ fontWeight: 600 }}>{t}</RTD>
                  {Array.from({ length: 4 }, (_, c) => (
                    <RTD key={c}>{td.bl?.[r]?.[c] || ""}</RTD>
                  ))}
                </tr>
              ))}
              <tr><RTD colSpan={5} shade style={{ fontWeight: "bold" }}>Average</RTD></tr>
            </tbody>
          </table>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr><RTH colSpan={3} style={{ textAlign: "left", paddingLeft: 6 }}>Dissolver Viscosity Average</RTH></tr>
              <tr><RTH style={{ width: 56 }}>Shift</RTH><RTH>Pulp</RTH><RTH>Trial</RTH></tr>
            </thead>
            <tbody>
              {["A Shift","B Shift","C Shift"].map((s, r) => (
                <tr key={s}>
                  <RTD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: 600 }}>{s}</RTD>
                  <RTD>{td.da?.[r]?.[0] || ""}</RTD>
                  <RTD>{td.da?.[r]?.[1] || ""}</RTD>
                </tr>
              ))}
              <tr>
                <RTD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: "bold" }}>Days Avg</RTD>
                <RTD>{td.da?.[3]?.[0] || ""}</RTD>
                <RTD></RTD>
              </tr>
            </tbody>
          </table>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr><RTH colSpan={3} style={{ textAlign: "left", paddingLeft: 6 }}>CLOGGING FACTOR</RTH></tr>
              <tr><RTH style={{ width: 56 }}></RTH><RTH>Pulp</RTH><RTH>Trial</RTH></tr>
            </thead>
            <tbody>
              {["MAXIMUM","MINIMUM","AVERAGE"].map((s, r) => (
                <tr key={s}>
                  <RTD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: 600, fontSize: 9 }}>{s}</RTD>
                  <RTD>{td.cf?.[r]?.[0] || ""}</RTD>
                  <RTD>{td.cf?.[r]?.[1] || ""}</RTD>
                </tr>
              ))}
            </tbody>
          </table>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr><RTH colSpan={4} style={{ textAlign: "left", paddingLeft: 6 }}>Xanthate Ratio</RTH></tr>
              <tr><RTH>Time</RTH><RTH>RI</RTH><RTH>XR</RTH><RTH>Mill Moles</RTH></tr>
            </thead>
            <tbody>
              {Array.from({ length: 3 }, (_, r) => (
                <tr key={r}>
                  {Array.from({ length: 4 }, (_, c) => (
                    <RTD key={c}>{td.xr?.[r]?.[c] || ""}</RTD>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
            <thead>
              <tr><RTH colSpan={2} style={{ textAlign: "left", paddingLeft: 6 }}>CHEMIST / KW OF VISCOSE</RTH></tr>
            </thead>
            <tbody>
              {["A Shift","G Shift","B Shift","C Shift"].map((s, r) => (
                <tr key={s}>
                  <RTD shade style={{ textAlign: "left", paddingLeft: 4, fontWeight: 600 }}>{s}</RTD>
                  <RTD>{td.ckw?.[r] || ""}</RTD>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Build a CSV (Excel-compatible) export for a single report
function exportReportToExcel(report) {
  const fd = report.formData || {};
  const td = report.tableData || {};
  let csv = "Viscos Register — Report Export\n";
  csv += `Date,${fd.date || ""}\n`;
  csv += `Working Limit,${fd.workingLimit || ""}\n`;
  csv += `Blockade No.,${fd.blockadeNo || ""}\n`;
  csv += `From,${fd.from || ""}\n`;
  csv += `To,${fd.to || ""}\n`;
  csv += `Due to,${fd.dueTo || ""}\n`;
  csv += `Viscosity,${fd.viscosity || ""}\n`;
  csv += `Status,${report.status || ""}\n\n`;

  csv += "--- VISCOSE VOLUME ---\n";
  csv += "Shift,Time,Blender," + TK_NOS.join(",") + ",Spg. Tank,TOTAL,Average\n";
  SHIFT_LABELS.forEach((s, r) => {
    const cols = Array.from({ length: 11 }, (_, c) => td.vv?.[r]?.[c] || "").join(",");
    csv += `${s},,${cols}\n`;
  });

  csv += "\n--- KASSLER MIXER / SPINNING VISCOSE ---\n";
  csv += "Time,Kassler Visc.,Kassler RI,Spin Visc.,Spin RI,%NaOH,%Cellulose,%Total Sulphur\n";
  KASSLER_HOURS.forEach((h, r) => {
    const cols = Array.from({ length: 7 }, (_, c) => td.ks?.[r]?.[c] || "").join(",");
    csv += `${h},${cols}\n`;
  });

  csv += "\n--- BLENDER VISCOSE ---\n";
  csv += "Time,Viscosity,%NaOH,%Cell,%TS\n";
  BLENDER_TIMES.forEach((t, r) => {
    const cols = Array.from({ length: 4 }, (_, c) => td.bl?.[r]?.[c] || "").join(",");
    csv += `${t},${cols}\n`;
  });

  csv += "\n--- DISSOLVER VISCOSITY AVERAGE ---\n";
  csv += "Shift,Pulp,Trial\n";
  ["A Shift","B Shift","C Shift"].forEach((s, r) => {
    csv += `${s},${td.da?.[r]?.[0] || ""},${td.da?.[r]?.[1] || ""}\n`;
  });

  csv += "\n--- CLOGGING FACTOR ---\n";
  csv += ",Pulp,Trial\n";
  ["MAXIMUM","MINIMUM","AVERAGE"].forEach((s, r) => {
    csv += `${s},${td.cf?.[r]?.[0] || ""},${td.cf?.[r]?.[1] || ""}\n`;
  });

  csv += "\n--- XANTHATE RATIO ---\n";
  csv += "Time,RI,XR,Mill Moles\n";
  Array.from({ length: 3 }, (_, r) => {
    csv += `${td.xr?.[r]?.[0] || ""},${td.xr?.[r]?.[1] || ""},${td.xr?.[r]?.[2] || ""},${td.xr?.[r]?.[3] || ""}\n`;
  });

  csv += "\n--- CHEMIST / KW OF VISCOSE ---\n";
  csv += "Shift,Value\n";
  ["A Shift","G Shift","B Shift","C Shift"].forEach((s, r) => {
    csv += `${s},${td.ckw?.[r] || ""}\n`;
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const dateTag = fd.date || new Date().toISOString().slice(0, 10);
  a.download = `viscos_register_report_${dateTag}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ReportModal({ report, onClose }) {
  if (!report) return null;

  const handlePrint = () => {
    document.body.classList.add("report-printing");
    const after = () => {
      document.body.classList.remove("report-printing");
      window.removeEventListener("afterprint", after);
    };
    window.addEventListener("afterprint", after);
    setTimeout(() => window.print(), 50);
  };

  return (
    <div className="report-modal-overlay" onClick={onClose}>
      <div className="report-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="report-modal-titlebar">
          <h2>Viscos Register Report</h2>
          <button className="report-modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="report-modal-scroll">
          <ReportContent report={report} />
        </div>
        <div className="report-modal-actions">
          <button className="report-modal-btn-excel" onClick={() => exportReportToExcel(report)}>📥 Export Excel</button>
          <button className="report-modal-btn-print" onClick={handlePrint}>🖨️ Print PDF</button>
          <button className="report-modal-btn-cancel" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────
// DASHBOARD WINDOW
// ─────────────────────────────────────────────

function openDashboardWindow(reports) {
  const win = window.open("", "_blank", "width=1000,height=720,scrollbars=yes");
  if (!win) { alert("Please allow pop-ups to view the dashboard."); return; }

  // Gather Kassler Viscosity data from all submitted reports
  const chartData = reports.map(r => {
    const td = r.tableData || {};
    const viscValues = KASSLER_HOURS.map((h, i) => parseFloat(td.ks?.[i]?.[0]) || null).filter(v => v !== null);
    const avg = viscValues.length ? (viscValues.reduce((a,b)=>a+b,0)/viscValues.length).toFixed(2) : null;
    return { date: r.date || r.saved_at, avg, status: r.status };
  });

  const hasData = chartData.some(d => d.avg !== null);
  const maxVal = hasData ? Math.max(...chartData.filter(d=>d.avg).map(d=>parseFloat(d.avg))) : 100;
  const chartH = 260;
  const chartW = 700;
  const barW = Math.min(60, Math.floor(chartW / Math.max(chartData.length, 1)) - 10);

  const bars = chartData.map((d, i) => {
    if (!d.avg) return "";
    const pct = parseFloat(d.avg) / (maxVal * 1.1);
    const barH = Math.round(pct * (chartH - 40));
    const x = 60 + i * (barW + 10);
    const y = chartH - 30 - barH;
    const color = d.status === "Submitted" ? "#27ae60" : "#e06820";
    return `<rect x="${x}" y="${y}" width="${barW}" height="${barH}" fill="${color}" rx="3"/>
            <text x="${x + barW/2}" y="${y - 4}" text-anchor="middle" font-size="9" fill="#333">${d.avg}</text>
            <text x="${x + barW/2}" y="${chartH - 12}" text-anchor="middle" font-size="8" fill="#555" transform="rotate(-30,${x+barW/2},${chartH-12})">${(d.date||"").substring(0,10)}</text>`;
  }).join("");

  // Blender viscosity trend
  const blenderChartData = reports.map(r => {
    const td = r.tableData || {};
    const vals = BLENDER_TIMES.map((t, i) => parseFloat(td.bl?.[i]?.[1]) || null).filter(v => v !== null);
    const avg = vals.length ? (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2) : null;
    return { date: r.date || r.saved_at, avg };
  });

  const maxBl = blenderChartData.some(d=>d.avg) ? Math.max(...blenderChartData.filter(d=>d.avg).map(d=>parseFloat(d.avg))) : 100;
  const linePoints = blenderChartData.map((d, i) => {
    if (!d.avg) return null;
    const x = 60 + i * (chartW / Math.max(blenderChartData.length, 1));
    const y = chartH - 30 - Math.round((parseFloat(d.avg) / (maxBl * 1.1)) * (chartH - 40));
    return `${x},${y}`;
  }).filter(Boolean).join(" ");

  const lineDots = blenderChartData.map((d, i) => {
    if (!d.avg) return "";
    const x = 60 + i * (chartW / Math.max(blenderChartData.length, 1));
    const y = chartH - 30 - Math.round((parseFloat(d.avg) / (maxBl * 1.1)) * (chartH - 40));
    return `<circle cx="${x}" cy="${y}" r="4" fill="#610c0c"/>
            <text x="${x}" y="${y-7}" text-anchor="middle" font-size="9" fill="#333">${d.avg}</text>`;
  }).join("");

  const totalReports = reports.length;
  const submittedCount = reports.filter(r => r.status === "Submitted").length;
  const draftCount = reports.filter(r => r.status === "Draft").length;

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Viscos Register — Dashboard</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; background: #f1f5f9; color: #222; }
    .page { max-width: 980px; margin: 20px auto; }
    /* Header */
    .hdr { background: linear-gradient(135deg, #c0340a, #e06820, #f0921e);
           color: #fff; padding: 14px 24px; border-radius: 8px 8px 0 0;
           display: flex; align-items: center; justify-content: space-between; }
    .hdr h1 { font-size: 18px; font-weight: 900; }
    .hdr p { font-size: 11px; opacity: 0.9; margin-top: 2px; }
    .hdr .logo { width: 46px; height: 46px; background: #fff; border-radius: 6px; margin-right: 12px; }
    .hdr-left { display: flex; align-items: center; }
    .hdr-tag { font-size: 13px; font-weight: 700; opacity: 0.9; }
    /* Body */
    .body { background: #fff; border-radius: 0 0 8px 8px; padding: 20px 24px; }
    /* Stat cards */
    .stats { display: flex; gap: 14px; margin-bottom: 20px; }
    .stat-card { flex: 1; background: #fafafa; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; }
    .stat-card .num { font-size: 28px; font-weight: 900; color: #610c0c; }
    .stat-card .lbl { font-size: 11px; color: #666; margin-top: 2px; }
    .stat-card.green .num { color: #065f46; }
    .stat-card.orange .num { color: #b45309; }
    /* Charts */
    .chart-section { margin-bottom: 22px; }
    .chart-title { font-size: 13px; font-weight: 700; color: #610c0c; margin-bottom: 8px;
                   padding-bottom: 4px; border-bottom: 2px solid #f0f0f0; }
    .chart-box { background: #fafafa; border: 1px solid #e2e8f0; border-radius: 6px;
                 padding: 12px; overflow-x: auto; }
    svg text { font-family: Arial, sans-serif; }
    .legend { display: flex; gap: 16px; margin-top: 8px; font-size: 11px; }
    .legend-dot { display: inline-block; width: 12px; height: 12px; border-radius: 2px; margin-right: 4px; vertical-align: middle; }
    /* Table */
    .reports-table { width: 100%; border-collapse: collapse; font-size: 11px; }
    .reports-table th { background: #610c0c; color: #fff; padding: 6px 10px; text-align: left; }
    .reports-table td { border-bottom: 1px solid #e5e7eb; padding: 6px 10px; }
    .reports-table tr:nth-child(even) td { background: #fff7ed; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-weight: bold; font-size: 10px; }
    .badge-s { background: #d1fae5; color: #065f46; }
    .badge-d { background: #fde68a; color: #7c2d12; }
    .no-data { color: #999; font-style: italic; padding: 20px; text-align: center; font-size: 12px; }
    .print-bar { text-align: right; margin-bottom: 14px; }
    .btn { padding: 7px 16px; border-radius: 5px; border: none; cursor: pointer; font-size: 12px; font-weight: 600; }
    .btn-print { background: #7b1e1e; color: #fff; margin-left: 8px; }
    .btn-close { background: #e5e7eb; color: #333; }
    @media print { .print-bar { display:none; } }
  </style>
</head>
<body>
<div class="page">
  <div class="hdr">
    <div class="hdr-left">
      <div class="logo" style="display:flex;align-items:center;justify-content:center;"><img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD//gA7Q1JFQVRPUjogZ2QtanBlZyB2MS4wICh1c2luZyBJSkcgSlBFRyB2ODApLCBxdWFsaXR5ID0gODIK/9sAQwAGBAQFBAQGBQUFBgYGBwkOCQkICAkSDQ0KDhUSFhYVEhQUFxohHBcYHxkUFB0nHR8iIyUlJRYcKSwoJCshJCUk/9sAQwEGBgYJCAkRCQkRJBgUGCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQk/8AAEQgDHgUoAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/aAAwDAQACEQMRAD8A+qaKKKACiiigAooooAKKKKACiiigAopKWgAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigApKWigAooooAKSlooAKKKKACkpaKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAEpaKKACiiigBKWiigAooooASloooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigApKWigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKDRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUGgAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACjNFFABRRRQAUZoooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAzRRRQAUUUUAGaKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAozRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRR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MCR09q62iivSwWBpYSLjS2ZFbETqpKb22CiiiuwwCiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAEpaKKACiiigAooooAKKKKACiimySJFG0kjBUUFmY9AB1NADqKo6JrNn4g0q21Swk821uU3xt7eh9weKvUk76ocouLcXugooopiCiikJA6nFAC0U3ev8AeH50b0/vD86AHUU3ev8AeH507igAooooAKKKKACiikJA6kCgBaKbvX+8PzpQynoQaAFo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igAooozQAUUZooAKKKM0AFFFFABRRRmgAooooAKKKM0AFFGaKACiijNABRRmigAooozQAUUZozQAUUUZoAKKM0ZoAKKKKACijNGaACiiigAoozRmgAooooAKKM0UAFFFFABRRmigAooooAKKM0ZoAKKKKACijNGaACiiigAoozRmgAoozRQAUUZozQAUUZooAKKKM0AFFGaKACiijNABRRmigAooozQAUUUUAJS0UUAFFFFACUtFFABRRRQAlLRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRSUtABRRRQAUUlLQAUUlLQAUUlLQAUUUUAFFJS0AFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFHeigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooo70AFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAlLRRQAUUUUAJRS0UAFFFFACUUtFABRRRQAUlLRQAUUUUAFJS0UAFFFFABRRRQAUUUUAFFFFABRRRQAUlLRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFAH/9k=" style="width:52px;height:52px;object-fit:contain;" alt="Aditya Birla Group"/></div>
      <div>
        <h1>GRASIM INDUSTRIES LIMITED</h1>
        <p>Aditya Birla Group · Unit : Century Rayon Shahad · Tyre Cord Plant Chemical Lab</p>
      </div>
    </div>
    <div class="hdr-tag">Quality Control Dashboard</div>
  </div>

  <div class="body">
    <div class="print-bar">
      <button class="btn btn-close" onclick="window.close()">Close</button>
      <button class="btn btn-print" onclick="window.print()">🖨️ Print</button>
    </div>

    <div class="stats">
      <div class="stat-card">
        <div class="num">${totalReports}</div>
        <div class="lbl">Total Reports</div>
      </div>
      <div class="stat-card green">
        <div class="num">${submittedCount}</div>
        <div class="lbl">Submitted</div>
      </div>
      <div class="stat-card orange">
        <div class="num">${draftCount}</div>
        <div class="lbl">Drafts</div>
      </div>
    </div>

    <div class="chart-section">
      <div class="chart-title">📊 Kassler Mixer — Average Viscosity at 20°C (per report)</div>
      <div class="chart-box">
        ${hasData ? `
        <svg width="${chartW}" height="${chartH}" viewBox="0 0 ${chartW} ${chartH}">
          <!-- Y axis -->
          <line x1="55" y1="10" x2="55" y2="${chartH-30}" stroke="#cbd5e1" stroke-width="1"/>
          <line x1="55" y1="${chartH-30}" x2="${chartW}" y2="${chartH-30}" stroke="#cbd5e1" stroke-width="1"/>
          <text x="28" y="${chartH/2}" text-anchor="middle" font-size="10" fill="#555" transform="rotate(-90,28,${chartH/2})">Viscosity</text>
          ${bars}
        </svg>
        <div class="legend">
          <span><span class="legend-dot" style="background:#27ae60"></span>Submitted</span>
          <span><span class="legend-dot" style="background:#e06820"></span>Draft</span>
        </div>` : `<div class="no-data">No viscosity data available yet. Fill in the Kassler Mixer fields and submit reports.</div>`}
      </div>
    </div>

    <div class="chart-section">
      <div class="chart-title">📈 Blender Viscose — Average Viscosity Trend</div>
      <div class="chart-box">
        ${blenderChartData.some(d=>d.avg) ? `
        <svg width="${chartW}" height="${chartH}" viewBox="0 0 ${chartW} ${chartH}">
          <line x1="55" y1="10" x2="55" y2="${chartH-30}" stroke="#cbd5e1" stroke-width="1"/>
          <line x1="55" y1="${chartH-30}" x2="${chartW}" y2="${chartH-30}" stroke="#cbd5e1" stroke-width="1"/>
          <text x="28" y="${chartH/2}" text-anchor="middle" font-size="10" fill="#555" transform="rotate(-90,28,${chartH/2})">Viscosity</text>
          ${linePoints ? `<polyline points="${linePoints}" fill="none" stroke="#610c0c" stroke-width="2"/>` : ""}
          ${lineDots}
        </svg>` : `<div class="no-data">No blender viscosity data available yet.</div>`}
      </div>
    </div>

    <div class="chart-section">
      <div class="chart-title">📋 All Reports</div>
      <table class="reports-table">
        <thead>
          <tr><th>#</th><th>Date</th><th>Saved At</th><th>Status</th><th>Shift</th></tr>
        </thead>
        <tbody>
          ${reports.length === 0
            ? `<tr><td colspan="5" style="text-align:center;color:#999;padding:16px">No reports yet.</td></tr>`
            : reports.map((r, i) => `
              <tr>
                <td>${i+1}</td>
                <td>${r.formData?.date || "—"}</td>
                <td>${r.saved_at}</td>
                <td><span class="badge ${r.status==="Submitted"?"badge-s":"badge-d"}">${r.status}</span></td>
                <td>${["Shift A","Shift B","Shift C"][r.activeShift] || "—"}</td>
              </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>`);
  win.document.close();
}

// ─────────────────────────────────────────────
// EXCEL EXPORT
// ─────────────────────────────────────────────

function exportAllToExcel(reports) {
  if (reports.length === 0) { alert("No reports to export."); return; }

  // Build CSV content for all reports
  let csv = "Viscos Register — All Reports Export\n";
  csv += `Exported at: ${new Date().toLocaleString()}\n\n`;

  reports.forEach((report, idx) => {
    const fd = report.formData || {};
    const td = report.tableData || {};
    csv += `\n===== REPORT ${idx+1} — ${report.formData?.date || report.saved_at} (${report.status}) =====\n\n`;

    csv += "--- FORM DATA ---\n";
    csv += `Date,${fd.date || ""}\n`;
    csv += `Working Limit,${fd.workingLimit || ""}\n`;
    csv += `Blockade No.,${fd.blockadeNo || ""}\n`;
    csv += `From,${fd.from || ""}\n`;
    csv += `To,${fd.to || ""}\n`;
    csv += `Due to,${fd.dueTo || ""}\n`;
    csv += `Viscosity,${fd.viscosity || ""}\n\n`;

    csv += "--- VISCOSE VOLUME ---\n";
    csv += "Shift,Time,Blender," + TK_NOS.join(",") + ",Spg. Tank,TOTAL,Average\n";
    SHIFT_LABELS.forEach((s, r) => {
      const cols = Array.from({ length: 11 }, (_, c) => td.vv?.[r]?.[c] || "").join(",");
      csv += `${s},,${cols}\n`;
    });

    csv += "\n--- KASSLER MIXER / SPINNING VISCOSE ---\n";
    csv += "Time,Kassler Visc.,Kassler RI,Spin Visc.,Spin RI,%NaOH,%Cellulose,%Total Sulphur\n";
    KASSLER_HOURS.forEach((h, r) => {
      const cols = Array.from({ length: 7 }, (_, c) => td.ks?.[r]?.[c] || "").join(",");
      csv += `${h},${cols}\n`;
    });

    csv += "\n--- BLENDER VISCOSE ---\n";
    csv += "Time,Viscosity,%NaOH,%Cell,%TS\n";
    BLENDER_TIMES.forEach((t, r) => {
      const cols = Array.from({ length: 4 }, (_, c) => td.bl?.[r]?.[c] || "").join(",");
      csv += `${t},${cols}\n`;
    });

    csv += "\n--- DISSOLVER VISCOSITY AVERAGE ---\n";
    csv += "Shift,Pulp,Trial\n";
    ["A Shift","B Shift","C Shift"].forEach((s, r) => {
      csv += `${s},${td.da?.[r]?.[0] || ""},${td.da?.[r]?.[1] || ""}\n`;
    });

    csv += "\n--- CLOGGING FACTOR ---\n";
    csv += ",Pulp,Trial\n";
    ["MAXIMUM","MINIMUM","AVERAGE"].forEach((s, r) => {
      csv += `${s},${td.cf?.[r]?.[0] || ""},${td.cf?.[r]?.[1] || ""}\n`;
    });

    csv += "\n--- XANTHATE RATIO ---\n";
    csv += "Time,RI,XR,Mill Moles\n";
    Array.from({ length: 3 }, (_, r) => {
      csv += `${td.xr?.[r]?.[0] || ""},${td.xr?.[r]?.[1] || ""},${td.xr?.[r]?.[2] || ""},${td.xr?.[r]?.[3] || ""}\n`;
    });

    csv += "\n--- CHEMIST / KW OF VISCOSE ---\n";
    csv += "Shift,Value\n";
    ["A Shift","G Shift","B Shift","C Shift"].forEach((s, r) => {
      csv += `${s},${td.ckw?.[r] || ""}\n`;
    });
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `viscos_register_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─────────────────────────────────────────────
// FOOTER + ALL REPORTS TABLE
// ─────────────────────────────────────────────

function Footer({ formData, tableData, activeShift, isAdmin }) {
  const [reports, setReports] = useState([]);
  const [message, setMessage] = useState("");
  const [viewingReport, setViewingReport] = useState(null);
  const [loading, setLoading] = useState(false);

  function loadReports() {
    fetch(API_BASE)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setReports(Array.isArray(d) ? d : []))
      .catch(() => showMsg("Could not reach the server.", true));
  }

  useEffect(() => { loadReports(); }, []);

  function showMsg(msg, isError) {
    setMessage({ text: msg, error: isError });
    setTimeout(() => setMessage(""), 3500);
  }

  function saveSnapshot(status) {
    setLoading(true);
    const date = formData.date || new Date().toISOString().slice(0, 10);
    const saved_at = new Date().toLocaleString();
    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({
        date,
        status,
        data: {
          saved_at,
          activeShift,
          formData: { ...formData },
          tableData: JSON.parse(JSON.stringify(tableData)),
        },
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { showMsg(`⚠️ ${d.error}`, true); return; }
        showMsg(status === "Submitted" ? "✅ Report submitted successfully." : "✅ Draft saved successfully.");
        loadReports();
      })
      .catch(() => showMsg("⚠️ Could not reach the server.", true))
      .finally(() => setLoading(false));
  }

  function handleSaveDraft() { saveSnapshot("Draft"); }
  function handleSubmit()   { saveSnapshot("Submitted"); }

  function handleGenerateReport() {
    const latest = reports[0];
    if (!latest) { showMsg("⚠️ Save a draft first to generate a report.", true); return; }
    setViewingReport(latest);
  }

  function handleDeleteReport(id) {
    if (!window.confirm("Delete this report?")) return;
    fetch(`${API_BASE}/${id}`, { method: "DELETE", headers: getAuthHeaders() })
      .then((r) => r.json().then((data) => ({ ok: r.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) { showMsg(`⚠️ ${data.error || "Could not delete."}`, true); return; }
        setReports((prev) => prev.filter((r) => r.id !== id));
        if (viewingReport?.id === id) setViewingReport(null);
      })
      .catch(() => showMsg("⚠️ Could not reach the server.", true));
  }

  return (
    <>
      {/* Action buttons — matches screenshot layout */}
      <div className="app-footer">
        {isAdmin && <button className="draft-btn" onClick={handleSaveDraft} disabled={loading}>Save Draft</button>}
        <button className="report-btn" onClick={handleGenerateReport}>Generate Report</button>
        <button className="dashboard-btn" onClick={() => openDashboardWindow(reports)}>
          <span style={{ marginRight: 4 }}>📊</span>Dashboard
        </button>
        {isAdmin && <button className="submit-btn" onClick={handleSubmit} disabled={loading}>Submit</button>}
        {!isAdmin && <span className="footer-message">View-only mode — saving and deleting are disabled.</span>}
        {message && (
          <span className={`footer-message${message.error ? " footer-message-error" : ""}`}>
            {message.text}
          </span>
        )}
      </div>

      {/* All Reports section — matches screenshot */}
      <div className="all-drafts-section">
        <div className="all-drafts-header">
          <span className="all-drafts-title">All Reports</span>
          <button className="excel-export-btn" onClick={() => exportAllToExcel(reports)}>
            📥 Export All to Excel
          </button>
        </div>
        <table className="drafts-table">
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
                <td colSpan={4} className="drafts-empty">
                  No reports saved yet. Fill the register and click Save Draft or Submit.
                </td>
              </tr>
            ) : (
              reports.map((report) => (
                <tr key={report.id}>
                  <td>{report.formData?.date
                    ? new Date(report.formData.date).toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" })
                    : report.saved_at}</td>
                  <td>
                    <span className={`draft-badge ${report.status === "Submitted" ? "draft-badge-submitted" : "draft-badge-draft"}`}>
                      {report.status}
                    </span>
                  </td>
                  <td>{report.saved_at}</td>
                  <td>
                    <button className="act-view" onClick={() => setViewingReport(report)}>View</button>
                    {isAdmin && <button className="act-delete" onClick={() => handleDeleteReport(report.id)}>Delete</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewingReport && (
        <ReportModal report={viewingReport} onClose={() => setViewingReport(null)} />
      )}
    </>
  );
}

// ─────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────

export default function ViscosRegister() {
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";
  const [activeShift, setActiveShift] = useState(0);
  const [formData, setFormData] = useState({
    date: "", workingLimit: "", blockadeNo: "",
    from: "", to: "", dueTo: "", viscosity: "",
  });
  const [tableData, setTableData] = useState({});

  return (
    <div className="app-wrapper">
      <div className="page-container">
        <Header />
        <TopForm formData={formData} setFormData={setFormData} />
        <div className="main-body">
          <LeftPanel tableData={tableData} setTableData={setTableData} />
          <RightPanel tableData={tableData} setTableData={setTableData} />
        </div>
        <Footer formData={formData} tableData={tableData} activeShift={activeShift} isAdmin={isAdmin} />
      </div>
    </div>
  );
}