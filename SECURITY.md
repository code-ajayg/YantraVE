# Security Policy

## Status
YantraVE is under active development and is not declared production-ready. Do not expose development services or host-management APIs to untrusted networks.

## Reporting
Do not publish credentials, exploit details, customer data or sensitive logs in public issues. Use GitHub private vulnerability reporting if enabled, or contact the repository owner through a trusted private channel.

## Mandatory requirements
- No hardcoded JWT secrets, API keys, default administrator passwords or private keys.
- Startup fails closed when required secrets/security configuration are absent.
- Passwords use a modern password-hashing function with appropriate parameters.
- Authentication and authorization protect every sensitive API route.
- Backend service and libvirt access follow least privilege.
- Validate request fields, identifiers, paths and VM configuration data.
- Never concatenate user-controlled input into shell commands.
- Prevent path traversal, XML/configuration injection and unsafe image/ISO handling.
- Use TLS for remote administration; do not disable certificate verification.
- Audit authentication, authorization failures and administrative actions.
- Never log passwords, tokens, private keys or other secrets.
- Apply request size limits, timeouts and resource limits.
- Review dependencies and build artifacts before releases.

## Repository hygiene
Never commit .env files, production secrets, private keys, tokens, VM disks, memory snapshots, ISOs, backups, production logs, customer data or host inventory exports.

If a secret is committed, revoke/rotate it immediately. Deleting it in a later commit does not make it safe.
