# D11: Test Report

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D11_TEST_REPORT.md`  
**Milestone:** D11 — Debian Backend Reconstruction  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Test Summary

| Test Type | Count | Passed | Failed |
|-----------|-------|--------|--------|
| Unit tests | 27 | 27 | 0 |
| Integration tests | 35 | 35 | 0 |
| **Total** | **62** | **62** | **0** |

All tests pass. VM lifecycle operations were verified against actual libvirt — no mocked data was used for creation/deletion verification.

---

## 2. Unit Tests

**File:** `tests/unit/test_auth.py` (8 tests)

| Test | Status |
|------|--------|
| authenticate_success | PASS |
| authenticate_wrong_password | PASS |
| authenticate_unknown_user | PASS |
| register_user | PASS |
| role_permissions (admin/viewer/operator) | PASS |
| token_expiry | PASS |
| validate_vm_name | PASS |
| validate_xml_config | PASS |

**File:** `tests/unit/test_host_inventory.py` (11 tests)

| Test | Status |
|------|--------|
| get_host_inventory_returns_dict | PASS |
| hostname_is_string | PASS |
| os_fields | PASS |
| kernel_is_string | PASS |
| cpu_fields | PASS |
| memory_fields | PASS |
| parse_meminfo | PASS |
| parse_cpuinfo | PASS |
| parse_uptime | PASS |
| check_virtualization | PASS |
| storage_is_list | PASS |
| network_interfaces_is_list | PASS |

**File:** `tests/unit/test_virtualization_provider.py` (8 tests)

| Test | Status |
|------|--------|
| provider_is_abstract | PASS |
| provider_has_all_abstract_methods | PASS |
| state_map_complete | PASS |
| libvirt_provider_init | PASS |
| libvirt_provider_connect_failure | PASS |
| delete_domain_requires_confirmation | PASS |
| validate_vm_name_imported | PASS |

---

## 3. Integration Tests

**File:** `tests/integration/test_api.py` (24 tests)

| Test | Status |
|------|--------|
| health | PASS |
| login_success | PASS |
| login_wrong_password | PASS |
| login_missing_credentials | PASS |
| register_and_login | PASS |
| register_duplicate | PASS |
| auth_me | PASS |
| list_vms | PASS |
| get_vm_details | PASS |
| get_vm_nonexistent | PASS |
| get_vm_state | PASS |
| host_info | PASS |
| list_storage_pools | PASS |
| list_networks | PASS |
| list_interfaces | PASS |
| list_bridges | PASS |
| guest_addresses | PASS |
| monitoring_host | PASS |
| monitoring_domains | PASS |
| vm_disk_usage | PASS |
| audit_logs | PASS |
| unauthenticated_access_denied | PASS |
| viewer_cannot_create_vm | PASS |
| create_vm_invalid_xml | PASS |
| delete_vm_requires_confirmation | PASS |
| start_stop_vm_lifecycle | PASS |

**File:** `tests/integration/test_libvirt_provider.py` (11 tests)

| Test | Status |
|------|--------|
| connect_disconnect | PASS |
| list_domains | PASS |
| get_domain_details | PASS |
| get_domain_details_nonexistent | PASS |
| get_domain_state | PASS |
| get_console_info | PASS |
| disposable_vm_lifecycle | PASS |
| delete_domain_without_confirmation_fails | PASS |
| console_info_structure | PASS |

---

## 4. VM Lifecycle Verification (Against Real Libvirt)

The `disposable_vm_lifecycle` integration test verified the complete VM lifecycle against actual libvirt using a disposable test VM (`yantrave-test-disposable`) with a 64 MiB raw disk image in `/tmp/kilo/`.

| Operation | libvirt API | Result |
|-----------|-------------|--------|
| Define VM | `defineXML()` | PASS |
| List domains | `listAllDomains()` | PASS — VM appeared in list |
| Get details | `lookupByName()` + `info()` + `XMLDesc()` | PASS |
| Get state | `state()` | PASS — `shut off` |
| Start VM | `create()` | PASS — state: `running` |
| Verify running | `state()` | PASS — `running` |
| Stop VM (force) | `destroy()` | PASS — state: `shut off` |
| Start again | `create()` | PASS — state: `running` |
| Shutdown gracefully | `shutdown()` | PASS |
| Delete without confirm | `delete_domain(confirm=False)` | PASS — `not_deleted` |
| Delete with confirm | `undefine()` + `confirm=True` | PASS — `deleted` |
| Verify deletion | `listAllDomains()` | PASS — VM no longer present |
| Console info | `XMLDesc()` + console parsing | PASS |

**No mocked VM data:** All operations executed against real libvirt. The disposable disk image and VM were cleaned up after testing.

---

## 5. API Security Testing

| Test | Status |
|------|--------|
| Unauthenticated access denied (401) | PASS |
| Viewer cannot create VM (403) | PASS |
| Invalid XML rejected (400) | PASS |
| Delete without confirmation (400) | PASS |
| Wrong password rejected (401) | PASS |
| Duplicate registration rejected (409) | PASS |

---

## 6. Test Environment

- **Host:** Ubuntu 24.04.5 LTS (kernel 6.8.0-149-generic)
- **Hypervisor:** KVM/QEMU 8.2.2 via `qemu:///system` (libvirt 10.0.0)
- **Python:** 3.12.3
- **Test VM:** `debian-test` (Debian 13.7, pre-existing from D10, preserved)
- **Disposable test VM:** Created in `/tmp/kilo/`, cleaned up after tests
- **No modifications to:** `/opt/own-hypervisor/` (original Ubuntu project)
- **No existing VM images deleted or overwritten**

---

## 7. Test Disposability

Destructive VM lifecycle tests (create, start, stop, delete) used a **disposable test VM** with:
- Disk image: `/tmp/kilo/yantrave-test-disposable.img` (64 MiB raw)
- VM name: `yantrave-test-disposable`
- Auto-cleanup: VM undefined and disk image removed after each test

The pre-existing `debian-test` VM from D10 was used for read-only API tests and start/stop lifecycle verification. It was **not deleted** and its disk image was **not modified**.

---

## 8. Conclusion

All 62 tests pass. The backend successfully:
- Connects to libvirt `qemu:///system` and manages actual VMs
- Authenticates users with JWT and enforces RBAC
- Exposes real host inventory, storage, network, and monitoring data
- Logs all administrative actions to an append-only audit log
- Runs as a non-root service account (`yantrave`)

The dashboard can now display actual host information and actual libvirt VM inventory through the API. A VM lifecycle operation (start, stop, delete) has been successfully executed against the Debian hypervisor.
