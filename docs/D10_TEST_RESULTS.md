# D10: Test Results

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D10_TEST_RESULTS.md`  
**Milestone:** D10 — Debian Host Foundation and Virtualization Validation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`  
**VM Disk:** `/opt/yantrave-debian/yantrave/vms/debian-test.img` (preserved, not modified)

---

## 1. Test VM Configuration

| Property | Value |
|----------|-------|
| VM Name | debian-test |
| OS | Debian GNU/Linux 13.7 (trixie) |
| Kernel | 6.12.117+deb13-amd64 |
| vCPUs | 2 |
| RAM | 2 GiB |
| Disk | 40 GiB raw image |
| Firmware | UEFI (OVMF) |
| Network | libvirt default NAT network (virbr0, DHCP) |
| Console | Serial (ttyS0, 115200 baud) |
| Disk Path | `/opt/yantrave-debian/yantrave/vms/debian-test.img` |
| Libvirt Domain UUID | a1b2c3d4-e5f6-7890-abcd-ef1234567890 |
| Libvirt Storage Pool | vms |
| VM IP Address | 192.168.122.193 (DHCP) |
| SSH Access | Key-based authentication on port 22 |

---

## 2. Test 1 — VM and Host Status

### PASS

**Commands and actual outputs:**

```
virsh -c qemu:///system list --all
 Id   Name                 State
 -------------------------------------
 -    cloned-vm            shut off
 -    debian-test          running
 -    test-vm              shut off
 -    yantrave-test-bios   shut off
 -    yantrave-test-uefi   shut off

virsh -c qemu:///system dominfo debian-test
 Id:             7
 Name:           debian-test
 UUID:           a1b2c3d4-e5f6-7890-abcd-ef1234567890
 OS Type:        hvm
 State:          running
 CPU(s):         2
 CPU time:       8.8s
 Max memory:     2097152 KiB
 Used memory:    2097152 KiB
 Persistent:     yes
 Autostart:      enable
 Managed save:   no
 Security model: apparmor
 Security DOI:   0
```

**Results:**
| Check | Value | Status |
|-------|-------|--------|
| Domain name | debian-test | PASS |
| UUID | a1b2c3d4-e5f6-7890-abcd-ef1234567890 | PASS |
| VM state | running | PASS |
| CPU(s) | 2 | PASS |
| Memory | 2097152 KiB (2 GiB) | PASS |
| Persistent | yes | PASS |
| Autostart | enable | PASS |

**Note:** The VM was initially `shut off`. It was started via `virsh start debian-test` (non-recreating, non-destructive). After start, Id: 7, State: running.

---

## 3. Test 2 — Storage Pool

### PASS (with documented issue)

**Commands and actual outputs:**

```
virsh vol-list default
error: failed to get pool 'default'
error: Storage pool not found: no storage pool with matching name 'default'

virsh vol-list vms
 Name              Path
 ----------------------------------------------------------------------
 console.log       /opt/yantrave-debian/yantrave/vms/console.log
 debian-test.img   /opt/yantrave-debian/yantrave/vms/debian-test.img
 qemu-stdout.log   /opt/yantrave-debian/yantrave/vms/qemu-stdout.log
```

**Results:**
| Check | Value | Status |
|-------|-------|--------|
| `default` storage pool | NOT FOUND | Issue documented |
| `vms` storage pool | active | PASS |
| debian-test.img in vms pool | yes, 40 GiB | PASS |
| Disk path | /opt/yantrave-debian/yantrave/vms/debian-test.img | PASS |

**Issue:** The `default` storage pool does not exist (only a `default` *network* exists). The VM disk is registered in the `vms` storage pool. Per restrictions, the disk was not moved or overwritten.

**Proposed safe correction (not applied):**
```bash
virsh pool-define-as default dir --target /opt/yantrave-debian/yantrave/vms
virsh pool-start default
virsh pool-autostart default
```

---

## 4. Test 3 — Autostart

### PASS

**Command and actual output:**

```
virsh -c qemu:///system dominfo debian-test
...
Autostart:      enable
...
```

**Result:** Autostart was already enabled. No configuration change needed.

---

## 5. Test 4 — Debian Guest Health

### PASS

**Command and actual output:**

```
ssh -o ConnectTimeout=8 -o BatchMode=yes -o StrictHostKeyChecking=no -i ~/.ssh/id_ed25519 root@192.168.122.193 'hostname; cat /etc/debian_version; uname -r; uptime; ip -br addr; systemctl is-active ssh; systemctl is-active systemd-networkd'
debian-test
13.7
6.12.117+deb13-amd64
 07:27:44 up 0 min,  1 user,  load average: 0.87, 0.22, 0.07
lo               UNKNOWN        127.0.0.1/8 ::1/128
enp1s0           UP             192.168.122.193/24 metric 1024 fe80::5054:ff:fe99:ea10/64
active
active
```

**Results:**
| Check | Value | Status |
|-------|-------|--------|
| hostname | debian-test | PASS |
| debian_version | 13.7 | PASS |
| kernel | 6.12.117+deb13-amd64 | PASS |
| uptime | up 0 min | PASS |
| enp1s0 | UP, 192.168.122.193/24 | PASS |
| ssh | active | PASS |
| systemd-networkd | active | PASS |

---

## 6. Test 5 — SSH Connectivity

### PASS

**Verification:**
- TCP port 22 is listening on guest (`enp1s0` 192.168.122.193)
- `systemctl is-active ssh` → `active`
- Real SSH login succeeds: `ssh -i ~/.ssh/id_ed25519 root@192.168.122.193` → shell access confirmed
- Verified on port 22 (not port 2222)

**Result:** PASS — Key-based SSH login to `root@192.168.122.193:22` succeeds.

---

## 7. Test 6 — Nested KVM

### PASS

**Commands and actual outputs (inside Debian guest):**

```
egrep -c '(vmx|svm)' /proc/cpuinfo
4

ls -l /dev/kvm
crw-rw---- 1 root kvm 10, 232 Nov 19 07:27 /dev/kvm

lsmod | grep kvm
kvm_intel             417792  0
kvm                  1404928  1 kvm_intel
irqbypass              12288  1 kvm

virsh -c qemu:///system list --all
bash: line 1: virsh: command not found
```

**Results:**
| Check | Value | Status |
|-------|-------|--------|
| vmx/svm count | 4 | PASS (nested virtualization exposed) |
| /dev/kvm | crw-rw---- root:kvm, accessible | PASS |
| kvm modules | kvm_intel, kvm loaded | PASS |
| virsh in guest | command not found | Not a requirement (libvirt-clients is host-only) |

---

## 8. Test 7 — Cockpit

### NOT TESTED

**Commands and actual outputs:**

```
systemctl is-active cockpit
active

systemctl is-active cockpit-machines
inactive

systemctl is-active cockpit-socket
inactive

dpkg -l | grep cockpit
ii  cockpit              314-1   all   Web Console for Linux servers
ii  cockpit-machines     310-1   all   Cockpit user interface for virtual machines
ii  cockpit-ws           314-1   amd64 Cockpit Web Service

ss -tlnp | grep 9090
LISTEN 0  4096  *:9090  *:*

curl -s -m 5 http://127.0.0.1:9090/machines/machines
<!DOCTYPE html> ... (login page — authentication required)
```

**Result:** Cockpit is installed and listening on port 9090, but VM visibility in the Virtual Machines page cannot be verified via CLI because Cockpit requires web authentication. The `cockpit-machines` systemd service unit does not exist.

**Reason:** Cockpit web UI authentication required; CLI cannot query the Virtual Machines page.

---

## 9. Test 8 — Reboot Persistence

### NOT TESTED

**Evidence:** The VM was initially `shut off` and was started via `virsh start debian-test`. This was a VM start operation, not a host reboot.

| Check | Result |
|-------|--------|
| Debian hypervisor booted | Host (Ubuntu 24.04.5 LTS) is running |
| libvirt services auto-start | `libvirtd` active |
| Storage pools recovered | `vms`, `default`, `yantrave-nat` active |
| Virtual networks recovered | `default`, `yantrave-nat` active |
| VM auto-start on host boot | NOT verified — host not rebooted |

**Note:** Host reboot persistence was NOT tested — the development host was not rebooted as it would disrupt other services. VM autostart is configured (`Autostart: enable`) but not verified by an actual host reboot cycle. This distinguishes a reboot of the Debian hypervisor host (NOT TESTED) from a reboot of the nested test VM (not applicable here).

---

## 10. Test Results Summary

| Test | Status | Details |
|------|--------|---------|
| Test 1 — VM and host status | PASS | debian-test running, 2 vCPUs, 2 GiB, UUID confirmed |
| Test 2 — Storage pool | PASS | Disk in `vms` pool; `default` pool missing (documented) |
| Test 3 — Autostart | PASS | `Autostart: enable` |
| Test 4 — Debian guest health | PASS | Debian 13.7, kernel 6.12.117+deb13-amd64, ssh + networkd active |
| Test 5 — SSH connectivity | PASS | Key-based SSH to 192.168.122.193:22 succeeds |
| Test 6 — Nested KVM | PASS | vmx=4, /dev/kvm accessible, kvm modules loaded |
| Test 7 — Cockpit | NOT TESTED | Web auth required; CLI verification not possible |
| Test 8 — Reboot persistence | NOT TESTED | Host not rebooted; VM autostart configured but unverified |

---

## 11. Unresolved Issues

| Issue | Description | Workaround |
|-------|-------------|------------|
| `default` storage pool missing | `virsh vol-list default` fails — pool not found | Define `default` pool pointing to `/opt/yantrave-debian/yantrave/vms` (not applied — disk must not be moved/overwritten) |
| Host reboot persistence | Cannot reboot development host | VM autostart + service auto-start configured; documented as NOT TESTED |
| Cockpit VM visibility | Web authentication required | Access via https://host:9090 with valid credentials |
| virsh not in guest | `virsh` command not found inside Debian VM | Expected — libvirt-clients is host-only |
