import React from "react";
import { HashRouter, Routes, Route } from "react-router-dom";

import Login from "./pages/login";
import ProtectedRoute from "./pages/Protectedroute";
import Home from "./pages/Home";
import ReceiverSampleRegister from "./pages/ReciverSample";
import CausticRegisterCSY from "./pages/CausticRegister";
import CausticRegisterTC from "./pages/CausticRegisterTC";
import SpinningRegisterTC from "./pages/SpinningregisterTC";
import CSYProcessRegister from "./pages/CSYregister";
import ReceiverDashboard from "./pages/Receiverdashboard";
import ShiftReportTC from "./pages/ShiftReportTC";
import CausticRegisterDashboard from "./pages/CausticRegisterDashboard";
import CausticDashboardTC from "./pages/Causticdashboardtc";
import AuxiliaryRegister from "./pages/AuxiliaryRegister";
import ViscoseTC from "./pages/ViscoseTC";
import SpinBathRegister from "./pages/SpinBathRegister";
import GlobalBackButton from "./components/Globalbackbutton";
import "./components/Globalbackbutton.css";
import SpinningDashboardTC from "./pages/SpinningDashboardTC";
import Dashboard from "./pages/Dashboard.jsx";
import SpinbathDashboard from "./pages/SpinbathDashboard"; // match your actual folder
import ShiftDashboardTC from "./pages/ShiftDashboardTC";



function ComingSoon({ name }) {
  return (
    <div
      style={{
        padding: 60,
        textAlign: "center",
        fontFamily: "Segoe UI, sans-serif",
      }}
    >
      <h2>{name}</h2>
      <p style={{ color: "#777", marginTop: 8 }}>
        This page hasn't been built yet.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <GlobalBackButton />
      <Routes>
        {/* Login is the only route reachable without being signed in */}
        <Route path="/login" element={<Login />} />

        {/* Home */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />

        {/* Receiver Sample */}
        <Route
          path="/receiver-sample"
          element={
            <ProtectedRoute>
              <ReceiverSampleRegister />
            </ProtectedRoute>
          }
        />

        {/*Spinbath Dashboard */}
        <Route
          path="/spinbath-dashboard"        
          element={
            <ProtectedRoute>
              <SpinbathDashboard />
            </ProtectedRoute>
          }
        />

        {/* Caustic Register Dashboard */}
          
        <Route
          path="/caustic-register-dashboard"
          element={
            <ProtectedRoute>
              <CausticRegisterDashboard />
            </ProtectedRoute>
  }
/>

        {/* Caustic Register CSY */}
        <Route
          path="/caustic-register-csy"
          element={
            <ProtectedRoute>
              <CausticRegisterCSY />
            </ProtectedRoute>
          }
        />
        {/* Shift Dashboard TC */}
        <Route
          path="/shift-dashboard-tc"
          element={
            <ProtectedRoute>
              <ShiftDashboardTC />
            </ProtectedRoute>
          }
        />

        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Caustic Register */}
        {/* Spinning Dashboard TC */}
        <Route
          path="/spinning-dashboard-tc"
          element={
            <ProtectedRoute>
              <SpinningDashboardTC />
            </ProtectedRoute>
          }
        />
        {/* Spin Bath Register */}
        <Route
          path="/spinbath-register"
          element={
            <ProtectedRoute>
              <SpinBathRegister />
            </ProtectedRoute>
          }
        />

        {/* Caustic Register TC */}
        <Route
          path="/caustic-register-tc"
          element={
            <ProtectedRoute>
              <CausticRegisterTC />
            </ProtectedRoute>
          }
        />

        {/* Caustic Dashboard TC */}
        <Route
          path="/caustic-dashboard-tc"
          element={
            <ProtectedRoute>
              <CausticDashboardTC />
            </ProtectedRoute>
          }
        />

        {/* Spinning Register TC */}
        <Route
          path="/spinning-register-tc"
          element={
            <ProtectedRoute>
              <SpinningRegisterTC />
            </ProtectedRoute>
          }
        />

        {/* CSY Register */}
        <Route
          path="/csy-register"
          element={
            <ProtectedRoute>
              <CSYProcessRegister />
            </ProtectedRoute>
          }
        />

        {/* Receiver Dashboard */}
        <Route
          path="/receiver-dashboard"
          element={
            <ProtectedRoute>
              <ReceiverDashboard />
            </ProtectedRoute>
          }
        />

        {/* Shift Report TC */}
        <Route
          path="/shift-report-tc"
          element={
            <ProtectedRoute>
              <ShiftReportTC />
            </ProtectedRoute>
          }
        />
         
         {/* Auxiliary Register */}
        <Route
          path="/auxiliary-register"
          element={
            <ProtectedRoute>
              <AuxiliaryRegister />
            </ProtectedRoute>
          }
        />
        
        

        <Route
          path="/Viscose-register"
          element={
            <ProtectedRoute>
              <ViscoseTC />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <ComingSoon name="Settings" />
            </ProtectedRoute>
          }
        />
      </Routes>
    </HashRouter>
  );
}