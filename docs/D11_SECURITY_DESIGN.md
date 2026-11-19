# D11: Security Design

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D11_SECURITY_DESIGN.md`  
**Milestone:** D11 — Debian Backend Reconstruction  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Security Objectives

- Authenticated API access for all management operations
- Role-based authorization (RBAC) restricting privileged operations
- Input validation on all VM and storage parameters
- No exposure of host secrets or credentials
- Dedicated backend service account (not root)
- TLS encryption for API traffic
- Audit logging of all administrative actions

---

## 2. Service Account

The backend runs as the `yantrave` system user (UID 995, GID 987), **not root**.

- User `yantrave` has been added to the `libvirt` and `kvm` groups
- This grants access to `/dev/kvm` and libvirt sockets without root privileges
- The `yantrave` user has `/usr/sbin/nologin` as its shell (no interactive login)

**Rationale:** Running as root would give the API unrestricted access to the host. The `yantrave` service account has only the permissions needed to manage VMs through libvirt.

---

## 3. Authentication

### JWT Token-Based Auth

- Authentication endpoint: `POST /api/auth/login`
- Tokens use PyJWT with HS256 algorithm
- Token expiry: 1 hour (3600 seconds)
- Token payload: `{"sub": username, "role": role, "iat": ..., "exp": ...}`
- The `Authorization: Bearer <token>` header is required on all endpoints except `/api/health` and `/api/auth/login`

### Default Admin User

A default admin user is seeded at startup:
- Username: `admin`
- Password: `<CHANGE_ME>` (**must be changed in production**)
- Role: `admin`

Passwords are hashed with bcrypt before storage.

### Password Hashing

- bcrypt with auto-generated salt
- Password hashes stored in memory (MVP); production should use a secure directory service
- Plaintext passwords are never logged or returned in API responses

---

## 4. Authorization (RBAC)

Three roles with a permission model:

| Role | Permissions |
|------|-------------|
| `viewer` | Read-only: vm:read, host:read, storage:read, network:read, monitoring:read, audit:read |
| `operator` | viewer + vm:start, vm:shutdown, vm:reboot |
| `admin` | operator + vm:create, vm:stop (force), vm:delete, storage:write, audit:write |

### Privileged Operations

The following operations require the `admin` role:

| Operation | Endpoint | Permission |
|-----------|----------|------------|
| Create VM | `POST /api/vms` | `vm:create` |
| Force stop VM | `POST /api/vms/<name>/stop` | `vm:stop` |
| Delete VM | `DELETE /api/vms/<name>/delete` | `vm:delete` |

### Explicit Confirmation

VM deletion requires `confirm: true` in the request body. Without it, the API returns 400. This prevents accidental deletion via misdirected requests.

---

## 5. Input Validation

All inputs are validated before reaching the libvirt layer:

| Input | Validation |
|-------|------------|
| VM name | Alphanumeric, dash, underscore only; max 64 characters; non-empty |
| XML config | Non-empty string; validated as XML by libvirt's `defineXML` |
| Delete confirmation | Must be `confirm: true` boolean |
| Username/password | Non-empty strings |

**No shell command concatenation:** All libvirt operations use the Python bindings directly. User input is never interpolated into shell commands.

---

## 6. TLS

- API runs over HTTPS using Flask's adhoc SSL context (self-signed certificate)
- TLS certificate validation is **never disabled**
- Production deployment should use CA-signed certificates
- The adhoc context is acceptable for development/MVP; production requires proper certs

---

## 7. Secrets Management

- JWT secret: `<CHANGE_ME>` (**must be changed in production**)
- Default admin password: **must be changed in production**
- No host secrets or credentials are exposed in API responses
- No environment variables containing secrets are logged
- Audit logs do not contain passwords, tokens, or private keys

---

## 8. Audit Logging

All state-changing operations (`POST`, `PUT`, `DELETE`, `PATCH`) are recorded in an append-only JSON-lines audit log.

**Log location:** `/opt/yantrave-debian/yantrave/logs/audit.log`

Each entry contains:
- `timestamp` (UTC ISO-8601)
- `action` (HTTP method + path)
- `user` (authenticated username)
- `resource` (target resource name)
- `resource_type` (vm, storage, network)
- `status` (success/failure)
- `remote_addr` (client IP)
- `details` (additional context)

Audit log entries are never modified or deleted (append-only). The `audit:read` permission is admin-only.

---

## 9. Threat Model

| Threat | Mitigation |
|--------|-----------|
| Unauthorized API access | JWT authentication required on all endpoints |
| Privilege escalation | RBAC restricts admin operations to admin role |
| Accidental VM deletion | Explicit `confirm=true` required for deletion |
| Shell injection | No shell commands; libvirt Python bindings only |
| Credential exposure | bcrypt password hashing; secrets never logged |
| Eavesdropping | TLS encryption for API traffic |
| Unaudited actions | Append-only audit log for all state changes |
| Root compromise | API runs as non-root `yantrave` user |

---

## 10. Production Hardening (Post-MVP)

- Replace adhoc TLS with CA-signed certificates
- Change default admin password and JWT secret
- Move user store from memory to LDAP/Active Directory
- Forward audit logs to remote SIEM/syslog
- Add rate limiting per IP
- Add API key rotation for service-to-service calls
- Run the API in a container with dropped capabilities
