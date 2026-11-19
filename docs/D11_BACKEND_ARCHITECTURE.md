# D11: Backend Architecture

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D11_BACKEND_ARCHITECTURE.md`  
**Milestone:** D11 — Debian Backend Reconstruction  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Overview

D11 implements the first functional YantraVE backend on Debian 13 using Python and libvirt. The backend manages actual virtual machines through the system libvirt connection (`qemu:///system`). No simulated VM data or frontend mock responses are used.

The architecture follows a **layered, provider-based design** with independent modules that communicate through well-defined interfaces. This allows the virtualization implementation to be extended later (e.g., to other hypervisors) without rewriting the API layer.

---

## 2. Module Structure

```
/opt/yantrave-debian/yantrave/backend/
├── __init__.py
├── api/
│   ├── __init__.py
│   ├── app.py          # Flask application factory + route registration
│   └── config.py       # Application configuration
├── auth/
│   ├── __init__.py
│   └── manager.py      # Authentication (JWT), RBAC, input validation
├── host/
│   ├── __init__.py
│   └── inventory.py    # Host inventory (hostname, OS, CPU, memory, storage, network, uptime, virt)
├── virtualization/
│   ├── __init__.py
│   ├── provider.py     # Abstract VirtualizationProvider interface
│   └── libvirt_provider.py  # libvirt (qemu:///system) implementation
├── storage/
│   ├── __init__.py
│   └── provider.py     # Storage pool and volume operations
├── network/
│   ├── __init__.py
│   └── provider.py     # Network, interface, bridge, and guest address operations
├── monitoring/
│   ├── __init__.py
│   └── collector.py    # Real-time metrics collection
└── audit/
    ├── __init__.py
    └── logger.py       # Append-only audit log (JSON lines)
```

---

## 3. Provider Interface Pattern

The `VirtualizationProvider` abstract base class (`backend/virtualization/provider.py`) defines the contract for all virtualization operations:

| Method | Purpose |
|--------|---------|
| `connect()` / `disconnect()` / `is_connected()` | Hypervisor connection lifecycle |
| `list_domains()` | List all VMs with basic info |
| `get_domain_details(name)` | Detailed VM information |
| `get_domain_state(name)` | Current VM state |
| `create_domain(xml_config)` | Define a VM from libvirt XML |
| `start_domain(name)` | Start a VM |
| `shutdown_domain(name)` | Graceful shutdown |
| `stop_domain(name)` | Force stop (destroy) |
| `reboot_domain(name)` | Reboot |
| `delete_domain(name, confirm)` | Delete with explicit confirmation |
| `get_console_info(name)` | Console connection info |

The `LibvirtProvider` (`backend/virtualization/libvirt_provider.py`) is the concrete implementation backed by the libvirt Python bindings. All operations go through libvirt APIs — **no shell command concatenation** is used.

---

## 4. Module Responsibilities

| Module | Responsibility |
|--------|---------------|
| `api` | Flask application factory, route registration, CORS, error handling |
| `auth` | JWT authentication, role-based access control (RBAC), input validation |
| `host` | Host inventory from /proc and /sys (no shell commands) |
| `virtualization` | Abstract provider interface + libvirt implementation |
| `storage` | Libvirt storage pools, volumes, VM disk usage correlation |
| `network` | Libvirt networks, host interfaces, bridges, guest DHCP addresses |
| `monitoring` | Real-time metrics for domains, storage, networks, host summary |
| `audit` | Append-only JSON-lines audit log for administrative actions |

---

## 5. Data Flow

```
Dashboard (frontend)
     | HTTPS (TLS)
     v
Flask API (api/app.py)
     | Authentication + RBAC (auth/manager.py)
     v
Provider layer (virtualization/storage/network/host)
     | libvirt Python bindings (qemu:///system)
     v
Debian 13 host + KVM/QEMU hypervisor
     |
     v
Audit log (audit/logger.py) — all state-changing operations recorded
```

---

## 6. Service Account

The backend runs as the `yantrave` system user (UID 995), **not root**. The user has been added to the `libvirt` and `kvm` groups to access `/dev/kvm` and libvirt sockets. This satisfies the requirement: "Do not run the entire API process as root" and "Use a dedicated backend service account."

---

## 7. Technology Stack

| Component | Technology |
|-----------|-----------|
| Language | Python 3.12.3 |
| Web framework | Flask 3.0.2 |
| Virtualization | libvirt 10.0.0 Python bindings |
| Auth | PyJWT (HS256) + bcrypt |
| Hypervisor | KVM/QEMU 8.2.2 via `qemu:///system` |
| TLS | Flask adhoc SSL (self-signed, dev) |
| Tests | pytest 7.4.4 |

---

## 8. Design Decisions

- **Provider interface**: Abstract base class enables future hypervisor backends without API changes.
- **No shell commands**: All libvirt operations use Python bindings, avoiding shell injection risks.
- **No root execution**: API runs as `yantrave` user with libvirt/kvm group access.
- **Explicit confirmation**: VM deletion requires `confirm=true` to prevent accidental data loss.
- **Disk preservation**: `delete_domain` undefines the VM but does not remove the disk image; callers handle disk cleanup separately.
- **JSON-lines audit log**: Append-only, parseable, tamper-evident format.

---

## 9. Limitations (MVP Scope)

- Single-node only (no clustering, HA, distributed storage, or multi-node orchestration).
- Authentication uses an in-memory user store (MVP; production should use a secure directory service).
- Audit log is local file-based (no remote syslog forwarding).
- TLS uses adhoc self-signed certificates (production should use proper CA-signed certs).
