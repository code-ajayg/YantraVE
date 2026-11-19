# YantraVE Architecture

## Purpose
This document defines the target architecture. It does not assert that every component is implemented.

## Platform baseline
- Debian 13 Stable (Trixie), amd64.
- KVM/QEMU for hardware-assisted virtualization.
- libvirt for VM lifecycle and host virtualization inventory.
- Python backend (current reconstruction uses Flask).
- Next.js / React dashboard; preserve the approved existing design.
- Debian Installer as the intended installation engine, with YantraVE branding and GRUB2 theme.

Verify the deployed host using /etc/os-release and configured APT sources. Do not accept testing/unstable suites or mixed repositories as the release baseline.

## Logical layers

### Operating system
Owns boot, kernel, package management, network interfaces, storage devices, users, permissions and system services.

### Hypervisor
KVM provides kernel virtualization acceleration. QEMU provides machine emulation and device models. libvirt provides the management API for domains, networks, storage pools and host capabilities.

### Host management
Responsible for CPU/memory inventory, VM definitions and lifecycle, storage pools and volumes, virtual networks and interfaces, host health, events and monitoring.

### Backend API
The API is the security and validation boundary. It must authenticate protected requests, enforce authorization, validate input, use libvirt bindings/provider abstractions rather than interpolated shell commands, apply safe timeouts/resource limits, record administrative actions and return explicit errors rather than mock data.

### Dashboard
Preserve the approved dark enterprise UI, layout, typography, navigation, cards, tables and responsive behavior. Migration should change API wiring and types, not redesign the interface.

## VM lifecycle
Expose validated operations for listing, creating/defining, starting, graceful shutdown, forced stop, reboot and deletion. Destructive operations require authorization and confirmation. Domain definition removal and virtual disk deletion must be separate; disk removal must never be implicit.

## Deployment model
- Dedicated non-root backend service account.
- Narrowly scoped libvirt socket/group access.
- Secrets injected at deployment time, never stored in source control.
- Production WSGI server behind TLS for network access.
- systemd startup ordering, restart policy, resource limits and journal logging.
- Health/readiness endpoints must not disclose secrets or sensitive host details.

## Release boundary
Initial release: single-node install, boot, authentication, host overview and VM management. Clustering, HA and multi-node orchestration are later milestones.
