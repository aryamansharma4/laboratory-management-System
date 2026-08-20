import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import "./ReciverSample.css";
import logo from "../assets/adityabirlalogo.jpg";
import { getCurrentUser, canEdit, authHeader, logout } from "./auth";
import { useNavigate } from "react-router-dom";

const API_BASE = "http://127.0.0.1:5000/api/receiver-sample";

const rowDefs = [
  { shift: "A", time: "07:30" },
  { shift: "A", time: "09:30" },
  { shift: "A", time: "11:30" },
  { shift: "A", time: "13:30" },
  { shift: "A", time: "15:30" },

  { shift: "B", time: "17:30" },
  { shift: "B", time: "19:30" },
  { shift: "B", time: "21:30" },
  { shift: "B", time: "23:30" },

  { shift: "C", time: "01:30" },
  { shift: "C", time: "03:30" },
  { shift: "C", time: "05:30" },
];

// Empty row template — one object per physical row in the form.
const emptyRow = () => ({
  specific_gravity: "",
  h2so4: "",
  znso4: "",
  calcined_time: "",
  ph: "",
});

export default function ReceiverSampleRegister() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const userCanEdit = canEdit();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const [date, setDate] = useState(() => {
    // Default to today, in YYYY-MM-DD format for the date input
    const today = new Date();
    return today.toISOString().split("T")[0];
  });

  const [rows, setRows] = useState(() => rowDefs.map(() => emptyRow()));
  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showReport, setShowReport] = useState(false);

  // ── History list (all saved days) ──
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ── Data currently shown in the report modal.
  //    Decoupled from the main form's `date`/`rows`/`status` so that
  //    clicking "View" on a past day in the history list doesn't
  //    overwrite whatever the user is actively editing in the form above. ──
  const [reportDate, setReportDate] = useState(null);
  const [reportRows, setReportRows] = useState(null);
  const [reportStatus, setReportStatus] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Load the full history list once on mount, and again after every save.
  function loadHistory() {
    setHistoryLoading(true);
    fetch(API_BASE)
      .then((res) => res.json())
      .then((data) => setHistory(Array.isArray(data) ? data : []))
      .catch(() => {
        // Silently ignore — history list is a convenience, not core functionality.
      })
      .finally(() => setHistoryLoading(false));
  }

  useEffect(() => {
    loadHistory();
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
          setRows(rowDefs.map(() => emptyRow()));
          setStatus("draft");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) {
          setRows(
            data.rows.map((r) => ({
              specific_gravity: r.specific_gravity || "",
              h2so4: r.h2so4 || "",
              znso4: r.znso4 || "",
              calcined_time: r.calcined_time || "",
              ph: r.ph || "",
            }))
          );
          setStatus(data.status);
        }
      })
      .catch(() => {
        setMessage("Could not reach the server. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }, [date]);

  function updateCell(rowIndex, field, value) {
    setRows((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [field]: value };
      return next;
    });
  }

  // Groups 12 rows into { A: [...5 rows], B: [...4 rows], C: [...3 rows] }
  // for the report's shift-by-shift layout. Takes rows explicitly so it
  // works for either the live form data or a past day's loaded data.
  function groupRowsByShift(sourceRows) {
    const groups = { A: [], B: [], C: [] };
    rowDefs.forEach((rowDef, i) => {
      groups[rowDef.shift].push({ ...rowDef, ...sourceRows[i] });
    });
    return groups;
  }

  // Counts how many rows in a shift actually have at least one filled value.
  function countFilled(shiftRows) {
    return shiftRows.filter(
      (r) => r.specific_gravity || r.h2so4 || r.znso4 || r.ph || r.calcined_time
    ).length;
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return "";
    const d = new Date(isoDate + "T00:00:00");
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  function saveRegister(newStatus) {
    setLoading(true);
    setMessage("");

    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader() },
      body: JSON.stringify({ date, status: newStatus, rows }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setMessage(`Error: ${data.error}`);
        } else {
          setStatus(newStatus);
          setMessage(
            newStatus === "submitted"
              ? "Submitted successfully."
              : "Draft saved."
          );
          loadHistory(); // refresh the list so this day shows up / updates
        }
      })
      .catch(() => {
        setMessage("Could not reach the server. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }

  // Opens the report modal for a specific date from the history list.
  // Uses already-loaded data if it's the date currently in the form
  // (saves a network call), otherwise fetches that day's data fresh.
  function viewReport(targetDate) {
    setShowReport(true);

    if (targetDate === date) {
      setReportDate(date);
      setReportRows(rows);
      setReportStatus(status);
      return;
    }

    setReportLoading(true);
    fetch(`${API_BASE}/${targetDate}`)
      .then((res) => res.json())
      .then((data) => {
        setReportDate(targetDate);
        setReportRows(
          data.rows.map((r) => ({
            specific_gravity: r.specific_gravity || "",
            h2so4: r.h2so4 || "",
            znso4: r.znso4 || "",
            calcined_time: r.calcined_time || "",
            ph: r.ph || "",
          }))
        );
        setReportStatus(data.status);
      })
      .catch(() => {
        setMessage("Could not load that day's report.");
        setShowReport(false);
      })
      .finally(() => setReportLoading(false));
  }

  function closeReport() {
    setShowReport(false);
    setReportDate(null);
    setReportRows(null);
    setReportStatus(null);
  }

  function deleteRegister(targetDate) {
    if (!window.confirm(`Delete the register for ${formatDateDisplay(targetDate)}? This cannot be undone.`)) return;

    fetch(`${API_BASE}/${targetDate}`, {
      method: "DELETE",
      headers: { ...authHeader() },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setMessage(`Error: ${data.error}`);
        } else {
          setMessage(`Deleted entry for ${formatDateDisplay(targetDate)}.`);
          if (targetDate === date) {
            setRows(rowDefs.map(() => emptyRow()));
            setStatus("draft");
          }
          loadHistory();
        }
      })
      .catch(() => setMessage("Could not reach the server. Is the backend running?"));
  }

  // ── Excel export: one day ──
  function exportDayToExcel(targetDate, targetRows) {
    const sheetData = rowDefs.map((rowDef, i) => ({
      Shift: rowDef.shift,
      Time: rowDef.time,
      "Specific Gravity": targetRows[i].specific_gravity || "",
      "% H2SO4": targetRows[i].h2so4 || "",
      "% ZnSO4": targetRows[i].znso4 || "",
      "Calcined Time": targetRows[i].calcined_time || "",
      pH: targetRows[i].ph || "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(sheetData);
    worksheet["!cols"] = [
      { wch: 7 }, { wch: 8 }, { wch: 16 }, { wch: 10 },
      { wch: 10 }, { wch: 14 }, { wch: 8 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, targetDate);
    XLSX.writeFile(workbook, `Receiver_Sample_${targetDate}.xlsx`);
  }

  // ── Excel export: ALL saved days, each on its own sheet ──
  async function exportAllToExcel() {
    if (history.length === 0) {
      setMessage("No saved days to export yet.");
      return;
    }

    setMessage("Preparing export…");
    const workbook = XLSX.utils.book_new();

    for (const entry of history) {
      try {
        const res = await fetch(`${API_BASE}/${entry.date}`);
        const data = await res.json();

        const sheetData = rowDefs.map((rowDef, i) => ({
          Shift: rowDef.shift,
          Time: rowDef.time,
          "Specific Gravity": data.rows[i]?.specific_gravity || "",
          "% H2SO4": data.rows[i]?.h2so4 || "",
          "% ZnSO4": data.rows[i]?.znso4 || "",
          "Calcined Time": data.rows[i]?.calcined_time || "",
          pH: data.rows[i]?.ph || "",
        }));

        const worksheet = XLSX.utils.json_to_sheet(sheetData);
        worksheet["!cols"] = [
          { wch: 7 }, { wch: 8 }, { wch: 16 }, { wch: 10 },
          { wch: 10 }, { wch: 14 }, { wch: 8 },
        ];

        // Excel sheet names can't exceed 31 chars or contain certain symbols
        const sheetName = entry.date.slice(0, 31);
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
      } catch {
        // Skip any day that fails to load rather than aborting the whole export
      }
    }

    XLSX.writeFile(workbook, `Receiver_Sample_All_Days.xlsx`);
    setMessage("Export complete.");
  }

  return (
    <div className="register-page">

      {/* Header */}
      <div className="header">
        <div className="header-brand">
          <img src={logo} alt="Aditya Birla Logo" className="company-logo" />

          <div className="company-details">
            <h1>GRASIM INDUSTRIES LIMITED</h1>
            <p>Unit : Century Rayon Shahad</p>
            <p>TYRE CORD PLANT CHEMICAL LAB</p>
            <h2>Receiver Sample &amp; Calcined Salt Analysis Register</h2>
          </div>

          <div className="user-badge">
            <span className="user-name">{user?.name || "Guest"}</span>
            <span className={`role-pill ${userCanEdit ? "admin" : "viewer"}`}>
              {userCanEdit ? "Admin" : "View Only"}
            </span>
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Date */}
      <div className="date-section">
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
        {!userCanEdit && (
          <span className="view-only-notice">
            You're in view-only mode. Contact an admin to make changes.
          </span>
        )}
      </div>


      {message && (
        <p style={{ marginTop: 8, fontWeight: 600, color: "#7b1e1e" }}>
          {message}
        </p>
      )}

      {/* Table */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th rowSpan="2">Shift</th>
              <th rowSpan="2">Time</th>
              <th colSpan="3">Receiver Samples</th>
              <th colSpan="2">Calcined Salt</th>
            </tr>
            <tr>
              <th>Specific Gravity</th>
              <th>% H₂SO₄</th>
              <th>% ZnSO₄</th>
              <th>Time</th>
              <th>pH</th>
            </tr>
          </thead>

          <tbody>
            {rowDefs.map((rowDef, i) => (
              <tr key={i}>
                <td>{rowDef.shift}</td>
                <td>{rowDef.time}</td>

                <td>
                  <input
                    type="text"
                    value={rows[i].specific_gravity}
                    disabled={!userCanEdit}
                    onChange={(e) =>
                      updateCell(i, "specific_gravity", e.target.value)
                    }
                  />
                </td>

                <td>
                  <input
                    type="text"
                    value={rows[i].h2so4}
                    disabled={!userCanEdit}
                    onChange={(e) => updateCell(i, "h2so4", e.target.value)}
                  />
                </td>

                <td>
                  <input
                    type="text"
                    value={rows[i].znso4}
                    disabled={!userCanEdit}
                    onChange={(e) => updateCell(i, "znso4", e.target.value)}
                  />
                </td>

                <td>
                  <input
                    type="time"
                    value={rows[i].calcined_time}
                    disabled={!userCanEdit}
                    onChange={(e) =>
                      updateCell(i, "calcined_time", e.target.value)
                    }
                  />
                </td>

                <td>
                  <input
                    type="text"
                    value={rows[i].ph}
                    disabled={!userCanEdit}
                    onChange={(e) => updateCell(i, "ph", e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Buttons */}
      <div className="actions">
        {userCanEdit && (
          <button
            className="draft-btn"
            onClick={() => saveRegister("draft")}
            disabled={loading}
          >
            Save Draft
          </button>
        )}

        <button
          className="report-btn"
          disabled={loading}
          onClick={() => viewReport(date)}
        >
          Generate Report
        </button>

        <button
          className="dashboard-btn"
          onClick={() => navigate("/receiver-dashboard")}
        >
          📊 Dashboard
        </button>

        {userCanEdit && (
          <button
            className="submit-btn"
            onClick={() => saveRegister("submitted")}
            disabled={loading}
          >
            Submit
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════
          HISTORY — all saved days, lined up
      ══════════════════════════════════════════ */}
      <div className="history-section">
        <div className="history-header">
          <h3>All Reports</h3>
          <button
            className="export-all-btn"
            onClick={exportAllToExcel}
            disabled={history.length === 0}
          >
            Export All to Excel
          </button>
        </div>

        {historyLoading && <p className="history-empty">Loading history…</p>}

        {!historyLoading && history.length === 0 && (
          <p className="history-empty">No reports saved yet.</p>
        )}

        {!historyLoading && history.length > 0 && (
          <div className="history-list-container">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateDisplay(entry.date)}</td>
                    <td>
                      <span className={`report-status-pill ${entry.status}`}>
                        {entry.status === "submitted" ? "Submitted" : "Draft"}
                      </span>
                    </td>
                    <td>{entry.updated_at}</td>
                    <td className="history-actions">
                      <button
                        className="history-view-btn"
                        onClick={() => viewReport(entry.date)}
                      >
                        View
                      </button>
                      {userCanEdit && (
                        <button
                          className="history-delete-btn"
                          onClick={() => deleteRegister(entry.date)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════
          REPORT MODAL
      ══════════════════════════════════════════ */}
      {showReport && (
        <div
          className="report-overlay"
          onClick={(e) => {
            if (e.target.classList.contains("report-overlay")) {
              closeReport();
            }
          }}
        >
          <div className="report-modal">
            <div className="report-modal-header">
              <h2>Daily Report — Receiver Sample &amp; Calcined Salt</h2>
              <button
                className="report-modal-close"
                onClick={closeReport}
                aria-label="Close report"
              >
                ×
              </button>
            </div>

            <div className="report-body">
              {reportLoading && (
                <p className="report-loading">Loading report…</p>
              )}

              {!reportLoading && reportRows && (
                <>
                  <div className="report-letterhead">
                    <h1>GRASIM INDUSTRIES LIMITED</h1>
                    <p>
                      Unit : Century Rayon Shahad — Tyre Cord Plant Chemical Lab
                    </p>
                  </div>

                  <div className="report-meta">
                    <span>
                      <strong>Date:</strong> {formatDateDisplay(reportDate)}
                    </span>
                    <span>
                      <strong>Status:</strong>{" "}
                      <span className={`report-status-pill ${reportStatus}`}>
                        {reportStatus === "submitted" ? "Submitted" : "Draft"}
                      </span>
                    </span>
                  </div>

                  {Object.entries(groupRowsByShift(reportRows)).map(
                    ([shiftName, shiftRows]) => (
                      <div className="report-shift-block" key={shiftName}>
                        <span className="report-shift-title">
                          Shift {shiftName} ({countFilled(shiftRows)}/
                          {shiftRows.length} entries)
                        </span>

                        <table className="report-table">
                          <thead>
                            <tr>
                              <th>Time</th>
                              <th>Specific Gravity</th>
                              <th>% H₂SO₄</th>
                              <th>% ZnSO₄</th>
                              <th>Calcined Time</th>
                              <th>pH</th>
                            </tr>
                          </thead>
                          <tbody>
                            {shiftRows.map((r, idx) => (
                              <tr key={idx}>
                                <td>{r.time}</td>
                                <td
                                  className={
                                    !r.specific_gravity ? "report-empty-cell" : ""
                                  }
                                >
                                  {r.specific_gravity || "—"}
                                </td>
                                <td className={!r.h2so4 ? "report-empty-cell" : ""}>
                                  {r.h2so4 || "—"}
                                </td>
                                <td className={!r.znso4 ? "report-empty-cell" : ""}>
                                  {r.znso4 || "—"}
                                </td>
                                <td
                                  className={
                                    !r.calcined_time ? "report-empty-cell" : ""
                                  }
                                >
                                  {r.calcined_time || "—"}
                                </td>
                                <td className={!r.ph ? "report-empty-cell" : ""}>
                                  {r.ph || "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  )}

                  <div className="report-summary">
                    <div className="report-summary-card">
                      <div className="label">Total Entries</div>
                      <div className="value">
                        {countFilled(
                          rowDefs.map((rowDef, i) => ({
                            ...rowDef,
                            ...reportRows[i],
                          }))
                        )}
                        /12
                      </div>
                    </div>
                    <div className="report-summary-card">
                      <div className="label">Shift A</div>
                      <div className="value">
                        {countFilled(groupRowsByShift(reportRows).A)}/5
                      </div>
                    </div>
                    <div className="report-summary-card">
                      <div className="label">Shift B</div>
                      <div className="value">
                        {countFilled(groupRowsByShift(reportRows).B)}/4
                      </div>
                    </div>
                    <div className="report-summary-card">
                      <div className="label">Shift C</div>
                      <div className="value">
                        {countFilled(groupRowsByShift(reportRows).C)}/3
                      </div>
                    </div>
                  </div>

                  <div className="report-actions">
                    <button
                      className="report-excel-btn"
                      onClick={() => exportDayToExcel(reportDate, reportRows)}
                    >
                      Download Excel
                    </button>
                    <button
                      className="report-print-btn"
                      onClick={() => window.print()}
                    >
                      Print / Save as PDF
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}