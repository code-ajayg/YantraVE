# YantraVE Engineering Roadmap

A milestone is complete only when implementation, tests, evidence and documentation are reviewed.

## M0 — Repository baseline
- [x] Private GitHub repository created and connector access verified.
- [x] develop branch created from main.
- [x] Initial README, ignore rules and engineering docs committed.
- [ ] Confirm branch protection / repository rules in GitHub settings.
- [ ] Review candidate source before import; scan for secrets and generated artifacts.

## M1 — Debian host foundation
- [x] Debian-based host and KVM/libvirt validation reported.
- [ ] Independently verify OS release, APT sources, kernel, KVM and libvirt.
- [ ] Verify host reboot persistence and network/storage behavior.

## M2 — Backend security and service deployment
- [ ] Remove hardcoded JWT secrets and default credentials.
- [ ] Require secrets at startup; implement secure first-admin initialization.
- [ ] Verify password hashing, token expiry, authorization and audit coverage.
- [ ] Review VM clone/create input validation and filesystem path handling.
- [ ] Deploy with production WSGI, non-root account and systemd.
- [ ] Add health/readiness checks and service tests.

## M3 — Dashboard restoration and API integration
- [ ] Restore approved dashboard source from legacy workspace after review.
- [ ] Preserve UI; change only API integration and types.
- [ ] Remove silent mock-data fallback from production paths.
- [ ] Implement explicit loading, empty, error and unauthorized states.
- [ ] Verify host, VM, storage and network views against live API data.

## M4 — Installer and bootable image
- [ ] Implement Debian Installer integration.
- [ ] Add branded boot menu and installer assets.
- [ ] Validate disk selection, partitioning, bootloader, networking and user setup.
- [ ] Build reproducible ISO and verify checksums.
- [ ] Test clean installation and recovery in disposable VMs.

## M5 — MVP qualification
- [ ] End-to-end tests for install, boot, login and VM lifecycle.
- [ ] Validate storage/network configuration and failure handling.
- [ ] Test upgrades, backup/restore and reboot persistence.
- [ ] Complete security review and hardware compatibility matrix.
- [ ] Publish release notes and known limitations.

## Release gate
No production release until critical/high security findings are closed, clean installation and recovery are demonstrated, automated tests pass, and the release image is independently validated.
