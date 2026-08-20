import React from "react";
import { useNavigate, useLocation } from "react-router-dom";

// Routes where the back button should be hidden (e.g. login, home/landing page)
const HIDDEN_ON = ["/", "/login"];

export default function GlobalBackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  if (HIDDEN_ON.includes(location.pathname)) return null;

  return (
    <button
      className="global-back-btn"
      type="button"
      aria-label="Go back"
      onClick={() => navigate(-1)}
    >
      ← Back
    </button>
  );
}