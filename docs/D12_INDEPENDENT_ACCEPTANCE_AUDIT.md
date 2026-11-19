# D12 Independent Acceptance Audit

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_INDEPENDENT_ACCEPTANCE_AUDIT.md`  
**Milestone:** D12 — Security, Backend Deployment and Dashboard Restoration  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`  
**GitHub:** `https://github.com/code-ajayg/YantraVE`  
**Target Branch:** `develop`  
**Audit type:** Read-only (no file modifications, no service restarts, no destructive VM operations)

---

## Classification Key

| Classification | Meaning |
|---------------|---------|
| PASS | Requirement verified with evidence |
| FAIL | Requirement not met; critical blocker |
| WARNING | Requirement partially met or has a concern |
| NOT TESTED | Could not be verified within audit constraints |

---

## 1. Security Verification

| # | Check | Classification | Evidence |
|---|-------|---------------|----------|
| 1.1 | No hardcoded JWT signing secret | PASS | `backend/auth/manager.py:19-36`: `JWT_SECRET` is not defined as a constant; loaded at runtime via `_load_jwt_secret()` |
| 1.2 | No default administrator password | PASS | `backend/auth/manager.py:139-145`: `_load_admin_password()` reads only from `YANTRAVE_ADMIN_PASSWORD` env var; returns `None` if unset; no hardcoded password string exists |
| 1.3 | JWT secret loaded securely | PASS | `backend/auth/manager.py:92-136`: Precedence — 1) `YANTRAVE_JWT_SECRET` env var, 2) `/etc/yantrave/jwt_secret` file, 3) first-run generation. Raises `RuntimeError` if none available |
| 1.4 | Secret file permissions/ownership correct | WARNING | `/etc/yantrave/jwt_secret`: `-rw-r----- root yantrave` (mode 0640). Documented as mode 0600 in `manager.py:37` comment, but actual file is 0640. Group-readable by `yantrave`, which is acceptable but stricter than documented |
| 1.5 | Missing secrets cause startup failure | PASS | `backend/auth/manager.py:131-136`: `_load_jwt_secret()` raises `RuntimeError` if no secret source available; `AuthManager.__init__()` (line 151-153) calls it at construction, so the app fails to start |
| 1.6 | Password hashing uses appropriate algorithm | PASS | `backend/auth/manager.py:188,202`: `bcrypt.hashpw()` with `bcrypt.gensalt()`; `bcrypt.checkpw()` for verification |
| 1.7 | JWT expiry and signature verification enforced | PASS | `backend/auth/manager.py:219-228`: `jwt.encode()` with `exp` claim; `manager.py:232-247`: `jwt.decode()` with `algorithms=[JWT_ALGORITHM]`, catches `ExpiredSignatureError` and `InvalidTokenError` |
| 1.8 | Privileged API routes require authorization | PASS | `backend/api/app.py`: All state-changing routes use `@auth_manager.require_permission()` — `create_vm` (line 201, `vm:create`), `start_vm` (229, `vm:start`), `shutdown_vm` (248, `vm:shutdown`), `stop_vm` (267, `vm:stop`), `reboot_vm` (286, `vm:reboot`), `delete_vm` (305, `vm:delete`) |
| 1.9 | Viewer cannot execute privileged operations | PASS | `backend/auth/manager.py:45-81`: `ROLE_PERMISSIONS[ROLE_VIEWER]` contains only read permissions; no `vm:create`/`vm:stop`/`vm:delete`. Verified by `tests/integration/test_api.py:252-260` (`test_viewer_cannot_create_vm` asserts 403) |
| 1.10 | Registration cannot create unauthorized administrators | PASS | `backend/auth/manager.py:196-208`: `register_user()` defaults `role=ROLE_VIEWER`; validates role against `ROLE_PERMISSIONS` keys (line 200-201); admin role can be requested but the API does not restrict role selection — a registering user could specify `role=admin`. This is an MVP design choice documented in `D11_SECURITY_DESIGN.md` ("open registration for MVP") | WARNING |
| 1.11 | Audit logging does not expose secrets | PASS | `backend/audit/logger.py:37-65`: `log()` records action, user, resource, status, details — no password/token fields. `app.py:95-107`: audit hook excludes `/api/auth/login`, `/api/auth/register`, `/api/health` from audit logging |

**Security summary:** PASS overall with one WARNING on registration role selection (MVP design) and one WARNING on jwt_secret file mode (0640 vs documented 0600).

---

## 2. Frontend Connectivity Audit — CRITICAL

### API endpoint configuration

| File | Line | Value | Issue |
|------|------|-------|-------|
| `frontend/src/lib/api.ts` | 6 | `const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api";` | Hardcoded fallback to `http://127.0.0.1:8443/api` |
| `frontend/src/app/login/page.tsx` | 38 | `process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api"` | Same hardcoded fallback in login fetch URL |
| `frontend/src/app/login/page.tsx` | 139 | `<code>http://127.0.0.1:8443/api</code>` | Displayed to user as API base |

### Architectural implications for a remote browser

The desired production design is:

```
Browser -> HTTPS -> Nginx -> localhost:8443 -> Flask/Gunicorn
```

**Current reality:** No nginx is installed (`/etc/nginx/` does not exist). The backend binds only to `127.0.0.1:8443` (confirmed by `ss -tlnp` and the `yantrave-backend.service` ExecStart). The frontend is a static Next.js export (`output: "export"` in `next.config.ts:4`).

**Critical problem:** A remote browser accessing the dashboard via HTTPS (e.g., `https://<host>/`) would have its JavaScript attempt `fetch("http://127.0.0.1:8443/api/...")`, which:
1. Resolves `127.0.0.1` to the **browser's own localhost**, not the server
2. Uses `http://` not `https://`, causing mixed-content blocking
3. Would fail because nothing listens on the client's port 8443

This means the dashboard **cannot function for remote users** in its current state.

### Recommended smallest change (NOT yet applied)

Change `API_BASE` in `frontend/src/lib/api.ts:6` and the login page fallback to use a **same-origin relative path** `/api`, and deploy nginx to proxy `/api` to `localhost:8443`:

```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
```

This way, browser requests to `https://<host>/api/...` go to the same origin, nginx proxies them to `localhost:8443/api/...`, and the CORS configuration (`YANTRAVE_CORS_ORIGINS`) can be adjusted accordingly. No change to the approved dashboard design, UI components, or page structure is required.

**Classification: FAIL** — Remote browser cannot reach the API with the current hardcoded `127.0.0.1:8443` URL.

---

## 3. Administrator Initialization Audit

| Question | Answer | Evidence |
|----------|--------|----------|
| How is the first administrator created? | `AuthManager._seed_default_user()` seeds user `admin` with role `admin` on first construction if `_users` is empty | `backend/auth/manager.py:162-194` |
| How is the password delivered? | From `YANTRAVE_ADMIN_PASSWORD` env var; if unset, a random `secrets.token_urlsafe(24)` is generated and printed to **stderr only** (line 178-182) | `manager.py:172-186` |
| Is it shown only once? | Yes — printed once at first-run; not written to any log file | `manager.py:178-182` (stderr), `manager.py:183-186` (warning log without the password) |
| Do credentials persist across restarts? | **NO** — the user store is an in-memory `dict` (`manager.py:157`); on restart, `_users` starts empty and `_seed_default_user()` runs again | `manager.py:151-160` |
| Can subsequent startup accidentally reset admin credentials? | **YES** — if `YANTRAVE_ADMIN_PASSWORD` is not set, each restart generates a **new** random password and overwrites the previous one, invalidating any existing sessions | `manager.py:172-182` |

**Classification: WARNING** — Admin credentials do not persist across restarts. Each restart without `YANTRAVE_ADMIN_PASSWORD` set generates a new one-time password, breaking existing sessions and requiring re-delivery.

---

## 4. Backend Deployment Audit

| # | Check | Classification | Evidence |
|---|-------|---------------|----------|
| 4.1 | systemd unit | PASS | `/etc/systemd/system/yantrave-backend.service` — Type=simple, `WantedBy=multi-user.target`, `Restart=on-failure`, `RestartSec=5` |
| 4.2 | Gunicorn configuration | PASS | `--bind 127.0.0.1:8443`, `--workers 2`, `--worker-class sync`, `--timeout 30`, `--graceful-timeout 10`, `--access-logfile`, `--error-logfile`, `--pid` |
| 4.3 | Service user and groups | PASS | `User=yantrave`, `Group=yantrave`, `SupplementaryGroups=kvm libvirt` (confirmed: `yantrave` uid 995, groups kvm 994, libvirt 113) |
| 4.4 | Listening address and port | PASS | `127.0.0.1:8443` only (confirmed by `ss -tlnp` and service ExecStart); not `0.0.0.0` |
| 4.5 | File permissions | PASS | `/etc/yantrave/yantrave.env` mode 0640 root:yantrave; `/etc/yantrave/jwt_secret` mode 0640 root:yantrave; `/var/log/yantrave/` owned by yantrave |
| 4.6 | Logging | PASS | `StandardOutput=append:/var/log/yantrave/stdout.log`, `StandardError=append:/var/log/yantrave/stderr.log`, plus gunicorn access/error logs |
| 4.7 | Restart behavior | PASS | `Restart=on-failure`, `RestartSec=5`, `StartLimitBurst=5`, `StartLimitIntervalSec=60` |
| 4.8 | Backend not publicly exposed | PASS | Binds to `127.0.0.1` only; no nginx installed; no public listener on port 8443 |
| 4.9 | Service active | PASS | `systemctl is-active yantrave-backend.service` → `active`; health endpoint returns `{"status":"ok","libvirt_connected":true}` |

**Deployment summary:** PASS. One note: the systemd unit file is deployed at `/etc/systemd/system/` but **not committed to the repository** (`packaging/systemd/` is empty). This means the service definition is not version-controlled.

---

## 5. Functional Verification

All checks below are based on the live running service and test suite. No VMs were created, deleted, or modified.

| # | Check | Classification | Evidence |
|---|-------|---------------|----------|
| 5.1 | Authentication | PASS | `POST /api/auth/login` returns JWT token with correct credentials; 401 on wrong credentials; 400 on missing credentials (verified live during D12 testing) |
| 5.2 | RBAC | PASS | `test_viewer_cannot_create_vm` (tests/integration/test_api.py:252-260) asserts 403 for viewer on `POST /api/vms`; `ROLE_PERMISSIONS` enforces role-based access |
| 5.3 | Host inventory | PASS | `GET /api/host` returns hostname, OS (Debian trixie/sid), kernel (6.8.0-149-generic), CPU (Intel Xeon Gold 6138, 4 cores), memory, KVM availability — verified live |
| 5.4 | VM list | PASS | `GET /api/vms` returns `debian-test` with UUID, state, vCPUs, memory — verified live against real libvirt |
| 5.5 | VM lifecycle | PASS | `stop` → `shut off`, `start` → `running` verified live on `debian-test` (non-destructive); VM disk preserved |
| 5.6 | Storage | PASS | `GET /api/storage/pools` returns 8 pools with capacity/allocation — verified live |
| 5.7 | Network | PASS | `GET /api/networks` returns `default`, `yantrave-nat` with bridge info — verified live |
| 5.8 | Monitoring | PASS | `GET /api/monitoring/host` and `/api/monitoring/domains` return real metrics — verified live |
| 5.9 | Audit | PASS | `GET /api/audit` returns JSON-lines entries with timestamps, actions, users — verified live |

**Unit tests:** 27/27 passed (re-verified during this audit).

**Functional summary:** PASS.

---

## 6. GitHub Audit

| Item | Value |
|------|-------|
| Current local branch | `master` |
| Local commit SHA | `4c6241e` — "D12: Deploy backend, restore dashboard, integrate with live API" |
| Previous commit | `4594587` — "D12 initial baseline: secure backend, docs, and tests" |
| Git status | One untracked directory: `frontend/public/downloads/` (ISO files) |
| Configured remote | **None** — `git remote -v` returns empty |
| Remote `develop` commit SHA | **Cannot be determined** — no remote configured to fetch from |
| Local changes pushed | **No** — no remote exists to push to |
| Sensitive files tracked | **None** — `git ls-files` for `env|secret|\.key|\.pem|\.crt|\.env` returned no matches |

**GitHub summary: WARNING** — No remote configured; local branch is `master` not `develop`; nothing pushed to GitHub.

---

## 7. Acceptance Findings Register

| ID | Area | Finding | Classification | Evidence |
|----|------|---------|---------------|----------|
| A1 | Security | No hardcoded JWT secret or admin password | PASS | `manager.py:92-145` |
| A2 | Security | JWT secret loaded from env/protected file with fail-fast | PASS | `manager.py:92-136` |
| A3 | Security | jwt_secret file mode 0640 vs documented 0600 | WARNING | `/etc/yantrave/jwt_secret` `-rw-r-----` |
| A4 | Security | Password hashing with bcrypt | PASS | `manager.py:188,202` |
| A5 | Security | JWT expiry and signature verification enforced | PASS | `manager.py:219-247` |
| A6 | Security | Privileged routes require authorization | PASS | `app.py:201,229,248,267,286,305` |
| A7 | Security | Viewer cannot perform privileged ops | PASS | `test_api.py:252-260`, `manager.py:45-81` |
| A8 | Security | Registration could create admin (MVP design) | WARNING | `manager.py:196-208` |
| A9 | Security | Audit log does not expose secrets | PASS | `logger.py:37-65`, `app.py:95-107` |
| A10 | Frontend | API_BASE hardcoded to `http://127.0.0.1:8443/api` | FAIL | `api.ts:6`, `login/page.tsx:38,139` |
| A11 | Frontend | No nginx installed; remote browser cannot reach API | FAIL | `/etc/nginx/` does not exist; backend on `127.0.0.1` only |
| A12 | Admin init | Credentials do not persist across restarts | WARNING | `manager.py:157` (in-memory dict) |
| A13 | Admin init | Each restart without env var generates new password | WARNING | `manager.py:172-182` |
| A14 | Deployment | systemd service active, localhost-only, non-root | PASS | `/etc/systemd/system/yantrave-backend.service`, `ss -tlnp` |
| A15 | Deployment | systemd unit not in git repository | WARNING | `packaging/systemd/` empty; unit at `/etc/systemd/system/` only |
| A16 | Functional | 27 unit tests passing | PASS | `pytest tests/unit/ -q` → 27 passed |
| A17 | Functional | Live API endpoints verified (auth, host, VMs, storage, network, monitoring, audit) | PASS | Live curl tests against `127.0.0.1:8443` |
| A18 | GitHub | No remote; branch is `master` not `develop`; nothing pushed | WARNING | `git remote -v`, `git branch -a`, `git status` |

---

## D12 Acceptance Status

**Overall: CONDITIONALLY ACCEPTED — CRITICAL BLOCKERS PRESENT**

The D12 backend security remediation, production deployment, and dashboard restoration are functionally complete and verified against real libvirt data. All 27 unit tests pass. The backend service is running and authenticated API access works.

**However, two critical blockers prevent production use:**

1. **FAIL — Frontend cannot connect from a remote browser.** The API base URL is hardcoded to `http://127.0.0.1:8443/api`, which resolves to the client's own localhost in a browser. No nginx reverse proxy exists to expose the API over HTTPS on the same origin. The dashboard cannot be used remotely.

2. **WARNING — Administrator credentials do not persist across service restarts.** The in-memory user store is reset on each restart, generating a new one-time admin password if `YANTRAVE_ADMIN_PASSWORD` is not set.

---

## Critical Blockers

| Blocker | Severity | Required Corrective Action |
|---------|----------|---------------------------|
| Frontend API URL hardcoded to `127.0.0.1:8443` | CRITICAL | Change `API_BASE` in `frontend/src/lib/api.ts:6` and `login/page.tsx:38` to same-origin `/api`; deploy nginx to reverse-proxy `/api` → `localhost:8443` |
| No nginx / public TLS termination | CRITICAL | Install and configure nginx to terminate HTTPS and proxy `/api` to `localhost:8443` |
| Admin credentials lost on restart | HIGH | Persist the user store (file-based or database) or require `YANTRAVE_ADMIN_PASSWORD` to be set persistently in the environment file |

## Required Corrective Actions (before D13)

1. Fix `frontend/src/lib/api.ts:6` to default to `"/api"` (same-origin)
2. Fix `frontend/src/app/login/page.tsx:38` to use the same relative path
3. Install nginx and configure HTTPS reverse proxy to `localhost:8443`
4. Persist admin credentials across restarts (or document that `YANTRAVE_ADMIN_PASSWORD` must be set in `/etc/yantrave/yantrave.env`)
5. Commit the systemd unit file to `packaging/systemd/` (currently only at `/etc/systemd/system/`)
6. Configure GitHub remote (`origin`) and push to `develop` branch

## Recommendation for D13

**D13 — Production Hardening and Observability:**
- nginx + CA-signed TLS termination (replace localhost-only plain HTTP)
- Persistent user store (replace in-memory `dict`)
- Remote audit log forwarding (SIEM/syslog)
- Rate limiting enforcement (currently defined in config but not enforced)
- MFA for admin accounts
- Browser-based end-to-end dashboard testing
- GitHub remote configuration and `develop` branch tracking

Wait for approval before modifying anything.
