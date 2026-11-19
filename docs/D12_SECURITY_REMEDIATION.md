# D12: Security Remediation

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_SECURITY_REMEDIATION.md`  
**Milestone:** D12 — Security, Backend Deployment and Dashboard Restoration  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Overview

D12.1 remediates the security findings from the D11 status audit. The D11 backend
contained hardcoded JWT signing secrets and a default administrator password in
source code (`backend/auth/manager.py`). These have been removed and replaced
with protected configuration loaded at startup.

---

## 2. Changes

### 2.1 `backend/auth/manager.py`

| Item | D11 (before) | D12 (after) |
|------|-------------|-------------|
| JWT signing secret | Hardcoded: `yantrave-d11-dev-secret-change-in-production` | Loaded from `YANTRAVE_JWT_SECRET` env var or `/etc/yantrave/jwt_secret` (mode 0600) |
| Default admin password | Hardcoded: `YantraVE_D11_Admin_ChangeMe!` | Loaded from `YANTRAVE_ADMIN_PASSWORD` env var; one-time random password generated on first run if unset |
| Startup behavior | Starts with hardcoded secrets | Fails fast (`RuntimeError`) if JWT secret cannot be loaded |
| Password hashing | bcrypt | bcrypt (unchanged) |
| Token expiry/validation | 1 hour, HS256 | 1 hour, HS256 (unchanged) |
| RBAC | admin/operator/viewer | admin/operator/viewer (unchanged) |
| Privileged operations | vm:create, vm:stop, vm:delete | Same, plus `is_privileged_permission()` helper |

### 2.2 `backend/api/config.py`

| Item | D11 (before) | D12 (after) |
|------|-------------|-------------|
| Host/Port/Debug | Hardcoded | Read from `YANTRAVE_API_HOST`, `YANTRAVE_API_PORT`, `YANTRAVE_API_DEBUG` |
| TLS | Hardcoded `USE_TLS=True`, `SSL_CONTEXT="adhoc"` | Read from `YANTRAVE_USE_TLS`, `YANTRAVE_SSL_CERT_FILE`, `YANTRAVE_SSL_KEY_FILE` |
| CORS origins | Hardcoded | Read from `YANTRAVE_CORS_ORIGINS` |
| Config validation | Warnings only | `validate_config()` returns errors; `create_app()` raises `RuntimeError` on failure |

### 2.3 `backend/api/app.py`

| Item | D11 (before) | D12 (after) |
|------|-------------|-------------|
| Config errors | Printed as warnings | Printed to stderr + `RuntimeError` raised, preventing startup |

---

## 3. Secret Management

### 3.1 JWT Signing Secret

Resolution order:
1. `YANTRAVE_JWT_SECRET` environment variable (highest precedence)
2. `/etc/yantrave/jwt_secret` (mode 0600, owned by root:yantrave)
3. First-run: generate `secrets.token_urlsafe(32)`, persist to the secret file, log a warning

If none of the above succeed, `AuthManager.__init__()` raises `RuntimeError` and the application does not start.

### 3.2 Administrator Password

- Read from `YANTRAVE_ADMIN_PASSWORD` environment variable
- If unset on first run, a secure random password (`secrets.token_urlsafe(24)`) is generated and written to stderr **only** (never to any log file)
- A warning is logged that the password should be set for production

### 3.3 Protected Files

| File | Owner | Mode | Purpose |
|------|-------|------|---------|
| `/etc/yantrave/yantrave.env` | root:yantrave | 0640 | Backend environment configuration |
| `/etc/yantrave/jwt_secret` | root:yantrave | 0640 | JWT signing secret |
| `/etc/yantrave/node-agent.conf` | root | 0600 | Legacy node agent config (unchanged) |

---

## 4. What Was NOT Changed

- Password hashing algorithm (bcrypt, unchanged)
- JWT algorithm (HS256, unchanged)
- Token expiry (3600 seconds, unchanged)
- RBAC role/permission model (unchanged)
- Audit logging (unchanged)
- In-memory user store (MVP limitation, documented)

---

## 5. Production Hardening (Post-D12)

- Replace `YANTRAVE_JWT_SECRET` with a secrets manager (HashiCorp Vault, AWS Secrets Manager, etc.)
- Replace in-memory user store with LDAP/Active Directory
- Add MFA for admin accounts
- Forward audit logs to remote SIEM/syslog
- Rotate JWT secret periodically
- Replace adhoc TLS with CA-signed certificates

No credentials are disclosed in this document.
