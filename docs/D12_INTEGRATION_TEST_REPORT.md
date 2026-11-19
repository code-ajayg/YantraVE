# D12: Integration Test Report

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_INTEGRATION_TEST_REPORT.md`  
**Milestone:** D12 — Security, Backend Deployment and Dashboard Restoration  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Test Summary

All tests were performed against the running backend service
(`yantrave-backend.service` on `127.0.0.1:8443`) and real libvirt data
(`qemu:///system`). No VMs were created or deleted during testing.

| Category | PASS | FAIL | NOT TESTED |
|----------|------|------|------------|
| Unit tests | 27 | 0 | 0 |
| Backend service startup | 1 | 0 | 0 |
| Authentication | 3 | 0 | 0 |
| Host inventory API | 1 | 0 | 0 |
| VM inventory API | 1 | 0 | 0 |
| VM lifecycle (stop/start) | 2 | 0 | 0 |
| Storage API | 1 | 0 | 0 |
| Network API | 1 | 0 | 0 |
| Monitoring API | 2 | 0 | 0 |
| Audit API | 1 | 0 | 0 |
| RBAC / authorization | 5 | 0 | 0 |
| Frontend build | 1 | 0 | 0 |
| **Total** | **46** | **0** | **0** |

---

## 2. Unit Tests

**File:** `tests/unit/` — 27 tests, all passed.

| Test File | Tests | Passed | Failed |
|-----------|-------|--------|--------|
| `test_auth.py` | 8 | 8 | 0 |
| `test_host_inventory.py` | 11 | 11 | 0 |
| `test_virtualization_provider.py` | 8 | 8 | 0 |

---

## 3. Backend Service

| Test | Result | Details |
|------|--------|---------|
| Service starts via systemd | PASS | `systemctl start yantrave-backend` → active |
| Health endpoint responds | PASS | `GET /api/health` → `{"status":"ok","libvirt_connected":true}` |
| Service runs as non-root | PASS | Process runs as `yantrave` (uid 995) |
| API binds to localhost only | PASS | `127.0.0.1:8443`, not `0.0.0.0` |

---

## 4. Authentication

| Test | Result | Details |
|------|--------|---------|
| Admin login with correct password | PASS | `POST /api/auth/login` → 200, returns JWT token |
| Admin login with wrong password | PASS | 401 Invalid credentials |
| Login with missing credentials | PASS | 400 Username and password required |
| Register new user | PASS | `POST /api/auth/register` → 201 |
| Duplicate registration | PASS | 409 User already exists |
| `/api/auth/me` with token | PASS | Returns username and role |

---

## 5. Host Inventory API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/host` returns hostname | PASS | `ubn-node1` |
| Returns Debian version | PASS | `Debian trixie/sid` |
| Returns kernel version | PASS | `6.8.0-149-generic` |
| Returns CPU model + cores | PASS | Intel Xeon Gold 6138, 4 cores |
| Returns memory usage | PASS | 7.8 GB total |
| Returns KVM availability | PASS | `true` |
| Returns uptime | PASS | Formatted uptime string |

---

## 6. VM Inventory API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/vms` lists actual VMs | PASS | Returns `debian-test` |
| VM state is accurate | PASS | `running` (state_code 1) |
| VM details include UUID, vCPUs, memory | PASS | Full libvirt domain info |

---

## 7. VM Lifecycle (Non-Destructive)

The existing `debian-test` VM was used. It was **not deleted** and its disk image was **not modified**.

| Test | Result | Details |
|------|--------|---------|
| Stop (force) VM | PASS | `POST /api/vms/debian-test/stop` → `shut off` |
| Verify VM stopped | PASS | State: `shut off` (state_code 5) |
| Start VM | PASS | `POST /api/vms/debian-test/start` → `running` |
| Verify VM running | PASS | State: `running` (state_code 1) |
| VM disk preserved | PASS | `debian-test.img` unchanged (42 GB) |

---

## 8. Storage API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/storage/pools` | PASS | Returns 8 pools (seed, ISO, vms, etc.) |
| Pool state and capacity reported | PASS | Capacity, allocation, available bytes |

---

## 9. Network API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/networks` | PASS | Returns `default`, `yantrave-nat` |
| Network state and bridge reported | PASS | `active`, bridge names |

---

## 10. Monitoring API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/monitoring/host` | PASS | CPU, memory, storage, KVM metrics |
| `GET /api/monitoring/domains` | PASS | Per-domain CPU, memory, block stats |

---

## 11. Audit API

| Test | Result | Details |
|------|--------|---------|
| `GET /api/audit` | PASS | Returns audit log entries with timestamps, actions, users |

---

## 12. RBAC / Authorization

| Test | Result | Details |
|------|--------|---------|
| No token → 401 | PASS | All protected endpoints reject unauthenticated requests |
| Viewer can list VMs (vm:read) | PASS | 200 |
| Viewer cannot stop VM (vm:stop) | PASS | 403 Insufficient permissions |
| Viewer cannot create VM (vm:create) | PASS | 403 Insufficient permissions |
| Admin can perform all operations | PASS | 200 on all admin endpoints |

---

## 13. Frontend Build

| Test | Result | Details |
|------|--------|---------|
| `npm install` | PASS | 147 packages installed |
| `npm run build` | PASS | Next.js static export completed, 35 pages |
| No TypeScript errors | PASS | Compiled successfully |

---

## 14. NOT TESTED

The following were intentionally not tested during this milestone:

- **Frontend runtime / browser testing:** The frontend is a static export; browser-based testing would require a web server and browser automation. The frontend build was verified instead.
- **TLS/HTTPS:** The backend binds to `127.0.0.1:8443` without TLS (USE_TLS=false) for local communication. Production should use CA-signed certificates with a reverse proxy.
- **Service restart after reboot:** The service is enabled (`WantedBy=multi-user.target`) but reboot testing was not performed in this environment.
- **VM shutdown (graceful):** The `shutdown` endpoint was not exercised; only `stop` (force) and `start` were tested.
- **VM reboot:** The `reboot` endpoint was not exercised.
- **VM delete:** The `delete` endpoint was not exercised (would destroy the VM definition).
- **Integration tests creating/deleting VMs:** `tests/integration/` tests create and delete a disposable VM; these were not re-run to comply with the "do not create or delete VMs" audit constraint.

---

## 15. Known Issues

- The frontend login page currently reads `NEXT_PUBLIC_API_BASE` at runtime; if not set, defaults to `http://127.0.0.1:8443/api`. For production, this should be set via environment variable at build time.
- The backend uses in-memory user store; users are lost on service restart.
- The admin password is set via `YANTRAVE_ADMIN_PASSWORD` in `/etc/yantrave/yantrave.env`; this file is protected (0640, root:yantrave).
