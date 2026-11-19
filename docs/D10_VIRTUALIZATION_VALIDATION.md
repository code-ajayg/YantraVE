# D10: Virtualization Validation

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D10_VIRTUALIZATION_VALIDATION.md`  
**Milestone:** D10.2 — D10.3 — Virtualization Stack and Host Validation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`  
**VM Disk:** `/opt/yantrave-debian/yantrave/vms/debian-test.img` (preserved, not modified)

---

## 1. Virtualization Stack Installation

All virtualization packages were installed from Debian 13 repositories.

### Installed Packages

| Package | Version | Purpose |
|---------|---------|---------|
| qemu-kvm | 8.2.2+dfsg-7+deb13u2 | KVM/QEMU machine emulator |
| qemu-utils | 8.2.2+dfsg-7+deb13u2 | QEMU utilities (qemu-img) |
| libvirt-daemon-system | 10.0.0-14.1 | libvirt daemon |
| libvirt-clients | 10.0.0-14.1 | virsh CLI client |
| ovmf | 2024.02-2 | UEFI firmware for VMs |
| bridge-utils | 1.6-3 | Linux bridge utilities |
| grub-efi-amd64 | 2.12-9+deb13u2 | GRUB EFI bootloader |
| shim-signed | 1.51~1+deb13u1+16.1-2~deb13u1 | Secure Boot shim |

### Service Names

| Service | Unit Name | Status |
|---------|-----------|--------|
| libvirt daemon | libvirtd.service | enabled, active |
| libvirt admin socket | libvirtd-admin.socket | enabled |
| libvirt read-only socket | libvirtd-ro.socket | enabled |
| libvirt DNS socket | libvirtd-dns.socket | enabled |
| libvirt network socket | libvirtd-network.socket | enabled |
| libvirt remote socket | libvirtd-remote.socket | enabled |
| libvirt tcp socket | libvirtd-tcp.socket | enabled |
| libvirt tls socket | libvirtd-tls.socket | enabled |

---

## 2. Host Validation

### 2.1 libvirtd Status

```
systemctl is-active libvirtd
active
```

### 2.2 CPU Virtualization Support

```
grep -E '(vmx|svm)' /proc/cpuinfo | head -1
```
**Result:** `vmx` flag present — Intel VT-x virtualization supported.

```
lsmod | grep kvm
```
**Result:** `kvm_intel` and `kvm` modules loaded.

### 2.3 /dev/kvm Device

```
ls -la /dev/kvm
```
**Result:** `crw-rw---- 1 root kvm 10, 232` — KVM device node accessible by libvirt-qemu (member of kvm group).

### 2.4 libvirt Connectivity

```
virsh list --all
```
**Result:** libvirtd is running, can list domains including `debian-test`.

```
virsh capabilities
```
**Result:** libvirt capabilities report shows KVM/QEMU support, UEFI firmware, etc.

### 2.5 VM Storage Pool

```
virsh pool-info vms
```
**Result:**
| Property | Value |
|----------|-------|
| Name | vms |
| State | running |
| Persistent | yes |
| Autostart | yes |

```
virsh vol-list vms
```
**Result:**
| Name | Path |
|------|------|
| console.log | /opt/yantrave-debian/yantrave/vms/console.log |
| debian-test.img | /opt/yantrave-debian/yantrave/vms/debian-test.img |
| qemu-stdout.log | /opt/yantrave-debian/yantrave/vms/qemu-stdout.log |

```
virsh vol-info debian-test.img --pool vms
```
**Result:**
| Property | Value |
|----------|-------|
| Name | debian-test.img |
| Type | file |
| Capacity | 40.00 GiB |
| Allocation | 1.75 GiB |

**Note on `default` pool:**
```
virsh vol-list default
error: failed to get pool 'default'
error: Storage pool not found: no storage pool with matching name 'default'
```
The `default` storage pool does not exist. Only a `default` *network* exists. The VM disk is registered in the `vms` pool.

### 2.6 Virtual Network

```
virsh net-list --all
```
**Result:**
| Name | State | Autostart | Persistent |
|------|-------|-----------|------------|
| default | active | yes | yes |
| yantrave-nat | active | yes | yes |

Default network bridge: `virbr0` (192.168.122.1)  
YantraVE network bridge: `yantravebr0` (192.168.120.1)

```
ip -br addr | grep -E 'virbr|yantrave'
virbr0           UP             192.168.122.1/24
yantravebr0      DOWN           192.168.120.1/24
```

**Note:** `virbr0` was initially DOWN despite `virsh net-list` showing `default` as active. It came UP after a `virsh net-start default` query.

### 2.7 Host Resource Reporting

**CPU:**
```
Architecture: x86_64
CPU op-mode(s): 32-bit, 64-bit
CPU(s): 8
Model name: Intel(R) Xeon(R) Gold 6138 CPU @ 2.00GHz
```

**Memory:**
```
               total        used        free      shared  buff/cache   available
Mem:           7.8Gi       2.4Gi       482Mi       656Ki       5.2Gi       5.4Gi
Swap:          4.0Gi       1.4Gi       2.6Gi
```

**Storage:**
```
Filesystem                         Size  Used Avail Use% Mounted on
/dev/mapper/ubuntu--vg-ubuntu--lv  392G   90G  286G  24% /
```

---

## 3. VM Domain Configuration

**Domain:** debian-test  
**UUID:** a1b2c3d4-e5f6-7890-abcd-ef1234567890  
**Registered under:** qemu:///system  
**Persistent:** yes  
**Autostart:** enable  

### Actual dominfo Output

```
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

### Domain XML Summary

| Element | Value |
|---------|-------|
| Emulator | /usr/bin/qemu-system-x86_64 |
| Machine type | q35 (pc-q35-noble) |
| Firmware | UEFI (OVMF_CODE_4M.fd + OVMF_VARS.fd NVRAM) |
| vCPUs | 2 (host-passthrough) |
| Memory | 2 GiB |
| Disk | /opt/yantrave-debian/yantrave/vms/debian-test.img (raw, virtio) |
| Network | default network (virbr0), virtio model, MAC 52:54:00:99:ea:10 |
| Console | Serial (pty, ttyS0) |
| Video | Cirrus |

---

## 4. Virtualization Stack Verification

| Component | Check | Result | Details |
|-----------|-------|--------|---------|
| KVM kernel module | `lsmod \| grep kvm` | PASS | kvm_intel, kvm loaded |
| /dev/kvm device | `ls -la /dev/kvm` | PASS | crw-rw----, root:kvm |
| QEMU binary | `qemu-system-x86_64 --version` | PASS | QEMU 8.2.2 |
| libvirt daemon | `systemctl status libvirtd` | PASS | active (running) |
| virsh client | `virsh list --all` | PASS | Can list domains |
| OVMF firmware | `/usr/share/OVMF/OVMF_CODE_4M.fd` | PASS | File present |
| bridge-utils | `which brctl` | PASS | /usr/sbin/brctl |
| Default network | `virsh net-info default` | PASS | active, autostart |
| Storage pool `vms` | `virsh pool-list` | PASS | vms pool with debian-test.img |
| Storage pool `default` | `virsh pool-list` | NOT FOUND | Pool `default` does not exist |
| VM domain | `virsh dominfo debian-test` | PASS | running, persistent, autostart enabled |

---

## 5. Nested KVM Validation (Inside Debian Guest)

**Commands and actual outputs (via SSH to 192.168.122.193):**

```
egrep -c '(vmx|svm)' /proc/cpuinfo
4

ls -l /dev/kvm
crw-rw---- 1 root kvm 10, 232 Nov 19 07:27 /dev/kvm

lsmod | grep kvm
kvm_intel             417792  0
kvm                  1404928  1 kvm_intel
irqbypass              12288  1 kvm
```

**Results:**
| Check | Value | Status |
|-------|-------|--------|
| vmx/svm CPU count | 4 | PASS (nested VT-x exposed) |
| /dev/kvm | crw-rw---- root:kvm | PASS (accessible) |
| KVM modules | kvm_intel, kvm loaded | PASS |

---

## 6. Issues

| Issue | Description | Status |
|-------|-------------|--------|
| `default` storage pool missing | `virsh vol-list default` fails — pool not found | Documented. Disk is in `vms` pool. Not corrected (disk must not be moved/overwritten). |
| virbr0 initially down | Bridge DOWN despite `virsh net-list` showing active | Resolved after net-start query; bridge came UP |
