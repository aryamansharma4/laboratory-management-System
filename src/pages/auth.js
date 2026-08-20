// ════════════════════════════════════════════════════════════
//  auth.js — shared helpers for login state across the app.
//
//  Import these wherever a page needs to know who's logged in,
//  what their role is, or whether they're allowed to edit.
// ════════════════════════════════════════════════════════════

/** Returns the logged-in user object ({ username, name, role }) or null. */
export function getCurrentUser() {
  const raw = sessionStorage.getItem("user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** True if someone is logged in at all. */
export function isLoggedIn() {
  return getCurrentUser() !== null;
}

/** True only for the admin role — use this to show/hide Save/Submit/Delete buttons. */
export function canEdit() {
  const user = getCurrentUser();
  return user?.role === "admin";
}

/** Clears the session — call this from a Logout button. */
export function logout() {
  sessionStorage.removeItem("user");
}

/**
 * Returns the extra header every write request (POST/DELETE) must send
 * so the backend's @require_admin check can verify the role server-side.
 * Spread this into your fetch() headers, e.g.:
 *
 *   fetch(API_BASE, {
 *     method: "POST",
 *     headers: { "Content-Type": "application/json", ...authHeader() },
 *     body: JSON.stringify(payload),
 *   })
 */
export function authHeader() {
  const user = getCurrentUser();
  return user ? { "X-User-Role": user.role } : {};
}