import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./CausticRegisterTC.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/caustic-register-tc";

const NUM_LYE_ROWS = 22;

// ── Main combined table — Steep Lye | Dissolver Lye ──
const emptyLyeRow = () => ({
  steep_time: "",
  steep_bno: "",
  steep_sample: "",
  steep_naoh: "",
  steep_na2co3: "",
  diss_time: "",
  diss_bno: "",
  diss_sample: "",
  diss_naoh: "",
  diss_na2co3: "",
});

// ── Right footer table — Steeplye / Settler No. / 1-10 ──
// (the printed register re-labels its "Sample" column 10 rows down with
// matched lab terms, then folds into the Chemist-shift block)
const RIGHT_LABELS = [
  { label: "Steeplye", label2: "C. T." },
  { label: "Settler No.", label2: "C. T." },
  { label: "1", label2: "S. T. No." },
  { label: "2", label2: "S. T. No." },
  { label: "3", label2: "R. O." },
  { label: "4", label2: "R. O." },
  { label: "5", label2: "Reject" },
  { label: "6", label2: "Strong" },
  { label: "7", label2: "Fe in S.L." },
  { label: "8", label2: "Cl in S.L." },
  { label: "9", label2: "" },
  { label: "10", label2: "", chemistHeader: true },
];

const emptyRightRow = () => ({ naoh: "", gpl: "", heml: "" });

// ── Chemist shift rows — C.T.1/2, Mix-1/2, R.O.-1/2 paired under 'A'/'B'/'C' Shift ──
const CHEMIST_LABELS = [
  { label: "C. T. 1", shift: "A", spanStart: true },
  { label: "C. T. 2", shift: "A" },
  { label: "Mix -1", shift: "B", spanStart: true },
  { label: "Mix -2", shift: "B" },
  { label: "R. O. -1", shift: "C", spanStart: true },
  { label: "R. O. -2", shift: "C" },
];

const emptyChemistRow = () => ({ naoh: "", gpl: "" });
const emptyShiftNames = () => ({ A: "", B: "", C: "" });

// ── Left footer table — Strong Lye / Reject-Lye / Sludge / D Mxg. / D St. ──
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

const emptyLeftRow = () => ({ time: "", naoh: "", na2co3: "", gpl: "" });

// ── Field lists used to count "filled" entries per section in the report modal ──
const LYE_FIELDS = [
  "steep_time", "steep_bno", "steep_sample", "steep_naoh", "steep_na2co3",
  "diss_time", "diss_bno", "diss_sample", "diss_naoh", "diss_na2co3",
];
const LEFT_FIELDS = ["time", "naoh", "na2co3", "gpl"];
const RIGHT_FIELDS = ["naoh", "gpl", "heml"];
const CHEMIST_FIELDS = ["naoh", "gpl"];

// "2026-06-24" -> "24 June 2026"
function formatDateDisplay(isoDate) {
  if (!isoDate) return "";
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// Blank cell -> em-dash, for the read-only report view
function dash(value) {
  return value && String(value).trim() !== "" ? value : "—";
}

// A row "counts" if any of its tracked fields has a value
function countFilled(rows, fields) {
  return rows.filter((r) => fields.some((f) => r[f] && String(r[f]).trim() !== "")).length;
}

// login.jsx stores { username, name, role } in sessionStorage on sign-in.
// The backend's @require_admin decorator checks an X-User-Role header on
// every save/submit/delete request — without this, those calls get a 403
// even when you really are logged in as admin.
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

export default function CausticRegisterTC() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });

  const [lyeRows, setLyeRows] = useState(() =>
    Array.from({ length: NUM_LYE_ROWS }, emptyLyeRow)
  );
  const [rightRows, setRightRows] = useState(() => RIGHT_LABELS.map(emptyRightRow));
  const [chemistRows, setChemistRows] = useState(() => CHEMIST_LABELS.map(emptyChemistRow));
  const [shiftNames, setShiftNames] = useState(emptyShiftNames);
  const [leftRows, setLeftRows] = useState(() => LEFT_LABELS.map(emptyLeftRow));

  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [reports, setReports] = useState([]);

  // Data for the "View" modal — a snapshot of a past report, separate
  // from the live form above, so opening it never disturbs unsaved work.
  const [viewReport, setViewReport] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Load all reports on mount, and again after every successful save —
  // otherwise a newly-saved report wouldn't show up here until reload.
  function loadReports() {
    fetch(API_BASE)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setReports(Array.isArray(data) ? data : []))
      .catch(() => {});
  }

  useEffect(() => {
    loadReports();
  }, []);

  // Whenever the date changes, try to load any existing saved data for it.
  useEffect(() => {
    if (!date) return;

    setLoading(true);
    setMessage("");

    fetch(`${API_BASE}/${date}`)
      .then((res) => {
        if (res.status === 404) {
          // No saved register for this date yet — start fresh
          setLyeRows(Array.from({ length: NUM_LYE_ROWS }, emptyLyeRow));
          setRightRows(RIGHT_LABELS.map(emptyRightRow));
          setChemistRows(CHEMIST_LABELS.map(emptyChemistRow));
          setShiftNames(emptyShiftNames());
          setLeftRows(LEFT_LABELS.map(emptyLeftRow));
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((payload) => {
        if (payload) {
          const data = payload.data || {};
          setLyeRows(
            data.lyeRows && data.lyeRows.length === NUM_LYE_ROWS
              ? data.lyeRows
              : Array.from({ length: NUM_LYE_ROWS }, emptyLyeRow)
          );
          setRightRows(
            data.rightRows && data.rightRows.length === RIGHT_LABELS.length
              ? data.rightRows
              : RIGHT_LABELS.map(emptyRightRow)
          );
          setChemistRows(
            data.chemistRows && data.chemistRows.length === CHEMIST_LABELS.length
              ? data.chemistRows
              : CHEMIST_LABELS.map(emptyChemistRow)
          );
          setShiftNames(data.shiftNames || emptyShiftNames());
          setLeftRows(
            data.leftRows && data.leftRows.length === LEFT_LABELS.length
              ? data.leftRows
              : LEFT_LABELS.map(emptyLeftRow)
          );
          setStatus(payload.status);
        }
      })
      .catch(() => {
        setMessage("Could not reach the server. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }, [date]);

  function updateLyeCell(rowIndex, field, value) {
    setLyeRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
  }

  function updateRightCell(rowIndex, field, value) {
    setRightRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
  }

  function updateChemistCell(rowIndex, field, value) {
    setChemistRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
  }

  function updateShiftName(shift, value) {
    setShiftNames((prev) => ({ ...prev, [shift]: value }));
  }

  function updateLeftCell(rowIndex, field, value) {
    setLeftRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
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
        data: { lyeRows, rightRows, chemistRows, shiftNames, leftRows },
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setMessage(`Error: ${data.error}`);
        } else {
          setStatus(newStatus);
          setMessage(
            newStatus === "submitted" ? "Submitted successfully." : "Draft saved."
          );
          loadReports();
        }
      })
      .catch(() => {
        setMessage("Could not reach the server. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }

  // Bundles the live form's current values into the same shape a saved
  // report has, so exportExcel/exportPDF can work off either one.
  function currentReportSnapshot() {
    return { date, status, lyeRows, leftRows, rightRows, chemistRows, shiftNames };
  }

  function exportExcel(report = currentReportSnapshot()) {
    const {
      date: rDate,
      status: rStatus,
      lyeRows: rLyeRows,
      leftRows: rLeftRows,
      rightRows: rRightRows,
      chemistRows: rChemistRows,
      shiftNames: rShiftNames,
    } = report;

    let csv = "CENTURY RAYON - CAUSTIC REGISTER (F - 32 - 26 (02))\n";
    csv += `Date,${rDate},Status,${rStatus}\n\n`;

    csv += "STEEP LYE PREPARATION,,,,,DISSOLVER LYE PREPARATION\n";
    csv += "Time,B.No.,Sample,%NaOH,%Na2CO3,Time,B.No.,Sample,%NaOH,%Na2CO3\n";
    rLyeRows.forEach((r) => {
      csv += `${r.steep_time},${r.steep_bno},${r.steep_sample},${r.steep_naoh},${r.steep_na2co3},${r.diss_time},${r.diss_bno},${r.diss_sample},${r.diss_naoh},${r.diss_na2co3}\n`;
    });

    csv += "\nSTRONG LYE / REJECT LYE / SLUDGE\n";
    csv += "Sample,Time,%NaOH,%Na2CO3,GPL\n";
    rLeftRows.forEach((r, i) => {
      csv += `${LEFT_LABELS[i]},${r.time},${r.naoh},${r.na2co3},${r.gpl}\n`;
    });

    csv += "\nSAMPLE ANALYSIS\n";
    csv += "Sample,%NaOH,GPL,Sample,%Heml\n";
    RIGHT_LABELS.forEach((lab, i) => {
      const r = rRightRows[i];
      if (lab.chemistHeader) {
        csv += `${lab.label},${r.naoh},${r.gpl},Chemist,\n`;
      } else {
        csv += `${lab.label},${r.naoh},${r.gpl},${lab.label2},${r.heml}\n`;
      }
    });

    csv += "\nCHEMIST SHIFTS\n";
    csv += "Sample,%NaOH,GPL,Shift,Chemist\n";
    CHEMIST_LABELS.forEach((lab, i) => {
      const r = rChemistRows[i];
      csv += `${lab.label},${r.naoh},${r.gpl},${lab.spanStart ? `'${lab.shift}' Shift` : ""},${lab.spanStart ? rShiftNames[lab.shift] : ""}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `CausticRegister_${rDate}.csv`;
    a.click();
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL CAUSTIC REPORTS\nDate,Status,Last Updated\n";
    reports.forEach((r) => {
      csv += `${r.date},${r.status},${r.updated_at || ""}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CausticRegister_AllReports.csv";
    a.click();
  }

  function exportPDF(report = currentReportSnapshot()) {
    const {
      date: rDate,
      status: rStatus,
      lyeRows: rLyeRows,
      leftRows: rLeftRows,
      rightRows: rRightRows,
      chemistRows: rChemistRows,
      shiftNames: rShiftNames,
    } = report;

    const w = window.open("", "_blank");
    w.document.write(`
      <html><head><title>Caustic Register - ${rDate}</title>
      <style>
        body { font-family: Arial, sans-serif; font-size: 11px; padding: 20px; }
        h1 { font-size: 15px; color: #7b1e1e; margin-bottom: 2px; }
        h2 { font-size: 12px; color: #444; margin: 10px 0 4px; }
        p  { font-size: 11px; color: #555; margin: 2px 0; }
        table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
        th { background: #7b1e1e; color: white; padding: 5px 8px; border: 1px solid #ccc; text-align: center; }
        td { border: 1px solid #ccc; padding: 4px 8px; text-align: center; }
      </style></head><body>
      <h1>CENTURY RAYON — CAUSTIC REGISTER (F‑32‑26 (02))</h1>
      <p>Tyre Cord &amp; CSY Plant – CSP Chemical Laboratory</p>
      <p><strong>Date:</strong> ${rDate} &nbsp;&nbsp; <strong>Status:</strong> ${rStatus}</p>

      <h2>Steep Lye &amp; Dissolver Lye Preparation</h2>
      <table>
        <thead>
          <tr><th colspan="5">Steep Lye Preparation</th><th colspan="5">Dissolver Lye Preparation</th></tr>
          <tr><th>Time</th><th>B.No.</th><th>Sample</th><th>%NaOH</th><th>%Na₂CO₃</th><th>Time</th><th>B.No.</th><th>Sample</th><th>%NaOH</th><th>%Na₂CO₃</th></tr>
        </thead>
        <tbody>
          ${rLyeRows
            .map(
              (r) =>
                `<tr><td>${r.steep_time}</td><td>${r.steep_bno}</td><td>${r.steep_sample}</td><td>${r.steep_naoh}</td><td>${r.steep_na2co3}</td><td>${r.diss_time}</td><td>${r.diss_bno}</td><td>${r.diss_sample}</td><td>${r.diss_naoh}</td><td>${r.diss_na2co3}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>

      <h2>Strong Lye / Reject Lye / Sludge</h2>
      <table>
        <thead><tr><th>Sample</th><th>Time</th><th>%NaOH</th><th>%Na₂CO₃</th><th>GPL</th></tr></thead>
        <tbody>
          ${rLeftRows
            .map(
              (r, i) =>
                `<tr><td>${LEFT_LABELS[i]}</td><td>${r.time}</td><td>${r.naoh}</td><td>${r.na2co3}</td><td>${r.gpl}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>

      <h2>Sample Analysis</h2>
      <table>
        <thead><tr><th>Sample</th><th>%NaOH</th><th>GPL</th><th>Sample</th><th>%Heml</th></tr></thead>
        <tbody>
          ${RIGHT_LABELS.map((lab, i) => {
            const r = rRightRows[i];
            return lab.chemistHeader
              ? `<tr><td>${lab.label}</td><td>${r.naoh}</td><td>${r.gpl}</td><td colspan="2"><strong>Chemist</strong></td></tr>`
              : `<tr><td>${lab.label}</td><td>${r.naoh}</td><td>${r.gpl}</td><td>${lab.label2}</td><td>${r.heml}</td></tr>`;
          }).join("")}
          ${CHEMIST_LABELS.map((lab, i) => {
            const r = rChemistRows[i];
            return `<tr><td>${lab.label}</td><td>${r.naoh}</td><td>${r.gpl}</td>${
              lab.spanStart
                ? `<td rowspan="2">'${lab.shift}' Shift<br/>${rShiftNames[lab.shift] || "—"}</td>`
                : ""
            }</tr>`;
          }).join("")}
        </tbody>
      </table>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  }

  // Loads a saved report's full data for the read-only View modal.
  function openReportView(reportDate) {
    setViewLoading(true);
    setMessage("");

    fetch(`${API_BASE}/${reportDate}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload) {
          const data = payload.data || {};
          setViewReport({
            date: reportDate,
            status: payload.status,
            lyeRows: data.lyeRows || Array.from({ length: NUM_LYE_ROWS }, emptyLyeRow),
            leftRows: data.leftRows || LEFT_LABELS.map(emptyLeftRow),
            rightRows: data.rightRows || RIGHT_LABELS.map(emptyRightRow),
            chemistRows: data.chemistRows || CHEMIST_LABELS.map(emptyChemistRow),
            shiftNames: data.shiftNames || emptyShiftNames(),
          });
        } else {
          setMessage("Could not find that report.");
        }
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setViewLoading(false));
  }

  function closeReportView() {
    setViewReport(null);
  }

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
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"));
  }

  return (
    <div className="register-page">

      {/* ── Header ── */}
      <div className="header">
        <div className="header-user-row">
          <span className="header-user-label">
            {currentUser?.name || "Lab Admin"}
          </span>
          <span className="header-role-badge">
            {(currentUser?.role || "admin").toUpperCase()}
          </span>
          <button
            className="header-logout-btn"
            onClick={() => {
              sessionStorage.removeItem("user");
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>

        <div className="header-brand">
          <img
            src={logo}
            alt="Aditya Birla Logo"
            className="company-logo"
          />
          <div className="company-details">
            <h1>CENTURY RAYON</h1>
            <p>TYRE CORD &amp; CSY PLANT - CSP</p>
            <p>CHEMICAL LABORATORY</p>
            <h2>Caustic Register</h2>
          </div>
        </div>
      </div>

      {/* ── Meta Row ── */}
      <div className="meta-row">
        <label>Date :</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        {status === "submitted" && (
          <span style={{ marginLeft: 12, color: "#27ae60", fontWeight: 600 }}>
            Submitted
          </span>
        )}
        {loading && <span style={{ marginLeft: 12 }}>Loading…</span>}
      </div>

      {message && (
        <p style={{ marginTop: 8, fontWeight: 600, color: "#7b1e1e" }}>
          {message}
        </p>
      )}

      {/* ══════════════════════════════════════════
          Main Table – Steep Lye | Dissolver Lye
      ══════════════════════════════════════════ */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th colSpan="5">Steep Lye Preparation</th>
              <th className="group-divider" colSpan="5">
                Dissolver Lye Preparation
              </th>
            </tr>
            <tr>
              <th>Time</th>
              <th>B. No.</th>
              <th>Sample</th>
              <th>% NaOH</th>
              <th>% Na₂CO₃</th>

              <th className="group-divider">Time</th>
              <th>B. No.</th>
              <th>Sample</th>
              <th>% NaOH</th>
              <th>%Na₂CO₃</th>
            </tr>
          </thead>
          <tbody>
            {lyeRows.map((row, i) => (
              <tr key={i}>
                <td>
                  <input
                    type="time"
                    value={row.steep_time}
                    onChange={(e) => updateLyeCell(i, "steep_time", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.steep_bno}
                    onChange={(e) => updateLyeCell(i, "steep_bno", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.steep_sample}
                    onChange={(e) => updateLyeCell(i, "steep_sample", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.steep_naoh}
                    onChange={(e) => updateLyeCell(i, "steep_naoh", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.steep_na2co3}
                    onChange={(e) => updateLyeCell(i, "steep_na2co3", e.target.value)}
                  />
                </td>

                <td className="group-divider">
                  <input
                    type="time"
                    value={row.diss_time}
                    onChange={(e) => updateLyeCell(i, "diss_time", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.diss_bno}
                    onChange={(e) => updateLyeCell(i, "diss_bno", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.diss_sample}
                    onChange={(e) => updateLyeCell(i, "diss_sample", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.diss_naoh}
                    onChange={(e) => updateLyeCell(i, "diss_naoh", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={row.diss_na2co3}
                    onChange={(e) => updateLyeCell(i, "diss_na2co3", e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ══════════════════════════════════════════
          Footer — Strong Lye table (left) | Sample
          Analysis + Chemist shift table (right)
      ══════════════════════════════════════════ */}
      <p className="section-label">Sample Analysis</p>
      <div className="bottom-row">

        {/* Left: Strong Lye / Reject-Lye / Sludge / D Mxg. / D St. */}
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Sample</th>
                <th>Time</th>
                <th>% NaOH</th>
                <th>% Na₂CO₃</th>
                <th>GPL</th>
              </tr>
            </thead>
            <tbody>
              {LEFT_LABELS.map((label, i) => (
                <tr key={label}>
                  <td>{label}</td>
                  <td>
                    <input
                      type="time"
                      value={leftRows[i].time}
                      onChange={(e) => updateLeftCell(i, "time", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={leftRows[i].naoh}
                      onChange={(e) => updateLeftCell(i, "naoh", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={leftRows[i].na2co3}
                      onChange={(e) => updateLeftCell(i, "na2co3", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={leftRows[i].gpl}
                      onChange={(e) => updateLeftCell(i, "gpl", e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right: Steeplye / Settler No. / 1-10, then Chemist shift rows */}
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Sample</th>
                <th>% NaOH</th>
                <th>GPL</th>
                <th>Sample</th>
                <th>% Heml</th>
              </tr>
            </thead>
            <tbody>
              {RIGHT_LABELS.map((row, i) => (
                <tr key={`right-${i}`}>
                  <td>{row.label}</td>
                  <td>
                    <input
                      type="text"
                      value={rightRows[i].naoh}
                      onChange={(e) => updateRightCell(i, "naoh", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={rightRows[i].gpl}
                      onChange={(e) => updateRightCell(i, "gpl", e.target.value)}
                    />
                  </td>
                  {row.chemistHeader ? (
                    <td colSpan="2" className="inline-subheader">
                      Chemist
                    </td>
                  ) : (
                    <>
                      <td>{row.label2}</td>
                      <td>
                        <input
                          type="text"
                          value={rightRows[i].heml}
                          onChange={(e) => updateRightCell(i, "heml", e.target.value)}
                        />
                      </td>
                    </>
                  )}
                </tr>
              ))}

              {CHEMIST_LABELS.map((row, i) => (
                <tr key={`chemist-${i}`}>
                  <td>{row.label}</td>
                  <td>
                    <input
                      type="text"
                      value={chemistRows[i].naoh}
                      onChange={(e) => updateChemistCell(i, "naoh", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={chemistRows[i].gpl}
                      onChange={(e) => updateChemistCell(i, "gpl", e.target.value)}
                    />
                  </td>
                  {row.spanStart && (
                    <td colSpan="2" rowSpan="2" className="chemist-shift-cell">
                      <div className="shift-label">'{row.shift}' Shift</div>
                      <input
                        type="text"
                        placeholder="Sign."
                        value={shiftNames[row.shift]}
                        onChange={(e) => updateShiftName(row.shift, e.target.value)}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div className="actions">
        {isAdmin && (
          <button
            className="draft-btn"
            onClick={() => saveRegister("draft")}
            disabled={loading}
          >
            Save Draft
          </button>
        )}

        <button className="report-btn" onClick={() => exportPDF()} disabled={loading}>
          Generate Report
        </button>

        <button
          className="dashboard-btn"
          onClick={() => navigate("/caustic-dashboard-tc")}
          disabled={loading}
        >
          📊 Dashboard
        </button>

        {isAdmin && (
          <button
            className="submit-btn"
            onClick={() => saveRegister("submitted")}
            disabled={loading}
          >
            Submit
          </button>
        )}
      </div>

      {/* ── All Reports Table ── */}
      <div className="all-reports-section">
        <div className="all-reports-header">
          <span className="all-reports-title">All Reports</span>
          <button className="excel-btn" onClick={exportAllExcel}>
            Export All to Excel
          </button>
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
                <td colSpan={4} className="reports-empty">
                  No reports yet. Fill and submit the register above.
                </td>
              </tr>
            ) : (
              reports.map((r, i) => (
                <tr key={i}>
                  <td>{r.date}</td>
                  <td>
                    <span className={`report-badge ${r.status === "submitted" ? "badge-submitted" : "badge-draft"}`}>
                      {r.status === "submitted" ? "Submitted" : "Draft"}
                    </span>
                  </td>
                  <td>{r.updated_at || "—"}</td>
                  <td>
                    <button className="act-view" onClick={() => openReportView(r.date)}>View</button>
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

      {/* ── Report View Modal ── */}
      {(viewLoading || viewReport) && (
        <div className="modal-overlay" onClick={closeReportView}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            {viewLoading ? (
              <p style={{ padding: 24 }}>Loading report…</p>
            ) : (
              <>
                <div className="modal-header">
                  <h3>Caustic Register — {viewReport.date}</h3>
                  <button className="modal-close" onClick={closeReportView}>×</button>
                </div>

                <p style={{ margin: "0 0 12px" }}>
                  <span
                    className={`report-badge ${
                      viewReport.status === "submitted" ? "badge-submitted" : "badge-draft"
                    }`}
                  >
                    {viewReport.status === "submitted" ? "Submitted" : "Draft"}
                  </span>
                </p>

                <div className="modal-body">
                  <p className="section-label">Steep Lye / Dissolver Lye Preparation</p>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th colSpan="5">Steep Lye Preparation</th>
                          <th className="group-divider" colSpan="5">Dissolver Lye Preparation</th>
                        </tr>
                        <tr>
                          <th>Time</th><th>B. No.</th><th>Sample</th><th>% NaOH</th><th>% Na₂CO₃</th>
                          <th className="group-divider">Time</th><th>B. No.</th><th>Sample</th><th>% NaOH</th><th>%Na₂CO₃</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewReport.lyeRows.map((r, i) => (
                          <tr key={i}>
                            <td>{r.steep_time}</td><td>{r.steep_bno}</td><td>{r.steep_sample}</td><td>{r.steep_naoh}</td><td>{r.steep_na2co3}</td>
                            <td className="group-divider">{r.diss_time}</td><td>{r.diss_bno}</td><td>{r.diss_sample}</td><td>{r.diss_naoh}</td><td>{r.diss_na2co3}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="section-label">Sample Analysis</p>
                  <div className="bottom-row">
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr><th>Sample</th><th>Time</th><th>% NaOH</th><th>% Na₂CO₃</th><th>GPL</th></tr>
                        </thead>
                        <tbody>
                          {LEFT_LABELS.map((label, i) => {
                            const r = viewReport.leftRows[i];
                            return (
                              <tr key={label}>
                                <td>{label}</td><td>{r.time}</td><td>{r.naoh}</td><td>{r.na2co3}</td><td>{r.gpl}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="table-container">
                      <table>
                        <thead>
                          <tr><th>Sample</th><th>% NaOH</th><th>GPL</th><th>Sample</th><th>% Heml</th></tr>
                        </thead>
                        <tbody>
                          {RIGHT_LABELS.map((row, i) => {
                            const r = viewReport.rightRows[i];
                            return (
                              <tr key={`v-right-${i}`}>
                                <td>{row.label}</td>
                                <td>{r.naoh}</td>
                                <td>{r.gpl}</td>
                                {row.chemistHeader ? (
                                  <td colSpan="2" className="inline-subheader">Chemist</td>
                                ) : (
                                  <>
                                    <td>{row.label2}</td>
                                    <td>{r.heml}</td>
                                  </>
                                )}
                              </tr>
                            );
                          })}
                          {CHEMIST_LABELS.map((row, i) => {
                            const r = viewReport.chemistRows[i];
                            return (
                              <tr key={`v-chemist-${i}`}>
                                <td>{row.label}</td>
                                <td>{r.naoh}</td>
                                <td>{r.gpl}</td>
                                {row.spanStart && (
                                  <td colSpan="2" rowSpan="2" className="chemist-shift-cell">
                                    <div className="shift-label">'{row.shift}' Shift</div>
                                    {viewReport.shiftNames[row.shift] || "—"}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                <div className="modal-actions">
                  <button className="report-btn" onClick={() => exportPDF(viewReport)}>
                    Export PDF
                  </button>
                  <button className="excel-btn" onClick={() => exportExcel(viewReport)}>
                    Export Excel
                  </button>
                  <button className="draft-btn" onClick={closeReportView}>
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}