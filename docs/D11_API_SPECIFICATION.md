# D11: API Specification

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D11_API_SPECIFICATION.md`  
**Milestone:** D11 — Debian Backend Reconstruction  
**Date:** 2026-11-19  
**Base URL:** `https://<host>:8443/api`  
**Auth:** Bearer JWT (required on all endpoints except `/api/health` and `/api/auth/login`)

---

## 1. Authentication

### POST /api/auth/login
Authenticate and receive a JWT token.

**Request:**
```json
{
  "username": "admin",
  "password": "<CHANGE_ME>"
}
```

**Response (200):**
```json
{
  "token": "<jwt>",
  "expires_in": 3600
}
```

**Response (401):** `{"error": "Invalid credentials"}`

### POST /api/auth/register
Register a new user (open registration for MVP).

**Request:**
```json
{
  "username": "alice",
  "password": "securepass",
  "role": "viewer"
}
```

**Response (201):** `{"message": "User registered", "username": "alice", "role": "viewer"}`  
**Response (409):** `{"error": "User already exists"}`

### GET /api/auth/me
Return the current authenticated user.

**Requires:** Any valid token  
**Response (200):**
```json
{
  "username": "admin",
  "role": "admin"
}
```

### Roles and Permissions

| Role | Permissions |
|------|-------------|
| `viewer` | vm:read, host:read, storage:read, network:read, monitoring:read, audit:read |
| `operator` | viewer + vm:start, vm:shutdown, vm:reboot |
| `admin` | operator + vm:create, vm:stop (force), vm:delete, storage:write, audit:write |

---

## 2. Health

### GET /api/health
Unauthenticated health check.

**Response (200):**
```json
{
  "status": "ok",
  "service": "yantrave-backend",
  "libvirt_connected": true
}
```

---

## 3. Host Inventory

### GET /api/host
Return actual host information.

**Requires:** `host:read`  
**Response (200):**
```json
{
  "hostname": "ubn-node1",
  "os": {"distribution": "Debian", "version": "13.7"},
  "kernel": "6.8.0-149-generic",
  "cpu": {"model": "Intel(R) Xeon(R) Gold 6138 CPU @ 2.00GHz", "cores": 8},
  "memory": {"total_bytes": 8363544576, "available_bytes": 5120000000},
  "storage": [
    {"device": "/dev/mapper/ubuntu--vg-ubuntu--lv", "mountpoint": "/", "fstype": "ext4", "total_bytes": 420945743872, "used_bytes": 96628838400, "available_bytes": 307000000000, "usage_percent": 23.0}
  ],
  "network_interfaces": [
    {"name": "ens18", "operstate": "up", "mac_address": "xx:xx:xx:xx:xx:xx", "is_bridge": false},
    {"name": "virbr0", "operstate": "up", "mac_address": "52:54:00:xx:xx:xx", "is_bridge": true}
  ],
  "uptime": {"seconds": 12345.0, "formatted": "0d 3h 25m"},
  "virtualization": {"kvm_available": true, "kvm_device": true, "vmx": true, "svm": false}
}
```

---

## 4. Virtual Machines

### GET /api/vms
List all VMs with basic info.

**Requires:** `vm:read`  
**Response (200):**
```json
{
  "vms": [
    {
      "name": "debian-test",
      "uuid": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "state": "running",
      "state_code": 1,
      "max_memory": 2097152,
      "memory": 2097152,
      "vcpus": 2,
      "cpu_time": 27770000000
    }
  ]
}
```

### GET /api/vms/<name>
Get detailed VM information.

**Requires:** `vm:read`  
**Response (200):** Domain details including XML, autostart, persistent flags.  
**Response (404):** `{"error": "VM not found"}`

### GET /api/vms/<name>/state
Get current VM state.

**Requires:** `vm:read`  
**Response (200):**
```json
{"name": "debian-test", "state": "running", "state_code": 1, "reason": 0}
```

### POST /api/vms
Create/define a VM from libvirt XML.

**Requires:** `vm:create` (admin only)  
**Request:**
```json
{"xml": "<domain type='kvm'>...</domain>"}
```

**Response (201):** `{"name": "...", "uuid": "...", "state": "defined", "message": "Domain defined successfully"}`  
**Response (400):** Invalid XML  
**Response (500):** libvirt error

### POST /api/vms/<name>/start
Start a VM.

**Requires:** `vm:start`  
**Response (200):** `{"name": "...", "state": "running", "message": "Domain started"}`

### POST /api/vms/<name>/shutdown
Gracefully shutdown a VM.

**Requires:** `vm:shutdown`  
**Response (200):** `{"name": "...", "state": "shutting down", "message": "Domain shutdown requested"}`

### POST /api/vms/<name>/stop
Force stop (destroy) a VM. Privileged operation.

**Requires:** `vm:stop` (admin only)  
**Response (200):** `{"name": "...", "state": "shut off", "message": "Domain force-stopped"}`

### POST /api/vms/<name>/reboot
Reboot a VM.

**Requires:** `vm:reboot`  
**Response (200):** `{"name": "...", "state": "rebooting", "message": "Domain reboot requested"}`

### DELETE /api/vms/<name>/delete
Delete a VM. Requires explicit confirmation.

**Requires:** `vm:delete` (admin only)  
**Request:** `{"confirm": true}`  
**Response (400):** `{"error": "Deletion requires explicit confirmation"}`  
**Response (200):** `{"name": "...", "state": "deleted", "message": "Domain deleted"}`

### GET /api/vms/<name>/console
Get console connection information.

**Requires:** `vm:read`  
**Response (200):**
```json
{
  "name": "debian-test",
  "consoles": [
    {"type": "pty", "target_port": "0"}
  ]
}
```

---

## 5. Storage

### GET /api/storage/pools
List all libvirt storage pools.

**Requires:** `storage:read`  
**Response (200):**
```json
{
  "pools": [
    {
      "name": "vms",
      "uuid": "898b20fe-99be-4c32-b541-4e29e6dab228",
      "state": "running",
      "state_code": 1,
      "autostart": true,
      "persistent": true,
      "capacity_bytes": 420945743872,
      "allocation_bytes": 98000000000,
      "available_bytes": 322945743872
    }
  ]
}
```

### GET /api/storage/pools/<pool_name>/volumes
List volumes in a storage pool.

**Requires:** `storage:read`  
**Response (200):**
```json
{
  "pool": "vms",
  "volumes": [
    {
      "name": "debian-test.img",
      "pool": "vms",
      "path": "/opt/yantrave-debian/yantrave/vms/debian-test.img",
      "capacity_bytes": 42949672960,
      "allocation_bytes": 1879048192,
      "type": 5
    }
  ]
}
```

### GET /api/storage/vm-disk-usage
Correlate VMs with their disk images and report capacity/allocation.

**Requires:** `storage:read`  
**Response (200):**
```json
{
  "vms": [
    {
      "name": "debian-test",
      "uuid": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "disks": [
        {
          "file": "/opt/yantrave-debian/yantrave/vms/debian-test.img",
          "device": "vda",
          "bus": "virtio",
          "capacity_bytes": 42949672960,
          "allocation_bytes": 1879048192,
          "pool": "vms",
          "volume": "debian-test.img"
        }
      ]
    }
  ]
}
```

---

## 6. Network

### GET /api/networks
List all libvirt networks.

**Requires:** `network:read`  
**Response (200):**
```json
{
  "networks": [
    {
      "name": "default",
      "uuid": "c4c17c0e-9961-4e82-b5cc-707246519a76",
      "state": "active",
      "state_code": 1,
      "autostart": true,
      "persistent": true,
      "bridge": "virbr0"
    }
  ]
}
```

### GET /api/networks/<name>
Get detailed network info including DHCP leases.

**Requires:** `network:read`  
**Response (200):** Network details with `dhcp_leases` array.

### GET /api/network/interfaces
List host network interfaces.

**Requires:** `network:read`  
**Response (200):** `{"interfaces": [{"name": "...", "operstate": "...", "mac_address": "...", "is_bridge": false}]}`


### GET /api/network/bridges
Report bridge status and member interfaces.

**Requires:** `network:read`

### GET /api/network/guests
Report guest network addresses from DHCP leases across all libvirt networks.

**Requires:** `network:read`

---

## 7. Monitoring

### GET /api/monitoring/domains
Real-time metrics for all domains.

**Requires:** `monitoring:read`

### GET /api/monitoring/host
Host health summary (CPU, memory, storage usage, KVM status).

**Requires:** `monitoring:read`

### GET /api/monitoring/storage
Storage pool metrics.

**Requires:** `monitoring:read`

### GET /api/monitoring/networks
Libvirt network metrics.

**Requires:** `monitoring:read`

---

## 8. Audit

### GET /api/audit
Read recent audit log entries.

**Requires:** `audit:read` (admin only)  
**Query:** `?limit=100`  
**Response (200):**
```json
{
  "entries": [
    {
      "timestamp": "2026-11-19T07:30:00+00:00",
      "action": "POST /api/vms/debian-test/stop",
      "user": "admin",
      "resource": null,
      "resource_type": null,
      "status": "success",
      "remote_addr": "127.0.0.1",
      "details": {"method": "POST", "path": "/api/vms/debian-test/stop"}
    }
  ]
}
```

---

## 9. Error Responses

| Code | Meaning |
|------|---------|
| 400 | Bad request (invalid input, missing confirmation) |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 405 | Method not allowed |
| 409 | Conflict (duplicate user) |
| 500 | Internal server error |
| 503 | Provider unavailable |

---

## 10. Input Validation

- VM names: alphanumeric, dash, underscore; max 64 characters
- XML config: must be non-empty string
- Delete confirmation: must include `confirm: true` in JSON body
- All inputs validated before reaching libvirt layer
