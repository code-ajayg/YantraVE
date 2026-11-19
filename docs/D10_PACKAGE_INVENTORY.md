# D10: Package Inventory

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D10_PACKAGE_INVENTORY.md`  
**Milestone:** D10.6 — Package Inventory  
**Date:** 2026-11-17

---

## 1. Host System Packages (Ubuntu 24.04.5 LTS)

The development host runs Ubuntu 24.04.5 LTS with the following virtualization-related packages installed:

| Package | Version | Source |
|---------|---------|--------|
| qemu-system-x86 | 8.2.2+dfsg-7ubuntu14.3 | Ubuntu repo |
| qemu-kvm | 1:8.2.2+dfsg-7ubuntu14.3 | Ubuntu repo |
| qemu-utils | 8.2.2+dfsg-7ubuntu14.3 | Ubuntu repo |
| libvirt-daemon-system | 10.0.0-4ubuntu14.3 | Ubuntu repo |
| libvirt-clients | 10.0.0-4ubuntu14.3 | Ubuntu repo |
| libvirt-daemon | 10.0.0-4ubuntu14.3 | Ubuntu repo |
| ovmf | 2024.2ubuntu1.1 | Ubuntu repo |
| bridge-utils | 1.6-1ubuntu3 | Ubuntu repo |
| virtinst | 5.0.0-1build2 | Ubuntu repo |
| debootstrap | 1.0.134ubuntu0.3 | Ubuntu repo |

---

## 2. Debian 13 Guest VM Packages

The following packages were installed on the Debian 13 guest VM via debootstrap and apt-get:

### Base System (debootstrap minbase)

| Package | Version | Purpose |
|---------|---------|---------|
| base-passwd | 3.6.64 | Password file management |
| dpkg | 1.21.23 | Package manager |
| tar | 1.35+dfsg-0.3 | Archiving |
| coreutils | 9.4-1 | Core utilities |
| mount | 2.39-4 | Mount utilities |
| util-linux | 2.39.2-2 | Linux utilities |
| libc-bin | 2.36-15+deb13u3 | C library |
| login | 1:4.13-1 | Login utilities |
| bash | 5.2.15-4 | Shell |
| dash | 0.5.10.2-6 | POSIX shell |
| systemd | 257.13-1~deb13u1 | Init system |
| systemd-sysv | 257.13-1~deb13u1 | SysV compatibility |
| dbus | 1.14.10-1 | Message bus |
| ca-certificates | 20250419+deb13u1 | SSL certificates |
| apt | 2.9.21 | Package manager |
| findutils | 4.9.0-2 | File finding |
| libapt-pkg7.0 | 2.9.21 | APT library |
| libsemanage2 | 3.6-2 | SELinux management |
| libpam-modules | 1.5.3-2 | PAM modules |
| libpam-runtime | 1.5.3-2 | PAM runtime |
| passwd | 1:4.13-1 | Password utilities |

### Additional Packages (apt-get install)

| Package | Version | Purpose |
|---------|---------|---------|
| linux-image-amd64 | 6.12.117+deb13-amd64 | Linux kernel |
| linux-firmware | — | Not available in trixie |
| firmware-linux-free | 20240617-1 | Free firmware |
| grub-efi-amd64 | 2.12-9+deb13u2 | GRUB EFI bootloader |
| grub2-common | 2.12-9+deb13u2 | GRUB common files |
| grub-efi-amd64-bin | 2.12-9+deb13u2 | GRUB EFI binaries |
| shim-signed | 1.51~1+deb13u1+16.1-2~deb13u1 | Secure Boot shim |
| openssh-server | 1:9.6p1-3+deb13u1 | SSH server |
| openssh-client | 1:9.6p1-3+deb13u1 | SSH client |
| sudo | 1.9.15p2-4 | Privilege escalation |
| vim | 2:9.0.1562-2 | Text editor |
| curl | 7.88.1-10 | URL transfer |
| wget | 1.21.4-2 | Web downloader |
| iproute2 | 6.5.0-1+b1 | Networking tools |
| net-tools | 1.60+git20230502.1.ea4ce04-1 | Legacy networking |
| initramfs-tools | 0.148.4 | Initramfs generation |

---

## 3. QEMU Virtual Machine Hardware

The Debian 13 test VM is configured with the following virtual hardware:

| Component | Configuration |
|-----------|---------------|
| Machine Type | q35 (KVM accelerated) |
| CPU | 2 vCPUs, host model |
| RAM | 2 GiB |
| Firmware | OVMF UEFI (x86_64) |
| Disk | 40 GiB raw image (virtio) |
| Network | virtio-net, user-mode networking with port forwarding |
| RNG | virtio-rng-pci |
| Graphics | None (nographic) |
| Console | Serial (ttyS0, 115200 baud) |
| Port Forwarding | Host 2222 → Guest 22 (SSH) |

---

## 4. Configuration Files Created

| File | Purpose |
|------|---------|
| `/etc/hostname` | debian-test |
| `/etc/hosts` | Hostname resolution |
| `/etc/apt/sources.list` | APT repositories (trixie main, updates, security) |
| `/etc/fstab` | Filesystem mounts (root ext4, EFI vfat) |
| `/etc/systemd/network/20-eth0.network` | DHCP network configuration |
| `/etc/default/grub` | GRUB configuration with serial console |
| `/boot/grub/grub.cfg` | GRUB boot menu (generated) |
| `/boot/vmlinuz-6.12.117+deb13-amd64` | Linux kernel |
| `/boot/initrd.img-6.12.117+deb13-amd64` | Initial ramdisk |

---

## 5. Enabled Services

| Service | Status | Purpose |
|---------|--------|---------|
| systemd-networkd | enabled | Network configuration |
| systemd-networkd.socket | enabled | Network socket |
| systemd-network-generator | enabled | Network generator |
| ssh | enabled | SSH server |
| serial-getty@ttyS0 | enabled | Serial console login |
| grub-common | enabled | GRUB boot record |
| dbus | enabled | Message bus |
| systemd-logind | enabled | User login management |
