import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./CSYRegister.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/csy-register";

/* ══════════════════════════════════════════════════════════════════════
   CONSTANTS — mirrors the printed CENTURY RAYON "CSY Chemical / C.S.Y.
   Process" (page 1) + "Rayon Laboratory Register CF-32-01" (page 2)
   two-page ledger spread.
   ══════════════════════════════════════════════════════════════════════ */

// Hourly log — Spinbath Feed to Machines, 07:00 through next-day 06:00
const HOURLY_SLOTS = [
  "07:00", "08:00", "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00", "17:00", "18:00",
  "19:00", "20:00", "21:00", "22:00", "23:00", "00:00",
  "01:00", "02:00", "03:00", "04:00", "05:00", "06:00",
];

// Finish Solution / Soft Water sampling — 4-hourly, half-past
const FINISH_SLOTS = ["07:30", "11:30", "15:30", "19:30", "23:30", "03:30"];

// Spinbath Temperature °C readings — 3x per day
const TEMP_SLOTS = ["09:30", "17:30", "01:30"];

// Viscose Total Volume / Kassler Mixer readings — 3x per day
const TANK_SLOTS = ["08:00", "16:00", "24:00"];

// Spinning Viscose sampling — 3x per day
const SPIN_SLOTS = ["07:30", "15:30", "23:30"];

const SHIFTS = ["A", "B", "C"];

const NUM_TEMP_MACHINES = 8;
const NUM_STOPPAGE_ROWS = 8;
const NUM_BLOCKADE_ROWS = 8;
const NUM_DISS_BATCH_ROWS = 10;
const NUM_SHIFT_BATCH_ROWS = 4;

/* ── empty-row / empty-state constructors ── */
const emptyMeta = () => ({ spgr: "", h2so4: "", znso4: "", tempC: "" });

const emptyFeedRow = (time) => ({
  time, mc: "", spgr: "", h2so4: "", znso4: "",
  addH2so4: "", addZnso4: "", purging: "",
});

const emptyShiftVolume = () => ({ A: "", B: "", C: "" });

const emptyFinishRow = (time) => ({
  time, bno: "", spgr: "", h2so4: "", znso4: "",
  sampleTsc: "", samplePh: "", softZnso4: "", softPh: "",
});

const emptySuperHeatedRow = (time) => ({ time, tempC: "", ph: "" });

const emptyStoppageRow = () => ({ mc: "", from: "", to: "", reason: "" });

const emptyTempRow = () => ({
  mc: "", trc0930: "", trc1730: "", trc0130: "",
  digTh: "", indTh: "", labStd: "",
});

const emptyDaysAvgRow = (time) => ({ time, value: "" });
const emptyDaysAvgSummary = () => ({ total: "", max: "", min: "", diff: "" });
const emptyChemist = () => ({ A: "", B: "", C: "" });

const emptyBlockadeRow = () => ({ no: "", from: "", to: "", bld: "", dueTo: "" });

const emptyViscoseVolRow = (time) => ({
  time, shift: "", tk2: "", tk3a: "", tk4: "", tk5a: "", tk5b: "", tk5c: "",
  total: "", ri: "", viscosity: "",
});
const emptyViscoseVolAvg = () => emptyViscoseVolRow("Avg");

const emptyKasslerRow = (time) => ({ time, ri: "", viscosity: "", naoh: "", cell: "" });
const emptyKasslerAvg = () => emptyKasslerRow("Avg");

const emptySpinRow = (time) => ({ time, ri: "", viscosity: "", naoh: "", cell: "", ts: "" });
const emptySpinAvg = () => emptySpinRow("Avg");

const emptyDissBatchRow = () => ({
  time: "", batchNo: "", dissNo: "", strNo: "",
  tankTime: "", tankViscosity: "", tankNaoh: "", tankCell: "", tankTs: "",
});
const emptyDissBatchSummary = () => ({ avg: "", min: "", max: "", pulp: "", cf: "" });

const emptyShiftBatchRow = () => ({ batchNo: "", dissNo: "", naoh: "", cell: "", ts: "", cf: "" });
const emptyShiftBatchRows = () =>
  SHIFTS.reduce((acc, s) => {
    acc[s] = Array.from({ length: NUM_SHIFT_BATCH_ROWS }, emptyShiftBatchRow);
    return acc;
  }, {});
const emptyShiftBatchAvg = () =>
  SHIFTS.reduce((acc, s) => {
    acc[s] = emptyShiftBatchRow();
    return acc;
  }, {});
const emptyShiftKwXr = () =>
  SHIFTS.reduce((acc, s) => {
    acc[s] = { kw: "", xr: "" };
    return acc;
  }, {});

/* "2026-06-24" -> "24 June 2026" */
function formatDateDisplay(isoDate) {
  if (!isoDate) return "";
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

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

/* ══════════════════════════════════════════════════════════════════════
   Generic ledger table — used for BOTH the live editable form and the
   read-only report modal. Pass onCell to make it editable; omit it (or
   pass null) to render read-only text instead.
   ══════════════════════════════════════════════════════════════════════ */
function DataTable({ columns, rows, onCell, keyPrefix = "row" }) {
  return (
    <div className="tbl-wrap">
      <table className="ledger">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={`${keyPrefix}-${i}`}>
              {columns.map((c) => (
                <td key={c.key} className={c.sticky ? "sticky" : ""}>
                  {c.static || !onCell ? (
                    row[c.key] || (c.static ? row[c.key] : "—")
                  ) : (
                    <input
                      type={c.type || "text"}
                      value={row[c.key] || ""}
                      onChange={(e) => onCell(i, c.key, e.target.value)}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Small vertical A/B/C-style side table (e.g. Spinbath Volume M³) */
function SideTable({ title, valueLabel, values, onChange }) {
  return (
    <div className="side-table-wrap">
      <table className="side-table">
        <thead>
          <tr>
            <th colSpan="2">{title}</th>
          </tr>
        </thead>
        <tbody>
          {SHIFTS.map((s) => (
            <tr key={s}>
              <td className="side-label">{s}-Shift</td>
              <td>
                {onChange ? (
                  <input
                    type="text"
                    value={values[s] || ""}
                    onChange={(e) => onChange(s, e.target.value)}
                  />
                ) : (
                  values[s] || "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {valueLabel && <p style={{ fontSize: 10, color: "#a07050", padding: "3px 8px" }}>{valueLabel}</p>}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════════ */
export default function CSYRegister() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);

  // ── Page 1: CSY Chemical / C.S.Y. Process ──
  const [meta, setMeta] = useState(emptyMeta);
  const [feedRows, setFeedRows] = useState(() => HOURLY_SLOTS.map(emptyFeedRow));
  const [shiftVolume, setShiftVolume] = useState(emptyShiftVolume);
  const [finishRows, setFinishRows] = useState(() => FINISH_SLOTS.map(emptyFinishRow));
  const [superHeatedRows, setSuperHeatedRows] = useState(() => FINISH_SLOTS.map(emptySuperHeatedRow));
  const [stoppageRows, setStoppageRows] = useState(() =>
    Array.from({ length: NUM_STOPPAGE_ROWS }, emptyStoppageRow)
  );
  const [tempRows, setTempRows] = useState(() =>
    Array.from({ length: NUM_TEMP_MACHINES }, emptyTempRow)
  );
  const [daysAvgRows, setDaysAvgRows] = useState(() => HOURLY_SLOTS.map(emptyDaysAvgRow));
  const [daysAvgSummary, setDaysAvgSummary] = useState(emptyDaysAvgSummary);
  const [chemist, setChemist] = useState(emptyChemist);

  // ── Page 2: Rayon Laboratory Register (CF-32-01) ──
  const [blockadeRows, setBlockadeRows] = useState(() =>
    Array.from({ length: NUM_BLOCKADE_ROWS }, emptyBlockadeRow)
  );
  const [viscoseVolRows, setViscoseVolRows] = useState(() => TANK_SLOTS.map(emptyViscoseVolRow));
  const [viscoseVolAvg, setViscoseVolAvg] = useState(emptyViscoseVolAvg);
  const [kasslerRows, setKasslerRows] = useState(() => TANK_SLOTS.map(emptyKasslerRow));
  const [kasslerAvg, setKasslerAvg] = useState(emptyKasslerAvg);
  const [spinRows, setSpinRows] = useState(() => SPIN_SLOTS.map(emptySpinRow));
  const [spinAvg, setSpinAvg] = useState(emptySpinAvg);
  const [dissBatchRows, setDissBatchRows] = useState(() =>
    Array.from({ length: NUM_DISS_BATCH_ROWS }, emptyDissBatchRow)
  );
  const [dissBatchSummary, setDissBatchSummary] = useState(emptyDissBatchSummary);
  const [shiftBatchRows, setShiftBatchRows] = useState(emptyShiftBatchRows);
  const [shiftBatchAvg, setShiftBatchAvg] = useState(emptyShiftBatchAvg);
  const [shiftKwXr, setShiftKwXr] = useState(emptyShiftKwXr);

  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [reports, setReports] = useState([]);

  const [viewReport, setViewReport] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  /* Bundles every section into one payload for save / snapshot / view */
  function buildData() {
    return {
      meta, feedRows, shiftVolume, finishRows, superHeatedRows, stoppageRows,
      tempRows, daysAvgRows, daysAvgSummary, chemist,
      blockadeRows, viscoseVolRows, viscoseVolAvg, kasslerRows, kasslerAvg,
      spinRows, spinAvg, dissBatchRows, dissBatchSummary,
      shiftBatchRows, shiftBatchAvg, shiftKwXr,
    };
  }

  function applyData(data = {}) {
    setMeta(data.meta || emptyMeta());
    setFeedRows(data.feedRows?.length === HOURLY_SLOTS.length ? data.feedRows : HOURLY_SLOTS.map(emptyFeedRow));
    setShiftVolume(data.shiftVolume || emptyShiftVolume());
    setFinishRows(data.finishRows?.length === FINISH_SLOTS.length ? data.finishRows : FINISH_SLOTS.map(emptyFinishRow));
    setSuperHeatedRows(
      data.superHeatedRows?.length === FINISH_SLOTS.length ? data.superHeatedRows : FINISH_SLOTS.map(emptySuperHeatedRow)
    );
    setStoppageRows(
      data.stoppageRows?.length ? data.stoppageRows : Array.from({ length: NUM_STOPPAGE_ROWS }, emptyStoppageRow)
    );
    setTempRows(
      data.tempRows?.length === NUM_TEMP_MACHINES ? data.tempRows : Array.from({ length: NUM_TEMP_MACHINES }, emptyTempRow)
    );
    setDaysAvgRows(data.daysAvgRows?.length === HOURLY_SLOTS.length ? data.daysAvgRows : HOURLY_SLOTS.map(emptyDaysAvgRow));
    setDaysAvgSummary(data.daysAvgSummary || emptyDaysAvgSummary());
    setChemist(data.chemist || emptyChemist());

    setBlockadeRows(
      data.blockadeRows?.length ? data.blockadeRows : Array.from({ length: NUM_BLOCKADE_ROWS }, emptyBlockadeRow)
    );
    setViscoseVolRows(data.viscoseVolRows?.length === TANK_SLOTS.length ? data.viscoseVolRows : TANK_SLOTS.map(emptyViscoseVolRow));
    setViscoseVolAvg(data.viscoseVolAvg || emptyViscoseVolAvg());
    setKasslerRows(data.kasslerRows?.length === TANK_SLOTS.length ? data.kasslerRows : TANK_SLOTS.map(emptyKasslerRow));
    setKasslerAvg(data.kasslerAvg || emptyKasslerAvg());
    setSpinRows(data.spinRows?.length === SPIN_SLOTS.length ? data.spinRows : SPIN_SLOTS.map(emptySpinRow));
    setSpinAvg(data.spinAvg || emptySpinAvg());
    setDissBatchRows(
      data.dissBatchRows?.length === NUM_DISS_BATCH_ROWS ? data.dissBatchRows : Array.from({ length: NUM_DISS_BATCH_ROWS }, emptyDissBatchRow)
    );
    setDissBatchSummary(data.dissBatchSummary || emptyDissBatchSummary());
    setShiftBatchRows(data.shiftBatchRows || emptyShiftBatchRows());
    setShiftBatchAvg(data.shiftBatchAvg || emptyShiftBatchAvg());
    setShiftKwXr(data.shiftKwXr || emptyShiftKwXr());
  }

  function loadReports() {
    fetch(API_BASE)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setReports(Array.isArray(data) ? data : []))
      .catch(() => {});
  }

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    if (!date) return;
    setLoading(true);
    setMessage("");

    fetch(`${API_BASE}/${date}`)
      .then((res) => {
        if (res.status === 404) {
          applyData({});
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((payload) => {
        if (payload) {
          applyData(payload.data || {});
          setStatus(payload.status);
        }
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }, [date]);

  /* ── generic row/field updaters ── */
  const updateRow = (setter) => (i, field, value) =>
    setter((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  const updateFeedCell = updateRow(setFeedRows);
  const updateFinishCell = updateRow(setFinishRows);
  const updateSuperHeatedCell = updateRow(setSuperHeatedRows);
  const updateStoppageCell = updateRow(setStoppageRows);
  const updateTempCell = updateRow(setTempRows);
  const updateDaysAvgCell = updateRow(setDaysAvgRows);
  const updateBlockadeCell = updateRow(setBlockadeRows);
  const updateViscoseVolCell = updateRow(setViscoseVolRows);
  const updateKasslerCell = updateRow(setKasslerRows);
  const updateSpinCell = updateRow(setSpinRows);
  const updateDissBatchCell = updateRow(setDissBatchRows);

  const updateMeta = (field, value) => setMeta((prev) => ({ ...prev, [field]: value }));
  const updateShiftVolume = (shift, value) => setShiftVolume((prev) => ({ ...prev, [shift]: value }));
  const updateDaysAvgSummary = (field, value) => setDaysAvgSummary((prev) => ({ ...prev, [field]: value }));
  const updateChemist = (shift, value) => setChemist((prev) => ({ ...prev, [shift]: value }));
  const updateViscoseVolAvgCell = (field, value) => setViscoseVolAvg((prev) => ({ ...prev, [field]: value }));
  const updateKasslerAvgCell = (field, value) => setKasslerAvg((prev) => ({ ...prev, [field]: value }));
  const updateSpinAvgCell = (field, value) => setSpinAvg((prev) => ({ ...prev, [field]: value }));
  const updateDissBatchSummary = (field, value) => setDissBatchSummary((prev) => ({ ...prev, [field]: value }));

  const updateShiftBatchCell = (shift, i, field, value) =>
    setShiftBatchRows((prev) => {
      const next = { ...prev, [shift]: [...prev[shift]] };
      next[shift][i] = { ...next[shift][i], [field]: value };
      return next;
    });
  const updateShiftBatchAvgCell = (shift, field, value) =>
    setShiftBatchAvg((prev) => ({ ...prev, [shift]: { ...prev[shift], [field]: value } }));
  const updateShiftKwXr = (shift, field, value) =>
    setShiftKwXr((prev) => ({ ...prev, [shift]: { ...prev[shift], [field]: value } }));

  /* ── dynamic add/remove rows (Stoppage & Blockade) ── */
  const addStoppageRow = () => setStoppageRows((prev) => [...prev, emptyStoppageRow()]);
  const removeStoppageRow = (i) => setStoppageRows((prev) => prev.filter((_, idx) => idx !== i));
  const addBlockadeRow = () => setBlockadeRows((prev) => [...prev, emptyBlockadeRow()]);
  const removeBlockadeRow = (i) => setBlockadeRows((prev) => prev.filter((_, idx) => idx !== i));

  function saveRegister(newStatus) {
    setLoading(true);
    setMessage("");
    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ date, status: newStatus, data: buildData() }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setMessage(`Error: ${data.error}`);
        } else {
          setStatus(newStatus);
          setMessage(newStatus === "submitted" ? "Submitted successfully." : "Draft saved.");
          loadReports();
        }
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  function currentReportSnapshot() {
    return { date, status, ...buildData() };
  }

  function openReportView(reportDate) {
    setViewLoading(true);
    setMessage("");
    fetch(`${API_BASE}/${reportDate}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload) {
          const d = payload.data || {};
          setViewReport({
            date: reportDate,
            status: payload.status,
            meta: d.meta || emptyMeta(),
            feedRows: d.feedRows || HOURLY_SLOTS.map(emptyFeedRow),
            shiftVolume: d.shiftVolume || emptyShiftVolume(),
            finishRows: d.finishRows || FINISH_SLOTS.map(emptyFinishRow),
            superHeatedRows: d.superHeatedRows || FINISH_SLOTS.map(emptySuperHeatedRow),
            stoppageRows: d.stoppageRows || Array.from({ length: NUM_STOPPAGE_ROWS }, emptyStoppageRow),
            tempRows: d.tempRows || Array.from({ length: NUM_TEMP_MACHINES }, emptyTempRow),
            daysAvgRows: d.daysAvgRows || HOURLY_SLOTS.map(emptyDaysAvgRow),
            daysAvgSummary: d.daysAvgSummary || emptyDaysAvgSummary(),
            chemist: d.chemist || emptyChemist(),
            blockadeRows: d.blockadeRows || Array.from({ length: NUM_BLOCKADE_ROWS }, emptyBlockadeRow),
            viscoseVolRows: d.viscoseVolRows || TANK_SLOTS.map(emptyViscoseVolRow),
            viscoseVolAvg: d.viscoseVolAvg || emptyViscoseVolAvg(),
            kasslerRows: d.kasslerRows || TANK_SLOTS.map(emptyKasslerRow),
            kasslerAvg: d.kasslerAvg || emptyKasslerAvg(),
            spinRows: d.spinRows || SPIN_SLOTS.map(emptySpinRow),
            spinAvg: d.spinAvg || emptySpinAvg(),
            dissBatchRows: d.dissBatchRows || Array.from({ length: NUM_DISS_BATCH_ROWS }, emptyDissBatchRow),
            dissBatchSummary: d.dissBatchSummary || emptyDissBatchSummary(),
            shiftBatchRows: d.shiftBatchRows || emptyShiftBatchRows(),
            shiftBatchAvg: d.shiftBatchAvg || emptyShiftBatchAvg(),
            shiftKwXr: d.shiftKwXr || emptyShiftKwXr(),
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
    fetch(`${API_BASE}/${reportDate}`, { method: "DELETE", headers: getAuthHeaders() })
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

  /* ── Excel (CSV) export ── */
  function exportExcel(report = currentReportSnapshot()) {
    const r = report;
    let csv = "CENTURY RAYON - CSY CHEMICAL / RAYON LABORATORY REGISTER (CF-32-01)\n";
    csv += `Date,${r.date},Status,${r.status}\n\n`;

    csv += `Sp.gr.@35C,${r.meta.spgr},%H2SO4,${r.meta.h2so4},%ZnSO4,${r.meta.znso4},Temp C,${r.meta.tempC}\n\n`;

    csv += "SPINBATH FEED TO MACHINES\nTime,No.M/c,Sp.gr@35C,%H2SO4,%ZnSO4,Add %H2SO4 Soln,Add %ZnSO4 Soln,Purging Lit/hr\n";
    r.feedRows.forEach((row) => {
      csv += `${row.time},${row.mc},${row.spgr},${row.h2so4},${row.znso4},${row.addH2so4},${row.addZnso4},${row.purging}\n`;
    });

    csv += "\nSPINBATH VOLUME M3\nShift,Value\n";
    SHIFTS.forEach((s) => (csv += `${s},${r.shiftVolume[s]}\n`));

    csv += "\nFINISH SOLUTION / SOFT WATER\nTime,B.No.,Sp.Gr,%H2SO4,%ZnSO4,%TSC,pH,Soft %ZnSO4,Soft pH\n";
    r.finishRows.forEach((row) => {
      csv += `${row.time},${row.bno},${row.spgr},${row.h2so4},${row.znso4},${row.sampleTsc},${row.samplePh},${row.softZnso4},${row.softPh}\n`;
    });

    csv += "\nSUPER HEATED WATER\nTime,Temp C,pH\n";
    r.superHeatedRows.forEach((row) => (csv += `${row.time},${row.tempC},${row.ph}\n`));

    csv += "\nMACHINE STOPPAGE\nM/c,From,To,Reason\n";
    r.stoppageRows.forEach((row) => (csv += `${row.mc},${row.from},${row.to},${row.reason}\n`));

    csv += "\nSPINBATH TEMPERATURE C\nM/c,TRC 09:30,TRC 17:30,TRC 01:30,Dig.Th,Ind.Th,Lab Std\n";
    r.tempRows.forEach((row) => {
      csv += `${row.mc},${row.trc0930},${row.trc1730},${row.trc0130},${row.digTh},${row.indTh},${row.labStd}\n`;
    });

    csv += "\nDAYS AVG\nTime,Value\n";
    r.daysAvgRows.forEach((row) => (csv += `${row.time},${row.value}\n`));
    csv += `Total,${r.daysAvgSummary.total}\nMaximum,${r.daysAvgSummary.max}\nMinimum,${r.daysAvgSummary.min}\nDifference,${r.daysAvgSummary.diff}\n`;
    csv += `Chemist A,${r.chemist.A},Chemist B,${r.chemist.B},Chemist C,${r.chemist.C}\n`;

    csv += "\nBLOCKADE\nNo.,From,To,Bld.,Due to\n";
    r.blockadeRows.forEach((row) => (csv += `${row.no},${row.from},${row.to},${row.bld},${row.dueTo}\n`));

    csv += "\nVISCOSE TOTAL VOLUME M3\nTime,Shift,Tk2,Tk3A,Tk4,Tk5A,Tk5B,Tk5C,Total,R.I.,Viscosity\n";
    r.viscoseVolRows.forEach((row) => {
      csv += `${row.time},${row.shift},${row.tk2},${row.tk3a},${row.tk4},${row.tk5a},${row.tk5b},${row.tk5c},${row.total},${row.ri},${row.viscosity}\n`;
    });
    csv += `Avg,${r.viscoseVolAvg.shift},${r.viscoseVolAvg.tk2},${r.viscoseVolAvg.tk3a},${r.viscoseVolAvg.tk4},${r.viscoseVolAvg.tk5a},${r.viscoseVolAvg.tk5b},${r.viscoseVolAvg.tk5c},${r.viscoseVolAvg.total},${r.viscoseVolAvg.ri},${r.viscoseVolAvg.viscosity}\n`;

    csv += "\nKASSLER MIXER\nTime,R.I.,Viscosity@20C,%NaOH,%Cell\n";
    r.kasslerRows.forEach((row) => (csv += `${row.time},${row.ri},${row.viscosity},${row.naoh},${row.cell}\n`));
    csv += `Avg,${r.kasslerAvg.ri},${r.kasslerAvg.viscosity},${r.kasslerAvg.naoh},${r.kasslerAvg.cell}\n`;

    csv += "\nSPINNING VISCOSE\nTime,R.I.,Viscosity@20C,%NaOH,%Cell,%T.S.\n";
    r.spinRows.forEach((row) => (csv += `${row.time},${row.ri},${row.viscosity},${row.naoh},${row.cell},${row.ts}\n`));
    csv += `Avg,${r.spinAvg.ri},${r.spinAvg.viscosity},${r.spinAvg.naoh},${r.spinAvg.cell},${r.spinAvg.ts}\n`;

    csv += "\nVISCOSITIES OF DISS. VIS. BATCHES\nTime,Batch No.,Diss No.,Str No.,Tank Time,Viscosity,%NaOH,%Cell,%T.S.\n";
    r.dissBatchRows.forEach((row) => {
      csv += `${row.time},${row.batchNo},${row.dissNo},${row.strNo},${row.tankTime},${row.tankViscosity},${row.tankNaoh},${row.tankCell},${row.tankTs}\n`;
    });
    csv += `Avg,${r.dissBatchSummary.avg},Min,${r.dissBatchSummary.min},Max,${r.dissBatchSummary.max},Pulp,${r.dissBatchSummary.pulp},C.F.,${r.dissBatchSummary.cf}\n`;

    csv += "\nVISCOSITIES OF DISS. BATCHES BY SHIFT\nShift,Batch No.,Diss No.,%NaOH,%Cell,%T.S.,C.F./C++\n";
    SHIFTS.forEach((s) => {
      r.shiftBatchRows[s].forEach((row) => {
        csv += `${s},${row.batchNo},${row.dissNo},${row.naoh},${row.cell},${row.ts},${row.cf}\n`;
      });
      const a = r.shiftBatchAvg[s];
      csv += `${s} Avg,${a.batchNo},${a.dissNo},${a.naoh},${a.cell},${a.ts},${a.cf}\n`;
      csv += `${s} Sp.gr.Viscose Kw=,${r.shiftKwXr[s].kw},Sp.gr.Viscose XR=,${r.shiftKwXr[s].xr}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `CSYRegister_${r.date}.csv`;
    a.click();
  }

  function exportAllExcel() {
    let csv = "CENTURY RAYON - ALL CSY / RAYON LAB REPORTS\nDate,Status,Last Updated\n";
    reports.forEach((r) => (csv += `${r.date},${r.status},${r.updated_at || ""}\n`));
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CSYRegister_AllReports.csv";
    a.click();
  }

  /* ── Print / PDF export — reuses the same on-screen tables via a
     lightweight HTML clone so layout matches what's on screen. ── */
  function exportPDF(report = currentReportSnapshot()) {
    const w = window.open("", "_blank");
    const printable = document.getElementById("csy-print-root");
    w.document.write(`
      <html><head><title>CSY Register - ${report.date}</title>
      <style>
        body { font-family: Arial, sans-serif; font-size: 10px; padding: 16px; }
        h1 { font-size: 15px; color: #7b1e1e; margin-bottom: 2px; }
        h2 { font-size: 12px; color: #444; margin: 10px 0 4px; }
        p  { font-size: 11px; color: #555; margin: 2px 0; }
        table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
        th { background: #7b1e1e; color: white; padding: 4px 6px; border: 1px solid #ccc; text-align: center; font-size: 9.5px; }
        td { border: 1px solid #ccc; padding: 3px 6px; text-align: center; font-size: 9.5px; }
      </style></head><body>
      <h1>CENTURY RAYON — CSY CHEMICAL / RAYON LABORATORY REGISTER (CF-32-01)</h1>
      <p><strong>Date:</strong> ${report.date} &nbsp;&nbsp; <strong>Status:</strong> ${report.status}</p>
      ${printable ? printable.innerHTML : "<p>Nothing to print.</p>"}
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  }

  /* ══════════════════════════════════════════════════════════════════
     Column configs (shared between live form and read-only view)
     ══════════════════════════════════════════════════════════════════ */
  const feedCols = [
    { key: "time", label: "Time", static: true },
    { key: "mc", label: "No. M/c" },
    { key: "spgr", label: "Sp.gr.@35°C" },
    { key: "h2so4", label: "%H2SO4" },
    { key: "znso4", label: "%ZnSO4" },
    { key: "addH2so4", label: "Add. %H2SO4 Soln (L/hr)" },
    { key: "addZnso4", label: "Add. %ZnSO4 Soln (L/hr)" },
    { key: "purging", label: "Purging (L/hr)" },
  ];
  const finishCols = [
    { key: "time", label: "Time", static: true },
    { key: "bno", label: "B. No." },
    { key: "spgr", label: "Sp. Gr." },
    { key: "h2so4", label: "%H2SO4" },
    { key: "znso4", label: "%ZnSO4" },
    { key: "sampleTsc", label: "%TSC" },
    { key: "samplePh", label: "pH" },
    { key: "softZnso4", label: "Soft Water %ZnSO4" },
    { key: "softPh", label: "Soft Water pH" },
  ];
  const superHeatedCols = [
    { key: "time", label: "Time", static: true },
    { key: "tempC", label: "Temp °C" },
    { key: "ph", label: "pH" },
  ];
  const stoppageCols = [
    { key: "mc", label: "M/c" },
    { key: "from", label: "From", type: "time" },
    { key: "to", label: "To", type: "time" },
    { key: "reason", label: "Reason" },
  ];
  const tempCols = [
    { key: "mc", label: "M/c" },
    { key: "trc0930", label: "S/bath TRC @09:30" },
    { key: "trc1730", label: "S/bath TRC @17:30" },
    { key: "trc0130", label: "S/bath TRC @01:30" },
    { key: "digTh", label: "Spinning Dig. Th." },
    { key: "indTh", label: "Ind. Th." },
    { key: "labStd", label: "Lab Std." },
  ];
  const daysAvgCols = [
    { key: "time", label: "Time", static: true },
    { key: "value", label: "Value" },
  ];
  const blockadeCols = [
    { key: "no", label: "No." },
    { key: "from", label: "From", type: "time" },
    { key: "to", label: "To", type: "time" },
    { key: "bld", label: "Bld." },
    { key: "dueTo", label: "Due to" },
  ];
  const viscoseVolCols = [
    { key: "time", label: "Time", static: true },
    { key: "shift", label: "Shift" },
    { key: "tk2", label: "Tk.2" },
    { key: "tk3a", label: "Tk.3A" },
    { key: "tk4", label: "Tk.4" },
    { key: "tk5a", label: "Tk.5A" },
    { key: "tk5b", label: "Tk.5B" },
    { key: "tk5c", label: "Tk.5C" },
    { key: "total", label: "Total" },
    { key: "ri", label: "R.I." },
    { key: "viscosity", label: "Viscosity" },
  ];
  const kasslerCols = [
    { key: "time", label: "Time", static: true },
    { key: "ri", label: "R.I." },
    { key: "viscosity", label: "Viscosity @20°C" },
    { key: "naoh", label: "%NaOH" },
    { key: "cell", label: "%Cell" },
  ];
  const spinCols = [
    { key: "time", label: "Time", static: true },
    { key: "ri", label: "R.I." },
    { key: "viscosity", label: "Viscosity @20°C" },
    { key: "naoh", label: "%NaOH" },
    { key: "cell", label: "%Cell" },
    { key: "ts", label: "%T.S." },
  ];
  const dissBatchCols = [
    { key: "time", label: "Time" },
    { key: "batchNo", label: "Batch No." },
    { key: "dissNo", label: "Diss No." },
    { key: "strNo", label: "Str No." },
    { key: "tankTime", label: "Tk 2:2 Time" },
    { key: "tankViscosity", label: "Viscosity" },
    { key: "tankNaoh", label: "%NaOH" },
    { key: "tankCell", label: "%Cell" },
    { key: "tankTs", label: "%T.S." },
  ];
  const shiftBatchCols = [
    { key: "batchNo", label: "Batch No." },
    { key: "dissNo", label: "Diss No." },
    { key: "naoh", label: "%NaOH" },
    { key: "cell", label: "%Cell" },
    { key: "ts", label: "%T.S." },
    { key: "cf", label: "C.F./C++" },
  ];

  return (
    <div className="csy-register-page">
      {/* ── Top Nav ── */}
      <div className="topbar">
        <button className="topbar-back" onClick={() => navigate(-1)}>← Back</button>
        <span className="topbar-title">CSY Chemical / Rayon Laboratory Register</span>
        <div className="topbar-meta">
          <span className="role-badge">{(currentUser?.role || "admin").toUpperCase()}</span>
          <span>{currentUser?.name || "Lab Admin"}</span>
          <button
            className="logout-btn"
            onClick={() => {
              sessionStorage.removeItem("user");
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      </div>

      {/* ── Header / Letterhead ── */}
      <div className="company-header-band">
        <img src={logo} alt="Aditya Birla Logo" className="company-logo" />
        <div className="company-info">
          <h1>CENTURY RAYON</h1>
          <p>Under the Management &amp; Operation of Grasim Industries Ltd.</p>
          <p>CSY CHEMICAL — C.S.Y. PROCESS &nbsp;|&nbsp; RAYON LABORATORY REGISTER (CF-32-01)</p>
        </div>
      </div>

      {/* ── Date Bar ── */}
      <div className="date-bar">
        <label>Date :</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className={`status-chip ${status}`}>{status === "submitted" ? "Submitted" : "Draft"}</span>
        {loading && <span style={{ fontSize: 12 }}>Loading…</span>}
      </div>

      {message && <p className="toast">{message}</p>}

      <div id="csy-print-root">
        {/* ═══════════════ PAGE 1 — CSY CHEMICAL / C.S.Y. PROCESS ═══════════════ */}
        <div className="page-banner">Page 1 — CSY Chemical / C.S.Y. Process</div>

        <div className="meta-grid">
          <div className="meta-field">
            <label>Sp. gr. @35°C</label>
            <input value={meta.spgr} onChange={(e) => updateMeta("spgr", e.target.value)} />
          </div>
          <div className="meta-field">
            <label>% H2SO4</label>
            <input value={meta.h2so4} onChange={(e) => updateMeta("h2so4", e.target.value)} />
          </div>
          <div className="meta-field">
            <label>% ZnSO4</label>
            <input value={meta.znso4} onChange={(e) => updateMeta("znso4", e.target.value)} />
          </div>
          <div className="meta-field">
            <label>Temp °C</label>
            <input value={meta.tempC} onChange={(e) => updateMeta("tempC", e.target.value)} />
          </div>
        </div>

        <div className="sec-hdr"><h3>Spinbath Feed to Machines</h3></div>
        <div className="section-group">
          <DataTable columns={feedCols} rows={feedRows} onCell={updateFeedCell} keyPrefix="feed" />
          <SideTable title="Spinbath Volume M³" values={shiftVolume} onChange={updateShiftVolume} />
        </div>

        <div className="sec-hdr"><h3>Finish Solution &amp; Soft Water</h3></div>
        <DataTable columns={finishCols} rows={finishRows} onCell={updateFinishCell} keyPrefix="finish" />

        <div className="sec-hdr"><h3>Super Heated Water</h3><span>Machine Stoppage →</span></div>
        <div className="section-group">
          <DataTable columns={superHeatedCols} rows={superHeatedRows} onCell={updateSuperHeatedCell} keyPrefix="sh" />
          <div style={{ flex: "1 1 320px" }}>
            <DataTable columns={stoppageCols} rows={stoppageRows} onCell={updateStoppageCell} keyPrefix="stop" />
          </div>
        </div>
        <div className="row-actions">
          <button className="add-row-btn" onClick={addStoppageRow}>+ Add Stoppage Row</button>
        </div>

        <div className="sec-hdr"><h3>Spinbath Temperature °C</h3></div>
        <DataTable columns={tempCols} rows={tempRows} onCell={updateTempCell} keyPrefix="temp" />

        <div className="sec-hdr"><h3>Days Avg. / Maximum / Minimum / Difference</h3></div>
        <div className="section-group">
          <DataTable columns={daysAvgCols} rows={daysAvgRows} onCell={updateDaysAvgCell} keyPrefix="avg" />
          <div className="side-table-wrap" style={{ flex: "0 0 260px" }}>
            <table className="side-table">
              <thead><tr><th colSpan="2">Summary</th></tr></thead>
              <tbody>
                {[
                  ["Total", "total"], ["Maximum", "max"], ["Minimum", "min"], ["Difference", "diff"],
                ].map(([label, field]) => (
                  <tr key={field}>
                    <td className="side-label">{label}</td>
                    <td>
                      <input value={daysAvgSummary[field]} onChange={(e) => updateDaysAvgSummary(field, e.target.value)} />
                    </td>
                  </tr>
                ))}
                {SHIFTS.map((s) => (
                  <tr key={`chemist-${s}`}>
                    <td className="side-label">Chemist ({s})</td>
                    <td>
                      <input value={chemist[s]} onChange={(e) => updateChemist(s, e.target.value)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ═══════════════ PAGE 2 — RAYON LABORATORY REGISTER ═══════════════ */}
        <div className="page-banner">Page 2 — Rayon Laboratory Register (CF-32-01)</div>

        <div className="sec-hdr"><h3>Blockade</h3></div>
        <DataTable columns={blockadeCols} rows={blockadeRows} onCell={updateBlockadeCell} keyPrefix="blk" />
        <div className="row-actions">
          <button className="add-row-btn" onClick={addBlockadeRow}>+ Add Blockade Row</button>
        </div>

        <div className="sec-hdr"><h3>Viscose Total Volume M³ &amp; Working Limits</h3></div>
        <DataTable columns={viscoseVolCols} rows={viscoseVolRows} onCell={updateViscoseVolCell} keyPrefix="visvol" />
        <div className="section-group">
          <div className="side-table-wrap" style={{ flex: "1 1 100%" }}>
            <table className="side-table">
              <thead><tr><th colSpan="2">Avg.</th></tr></thead>
              <tbody>
                {viscoseVolCols.filter((c) => !c.static).map((c) => (
                  <tr key={c.key}>
                    <td className="side-label">{c.label}</td>
                    <td>
                      <input value={viscoseVolAvg[c.key]} onChange={(e) => updateViscoseVolAvgCell(c.key, e.target.value)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="sec-hdr"><h3>Kassler Mixer</h3><span>Spinning Viscose →</span></div>
        <div className="section-group">
          <DataTable columns={kasslerCols} rows={kasslerRows} onCell={updateKasslerCell} keyPrefix="kassler" />
          <DataTable columns={spinCols} rows={spinRows} onCell={updateSpinCell} keyPrefix="spin" />
        </div>

        <div className="sec-hdr"><h3>Viscosities of Diss. Vis. Batches — Tank 2:2 Analysis</h3></div>
        <DataTable columns={dissBatchCols} rows={dissBatchRows} onCell={updateDissBatchCell} keyPrefix="diss" />
        <div className="side-table-wrap" style={{ margin: "0 20px 14px" }}>
          <table className="side-table">
            <thead><tr><th colSpan="2">Avg. / Min. / Max. / Pulp / C.F.</th></tr></thead>
            <tbody>
              {[["Avg.", "avg"], ["Min.", "min"], ["Max.", "max"], ["Pulp", "pulp"], ["C.F.", "cf"]].map(([label, field]) => (
                <tr key={field}>
                  <td className="side-label">{label}</td>
                  <td>
                    <input value={dissBatchSummary[field]} onChange={(e) => updateDissBatchSummary(field, e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sec-hdr"><h3>Viscosities of Diss. Batches — by Shift (A / B / C)</h3></div>
        <div className="section-group">
          {SHIFTS.map((s) => (
            <div className="shift-block" key={s}>
              <div className="shift-block-hdr">'{s}' Shift</div>
              <DataTable
                columns={shiftBatchCols}
                rows={shiftBatchRows[s]}
                onCell={(i, field, value) => updateShiftBatchCell(s, i, field, value)}
                keyPrefix={`sb-${s}`}
              />
              <div className="shift-kwxr">
                <div>
                  <label>Sp.gr. Viscose Kw =</label>
                  <input value={shiftKwXr[s].kw} onChange={(e) => updateShiftKwXr(s, "kw", e.target.value)} />
                </div>
                <div>
                  <label>Sp.gr. Viscose XR =</label>
                  <input value={shiftKwXr[s].xr} onChange={(e) => updateShiftKwXr(s, "xr", e.target.value)} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Action Toolbar ── */}
      <div className="toolbar">
        {isAdmin && (
          <button className="btn btn-draft" onClick={() => saveRegister("draft")} disabled={loading}>
            Save Draft
          </button>
        )}
        <button className="btn btn-report" onClick={() => exportPDF()} disabled={loading}>
          Generate Report
        </button>
        <button className="btn-excel" onClick={() => exportExcel()} disabled={loading}>
          Export Excel
        </button>
        <button className="btn btn-dash" onClick={() => navigate("/csy-dashboard")} disabled={loading}>
          📊 Dashboard
        </button>
        {isAdmin && (
          <button className="btn btn-submit" onClick={() => saveRegister("submitted")} disabled={loading}>
            Submit
          </button>
        )}
      </div>

      {/* ── All Reports Table ── */}
      <div className="reports-hdr">
        <h2>All Reports</h2>
        <button className="btn-excel" onClick={exportAllExcel}>Export All to Excel</button>
      </div>
      <div className="rtbl-wrap">
        <table className="rtbl">
          <thead>
            <tr><th>Date</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr><td colSpan={4}>No reports yet. Fill and submit the register above.</td></tr>
            ) : (
              reports.map((r, i) => (
                <tr key={i}>
                  <td>{r.date}</td>
                  <td><span className={`pbadge ${r.status === "submitted" ? "submitted" : "draft"}`}>{r.status === "submitted" ? "Submitted" : "Draft"}</span></td>
                  <td>{r.updated_at || "—"}</td>
                  <td className="act-cell">
                    <button className="vbtn" onClick={() => openReportView(r.date)}>View</button>
                    {isAdmin && <button className="dbtn" onClick={() => deleteReport(r.date)}>Delete</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Report View Modal (read-only, same DataTable components) ── */}
      <div className={`popup-overlay ${viewLoading || viewReport ? "show" : ""}`} onClick={closeReportView}>
        <div className="popup-box" onClick={(e) => e.stopPropagation()}>
          {viewLoading ? (
            <p style={{ padding: 24 }}>Loading report…</p>
          ) : viewReport ? (
            <>
              <div className="popup-hdr">
                <div className="popup-hdr-row">
                  <div className="popup-brand-row">
                    <img src={logo} alt="logo" className="popup-logo" />
                    <div>
                      <div className="popup-brand">CSY / Rayon Lab Register</div>
                      <div className="popup-sub">{formatDateDisplay(viewReport.date)}</div>
                    </div>
                  </div>
                  <div className="popup-hdr-right">
                    <span className={`popup-spill ${viewReport.status}`}>
                      {viewReport.status === "submitted" ? "Submitted" : "Draft"}
                    </span>
                    <button className="popup-close" onClick={closeReportView}>×</button>
                  </div>
                </div>
              </div>

              <div className="popup-body">
                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Spinbath Feed to Machines</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={feedCols} rows={viewReport.feedRows} keyPrefix="v-feed" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Finish Solution &amp; Soft Water</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={finishCols} rows={viewReport.finishRows} keyPrefix="v-finish" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Machine Stoppage</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={stoppageCols} rows={viewReport.stoppageRows} keyPrefix="v-stop" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Spinbath Temperature °C</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={tempCols} rows={viewReport.tempRows} keyPrefix="v-temp" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Blockade</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={blockadeCols} rows={viewReport.blockadeRows} keyPrefix="v-blk" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Viscose Total Volume M³</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={viscoseVolCols} rows={viewReport.viscoseVolRows} keyPrefix="v-visvol" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Kassler Mixer / Spinning Viscose</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={kasslerCols} rows={viewReport.kasslerRows} keyPrefix="v-kassler" />
                  </div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={spinCols} rows={viewReport.spinRows} keyPrefix="v-spin" />
                  </div>
                </div>

                <div className="rpt-section">
                  <div className="rpt-sec-bar"><h4>Viscosities of Diss. Vis. Batches</h4></div>
                  <div className="rpt-tbl-scroll">
                    <DataTable columns={dissBatchCols} rows={viewReport.dissBatchRows} keyPrefix="v-diss" />
                  </div>
                </div>

                {SHIFTS.map((s) => (
                  <div className="rpt-section" key={`v-sb-${s}`}>
                    <div className="rpt-sec-bar"><h4>'{s}' Shift — Diss. Batches</h4></div>
                    <div className="rpt-tbl-scroll">
                      <DataTable columns={shiftBatchCols} rows={viewReport.shiftBatchRows[s]} keyPrefix={`v-sb-rows-${s}`} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="popup-footer">
                <span className="gen-time">Report for {formatDateDisplay(viewReport.date)}</span>
                <div className="popup-footer-btns">
                  <button className="pdf-btn" onClick={() => exportPDF(viewReport)}>Export PDF</button>
                  <button className="xl-btn" onClick={() => exportExcel(viewReport)}>Export Excel</button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}