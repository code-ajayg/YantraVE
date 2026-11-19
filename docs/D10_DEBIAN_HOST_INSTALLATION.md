# D10: Debian Host Installation

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D10_DEBIAN_HOST_INSTALLATION.md`  
**Milestone:** D10.1 — Debian Installation  
**Date:** 2026-11-17

---

## 1. Host System Information

The Debian 13 host was installed on the development host `ubn-node1` (Ubuntu 24.04.5 LTS) using KVM/QEMU virtualization. The host itself is not Debian 13 — it is the Ubuntu development host running libvirt/KVM. A Debian 13.7.0 amd64 virtual machine was created and installed as the target host for YantraVE.

### Host (Ubuntu 24.04.5 LTS) Details

| Property | Value |
|----------|-------|
| OS | Ubuntu 24.04.5 LTS (Noble Numbat) |
| Kernel | 6.8.0-149-generic |
| Architecture | x86_64 |
| CPU | Intel(R) Xeon(R) Gold 6138 @ 2.00GHz |
| CPU Cores | 8 |
| RAM | 7.8 GiB total |
| Storage | 392 GiB total, 286 GiB available |
| Network Interfaces | lo, br0 (172.22.1.121/23), yantravebr0 (192.168.120.1/24), virbr0 (192.168.122.1/24) |
| KVM Device | /dev/kvm (crw-rw----, root:kvm) |

### Debian 13 Guest VM Details

| Property | Value |
|----------|-------|
| OS | Debian GNU/Linux 13 (trixie) |
| Kernel | 6.12.117+deb13-amd64 |
| Architecture | amd64 |
| Installation Method | debootstrap (minbase variant) |
| Disk Format | Raw image (40 GiB) |
| Partition Layout | GPT: EFI (512 MiB, FAT32) + Root (39.5 GiB, ext4) |
| Bootloader | GRUB 2.12-9+deb13u2 (UEFI, x86_64-efi) |
| VM CPUs | 2 vCPUs |
| VM RAM | 2 GiB |
| VM Disk | 40 GiB raw image |

---

## 2. Installation Procedure

### 2.1 Disk Image Creation

```bash
# Create 40 GiB raw disk image
cd /opt/yantrave-debian/yantrave/vms
dd if=/dev/zero of=debian-test.img bs=1M count=40960
```

### 2.2 Partitioning

```bash
# Create GPT partition table with EFI and root partitions
sudo sfdisk debian-test.img << EOF
label: gpt
1 : start=2048, size=1048576, type=C12A7328-F81F-11D2-BA4B-00A0C93EC93D, name="EFI System Partition"
2 : start=1050624, size=-, type=0FC63DAF-8483-4772-8E79-3D69D8477DE4, name="Linux filesystem"
EOF
```

Partition layout:
| Partition | Start | End | Size | Type |
|-----------|-------|-----|------|------|
| debian-test.img1 | 2048 | 1050623 | 512 MiB | EFI System Partition |
| debian-test.img2 | 1050624 | 83884031 | 39.5 GiB | Linux filesystem |

### 2.3 Filesystem Creation

```bash
# Map partitions
sudo kpartx -av debian-test.img

# Format EFI partition (FAT32)
sudo mkfs.vfat -F 32 -n EFI /dev/mapper/loop0p1

# Format root partition (ext4)
sudo mkfs.ext4 -F -L root /dev/mapper/loop0p2

# Mount partitions
sudo mount /dev/mapper/loop0p2 /opt/yantrave-debian/yantrave/rootfs
sudo mkdir -p /opt/yantrave-debian/yantrave/rootfs/boot/efi
sudo mount /dev/mapper/loop0p1 /opt/yantrave-debian/yantrave/rootfs/boot/efi
```

### 2.4 Base System Installation (debootstrap)

```bash
# Install Debian 13 minimal base system
sudo debootstrap --arch amd64 --variant=minbase trixie /opt/yantrave-debian/yantrave/rootfs http://deb.debian.org/debian/
```

**Result:** Base system installed successfully.

### 2.5 Chroot Configuration

Mounted system filesystems for chroot:
```bash
sudo cp /etc/resolv.conf /opt/yantrave-debian/yantrave/rootfs/etc/resolv.conf
sudo mount --bind /dev /opt/yantrave-debian/yantrave/rootfs/dev
sudo mount --bind /dev/pts /opt/yantrave-debian/yantrave/rootfs/dev/pts
sudo mount --bind /proc /opt/yantrave-debian/yantrave/rootfs/proc
sudo mount --bind /sys /opt/yantrave-debian/yantrave/rootfs/sys
```

### 2.6 System Configuration

**Hostname:**
```bash
echo "debian-test" > /etc/hostname
echo "127.0.1.1 debian-test" >> /etc/hosts
```

**APT Sources:**
```bash
cat > /etc/apt/sources.list << 'EOF'
deb http://deb.debian.org/debian/ trixie main contrib non-free-firmware
deb http://deb.debian.org/debian/ trixie-updates main contrib non-free-firmware
deb http://security.debian.org/debian-security trixie-security main contrib non-free-firmware
EOF
```

**Root password:** Set to `yantrave123`  
**User account:** `yantrave` with password `yantrave123`, sudo privileges

### 2.7 Package Installation

Installed packages:
- linux-image-amd64 (6.12.117+deb13-amd64)
- grub-efi-amd64 (2.12-9+deb13u2)
- openssh-server
- sudo, vim, curl, wget
- iproute2, net-tools
- systemd, systemd-sysv, dbus
- ca-certificates
- firmware-linux-free

### 2.8 fstab Configuration

```
UUID=d9fa202a-a100-4679-95a1-3e08fa87010b / ext4 defaults,noatime 0 1
UUID=0304-9075 /boot/efi vfat defaults,noatime 0 2
```

### 2.9 Network Configuration

**systemd-networkd** (`/etc/systemd/network/20-eth0.network`):
```
[Network]
DHCP=yes
```

Enabled services: `systemd-networkd`, `ssh`

### 2.10 GRUB Installation

```bash
# Install GRUB to EFI partition
grub-install --target=x86_64-efi --efi-directory=/boot/efi --bootloader-id=debian --removable

# Configure serial console
cat > /etc/default/grub << 'EOF'
GRUB_DEFAULT=0
GRUB_TIMEOUT=5
GRUB_TIMEOUT_STYLE=menu
GRUB_CMDLINE_LINUX_DEFAULT="console=ttyS0,115200n8"
GRUB_TERMINAL="serial console"
GRUB_SERIAL_COMMAND="serial --speed=115200 --unit=0 --word=8 --parity=no --stop=1"
EOF

update-grub
```

**Result:** GRUB installed and configured with serial console output.

### 2.11 Cleanup

Unmounted all filesystems and removed kpartx mappings:
```bash
sudo umount /opt/yantrave-debian/yantrave/rootfs/boot/efi
sudo umount /opt/yantrave-debian/yantrave/rootfs
sudo kpartx -dv /opt/yantrave-debian/yantrave/vms/debian-test.img
```

---

## 3. Installation Summary

| Step | Status | Details |
|------|--------|---------|
| Disk image creation | PASS | 40 GiB raw image |
| Partitioning | PASS | GPT: EFI (512M) + Root (39.5G) |
| Filesystem creation | PASS | FAT32 (EFI) + ext4 (root) |
| debootstrap | PASS | Debian 13 minbase installed |
| Package installation | PASS | Kernel, GRUB, SSH, utilities installed |
| fstab configuration | PASS | UUID-based mounts |
| Network configuration | PASS | DHCP via systemd-networkd |
| SSH configuration | PASS | Server installed and enabled |
| GRUB installation | PASS | UEFI, x86_64-efi, serial console |
| System unmount | PASS | All filesystems cleanly unmounted |
