import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./login.css";
import logo from "../assets/adityabirlalogo.jpg";

const API_BASE = "http://127.0.0.1:5000/api";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) {
          setError(data.error || "Login failed.");
          return;
        }

        // sessionStorage clears automatically when the browser tab is
        // closed — matches the "stay logged in until tab closes" rule.
        sessionStorage.setItem("user", JSON.stringify(data));
        navigate("/");
      })
      .catch(() => {
        setError("Could not reach the server. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo-wrap">
          <img src={logo} alt="Aditya Birla Logo" className="login-logo" />
        </div>

        <h1>GRASIM INDUSTRIES LIMITED</h1>
        <p className="login-sub">
          Unit : Century Rayon Shahad — Quality Control Dashboard
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <label>Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="login-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}