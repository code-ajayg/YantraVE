# Contributing to YantraVE

## Branch model
- `main`: reviewed, releasable baseline.
- `develop`: integration branch.
- `feature/<short-name>`: feature work from develop.
- `fix/<short-name>`: focused fixes from develop.
- `hotfix/<short-name>`: urgent fixes from main.

Use pull requests for changes into main. Keep commits focused and include tests and documentation.

## Before opening a pull request
1. Explain the problem and intended behavior.
2. Identify security and compatibility impact.
3. Add or update automated tests.
4. Run relevant backend/frontend checks.
5. Confirm no credentials, VM images, ISOs, logs, backups or generated build output are included.
6. Document operational changes and rollback steps.

## Engineering rules
- Do not redesign the approved dashboard during backend integration.
- Do not introduce Proxmox VE runtime dependencies.
- Use libvirt as the VM lifecycle management interface.
- Do not bypass authentication or silently use mock data in production.
- Destructive VM/storage actions require explicit validation and safe semantics.
