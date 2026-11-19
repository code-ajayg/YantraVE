"""Persistent SQLite user database for YantraVE authentication.

Stores user accounts, bcrypt password hashes, roles and enabled status
in a single-node SQLite database. All writes use parameterized queries
and transactions. Usernames are enforced unique via a UNIQUE constraint.
"""

import logging
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

SCHEMA_VERSION = 1

DEFAULT_DB_PATH = "/var/lib/yantrave/users.db"

CREATE_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer',
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER PRIMARY KEY
);

INSERT OR IGNORE INTO schema_version (version) VALUES (?);
"""


class UserDatabase:
    """Thread-safe SQLite user store with schema versioning."""

    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path or DEFAULT_DB_PATH
        self._lock = threading.Lock()
        self._ensure_db_dir()
        self._initialize()

    def _ensure_db_dir(self) -> None:
        """Create the database directory with restricted permissions."""
        db_dir = os.path.dirname(self.db_path)
        if db_dir and not os.path.exists(db_dir):
            Path(db_dir).mkdir(parents=True, exist_ok=True)
            os.chmod(db_dir, 0o750)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _initialize(self) -> None:
        """Create schema and run migrations if needed."""
        with self._lock:
            conn = self._connect()
            try:
                conn.executescript(CREATE_SCHEMA_SQL)
                conn.commit()

                # Check current schema version
                row = conn.execute(
                    "SELECT version FROM schema_version ORDER BY version DESC LIMIT 1"
                ).fetchone()
                current_version = row["version"] if row else 0

                if current_version < SCHEMA_VERSION:
                    self._migrate(conn, current_version, SCHEMA_VERSION)
            finally:
                conn.close()

    def _migrate(self, conn: sqlite3.Connection, from_version: int, to_version: int) -> None:
        """Apply schema migrations. Preserves existing user data."""
        logger.info("Migrating user schema from version %d to %d", from_version, to_version)
        if from_version == 0 and to_version >= 1:
            # Initial schema already created above; nothing more to do.
            pass
        conn.execute(
            "UPDATE schema_version SET version = ? WHERE version = ?",
            (to_version, from_version),
        )
        conn.commit()

    def _row_to_dict(self, row: Optional[sqlite3.Row]) -> Optional[Dict[str, Any]]:
        if row is None:
            return None
        return {
            "id": row["id"],
            "username": row["username"],
            "password_hash": row["password_hash"],
            "role": row["role"],
            "enabled": bool(row["enabled"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def get_user(self, username: str) -> Optional[Dict[str, Any]]:
        """Retrieve a user by username."""
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT id, username, password_hash, role, enabled, created_at, updated_at "
                    "FROM users WHERE username = ?",
                    (username,),
                ).fetchone()
                return self._row_to_dict(row)
            finally:
                conn.close()

    def get_user_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        """Retrieve a user by ID."""
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT id, username, password_hash, role, enabled, created_at, updated_at "
                    "FROM users WHERE id = ?",
                    (user_id,),
                ).fetchone()
                return self._row_to_dict(row)
            finally:
                conn.close()

    def list_users(self) -> List[Dict[str, Any]]:
        """List all users (without password hashes)."""
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    "SELECT id, username, role, enabled, created_at, updated_at "
                    "FROM users ORDER BY username"
                ).fetchall()
                return [
                    {
                        "id": row["id"],
                        "username": row["username"],
                        "role": row["role"],
                        "enabled": bool(row["enabled"]),
                        "created_at": row["created_at"],
                        "updated_at": row["updated_at"],
                    }
                    for row in rows
                ]
            finally:
                conn.close()

    def user_exists(self, username: str) -> bool:
        """Check if a username already exists."""
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT 1 FROM users WHERE username = ? LIMIT 1",
                    (username,),
                ).fetchone()
                return row is not None
            finally:
                conn.close()

    def admin_exists(self) -> bool:
        """Check if any administrator account exists."""
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT 1 FROM users WHERE role = 'admin' AND enabled = 1 LIMIT 1"
                ).fetchone()
                return row is not None
            finally:
                conn.close()

    def create_user(
        self,
        username: str,
        password_hash: str,
        role: str = "viewer",
        enabled: bool = True,
    ) -> Optional[int]:
        """Create a new user. Returns the new user ID, or None if username exists.

        Uses a transaction for atomicity. Enforces unique usernames via
        the UNIQUE constraint; public registration is never allowed to
        create an administrator (caller must enforce this).
        """
        with self._lock:
            conn = self._connect()
            try:
                with conn:
                    cursor = conn.execute(
                        "INSERT INTO users (username, password_hash, role, enabled) "
                        "VALUES (?, ?, ?, ?)",
                        (username, password_hash, role, 1 if enabled else 0),
                    )
                    return cursor.lastrowid
            except sqlite3.IntegrityError:
                return None
            finally:
                conn.close()

    def update_password(self, username: str, password_hash: str) -> bool:
        """Update a user's password hash in a transaction."""
        with self._lock:
            conn = self._connect()
            try:
                with conn:
                    cursor = conn.execute(
                        "UPDATE users SET password_hash = ?, updated_at = datetime('now') "
                        "WHERE username = ? AND enabled = 1",
                        (password_hash, username),
                    )
                    return cursor.rowcount > 0
            finally:
                conn.close()

    def set_enabled(self, username: str, enabled: bool) -> bool:
        """Enable or disable a user account."""
        with self._lock:
            conn = self._connect()
            try:
                with conn:
                    cursor = conn.execute(
                        "UPDATE users SET enabled = ?, updated_at = datetime('now') "
                        "WHERE username = ?",
                        (1 if enabled else 0, username),
                    )
                    return cursor.rowcount > 0
            finally:
                conn.close()

    def delete_user(self, username: str) -> bool:
        """Delete a user account. Cannot delete the last administrator."""
        with self._lock:
            conn = self._connect()
            try:
                with conn:
                    # Prevent deleting the last administrator
                    user = self.get_user(username)
                    if user and user["role"] == "admin":
                        admin_count = conn.execute(
                            "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND enabled = 1"
                        ).fetchone()["cnt"]
                        if admin_count <= 1:
                            return False
                    cursor = conn.execute(
                        "DELETE FROM users WHERE username = ?",
                        (username,),
                    )
                    return cursor.rowcount > 0
            finally:
                conn.close()

    def close(self) -> None:
        """Placeholder for interface compatibility (SQLite connections are per-call)."""
        pass
