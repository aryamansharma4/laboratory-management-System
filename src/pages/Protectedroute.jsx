import React from "react";
import { Navigate } from "react-router-dom";
import { isLoggedIn } from "./auth";

/**
 * Wrap any route's element with this to require login first.
 *
 * Usage in your router:
 *   <Route path="/receiver-sample" element={
 *     <ProtectedRoute><ReceiverSampleRegister /></ProtectedRoute>
 *   } />
 */
export default function ProtectedRoute({ children }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  return children;
}