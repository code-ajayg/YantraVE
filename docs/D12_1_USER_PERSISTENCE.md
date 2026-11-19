# D12.1: User Persistence

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_1_USER_PERSISTENCE.md`  
**Milestone:** D12.1 — Critical Remediation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Overview

The D12 acceptance audit identified that administrator credentials were stored in an
in-memory Python dictionary and did not survive service restarts. D12.1 replaces this with
a persistent SQLite user database (`/var/lib/yantrave/users.db`).

## 2. Database

### 2.1 Location and Permissions

| Path | Owner | Mode | Purpose |
|------|-------|------|---------|
| `/var/lib/yantrave/users.db` | yantrave:yantrave | 0600 | SQLite user database |
| `/var/lib/yantrave/` | yantrave:yantrave | 0750 | Database directory |

The database file is owned by the `yantrave` service account with mode 0600 (owner read/write
only). The directory is mode 0750 (owner rwx, group rx, no others).

### 2.2 Schema

```sql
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

INSERT OR IGNORE INTO schema_version (version) VALUES (1);
```

### 2.3 Schema Versioning

`SCHEMA_VERSION = 1` in `backend/auth/user_db.py`. Migrations are handled by the
`_migrate()` method, which preserves existing user data. Future schema changes increment
`SCHEMA_VERSION` and add migration logic.

## 3. Code

### 3.1 `backend/auth/user_db.py` (new file)

Thread-safe SQLite user store with:
- Parameterized SQL queries (no string interpolation)
- Transactions for account creation and password updates
- UNIQUE constraint on usernames
- Schema versioning with migration support
- Per-connection SQLite access (thread-safe via lock)
- Methods: `get_user`, `get_user_by_id`, `list_users`, `user_exists`, `admin_exists`,
  `create_user`, `update_password`, `set_enabled`, `delete_user`

### 3.2 `backend/auth/manager.py` (modified)

`AuthManager` now uses `UserDatabase` instead of an in-memory dict:
- `self._db = UserDatabase(db_path=db_path)` where `db_path` resolves from parameter >
  `YANTRAVE_USER_DB_PATH` env var > default `/var/lib/yantrave/users.db`
- `_seed_default_user()` checks `admin_exists()` before seeding — only creates admin when
  no administrator exists
- Admin password is NOT regenerated on subsequent restarts (user persists in DB)
- `register_user()` forces `REGISTRATION_DEFAULT_ROLE` (viewer) regardless of caller input
  — public registration cannot create administrators
- Password hashing with bcrypt (unchanged)
- JWT signing secret handling separate from user database (unchanged)

### 3.3 `backend/api/config.py` (modified)

Added `USER_DB_PATH` configuration:
```python
USER_DB_PATH = os.environ.get("YANTRAVE_USER_DB_PATH", "/var/lib/yantrave/users.db")
```

## 4. Administrator Initialization

| Scenario | Behavior |
|----------|----------|
| First start, no admin exists, `YANTRAVE_ADMIN_PASSWORD` set | Admin created with that password |
| First start, no admin exists, env var unset | Random password generated, printed to stderr once |
| Restart, admin already exists | Admin NOT re-seeded; existing credentials preserved |
| Restart, admin exists, `YANTRAVE_ADMIN_PASSWORD` set | Env var ignored; existing password preserved |

The administrator password is never logged. One-time generated passwords are written to
stderr only (captured by systemd `StandardError=append:/var/log/yantrave/stderr.log`).

## 5. Registration Security

- Public registration defaults to `viewer` role (least privilege)
- The `role` parameter in registration requests is ignored — caller cannot escalate
  privileges via request parameters
- Admin/operator roles can only be created by directly writing to the database
  (admin operational path, not public API)
- Duplicate usernames rejected via SQLite UNIQUE constraint

## 6. Verification

| Test | Result |
|------|--------|
| 13 auth unit tests (including persistence) | PASS |
| 26 integration tests (login, RBAC, registration) | PASS |
| Admin credentials survive service restart | PASS |
| Public registration cannot create admin | PASS |
| Disabled users cannot authenticate | PASS |
| Cannot delete last administrator | PASS |

## 7. Recovery

If the administrator password is lost:
1. Stop the service: `sudo systemctl stop yantrave-backend`
2. Delete the admin user from the database or update the password hash directly
3. Set `YANTRAVE_ADMIN_PASSWORD` in `/etc/yantrave/yantrave.env`
4. Restart: `sudo systemctl start yantrave-backend`
5. If no admin exists, the service will seed a new one on startup
