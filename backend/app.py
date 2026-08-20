"""
Receiver Sample Register — Backend (MySQL edition)
----------------------------------------------------
Replaces the SQLite backend with a proper MySQL 8 database,
compatible with MySQL Workbench 8.x.

Dependencies:
    pip install flask flask-cors PyMySQL

Configuration:
    Set the five DB_* environment variables below (or edit the
    DB_CONFIG dict directly) to match your MySQL Workbench connection.

Run with:
    python app.py
Server starts at:  http://127.0.0.1:5000
"""

import json
import os
from functools import wraps

import pymysql
import pymysql.cursors
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # allow React dev server (different port) to call this API

# ────────────────────────────────────────────────────────────
#  DATABASE CONFIG  ←  Local instance MySQL80
#  Matches:  root @ localhost:3306  (MySQL Workbench local connection)
#
#  ⚠️  ONLY thing you need to change: set your root password below.
#      If your root has NO password, leave it as an empty string "".
# ────────────────────────────────────────────────────────────
DB_CONFIG = {
    "host":        "127.0.0.1",          # localhost  (MySQL Workbench → localhost:3306)
    "port":        3306,
    "user":        "root",               # MySQL Workbench local user
    "password":    "rayonlab123",        # root password (reset via mysqld --skip-grant-tables)
    "database":    "receiver_sample_db", # created by receiver_sample_schema.sql
    "charset":     "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit":  False,
}

# ────────────────────────────────────────────────────────────
#  CAUSTIC REGISTER TC — separate database
#  Run caustic_register_db_schema.sql in MySQL Workbench to
#  create this database and its 5 tables before starting Flask.
# ────────────────────────────────────────────────────────────
CAUSTIC_TC_DB_CONFIG = {
    "host":        "127.0.0.1",
    "port":        3306,
    "user":        "root",
    "password":    "rayonlab123",
    "database":    "caustic_register_db",  # separate DB for this register
    "charset":     "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit":  False,
}

# ────────────────────────────────────────────────────────────
#  CAUSTIC REGISTER CSY — separate database
#  Run caustic_register_csy_schema.sql in MySQL Workbench to
#  create this database and its tables before starting Flask.
# ────────────────────────────────────────────────────────────
CAUSTIC_CSY_DB_CONFIG = {
    "host":        "127.0.0.1",
    "port":        3306,
    "user":        "root",
    "password":    "rayonlab123",
    "database":    "caustic_csy_db",  # separate DB for this register
    "charset":     "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit":  False,
}

# ────────────────────────────────────────────────────────────
#  The 12 fixed shift/time rows from the physical register.
# ────────────────────────────────────────────────────────────
ROW_DEFINITIONS = [
    {"shift": "A", "time": "07:30"},
    {"shift": "A", "time": "09:30"},
    {"shift": "A", "time": "11:30"},
    {"shift": "A", "time": "13:30"},
    {"shift": "A", "time": "15:30"},
    {"shift": "B", "time": "17:30"},
    {"shift": "B", "time": "19:30"},
    {"shift": "B", "time": "21:30"},
    {"shift": "B", "time": "23:30"},
    {"shift": "C", "time": "01:30"},
    {"shift": "C", "time": "03:30"},
    {"shift": "C", "time": "05:30"},
]

REGISTER_TYPES = {
    "auxiliary-register",
    "caustic-register-csy",
    "csy-register",
    "csy-process-register",
    "shift-report-tc",
    "spinbath-register",
    "spinning-register-tc",
    "viscose-register",
}

REGISTER_ROUTE_ALIASES = {
    "auxiliary-register": "Auxiliary Register",
    "spinbath-register": "Spinbath Register",
    "viscose-register": "Viscose Register",
    "csy-register": "CSY Process & Laboratory Register",
}

# ────────────────────────────────────────────────────────────
#  PRESET USERS  ←  exactly 3 people, hardcoded as requested.
#  role: "admin"  → can view AND edit every register
#  role: "viewer" → can view every register, cannot save/submit/delete
#
#  ⚠️  Change these usernames/passwords to whatever you actually
#      want before sharing this with your lab team.
# ────────────────────────────────────────────────────────────
USERS = {
    "admin":    {"password": "admin123",  "role": "admin",  "name": "Lab Admin"},
    "chemist1": {"password": "chem1pass", "role": "viewer", "name": "Chemist 1"},
    "chemist2": {"password": "chem2pass", "role": "viewer", "name": "Chemist 2"},
}


@app.route("/api/login", methods=["POST"])
def login():
    """
    Check a username/password against the preset USERS dict above.

    JSON body:  { "username": "admin", "password": "admin123" }

    On success, returns the user's role and display name. The frontend
    is responsible for remembering this (e.g. in sessionStorage) and
    sending it back on every subsequent request that needs to know
    whether the person is allowed to edit.

    NOTE: This is intentionally simple (no tokens, no encryption) to
    match a small, trusted, 3-person lab team on a local network. It is
    NOT meant to be exposed to the public internet as-is.
    """
    data = request.get_json()

    if not data or "username" not in data or "password" not in data:
        return jsonify({"error": "Missing 'username' or 'password'"}), 400

    username = data["username"].strip().lower()
    password = data["password"]

    user = USERS.get(username)

    if not user or user["password"] != password:
        return jsonify({"error": "Invalid username or password"}), 401

    return jsonify({
        "username": username,
        "name": user["name"],
        "role": user["role"],
    })


def require_admin(route_func):
    """
    Decorator for write routes (save / delete). Checks an 'X-User-Role'
    header sent by the frontend on every request. Viewers get blocked
    with a 403 even if they somehow call the API directly (e.g. via
    browser dev tools), not just when the Save/Submit buttons are
    hidden in the UI.
    """
    @wraps(route_func)
    def wrapper(*args, **kwargs):
        role = request.headers.get("X-User-Role", "")
        if role != "admin":
            return jsonify({
                "error": "Forbidden — only admin can save, submit, or delete."
            }), 403
        return route_func(*args, **kwargs)
    return wrapper


def get_db():
    """
    Open and return a new PyMySQL connection to receiver_sample_db.
    Always close it in a finally block in each route.
    """
    return pymysql.connect(**DB_CONFIG)


def get_caustic_db():
    """
    Open and return a new PyMySQL connection to caustic_register_db.
    Used exclusively by the Caustic Register TC routes.
    """
    return pymysql.connect(**CAUSTIC_TC_DB_CONFIG)


def get_caustic_csy_db():
    """
    Open and return a new PyMySQL connection to caustic_csy_db.
    Used exclusively by the Caustic Register CSY routes.
    """
    return pymysql.connect(**CAUSTIC_CSY_DB_CONFIG)


def ensure_generic_registers_table():
    """
    Create the JSON-backed register table used by broad form-style pages.
    This lets new register pages persist without a custom schema migration.
    """
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS generic_registers (
                    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    register_type VARCHAR(80) NOT NULL,
                    date DATE NOT NULL,
                    status VARCHAR(30) NOT NULL DEFAULT 'draft',
                    data_json LONGTEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (id),
                    UNIQUE KEY uq_generic_register_type_date (register_type, date)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@app.route("/api/health", methods=["GET"])
def health():
    """Quick liveness check — also verifies DB connectivity."""
    try:
        conn = get_db()
        conn.close()
        return jsonify({"status": "ok", "db": "connected"})
    except Exception as exc:
        return jsonify({"status": "error", "db": str(exc)}), 500


@app.route("/api/receiver-sample", methods=["POST"])
@require_admin
def save_register():
    data = request.get_json()

    if not data or "date" not in data or "rows" not in data:
        return jsonify({"error": "Missing 'date' or 'rows' in request"}), 400

    date   = data["date"]
    status = data.get("status", "draft")
    rows   = data["rows"]

    if len(rows) != len(ROW_DEFINITIONS):
        return jsonify({
            "error": f"Expected {len(ROW_DEFINITIONS)} rows, got {len(rows)}"
        }), 400

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO registers (date, status)
                VALUES (%s, %s)
                ON DUPLICATE KEY UPDATE
                    status     = VALUES(status),
                    updated_at = CURRENT_TIMESTAMP
                """,
                (date, status),
            )

            cur.execute("SELECT id FROM registers WHERE date = %s", (date,))
            register_id = cur.fetchone()["id"]

            cur.execute("DELETE FROM entries WHERE register_id = %s", (register_id,))

            insert_sql = """
                INSERT INTO entries
                    (register_id, row_index, shift, time,
                     specific_gravity, h2so4, znso4, calcined_time, ph)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            entry_rows = [
                (
                    register_id, i,
                    ROW_DEFINITIONS[i]["shift"],
                    ROW_DEFINITIONS[i]["time"],
                    rows[i].get("specific_gravity", ""),
                    rows[i].get("h2so4", ""),
                    rows[i].get("znso4", ""),
                    rows[i].get("calcined_time", ""),
                    rows[i].get("ph", ""),
                )
                for i in range(len(ROW_DEFINITIONS))
            ]
            cur.executemany(insert_sql, entry_rows)

        conn.commit()
        return jsonify({
            "message": "Saved successfully",
            "register_id": register_id,
            "status": status,
        })

    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/receiver-sample/<date>", methods=["GET"])
def get_register(date):
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM registers WHERE date = %s", (date,))
            register = cur.fetchone()

            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            cur.execute(
                "SELECT * FROM entries WHERE register_id = %s ORDER BY row_index ASC",
                (register["id"],),
            )
            entries = cur.fetchall()

        return jsonify({
            "date":       str(register["date"]),
            "status":     register["status"],
            "updated_at": str(register["updated_at"]),
            "rows":       entries,
        })
    finally:
        conn.close()


@app.route("/api/receiver-sample", methods=["GET"])
def list_registers():
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM registers ORDER BY date DESC")
            registers = cur.fetchall()

        for r in registers:
            r["date"]       = str(r["date"])
            r["created_at"] = str(r["created_at"])
            r["updated_at"] = str(r["updated_at"])

        return jsonify(registers)
    finally:
        conn.close()


@app.route("/api/receiver-sample/<date>", methods=["DELETE"])
@require_admin
def delete_register(date):
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM registers WHERE date = %s", (date,))
            register = cur.fetchone()

            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            cur.execute("DELETE FROM registers WHERE id = %s", (register["id"],))

        conn.commit()
        return jsonify({"message": "Deleted successfully"})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()




# ────────────────────────────────────────────────────────────
#  CAUSTIC REGISTER TC — normalized tables (mirrors the Receiver
#  Sample register's registers + entries pattern). One parent
#  table (caustic_tc_registers) plus four child tables, since
#  this register has four differently-shaped row groups instead
#  of Receiver Sample's single fixed 12-row list. Run
#  caustic_register_tc_schema.sql once to create all five tables.
# ────────────────────────────────────────────────────────────

CAUSTIC_TC_LYE_FIELDS = [
    "steep_time", "steep_bno", "steep_sample", "steep_naoh", "steep_na2co3",
    "diss_time", "diss_bno", "diss_sample", "diss_naoh", "diss_na2co3",
]
CAUSTIC_TC_LEFT_FIELDS = ["time", "naoh", "na2co3", "gpl"]
CAUSTIC_TC_RIGHT_FIELDS = ["naoh", "gpl", "heml"]
CAUSTIC_TC_CHEMIST_FIELDS = ["naoh", "gpl"]


@app.route("/api/caustic-register-tc", methods=["POST"])
@require_admin
def save_caustic_tc():
    payload = request.get_json()

    if not payload or "date" not in payload or "data" not in payload:
        return jsonify({"error": "Missing 'date' or 'data' in request"}), 400

    date   = payload["date"]
    status = payload.get("status", "draft")
    data   = payload["data"]

    lye_rows     = data.get("lyeRows", [])
    left_rows    = data.get("leftRows", [])
    right_rows   = data.get("rightRows", [])
    chemist_rows = data.get("chemistRows", [])
    shift_names  = data.get("shiftNames", {}) or {}

    conn = get_caustic_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO caustic_tc_registers
                    (date, status, shift_a_chemist, shift_b_chemist, shift_c_chemist)
                VALUES (%s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    status          = VALUES(status),
                    shift_a_chemist = VALUES(shift_a_chemist),
                    shift_b_chemist = VALUES(shift_b_chemist),
                    shift_c_chemist = VALUES(shift_c_chemist),
                    updated_at      = CURRENT_TIMESTAMP
                """,
                (
                    date, status,
                    shift_names.get("A", ""),
                    shift_names.get("B", ""),
                    shift_names.get("C", ""),
                ),
            )

            cur.execute("SELECT id FROM caustic_tc_registers WHERE date = %s", (date,))
            register_id = cur.fetchone()["id"]

            # Simplest way to keep child rows in sync: wipe and re-insert
            # everything for this register on every save.
            cur.execute("DELETE FROM caustic_tc_lye_rows     WHERE register_id = %s", (register_id,))
            cur.execute("DELETE FROM caustic_tc_left_rows    WHERE register_id = %s", (register_id,))
            cur.execute("DELETE FROM caustic_tc_right_rows   WHERE register_id = %s", (register_id,))
            cur.execute("DELETE FROM caustic_tc_chemist_rows WHERE register_id = %s", (register_id,))

            if lye_rows:
                cur.executemany(
                    """
                    INSERT INTO caustic_tc_lye_rows
                        (register_id, row_index, steep_time, steep_bno, steep_sample,
                         steep_naoh, steep_na2co3, diss_time, diss_bno, diss_sample,
                         diss_naoh, diss_na2co3)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    [
                        (register_id, i, *(r.get(f, "") for f in CAUSTIC_TC_LYE_FIELDS))
                        for i, r in enumerate(lye_rows)
                    ],
                )

            if left_rows:
                cur.executemany(
                    """
                    INSERT INTO caustic_tc_left_rows
                        (register_id, row_index, time, naoh, na2co3, gpl)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    [
                        (register_id, i, *(r.get(f, "") for f in CAUSTIC_TC_LEFT_FIELDS))
                        for i, r in enumerate(left_rows)
                    ],
                )

            if right_rows:
                cur.executemany(
                    """
                    INSERT INTO caustic_tc_right_rows
                        (register_id, row_index, naoh, gpl, heml)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    [
                        (register_id, i, *(r.get(f, "") for f in CAUSTIC_TC_RIGHT_FIELDS))
                        for i, r in enumerate(right_rows)
                    ],
                )

            if chemist_rows:
                cur.executemany(
                    """
                    INSERT INTO caustic_tc_chemist_rows
                        (register_id, row_index, naoh, gpl)
                    VALUES (%s, %s, %s, %s)
                    """,
                    [
                        (register_id, i, *(r.get(f, "") for f in CAUSTIC_TC_CHEMIST_FIELDS))
                        for i, r in enumerate(chemist_rows)
                    ],
                )

        conn.commit()
        return jsonify({
            "message": "Saved successfully",
            "register_id": register_id,
            "status": status,
        })
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/caustic-register-tc/<date>", methods=["GET"])
def get_caustic_tc(date):
    conn = get_caustic_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM caustic_tc_registers WHERE date = %s", (date,))
            register = cur.fetchone()

            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            register_id = register["id"]

            cur.execute(
                "SELECT * FROM caustic_tc_lye_rows WHERE register_id = %s ORDER BY row_index ASC",
                (register_id,),
            )
            lye_rows = cur.fetchall()

            cur.execute(
                "SELECT * FROM caustic_tc_left_rows WHERE register_id = %s ORDER BY row_index ASC",
                (register_id,),
            )
            left_rows = cur.fetchall()

            cur.execute(
                "SELECT * FROM caustic_tc_right_rows WHERE register_id = %s ORDER BY row_index ASC",
                (register_id,),
            )
            right_rows = cur.fetchall()

            cur.execute(
                "SELECT * FROM caustic_tc_chemist_rows WHERE register_id = %s ORDER BY row_index ASC",
                (register_id,),
            )
            chemist_rows = cur.fetchall()

        def _trim(rows, fields):
            return [{f: r.get(f, "") for f in fields} for r in rows]

        return jsonify({
            "date":       str(register["date"]),
            "status":     register["status"],
            "updated_at": str(register["updated_at"]),
            "data": {
                "lyeRows":     _trim(lye_rows, CAUSTIC_TC_LYE_FIELDS),
                "leftRows":    _trim(left_rows, CAUSTIC_TC_LEFT_FIELDS),
                "rightRows":   _trim(right_rows, CAUSTIC_TC_RIGHT_FIELDS),
                "chemistRows": _trim(chemist_rows, CAUSTIC_TC_CHEMIST_FIELDS),
                "shiftNames": {
                    "A": register["shift_a_chemist"],
                    "B": register["shift_b_chemist"],
                    "C": register["shift_c_chemist"],
                },
            },
        })
    finally:
        conn.close()


@app.route("/api/caustic-register-tc", methods=["GET"])
def list_caustic_tc():
    conn = get_caustic_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, date, status, updated_at
                FROM   caustic_tc_registers
                ORDER  BY date DESC
                """
            )
            registers = cur.fetchall()

        for r in registers:
            r["date"]       = str(r["date"])
            r["updated_at"] = str(r["updated_at"])

        return jsonify(registers)
    finally:
        conn.close()


@app.route("/api/caustic-register-tc/<date>", methods=["DELETE"])
@require_admin
def delete_caustic_tc(date):
    conn = get_caustic_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM caustic_tc_registers WHERE date = %s", (date,))
            register = cur.fetchone()

            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            # Child tables clean up automatically via ON DELETE CASCADE.
            cur.execute("DELETE FROM caustic_tc_registers WHERE id = %s", (register["id"],))

        conn.commit()
        return jsonify({"message": "Deleted successfully"})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


def _check_register_type(register_type):
    if register_type not in REGISTER_TYPES:
        return jsonify({
            "error": (
                f"Unknown register_type '{register_type}'. "
                f"Expected one of: {sorted(REGISTER_TYPES)}"
            )
        }), 404
    return None


@app.route("/api/register/<register_type>", methods=["POST"])
@require_admin
def save_generic_register(register_type):
    type_error = _check_register_type(register_type)
    if type_error:
        return type_error
    ensure_generic_registers_table()

    payload = request.get_json()
    if not payload or "date" not in payload or "data" not in payload:
        return jsonify({"error": "Missing 'date' or 'data' in request"}), 400

    date      = payload["date"]
    status    = payload.get("status", "draft")
    data_json = json.dumps(payload["data"])

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO generic_registers (register_type, date, status, data_json)
                VALUES (%s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    status     = VALUES(status),
                    data_json  = VALUES(data_json),
                    updated_at = CURRENT_TIMESTAMP
                """,
                (register_type, date, status, data_json),
            )

            cur.execute(
                "SELECT id FROM generic_registers WHERE register_type = %s AND date = %s",
                (register_type, date),
            )
            register_id = cur.fetchone()["id"]

        conn.commit()
        return jsonify({
            "message": "Saved successfully",
            "register_id": register_id,
            "status": status,
        })
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/register/<register_type>/<date>", methods=["GET"])
def get_generic_register(register_type, date):
    type_error = _check_register_type(register_type)
    if type_error:
        return type_error
    ensure_generic_registers_table()

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM generic_registers WHERE register_type = %s AND date = %s",
                (register_type, date),
            )
            register = cur.fetchone()

        if not register:
            return jsonify({"error": "No register found for this date"}), 404

        return jsonify({
            "date":       str(register["date"]),
            "status":     register["status"],
            "updated_at": str(register["updated_at"]),
            "data":       json.loads(register["data_json"]),
        })
    finally:
        conn.close()


@app.route("/api/register/<register_type>", methods=["GET"])
def list_generic_registers(register_type):
    type_error = _check_register_type(register_type)
    if type_error:
        return type_error
    ensure_generic_registers_table()

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, register_type, date, status, updated_at
                FROM   generic_registers
                WHERE  register_type = %s
                ORDER  BY date DESC
                """,
                (register_type,),
            )
            registers = cur.fetchall()

        for r in registers:
            r["date"]       = str(r["date"])
            r["updated_at"] = str(r["updated_at"])

        return jsonify(registers)
    finally:
        conn.close()


@app.route("/api/register/<register_type>/<date>", methods=["DELETE"])
@require_admin
def delete_generic_register(register_type, date):
    type_error = _check_register_type(register_type)
    if type_error:
        return type_error
    ensure_generic_registers_table()

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM generic_registers WHERE register_type = %s AND date = %s",
                (register_type, date),
            )
            register = cur.fetchone()

            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            cur.execute(
                "DELETE FROM generic_registers WHERE id = %s",
                (register["id"],),
            )

        conn.commit()
        return jsonify({"message": "Deleted successfully"})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()




# ────────────────────────────────────────────────────────────
#  CAUSTIC REGISTER CSY — normalized tables (separate database)
#  Tables: caustic_csy_registers (parent) + 4 child tables
# ────────────────────────────────────────────────────────────

@app.route("/api/<register_type>", methods=["POST"])
@require_admin
def save_register_alias(register_type):
    if register_type not in REGISTER_ROUTE_ALIASES:
        return jsonify({"error": "Unknown register endpoint"}), 404
    return save_generic_register(register_type)


@app.route("/api/<register_type>/<date>", methods=["GET"])
def get_register_alias(register_type, date):
    if register_type not in REGISTER_ROUTE_ALIASES:
        return jsonify({"error": "Unknown register endpoint"}), 404
    return get_generic_register(register_type, date)


@app.route("/api/<register_type>", methods=["GET"])
def list_register_alias(register_type):
    if register_type not in REGISTER_ROUTE_ALIASES:
        return jsonify({"error": "Unknown register endpoint"}), 404
    return list_generic_registers(register_type)


@app.route("/api/<register_type>/<date>", methods=["DELETE"])
@require_admin
def delete_register_alias(register_type, date):
    if register_type not in REGISTER_ROUTE_ALIASES:
        return jsonify({"error": "Unknown register endpoint"}), 404
    return delete_generic_register(register_type, date)


# ────────────────────────────────────────────────────────────
#  VISCOSE TC REGISTER — unlike every other register on this
#  server, ViscoseTC.jsx allows MULTIPLE saved snapshots per day
#  (the "Save Draft" / "Submit" buttons each add a brand new entry
#  to the report list — e.g. one per shift — instead of overwriting
#  a single per-date document). That doesn't fit the generic
#  one-row-per-date `generic_registers` table (which has a UNIQUE
#  KEY on register_type+date), so it gets its own table where every
#  save is its own row, identified by an auto-increment id.
# ────────────────────────────────────────────────────────────

def ensure_viscose_tc_table():
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS viscose_tc_reports (
                    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    date DATE NOT NULL,
                    status VARCHAR(30) NOT NULL DEFAULT 'Draft',
                    active_shift INT NOT NULL DEFAULT 0,
                    saved_at VARCHAR(60) NOT NULL DEFAULT '',
                    data_json LONGTEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@app.route("/api/viscose-tc", methods=["POST"])
@require_admin
def save_viscose_tc_report():
    ensure_viscose_tc_table()
    payload = request.get_json()
    if not payload or "date" not in payload or "data" not in payload:
        return jsonify({"error": "Missing 'date' or 'data' in request"}), 400

    date         = payload["date"]
    status       = payload.get("status", "Draft")
    data         = payload["data"]
    active_shift = data.get("activeShift", 0)
    saved_at     = data.get("saved_at", "")
    data_json    = json.dumps({
        "formData": data.get("formData", {}),
        "tableData": data.get("tableData", {}),
    })

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO viscose_tc_reports (date, status, active_shift, saved_at, data_json)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (date, status, active_shift, saved_at, data_json),
            )
            report_id = cur.lastrowid
        conn.commit()
        return jsonify({"message": "Saved successfully", "id": report_id, "status": status})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/viscose-tc", methods=["GET"])
def list_viscose_tc_reports():
    """
    Returns every saved report IN FULL (not just lightweight metadata,
    unlike the other registers' list endpoints) — ViscoseTC.jsx's
    dashboard chart and "Export All to Excel" both need every report's
    full formData/tableData to compute viscosity trends, so the list
    response mirrors exactly what used to live in localStorage.
    """
    ensure_viscose_tc_table()
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, date, status, active_shift, saved_at, data_json
                FROM   viscose_tc_reports
                ORDER  BY id DESC
                """
            )
            rows = cur.fetchall()

        reports = []
        for r in rows:
            data = json.loads(r["data_json"])
            reports.append({
                "id":          r["id"],
                "date":        str(r["date"]),
                "status":      r["status"],
                "activeShift": r["active_shift"],
                "saved_at":    r["saved_at"],
                "formData":    data.get("formData", {}),
                "tableData":   data.get("tableData", {}),
            })
        return jsonify(reports)
    finally:
        conn.close()


@app.route("/api/viscose-tc/<int:report_id>", methods=["GET"])
def get_viscose_tc_report(report_id):
    ensure_viscose_tc_table()
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM viscose_tc_reports WHERE id = %s", (report_id,))
            row = cur.fetchone()
        if not row:
            return jsonify({"error": "No report found with this id"}), 404
        data = json.loads(row["data_json"])
        return jsonify({
            "id":          row["id"],
            "date":        str(row["date"]),
            "status":      row["status"],
            "activeShift": row["active_shift"],
            "saved_at":    row["saved_at"],
            "formData":    data.get("formData", {}),
            "tableData":   data.get("tableData", {}),
        })
    finally:
        conn.close()


@app.route("/api/viscose-tc/<int:report_id>", methods=["DELETE"])
@require_admin
def delete_viscose_tc_report(report_id):
    ensure_viscose_tc_table()
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM viscose_tc_reports WHERE id = %s", (report_id,))
            if not cur.fetchone():
                return jsonify({"error": "No report found with this id"}), 404
            cur.execute("DELETE FROM viscose_tc_reports WHERE id = %s", (report_id,))
        conn.commit()
        return jsonify({"message": "Deleted successfully"})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


CAUSTIC_CSY_STEEP_FIELDS   = ["time", "bno", "sample", "naoh", "na2co3"]
CAUSTIC_CSY_DISS_FIELDS    = ["time", "bno", "sample", "naoh", "na2co3"]
CAUSTIC_CSY_LEFT_FIELDS    = ["time", "naoh", "na2co3", "gpl"]
CAUSTIC_CSY_RIGHT_FIELDS   = ["naoh", "gpl", "heml"]


@app.route("/api/caustic-register-csy", methods=["POST"])
@require_admin
def save_caustic_csy():
    payload = request.get_json()
    if not payload or "date" not in payload or "data" not in payload:
        return jsonify({"error": "Missing 'date' or 'data' in request"}), 400

    date   = payload["date"]
    status = payload.get("status", "draft")
    data   = payload["data"]

    steep_rows      = data.get("steepLyeRows", [])
    diss_rows       = data.get("dissolverLyeRows", [])
    left_rows       = data.get("additionalSamples", [])
    right_rows      = data.get("dissolverSamples", [])
    chemist         = data.get("chemist", {}) or {}
    shift_no        = data.get("shiftNo", "")

    conn = get_caustic_csy_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO caustic_csy_registers
                    (date, status, shift_no, shift_a_chemist, shift_b_chemist, shift_c_chemist)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    status          = VALUES(status),
                    shift_no        = VALUES(shift_no),
                    shift_a_chemist = VALUES(shift_a_chemist),
                    shift_b_chemist = VALUES(shift_b_chemist),
                    shift_c_chemist = VALUES(shift_c_chemist),
                    updated_at      = CURRENT_TIMESTAMP
                """,
                (date, status, shift_no,
                 chemist.get("A", ""), chemist.get("B", ""), chemist.get("C", "")),
            )
            cur.execute("SELECT id FROM caustic_csy_registers WHERE date = %s", (date,))
            register_id = cur.fetchone()["id"]

            for tbl in ("caustic_csy_steep_rows", "caustic_csy_diss_rows",
                        "caustic_csy_left_rows", "caustic_csy_right_rows"):
                cur.execute(f"DELETE FROM {tbl} WHERE register_id = %s", (register_id,))

            if steep_rows:
                cur.executemany(
                    """INSERT INTO caustic_csy_steep_rows
                       (register_id, row_index, time, bno, sample, naoh, na2co3)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                    [(register_id, i, *(r.get(f, "") for f in CAUSTIC_CSY_STEEP_FIELDS))
                     for i, r in enumerate(steep_rows)],
                )

            if diss_rows:
                cur.executemany(
                    """INSERT INTO caustic_csy_diss_rows
                       (register_id, row_index, time, bno, sample, naoh, na2co3)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                    [(register_id, i, *(r.get(f, "") for f in CAUSTIC_CSY_DISS_FIELDS))
                     for i, r in enumerate(diss_rows)],
                )

            if left_rows:
                cur.executemany(
                    """INSERT INTO caustic_csy_left_rows
                       (register_id, row_index, time, naoh, na2co3, gpl)
                       VALUES (%s, %s, %s, %s, %s, %s)""",
                    [(register_id, i, *(r.get(f, "") for f in CAUSTIC_CSY_LEFT_FIELDS))
                     for i, r in enumerate(left_rows)],
                )

            if right_rows:
                cur.executemany(
                    """INSERT INTO caustic_csy_right_rows
                       (register_id, row_index, naoh, gpl, heml)
                       VALUES (%s, %s, %s, %s, %s)""",
                    [(register_id, i, *(r.get(f, "") for f in CAUSTIC_CSY_RIGHT_FIELDS))
                     for i, r in enumerate(right_rows)],
                )

        conn.commit()
        return jsonify({"message": "Saved successfully", "register_id": register_id, "status": status})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/caustic-register-csy/<date>", methods=["GET"])
def get_caustic_csy(date):
    conn = get_caustic_csy_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM caustic_csy_registers WHERE date = %s", (date,))
            register = cur.fetchone()
            if not register:
                return jsonify({"error": "No register found for this date"}), 404

            rid = register["id"]

            cur.execute("SELECT * FROM caustic_csy_steep_rows WHERE register_id = %s ORDER BY row_index", (rid,))
            steep = cur.fetchall()
            cur.execute("SELECT * FROM caustic_csy_diss_rows  WHERE register_id = %s ORDER BY row_index", (rid,))
            diss  = cur.fetchall()
            cur.execute("SELECT * FROM caustic_csy_left_rows  WHERE register_id = %s ORDER BY row_index", (rid,))
            left  = cur.fetchall()
            cur.execute("SELECT * FROM caustic_csy_right_rows WHERE register_id = %s ORDER BY row_index", (rid,))
            right = cur.fetchall()

        def _trim(rows, fields):
            return [{f: r.get(f, "") for f in fields} for r in rows]

        return jsonify({
            "date":       str(register["date"]),
            "status":     register["status"],
            "updated_at": str(register["updated_at"]),
            "data": {
                "shiftNo":         register["shift_no"],
                "steepLyeRows":    _trim(steep, CAUSTIC_CSY_STEEP_FIELDS),
                "dissolverLyeRows": _trim(diss,  CAUSTIC_CSY_DISS_FIELDS),
                "additionalSamples": _trim(left, CAUSTIC_CSY_LEFT_FIELDS),
                "dissolverSamples":  _trim(right, CAUSTIC_CSY_RIGHT_FIELDS),
                "chemist": {
                    "A": register["shift_a_chemist"],
                    "B": register["shift_b_chemist"],
                    "C": register["shift_c_chemist"],
                },
            },
        })
    finally:
        conn.close()


@app.route("/api/caustic-register-csy", methods=["GET"])
def list_caustic_csy():
    conn = get_caustic_csy_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, date, status, updated_at FROM caustic_csy_registers ORDER BY date DESC"
            )
            registers = cur.fetchall()
        for r in registers:
            r["date"]       = str(r["date"])
            r["updated_at"] = str(r["updated_at"])
        return jsonify(registers)
    finally:
        conn.close()


@app.route("/api/caustic-register-csy/<date>", methods=["DELETE"])
@require_admin
def delete_caustic_csy(date):
    conn = get_caustic_csy_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM caustic_csy_registers WHERE date = %s", (date,))
            register = cur.fetchone()
            if not register:
                return jsonify({"error": "No register found for this date"}), 404
            cur.execute("DELETE FROM caustic_csy_registers WHERE id = %s", (register["id"],))
        conn.commit()
        return jsonify({"message": "Deleted successfully"})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


if __name__ == "__main__":
    print("=" * 55)
    print("  Chemical Lab — Flask Backend")
    print("=" * 55)
    print(f"  MySQL  :  {DB_CONFIG['host']}:{DB_CONFIG['port']}")
    print(f"  User   :  {DB_CONFIG['user']}")
    print(f"  DB 1   :  {DB_CONFIG['database']}  (Receiver Sample)")
    print(f"  DB 2   :  {CAUSTIC_TC_DB_CONFIG['database']}  (Caustic Register TC)")
    print(f"  DB 3   :  {CAUSTIC_CSY_DB_CONFIG['database']}  (Caustic Register CSY)")
    print("-" * 55)
    print("  API endpoints:")
    print("    GET/POST   /api/receiver-sample")
    print("    GET/DELETE /api/receiver-sample/<date>")
    print("    GET/POST   /api/caustic-register-tc")
    print("    GET/DELETE /api/caustic-register-tc/<date>")
    print("    GET/POST   /api/caustic-register-csy")
    print("    GET/DELETE /api/caustic-register-csy/<date>")
    print("    GET/POST   /api/register/<type>")
    print("    GET/DELETE /api/register/<type>/<date>")
    print("    GET/POST   /api/viscose-tc           (multi-row-per-day report list)")
    print("    GET/DELETE /api/viscose-tc/<id>")
    print("    GET        /api/health")
    print("-" * 55)
    print("  Generic (JSON-blob) register types — /api/register/<type>:")
    for rt in sorted(REGISTER_TYPES):
        print(f"    - {rt}")
    print("-" * 55)
    print("  Short-URL aliases — /api/<alias> instead of /api/register/<type>:")
    for alias, label in sorted(REGISTER_ROUTE_ALIASES.items()):
        print(f"    - /api/{alias:<22} -> {label}")

    print("=" * 55)
    print("  Server -> http://127.0.0.1:5000")
    print("=" * 55)




    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )