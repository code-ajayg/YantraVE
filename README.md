# YantraVE

**YantraVE** is an ITYantra-owned virtualization platform built on Debian GNU/Linux, KVM/QEMU, and libvirt. The initial product target is a focused single-node virtualization management experience; clustering and advanced enterprise capabilities are later milestones.

> **Status:** Active engineering rebuild. This repository is not a production-ready hypervisor distribution. Installation, upgrade, recovery, security and hardware compatibility require validation before production use.

## Product direction
- Debian 13 Stable (Trixie), amd64.
- KVM/QEMU managed through libvirt.
- Python backend (current reconstruction uses Flask).
- Next.js / React dashboard; preserve the approved existing UI design.
- Debian Installer-based installation with YantraVE branding and GRUB2 theme.
- MVP: install and boot, authenticate, view host resources, create and manage VMs.

## Architecture
1. Operating system — Debian, kernel, packages, networking and storage.
2. Hypervisor — KVM/QEMU, libvirt and OVMF.
3. Host management — host inventory, VM lifecycle, storage, networking and monitoring.
4. Backend API — authentication, authorization, validation and audit.
5. Dashboard — existing approved UI connected to real APIs without visual redesign.

See [Architecture](docs/ARCHITECTURE.md), [Roadmap](docs/ROADMAP.md), and [Security](SECURITY.md).

## Repository layout
```text
backend/       Python API and host-management services
frontend/      Next.js / React dashboard
installer/     Debian Installer integration and branding
packaging/     systemd units and OS packaging
docs/          Architecture, security and development docs
tests/         Automated tests
```
This is the target layout; components should be added after migration and review.

## Engineering principles
- Use libvirt APIs as the VM lifecycle interface; no Proxmox VE runtime dependency.
- Preserve the approved dashboard design during API migration.
- Fail closed when authentication or required secrets are not configured.
- Never silently fall back to mock data in production.
- Validate API input; do not build shell commands from user input.
- Run services with least privilege and audit security-relevant actions.
- Keep VM disks, ISOs, credentials, private keys, logs and backups out of Git.

## Current engineering status
Debian host and nested KVM/libvirt validation have been reported as successful in the engineering environment. Backend reconstruction has been reported, but security remediation, service deployment, frontend restoration/integration and end-to-end qualification remain outstanding. Treat reported milestones as unverified until their test evidence is reviewed.

## License
All rights reserved by ITYantra unless a license is explicitly added.
