import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./SpinbathRegister.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api/spinbath-register";

// ── Time slots for main table
const MAIN_TIMES = [
  "07:30","08:00","09:30","11:30","13:30","14:00",
  "AVG →","15:30","17:30","19:30","21:30","22:00",
  "AVG →","23:30","01:30","02:00","03:30","05:30","06:00",
  "AVG →","Days Avg","Max.","Min.","Diff."
];

// Time slots for spinbath temp table
const TEMP_TIMES = ["08:30","17:30","01:30"];

function emptyMainRow() {
  return {
    prodSides:"", spGr35:"",
    h2so4Feed:"", znso4Feed:"", naso4Feed:"",
    znoKgs:"", h2so498:"", h2so470:"",
    evaporation:"", feedCryst:"", stretchRecov:"",
  };
}

function emptyRightRow() {
  return {
    purging:"", frw:"", rsb:"",
    spGrBuff1:"", spGrBuff2:"", spGrEv1:"", spGrEv2:"",
    mlTank:"", mlSystem:"", remarks:"",
  };
}

function emptyTempRow() {
  return { spinbath:"", labStd:"", upperSp:"", digiInco:"", digiTh:"", bLine:"", bNo:"", bH2so4:"" };
}

function emptyChemist() { return { A:"", B:"", C:"", G:"" }; }

function initMainRows() { return MAIN_TIMES.map(() => emptyMainRow()); }
function initRightRows() { return MAIN_TIMES.map(() => emptyRightRow()); }
function initTempRows() { return TEMP_TIMES.map(() => emptyTempRow()); }

function getCurrentUser() {
  try { return JSON.parse(sessionStorage.getItem("user") || "null"); } catch { return null; }
}
function getAuthHeaders() {
  const u = getCurrentUser();
  return u?.role ? { "X-User-Role": u.role } : {};
}
function formatDateDisplay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" });
}
function dash(v) { return v && String(v).trim() ? v : "—"; }
function isAvgRow(t) { return t.startsWith("AVG") || t==="Days Avg"||t==="Max."||t==="Min."||t==="Diff."; }

export default function SpinbathRegister() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "admin";

  // ── Meta state
  const [date,        setDate]        = useState(() => new Date().toISOString().split("T")[0]);
  const [spGr35,      setSpGr35]      = useState("");
  const [h2so4,       setH2so4]       = useState("");
  const [znso4,       setZnso4]       = useState("");
  const [na2so4,      setNa2so4]      = useState("");
  const [tempC,       setTempC]       = useState("");
  const [workRange,   setWorkRange]   = useState("");
  const [volA,        setVolA]        = useState("");
  const [volB,        setVolB]        = useState("");
  const [volC,        setVolC]        = useState("");
  const [blockedNo,   setBlockedNo]   = useState("");
  const [fromVal,     setFromVal]     = useState("");
  const [toVal,       setToVal]       = useState("");
  const [dueTo,       setDueTo]       = useState("");

  // ── Table state
  const [mainRows,  setMainRows]  = useState(initMainRows);
  const [rightRows, setRightRows] = useState(initRightRows);
  const [tempRows,  setTempRows]  = useState(initTempRows);


  // ── App state
  const [status,      setStatus]      = useState("draft");
  const [loading,     setLoading]     = useState(false);
  const [message,     setMessage]     = useState("");
  const [reports,     setReports]     = useState([]);
  const [viewReport,  setViewReport]  = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  function loadReports() {
    fetch(API_BASE).then(r=>r.ok?r.json():[]).then(d=>setReports(Array.isArray(d)?d:[])).catch(()=>{});
  }
  useEffect(() => { loadReports(); }, []);

  useEffect(() => {
    if (!date) return;
    setLoading(true); setMessage("");
    fetch(`${API_BASE}/${date}`)
      .then(res => {
        if (res.status === 404) { resetForm(); setStatus("draft"); return null; }
        return res.json();
      })
      .then(payload => {
        if (!payload) return;
        const d = payload.data || {};
        setSpGr35(d.spGr35||""); setH2so4(d.h2so4||""); setZnso4(d.znso4||"");
        setNa2so4(d.na2so4||""); setTempC(d.tempC||""); setWorkRange(d.workRange||"");
        setVolA(d.volA||""); setVolB(d.volB||""); setVolC(d.volC||"");
        setBlockedNo(d.blockedNo||""); setFromVal(d.fromVal||""); setToVal(d.toVal||""); setDueTo(d.dueTo||"");
        setMainRows(d.mainRows  || initMainRows());
        setRightRows(d.rightRows || initRightRows());
        setTempRows(d.tempRows  || initTempRows());
        setStatus(payload.status);
      })
      .catch(()=>setMessage("Could not reach the server."))
      .finally(()=>setLoading(false));
  }, [date]);

  function resetForm() {
    setSpGr35(""); setH2so4(""); setZnso4(""); setNa2so4(""); setTempC(""); setWorkRange("");
    setVolA(""); setVolB(""); setVolC(""); setBlockedNo(""); setFromVal(""); setToVal(""); setDueTo("");
    setMainRows(initMainRows()); setRightRows(initRightRows()); setTempRows(initTempRows());
  }

  const updMain  = (i,f,v) => setMainRows(p=>{const n=[...p];n[i]={...n[i],[f]:v};return n;});
  const updRight = (i,f,v) => setRightRows(p=>{const n=[...p];n[i]={...n[i],[f]:v};return n;});
  const updTemp  = (i,f,v) => setTempRows(p=>{const n=[...p];n[i]={...n[i],[f]:v};return n;});

  function currentSnapshot() {
    return { date, status, spGr35, h2so4, znso4, na2so4, tempC, workRange,
      volA, volB, volC, blockedNo, fromVal, toVal, dueTo,
      mainRows, rightRows, tempRows };
  }

  function saveRegister(newStatus) {
    setLoading(true); setMessage("");
    fetch(API_BASE, {
      method:"POST",
      headers:{"Content-Type":"application/json",...getAuthHeaders()},
      body:JSON.stringify({ date, status:newStatus, data:currentSnapshot() }),
    })
    .then(r=>r.json())
    .then(d=>{
      if(d.error) setMessage(`Error: ${d.error}`);
      else { setStatus(newStatus); setMessage(newStatus==="submitted"?"Submitted.":"Draft saved."); loadReports(); }
    })
    .catch(()=>setMessage("Could not reach the server."))
    .finally(()=>setLoading(false));
  }

  function exportPDF(snap=currentSnapshot()) {
    const w=window.open("","_blank");
    w.document.write(`<html><head><title>CSY Register - ${snap.date}</title>
    <style>
      body{font-family:Arial;font-size:9px;padding:12px}
      h1{font-size:13px;font-weight:900;margin:0}
      h2{font-size:10px;font-weight:800;margin:4px 0}
      p{margin:2px 0;font-size:9px}
      table{border-collapse:collapse;width:100%;margin-bottom:8px;font-size:9px}
      th{background:#8b1a1a;color:#fff;padding:3px 4px;border:1px solid #aaa;text-align:center;white-space:nowrap}
      td{border:1px solid #ccc;padding:2px 4px;text-align:center}
      .lbl{text-align:left;font-weight:700;background:#fdf5ee;white-space:nowrap}
      .avg{background:#f0e0cc;font-weight:800}
    </style></head><body>
    <h1>CENTURY RAYON — TYRE CORD CHEMICAL LABORATORY — SPINBATH REGISTER</h1>
    <p><b>Date:</b>${snap.date} | <b>Sp.gr@35°C:</b>${snap.spGr35||"—"} | <b>%H₂SO₄:</b>${snap.h2so4||"—"} | <b>%ZnSO₄:</b>${snap.znso4||"—"} | <b>%Na₂SO₄:</b>${snap.na2so4||"—"} | <b>Temp°C:</b>${snap.tempC||"—"} | <b>Working Range:</b>${snap.workRange||"—"}</p>
    <p><b>Spinbath Vol M³:</b> A=${snap.volA||"—"} B=${snap.volB||"—"} C=${snap.volC||"—"} | <b>Blocked No:</b>${snap.blockedNo||"—"} <b>From:</b>${snap.fromVal||"—"} <b>To:</b>${snap.toVal||"—"} <b>Due to:</b>${snap.dueTo||"—"}</p>
    <h2>Main Table</h2>
    <table>
      <thead>
        <tr>
          <th>Time</th><th>Prod.Sides</th><th>Sp.gr@35°C</th>
          <th>%H₂SO₄</th><th>%ZnSO₄</th><th>%Na₂SO₄</th>
          <th>ZnO Kgs</th><th>%H₂SO₄ 98%</th><th>%H₂SO₄ 70%</th>
          <th>Evap Lt/Hr</th><th>Feed Cryst Lt/min</th><th>Stretch Rec.</th>
          <th>Purging</th><th>FRW</th><th>RSB</th>
          <th>SpGr Buff1</th><th>SpGr Buff2</th><th>SpGr Ev1</th><th>SpGr Ev2</th>
          <th>ML Tank</th><th>ML System</th><th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${MAIN_TIMES.map((t,i)=>{
          const m=snap.mainRows[i]||{}; const r=snap.rightRows[i]||{};
          const avg=isAvgRow(t);
          return `<tr class="${avg?'avg':''}">
            <td class="lbl">${t}</td>
            <td>${m.prodSides||""}</td><td>${m.spGr35||""}</td>
            <td>${m.h2so4Feed||""}</td><td>${m.znso4Feed||""}</td><td>${m.naso4Feed||""}</td>
            <td>${m.znoKgs||""}</td><td>${m.h2so498||""}</td><td>${m.h2so470||""}</td>
            <td>${m.evaporation||""}</td><td>${m.feedCryst||""}</td><td>${m.stretchRecov||""}</td>
            <td>${r.purging||""}</td><td>${r.frw||""}</td><td>${r.rsb||""}</td>
            <td>${r.spGrBuff1||""}</td><td>${r.spGrBuff2||""}</td><td>${r.spGrEv1||""}</td><td>${r.spGrEv2||""}</td>
            <td>${r.mlTank||""}</td><td>${r.mlSystem||""}</td><td>${r.remarks||""}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
    <h2>Spinbath Temperature °C</h2>
    <table style="max-width:500px">
      <thead><tr><th>Time</th><th>Spinbath</th><th>Lab Std</th><th>Upper Sp</th><th>Digi Inco</th><th>Digi Th</th><th>B-Bath Line</th><th>B.No.</th><th>%H₂SO₄</th></tr></thead>
      <tbody>${TEMP_TIMES.map((t,i)=>{const r=snap.tempRows[i]||{};return`<tr><td>${t}</td><td>${r.spinbath||""}</td><td>${r.labStd||""}</td><td>${r.upperSp||""}</td><td>${r.digiInco||""}</td><td>${r.digiTh||""}</td><td>${r.bLine||""}</td><td>${r.bNo||""}</td><td>${r.bH2so4||""}</td></tr>`;}).join("")}</tbody>
    </table>
    </body></html>`);
    w.document.close(); setTimeout(()=>w.print(),400);
  }

  function exportExcel(snap=currentSnapshot()) {
    let csv=`Spinbath Register,${snap.date}\n`;
    csv+=`Sp.gr@35°C,${snap.spGr35||""},%H2SO4,${snap.h2so4||""},%ZnSO4,${snap.znso4||""},%Na2SO4,${snap.na2so4||""},Temp°C,${snap.tempC||""},WorkRange,${snap.workRange||""}\n`;
    csv+=`VolA,${snap.volA||""},VolB,${snap.volB||""},VolC,${snap.volC||""},BlockedNo,${snap.blockedNo||""},From,${snap.fromVal||""},To,${snap.toVal||""},DueTo,${snap.dueTo||""}\n\n`;
    csv+="Time,ProdSides,SpGr35,H2SO4Feed,ZnSO4Feed,NaSO4Feed,ZnOKgs,H2SO498,H2SO470,Evap,FeedCryst,StretchRecov,Purging,FRW,RSB,SpGrBuff1,SpGrBuff2,SpGrEv1,SpGrEv2,MLTank,MLSystem,Remarks\n";
    MAIN_TIMES.forEach((t,i)=>{
      const m=snap.mainRows[i]||{}; const r=snap.rightRows[i]||{};
      csv+=`${t},${m.prodSides||""},${m.spGr35||""},${m.h2so4Feed||""},${m.znso4Feed||""},${m.naso4Feed||""},${m.znoKgs||""},${m.h2so498||""},${m.h2so470||""},${m.evaporation||""},${m.feedCryst||""},${m.stretchRecov||""},${r.purging||""},${r.frw||""},${r.rsb||""},${r.spGrBuff1||""},${r.spGrBuff2||""},${r.spGrEv1||""},${r.spGrEv2||""},${r.mlTank||""},${r.mlSystem||""},${r.remarks||""}\n`;
    });
    const blob=new Blob([csv],{type:"text/csv"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download=`SpinbathRegister_${snap.date}.csv`;a.click();
  }

  function exportAllExcel() {
    let csv="Spinbath Register — All Reports\nDate,Status,Last Updated\n";
    reports.forEach(r=>{csv+=`${r.date},${r.status},${r.updated_at||""}\n`;});
    const blob=new Blob([csv],{type:"text/csv"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="SpinbathRegister_AllReports.csv";a.click();
  }

  function openReportView(reportDate) {
    setViewLoading(true);
    fetch(`${API_BASE}/${reportDate}`)
      .then(r=>r.ok?r.json():null)
      .then(payload=>{
        if(!payload){setMessage("Could not find that report.");return;}
        setViewReport({date:reportDate,status:payload.status,...(payload.data||{})});
      })
      .catch(()=>setMessage("Could not reach the server."))
      .finally(()=>setViewLoading(false));
  }

  function deleteReport(reportDate) {
    if(!window.confirm(`Delete report for ${reportDate}?`)) return;
    fetch(`${API_BASE}/${reportDate}`,{method:"DELETE",headers:getAuthHeaders()})
      .then(r=>r.json().then(d=>({ok:r.ok,d})))
      .then(({ok,d})=>{
        if(!ok){setMessage(`Error: ${d.error||"Could not delete."}`);return;}
        setReports(p=>p.filter(r=>r.date!==reportDate));
        if(viewReport?.date===reportDate) setViewReport(null);
      })
      .catch(()=>setMessage("Could not reach the server."));
  }

  const inp = (val, onChange, opts={}) => (
    <input type="text" value={val} onChange={e=>onChange(e.target.value)} {...opts} />
  );

  return (
    <div className="register-page-spinbath">

      {/* ══ HEADER ══ */}
      <div className="header">
        <div className="header-brand">
          <img src={logo} alt="Logo" className="company-logo" />
          <div className="company-details">
            <h1>CENTURY RAYON</h1>
            <p>(Under the Management &amp; Operation of Grasim Industries Ltd.)</p>
            <p>TYRE CORD CHEMICAL PLANT</p>
            <h2>SPINBATH LABORATORY REGISTER</h2>
          </div>
        </div>
      </div>

      {/* ══ TOP META: Central Values + Volume + Blocked No ══ */}
      <div className="top-meta-grid">
        {/* Left: Central Values */}
        <div className="meta-card">
          <div className="meta-card-title">Central Values</div>
          <div className="meta-fields">
            <label>Date :</label>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} />
            <label>Sp. gr at 35°C :</label>
            {inp(spGr35, setSpGr35, {style:{width:80}})}
            <label>% H₂SO₄ :</label>
            {inp(h2so4, setH2so4, {style:{width:80}})}
            <label>% ZnSO₄ :</label>
            {inp(znso4, setZnso4, {style:{width:80}})}
            <label>% Na₂SO₄ :</label>
            {inp(na2so4, setNa2so4, {style:{width:80}})}
            <label>Temp °C :</label>
            {inp(tempC, setTempC, {style:{width:80}})}
            <label>Working Range :</label>
            {inp(workRange, setWorkRange, {style:{width:120}})}
          </div>
        </div>

        {/* Middle: Spinbath Volume */}
        <div className="meta-card">
          <div className="meta-card-title">Spinbath Volume M³</div>
          <div className="meta-fields">
            <label>A Shift :</label>{inp(volA, setVolA, {style:{width:80}})}
            <label>B Shift :</label>{inp(volB, setVolB, {style:{width:80}})}
            <label>C Shift :</label>{inp(volC, setVolC, {style:{width:80}})}
          </div>
        </div>

        {/* Right: Blocked No */}
        <div className="meta-card">
          <div className="meta-card-title">Machine Info</div>
          <div className="meta-fields">
            <label>Blocked No. :</label>{inp(blockedNo, setBlockedNo, {style:{width:80}})}
            <label>From :</label>{inp(fromVal, setFromVal, {style:{width:80}})}
            <label>To :</label>{inp(toVal, setToVal, {style:{width:80}})}
            <label>Due to :</label>{inp(dueTo, setDueTo, {style:{width:160}})}
          </div>
        </div>
      </div>

      {message && <p className="form-message">{message}</p>}
      {loading && <p className="loading-text" style={{padding:"4px 28px"}}>Loading…</p>}

      {/* ══ MAIN TABLE — wide scrollable ══ */}
      <p className="section-label">SPINBATH DATA</p>
      <div className="table-container">
        <table className="main-table">
          <thead>
            <tr>
              {/* Left side */}
              <th rowSpan="2" className="time-th">Time</th>
              <th rowSpan="2">Pro-<br/>duction<br/>Sides</th>
              <th rowSpan="2">Sp. gr<br/>at 35°C</th>
              <th colSpan="3" className="group-header">SPINBATH FEED TO MACHINE</th>
              <th colSpan="3" className="group-header">ADDITION / Hr.</th>
              <th rowSpan="2">Evapora-<br/>tion<br/>Lt/Hr</th>
              <th rowSpan="2">Feed to<br/>Crystal-<br/>lizer Lt/min</th>
              <th rowSpan="2">Stretch<br/>Bath<br/>Recovery<br/>Sides</th>
              {/* Right side (RAYON / Laboratory Register) */}
              <th rowSpan="2" className="group-divider">Purging<br/>Lt/Hr</th>
              <th rowSpan="2">FRW</th>
              <th rowSpan="2">RSB</th>
              <th colSpan="4" className="group-header">Sp. gr at 35°C</th>
              <th colSpan="2" className="group-header">Mother Liquor<br/>Transfer in M³</th>
              <th rowSpan="2">Remarks</th>
            </tr>
            <tr>
              <th>% H₂SO₄</th>
              <th>% ZnSO₄</th>
              <th>% Na₂SO₄</th>
              <th>ZnO<br/>Kgs.</th>
              <th>% H₂SO₄<br/>98%</th>
              <th>% H₂SO₄<br/>70%</th>
              <th className="group-divider">Buff Tk.</th>
              <th>Buff Tk.</th>
              <th>Ev.</th>
              <th>Ev.</th>
              <th>ML. Tank.</th>
              <th>System</th>
            </tr>
          </thead>
          <tbody>
            {MAIN_TIMES.map((t, i) => {
              const m = mainRows[i] || emptyMainRow();
              const r = rightRows[i] || emptyRightRow();
              const avg = isAvgRow(t);
              return (
                <tr key={i} className={avg ? "avg-row" : ""}>
                  <td className="time-label">{t}</td>
                  <td>{avg ? "" : <input type="text" value={m.prodSides}    onChange={e=>updMain(i,"prodSides",   e.target.value)} />}</td>
                  <td>{avg ? <input type="text" value={m.spGr35}     onChange={e=>updMain(i,"spGr35",     e.target.value)} /> : <input type="text" value={m.spGr35}     onChange={e=>updMain(i,"spGr35",     e.target.value)} />}</td>
                  <td><input type="text" value={m.h2so4Feed}  onChange={e=>updMain(i,"h2so4Feed",  e.target.value)} /></td>
                  <td><input type="text" value={m.znso4Feed}  onChange={e=>updMain(i,"znso4Feed",  e.target.value)} /></td>
                  <td><input type="text" value={m.naso4Feed}  onChange={e=>updMain(i,"naso4Feed",  e.target.value)} /></td>
                  <td><input type="text" value={m.znoKgs}     onChange={e=>updMain(i,"znoKgs",     e.target.value)} /></td>
                  <td><input type="text" value={m.h2so498}    onChange={e=>updMain(i,"h2so498",    e.target.value)} /></td>
                  <td><input type="text" value={m.h2so470}    onChange={e=>updMain(i,"h2so470",    e.target.value)} /></td>
                  <td><input type="text" value={m.evaporation} onChange={e=>updMain(i,"evaporation",e.target.value)} /></td>
                  <td><input type="text" value={m.feedCryst}  onChange={e=>updMain(i,"feedCryst",  e.target.value)} /></td>
                  <td><input type="text" value={m.stretchRecov} onChange={e=>updMain(i,"stretchRecov",e.target.value)} /></td>
                  <td className="group-divider"><input type="text" value={r.purging}    onChange={e=>updRight(i,"purging",   e.target.value)} /></td>
                  <td><input type="text" value={r.frw}        onChange={e=>updRight(i,"frw",       e.target.value)} /></td>
                  <td><input type="text" value={r.rsb}        onChange={e=>updRight(i,"rsb",       e.target.value)} /></td>
                  <td><input type="text" value={r.spGrBuff1}  onChange={e=>updRight(i,"spGrBuff1", e.target.value)} /></td>
                  <td><input type="text" value={r.spGrBuff2}  onChange={e=>updRight(i,"spGrBuff2", e.target.value)} /></td>
                  <td><input type="text" value={r.spGrEv1}    onChange={e=>updRight(i,"spGrEv1",   e.target.value)} /></td>
                  <td><input type="text" value={r.spGrEv2}    onChange={e=>updRight(i,"spGrEv2",   e.target.value)} /></td>
                  <td><input type="text" value={r.mlTank}     onChange={e=>updRight(i,"mlTank",    e.target.value)} /></td>
                  <td><input type="text" value={r.mlSystem}   onChange={e=>updRight(i,"mlSystem",  e.target.value)} /></td>
                  <td><input type="text" value={r.remarks}    onChange={e=>updRight(i,"remarks",   e.target.value)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ══ BOTTOM: Spinbath Temp + B-Bath + Shift/Chemist ══ */}
      <div className="bottom-section">

        {/* Spinbath Temperature */}
        <div className="temp-block">
          <p className="section-label" style={{margin:0}}>Spinbath Temperature °C</p>
          <table>
            <thead>
              <tr>
                <th rowSpan="2">Time</th>
                <th rowSpan="2">Spinbath</th>
                <th rowSpan="2">Lab Std</th>
                <th colSpan="2" className="group-header">Upper Sp.</th>
                <th colSpan="3" className="group-header">B - Bath</th>
              </tr>
              <tr>
                <th>Digi Inco</th>
                <th>Digi Th.</th>
                <th>Line</th>
                <th>B. No.</th>
                <th>% H₂SO₄</th>
              </tr>
            </thead>
            <tbody>
              {TEMP_TIMES.map((t,i)=>(
                <tr key={i}>
                  <td className="time-label">{t}</td>
                  <td><input type="text" value={tempRows[i].spinbath}  onChange={e=>updTemp(i,"spinbath", e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].labStd}    onChange={e=>updTemp(i,"labStd",   e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].upperSp}   onChange={e=>updTemp(i,"upperSp",  e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].digiInco}  onChange={e=>updTemp(i,"digiInco", e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].digiTh}    onChange={e=>updTemp(i,"digiTh",   e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].bLine}     onChange={e=>updTemp(i,"bLine",    e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].bNo}       onChange={e=>updTemp(i,"bNo",      e.target.value)} /></td>
                  <td><input type="text" value={tempRows[i].bH2so4}    onChange={e=>updTemp(i,"bH2so4",   e.target.value)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      {/* ══ ACTION BUTTONS ══ */}
      <div className="actions">
        {isAdmin && (<>
          <button className="draft-btn"     onClick={()=>saveRegister("draft")}     disabled={loading}>Save Draft</button>
          <button className="report-btn"    onClick={()=>exportPDF()}               disabled={loading}>Generate Report</button>
          <button className="dashboard-btn" onClick={()=>navigate("/spinbath-dashboard")} disabled={loading}>📊 Dashboard</button>
          <button className="submit-btn"    onClick={()=>saveRegister("submitted")} disabled={loading}>Submit</button>
        </>)}
        {!isAdmin && <button className="report-btn" onClick={()=>exportPDF()} disabled={loading}>Generate Report</button>}
      </div>

      {/* ══ ALL REPORTS ══ */}
      <div className="all-reports-section">
        <div className="all-reports-header">
          <span className="all-reports-title">All Reports</span>
          <button className="excel-btn" onClick={exportAllExcel}>Export All to Excel</button>
        </div>
        <table className="reports-table">
          <thead><tr><th>Date</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr></thead>
          <tbody>
            {reports.length===0
              ? <tr><td colSpan={4} className="reports-empty">No reports yet.</td></tr>
              : reports.map(r=>(
                <tr key={r.date}>
                  <td>{formatDateDisplay(r.date)}</td>
                  <td><span className={`report-badge ${r.status==="submitted"?"badge-submitted":"badge-draft"}`}>{r.status==="submitted"?"Submitted":"Draft"}</span></td>
                  <td>{r.updated_at?new Date(r.updated_at).toLocaleString("en-GB"):"—"}</td>
                  <td>
                    <button className="act-view"   onClick={()=>openReportView(r.date)} disabled={viewLoading}>{viewLoading?"Loading…":"View"}</button>
                    {isAdmin && <button className="act-delete" onClick={()=>deleteReport(r.date)}>Delete</button>}
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      {/* ══ VIEW MODAL ══ */}
      {viewReport && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setViewReport(null);}}>
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h3>Spinbath Register — {formatDateDisplay(viewReport.date)}</h3>
                <span className={`report-badge ${viewReport.status==="submitted"?"badge-submitted":"badge-draft"}`}>{viewReport.status==="submitted"?"Submitted":"Draft"}</span>
              </div>
              <button className="modal-close" onClick={()=>setViewReport(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="modal-meta-grid">
                <p><b>Sp.gr@35°C:</b> {dash(viewReport.spGr35)}</p>
                <p><b>%H₂SO₄:</b> {dash(viewReport.h2so4)}</p>
                <p><b>%ZnSO₄:</b> {dash(viewReport.znso4)}</p>
                <p><b>%Na₂SO₄:</b> {dash(viewReport.na2so4)}</p>
                <p><b>Temp°C:</b> {dash(viewReport.tempC)}</p>
                <p><b>Working Range:</b> {dash(viewReport.workRange)}</p>
                <p><b>Vol A:</b> {dash(viewReport.volA)}</p>
                <p><b>Vol B:</b> {dash(viewReport.volB)}</p>
                <p><b>Vol C:</b> {dash(viewReport.volC)}</p>
                <p><b>Blocked No:</b> {dash(viewReport.blockedNo)}</p>
                <p><b>From:</b> {dash(viewReport.fromVal)}</p>
                <p><b>To:</b> {dash(viewReport.toVal)}</p>
                <p><b>Due to:</b> {dash(viewReport.dueTo)}</p>
              </div>

              <h4>Spinbath Data</h4>
              <div style={{overflowX:"auto"}}>
                <table>
                  <thead>
                    <tr>
                      <th>Time</th><th>Prod.Sides</th><th>Sp.gr@35°C</th>
                      <th>%H₂SO₄</th><th>%ZnSO₄</th><th>%Na₂SO₄</th>
                      <th>ZnO Kgs</th><th>%H₂SO₄ 98%</th><th>%H₂SO₄ 70%</th>
                      <th>Evap Lt/Hr</th><th>Feed Cryst</th><th>Stretch Recov.</th>
                      <th className="group-divider">Purging</th><th>FRW</th><th>RSB</th>
                      <th>Buff Tk.1</th><th>Buff Tk.2</th><th>Ev.1</th><th>Ev.2</th>
                      <th>ML Tank</th><th>ML System</th><th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MAIN_TIMES.map((t,i)=>{
                      const m=(viewReport.mainRows||[])[i]||{};
                      const r=(viewReport.rightRows||[])[i]||{};
                      return (
                        <tr key={i} className={isAvgRow(t)?"avg-row":""}>
                          <td className="time-label">{t}</td>
                          <td>{dash(m.prodSides)}</td><td>{dash(m.spGr35)}</td>
                          <td>{dash(m.h2so4Feed)}</td><td>{dash(m.znso4Feed)}</td><td>{dash(m.naso4Feed)}</td>
                          <td>{dash(m.znoKgs)}</td><td>{dash(m.h2so498)}</td><td>{dash(m.h2so470)}</td>
                          <td>{dash(m.evaporation)}</td><td>{dash(m.feedCryst)}</td><td>{dash(m.stretchRecov)}</td>
                          <td className="group-divider">{dash(r.purging)}</td><td>{dash(r.frw)}</td><td>{dash(r.rsb)}</td>
                          <td>{dash(r.spGrBuff1)}</td><td>{dash(r.spGrBuff2)}</td><td>{dash(r.spGrEv1)}</td><td>{dash(r.spGrEv2)}</td>
                          <td>{dash(r.mlTank)}</td><td>{dash(r.mlSystem)}</td><td>{dash(r.remarks)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h4 style={{marginTop:12}}>Spinbath Temperature °C</h4>
              <table>
                <thead>
                  <tr><th>Time</th><th>Spinbath</th><th>Lab Std</th><th>Upper Sp</th><th>Digi Inco</th><th>Digi Th.</th><th>B-Bath Line</th><th>B.No.</th><th>%H₂SO₄</th></tr>
                </thead>
                <tbody>
                  {TEMP_TIMES.map((t,i)=>{const r=(viewReport.tempRows||[])[i]||{};return(
                    <tr key={i}><td className="time-label">{t}</td><td>{dash(r.spinbath)}</td><td>{dash(r.labStd)}</td><td>{dash(r.upperSp)}</td><td>{dash(r.digiInco)}</td><td>{dash(r.digiTh)}</td><td>{dash(r.bLine)}</td><td>{dash(r.bNo)}</td><td>{dash(r.bH2so4)}</td></tr>
                  );})}
                </tbody>
              </table>

            </div>
            <div className="modal-actions">
              <button className="report-btn" onClick={()=>exportPDF(viewReport)}>Export PDF</button>
              <button className="excel-btn"  onClick={()=>exportExcel(viewReport)}>Export Excel</button>
              <button className="submit-btn" onClick={()=>setViewReport(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}