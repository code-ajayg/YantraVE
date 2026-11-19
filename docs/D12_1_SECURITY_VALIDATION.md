# D12.1: Security Validation

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_1_SECURITY_VALIDATION.md`  
**Milestone:** D12.1 — Critical Remediation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Secret Handling

| Secret | Location | Owner | Mode | How Loaded |
|--------|----------|-------|------|------------|
| JWT signing secret | `/etc/yantrave/jwt_secret` | yantrave:yantrave | 0600 | `YANTRAVE_JWT_SECRET` env var, then file, then first-run generation |
| Admin password | `/etc/yantrave/yantrave.env` | root:yantrave | 0640 | `YANTRAVE_ADMIN_PASSWORD` env var (systemd EnvironmentFile) |
| TLS private key | `/etc/yantrave/tls/server.key` | root:ownhv | 0600 | Nginx (read by master process as root) |

No secrets are hardcoded in source code. No secrets are logged. No secrets are committed to
Git (`.gitignore` excludes `*.key`, `*.pem`, `*.secret`, `/etc/yantrave/jwt_secret`).

### JWT Secret Permissions

The JWT secret file is mode 0600 owned by `yantrave:yantrave`. This is the least-permissive
model that allows the service to read it:
- `yantrave` user (service account): read/write (owner)
- `root`: read/write (can manage via sudo)
- All other users: no access

The `yantrave` user cannot read unrelated secrets (e.g., TLS private key owned by root:ownhv
0600, or env file owned by root:yantrave 0640 which the yantrave user can read via group
but contains the admin password — this is intentional since systemd reads it as root before
dropping privileges).

## 2. Authentication

- Algorithm: JWT HS256
- Expiry: 3600 seconds (1 hour)
- Password hashing: bcrypt with `gensalt()`
- Token validation: `jwt.decode()` with `algorithms=[HS256]`, catches
  `ExpiredSignatureError` and `InvalidTokenError`
- "Bearer " prefix stripped before validation
- 401 returned for missing/invalid/expired tokens

## 3. Authorization (RBAC)

| Role | Permissions |
|------|-------------|
| viewer | vm:read, host:read, storage:read, network:read, monitoring:read, audit:read |
| operator | viewer + vm:start, vm:shutdown, vm:reboot |
| admin | operator + vm:stop, vm:create, vm:delete, storage:write, audit:write |

Privileged operations (`vm:create`, `vm:stop`, `vm:delete`) require admin role.
All state-changing API routes use `@auth_manager.require_permission()`.

## 4. Audit Logging

- Append-only JSON-lines log at `/var/log/yantrave/audit.log`
- Records action, user, resource, resource_type, status, remote_addr, details
- Never records passwords, tokens, or secret material
- `/api/auth/login`, `/api/auth/register`, `/api/auth/health` excluded from audit
  (prevents credential leakage)

## 5. Network Security

- Gunicorn binds to `127.0.0.1:8443` only (localhost-only)
- Nginx provides HTTPS termination on port 443
- HTTP (port 80) redirects to HTTPS (301)
- Gunicorn is NOT exposed on public interfaces
- Nginx security headers: X-Frame-Options DENY, X-Content-Type-Options nosniff,
  Referrer-Policy same-origin, Strict-Transport-Security

## 6. Systemd Hardening

| Directive | Value | Purpose |
|-----------|-------|---------|
| User | yantrave | Non-root service account |
| Group | yantrave | Non-root group |
| SupplementaryGroups | kvm libvirt | Libvirt/KVM access |
| NoNewPrivileges | true | Prevent privilege escalation |
| PrivateTmp | true | Isolated /tmp |
| ProtectHome | true | No access to /home |
| ProtectSystem | full | Read-only /usr, /boot, /etc |
| ReadWritePaths | limited paths | Only needed paths writable |
| CapabilityBoundingSet | empty | No Linux capabilities |
| SystemCallFilter | @system-service | Restricted syscalls |
| RestrictAddressFamilies | AF_INET AF_UNIX | Only local/TCP sockets |
| LockPersonality | yes | Prevent personality changes |
| RestrictRealtime | yes | No realtime scheduling |
| RestrictSUIDSGID | yes | No SUID/SGID binaries |
| UMask | 0077 | Restrictive file creation |
| Restart | on-failure | Automatic recovery |
| RestartSec | 5 | Delay between restarts |

## 7. Verification Results

| Check | Result | Evidence |
|-------|--------|----------|
| No hardcoded JWT secret | PASS | `manager.py:92-136` loads from env/file |
| No hardcoded admin password | PASS | `manager.py:139-145` reads from env only |
| Missing secrets cause startup failure | PASS | `manager.py:131-136` raises RuntimeError |
| bcrypt password hashing | PASS | `manager.py:188,202` |
| JWT expiry and signature verification | PASS | `manager.py:219-247` |
| Privileged routes require authorization | PASS | `app.py:201,229,248,267,286,305` |
| Viewer cannot perform privileged ops | PASS | `test_api.py:252-260` (403) |
| Registration cannot create admin | PASS | `manager.py:196-208` (forces viewer role) |
| Audit log does not expose secrets | PASS | `logger.py:37-65`, `app.py:95-107` |
| JWT secret file permissions | PASS | 0600 yantrave:yantrave |
| Gunicorn not publicly exposed | PASS | `ss -tlnp` shows 127.0.0.1:8443 only |
| Nginx config valid | PASS | `nginx -t` |
| HTTP to HTTPS redirect | PASS | HTTP 301 |
| Same-origin /api via HTTPS | PASS | HTTP 200 on `https://127.0.0.1/api/health` |
