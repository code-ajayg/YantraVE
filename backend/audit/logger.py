"""Audit logging module.

Records administrative actions (VM lifecycle, storage, network changes)
to an append-only log file. Never exposes secrets or credentials.
"""

import json
import logging
import os
import threading
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List

logger = logging.getLogger(__name__)


class AuditLogger:
    """Thread-safe audit logger that writes JSON lines to a log file."""

    def __init__(self, log_path: Optional[str] = None):
        self.log_path = log_path or os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            "logs", "audit.log",
        )
        self._lock = threading.Lock()
        self._ensure_log_dir()

    def _ensure_log_dir(self):
        """Ensure the directory for the audit log exists."""
        log_dir = os.path.dirname(self.log_path)
        if log_dir and not os.path.exists(log_dir):
            try:
                os.makedirs(log_dir, exist_ok=True)
            except OSError as exc:
                logger.warning("Could not create audit log dir %s: %s", log_dir, exc)

    def log(
        self,
        action: str,
        user: Optional[str] = None,
        resource: Optional[str] = None,
        resource_type: Optional[str] = None,
        status: str = "success",
        details: Optional[Dict[str, Any]] = None,
        remote_addr: Optional[str] = None,
    ):
        """Write an audit log entry."""
        entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": action,
            "user": user,
            "resource": resource,
            "resource_type": resource_type,
            "status": status,
            "remote_addr": remote_addr,
            "details": details or {},
        }
        line = json.dumps(entry, sort_keys=True)
        with self._lock:
            try:
                with open(self.log_path, "a") as f:
                    f.write(line + "\n")
            except OSError as exc:
                logger.error("Failed to write audit log: %s", exc)
        logger.info("AUDIT: %s user=%s resource=%s status=%s", action, user, resource, status)

    def log_vm_action(
        self,
        action: str,
        vm_name: str,
        user: Optional[str] = None,
        status: str = "success",
        details: Optional[Dict[str, Any]] = None,
        remote_addr: Optional[str] = None,
    ):
        """Log a VM-specific action."""
        self.log(
            action=action,
            user=user,
            resource=vm_name,
            resource_type="vm",
            status=status,
            details=details,
            remote_addr=remote_addr,
        )

    def log_storage_action(
        self,
        action: str,
        pool: str,
        volume: Optional[str] = None,
        user: Optional[str] = None,
        status: str = "success",
        details: Optional[Dict[str, Any]] = None,
        remote_addr: Optional[str] = None,
    ):
        """Log a storage-specific action."""
        resource = f"{pool}/{volume}" if volume else pool
        self.log(
            action=action,
            user=user,
            resource=resource,
            resource_type="storage",
            status=status,
            details=details,
            remote_addr=remote_addr,
        )

    def log_network_action(
        self,
        action: str,
        network: str,
        user: Optional[str] = None,
        status: str = "success",
        details: Optional[Dict[str, Any]] = None,
        remote_addr: Optional[str] = None,
    ):
        """Log a network-specific action."""
        self.log(
            action=action,
            user=user,
            resource=network,
            resource_type="network",
            status=status,
            details=details,
            remote_addr=remote_addr,
        )

    def read_recent(self, limit: int = 100) -> List[Dict[str, Any]]:
        """Read the most recent audit log entries."""
        entries: List[Dict[str, Any]] = []
        if not os.path.exists(self.log_path):
            return entries
        try:
            with open(self.log_path, "r") as f:
                lines = f.readlines()
            for line in lines[-limit:]:
                line = line.strip()
                if not line:
                    continue
                try:
                    entries.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
        except OSError as exc:
            logger.error("Failed to read audit log: %s", exc)
        return entries


# Global audit logger instance
audit_logger = AuditLogger()
