"""libvirt-based virtualization provider implementation.

Connects to qemu:///system and manages domains through the libvirt Python bindings.
No shell command concatenation is used; all operations go through libvirt APIs.
"""

import libvirt
import logging
from typing import List, Dict, Any, Optional

from .provider import VirtualizationProvider

logger = logging.getLogger(__name__)

# libvirt domain state constants
STATE_MAP = {
    libvirt.VIR_DOMAIN_NOSTATE: "nostate",
    libvirt.VIR_DOMAIN_RUNNING: "running",
    libvirt.VIR_DOMAIN_BLOCKED: "blocked",
    libvirt.VIR_DOMAIN_PAUSED: "paused",
    libvirt.VIR_DOMAIN_SHUTDOWN: "shutdown",
    libvirt.VIR_DOMAIN_SHUTOFF: "shut off",
    libvirt.VIR_DOMAIN_CRASHED: "crashed",
    libvirt.VIR_DOMAIN_PMSUSPENDED: "suspended",
}


class LibvirtProvider(VirtualizationProvider):
    """Virtualization provider backed by libvirt (qemu:///system)."""

    def __init__(self, uri: str = "qemu:///system"):
        self.uri = uri
        self._conn: Optional[libvirt.virConnect] = None

    def connect(self) -> bool:
        """Establish connection to the libvirt hypervisor."""
        if self.is_connected():
            return True
        try:
            self._conn = libvirt.open(self.uri)
            logger.info("Connected to libvirt: %s", self.uri)
            return True
        except libvirt.libvirtError as exc:
            logger.error("Failed to connect to libvirt: %s", exc)
            self._conn = None
            return False

    def disconnect(self) -> bool:
        """Close the libvirt connection."""
        if self._conn is not None:
            try:
                self._conn.close()
                logger.info("Disconnected from libvirt")
            except libvirt.libvirtError as exc:
                logger.error("Error disconnecting from libvirt: %s", exc)
                return False
            finally:
                self._conn = None
        return True

    def is_connected(self) -> bool:
        """Return True if currently connected to libvirt."""
        return self._conn is not None

    def _state_to_str(self, state_code: int) -> str:
        return STATE_MAP.get(state_code, f"unknown({state_code})")

    def list_domains(self) -> List[Dict[str, Any]]:
        """List all domains with basic info."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        domains: List[Dict[str, Any]] = []
        try:
            for dom in self._conn.listAllDomains():
                info = dom.info()
                state_code = info[0]
                domains.append({
                    "name": dom.name(),
                    "uuid": dom.UUIDString(),
                    "state": self._state_to_str(state_code),
                    "state_code": state_code,
                    "max_memory": info[1],   # KiB
                    "memory": info[2],       # KiB
                    "vcpus": info[3],        # number
                    "cpu_time": info[4],     # ns
                })
        except libvirt.libvirtError as exc:
            logger.error("Failed to list domains: %s", exc)
            raise
        return domains

    def get_domain_details(self, name: str) -> Optional[Dict[str, Any]]:
        """Get detailed information about a domain by name."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return None
        try:
            info = dom.info()
            xml_desc = dom.XMLDesc(0)
            state_code = info[0]
            return {
                "name": dom.name(),
                "uuid": dom.UUIDString(),
                "state": self._state_to_str(state_code),
                "state_code": state_code,
                "max_memory": info[1],
                "memory": info[2],
                "vcpus": info[3],
                "cpu_time": info[4],
                "autostart": dom.autostart(),
                "persistent": dom.isPersistent(),
                "xml": xml_desc,
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get domain details for %s: %s", name, exc)
            raise

    def get_domain_state(self, name: str) -> Optional[Dict[str, Any]]:
        """Get the current state of a domain."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return None
        try:
            state_code, reason = dom.state()
            return {
                "name": name,
                "state": self._state_to_str(state_code),
                "state_code": state_code,
                "reason": reason,
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get domain state for %s: %s", name, exc)
            raise

    def create_domain(self, xml_config: str) -> Dict[str, Any]:
        """Create and define a domain from libvirt XML.

        The domain is defined (persistent) but not started automatically.
        """
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        if not xml_config or not xml_config.strip():
            raise ValueError("XML configuration is required")
        try:
            dom = self._conn.defineXML(xml_config)
            name = dom.name()
            uuid = dom.UUIDString()
            logger.info("Defined domain: %s (uuid=%s)", name, uuid)
            return {
                "name": name,
                "uuid": uuid,
                "state": "defined",
                "message": "Domain defined successfully",
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to create domain: %s", exc)
            raise

    def start_domain(self, name: str) -> Dict[str, Any]:
        """Start a defined domain."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return {"name": name, "state": "not_found", "message": "Domain not found"}
        try:
            dom.create()
            logger.info("Started domain: %s", name)
            return {"name": name, "state": "running", "message": "Domain started"}
        except libvirt.libvirtError as exc:
            logger.error("Failed to start domain %s: %s", name, exc)
            raise

    def shutdown_domain(self, name: str) -> Dict[str, Any]:
        """Gracefully shutdown a domain."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return {"name": name, "state": "not_found", "message": "Domain not found"}
        try:
            dom.shutdown()
            logger.info("Shutdown requested for domain: %s", name)
            return {"name": name, "state": "shutting down", "message": "Domain shutdown requested"}
        except libvirt.libvirtError as exc:
            logger.error("Failed to shutdown domain %s: %s", name, exc)
            raise

    def stop_domain(self, name: str) -> Dict[str, Any]:
        """Force stop (destroy) a domain. Privileged operation."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return {"name": name, "state": "not_found", "message": "Domain not found"}
        try:
            dom.destroy()
            logger.info("Force-stopped domain: %s", name)
            return {"name": name, "state": "shut off", "message": "Domain force-stopped"}
        except libvirt.libvirtError as exc:
            logger.error("Failed to stop domain %s: %s", name, exc)
            raise

    def reboot_domain(self, name: str) -> Dict[str, Any]:
        """Reboot a domain."""
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return {"name": name, "state": "not_found", "message": "Domain not found"}
        try:
            dom.reboot()
            logger.info("Reboot requested for domain: %s", name)
            return {"name": name, "state": "rebooting", "message": "Domain reboot requested"}
        except libvirt.libvirtError as exc:
            logger.error("Failed to reboot domain %s: %s", name, exc)
            raise

    def delete_domain(self, name: str, confirm: bool = False) -> Dict[str, Any]:
        """Delete a domain. Requires explicit confirmation.

        Undefines the domain. The disk image is NOT removed by this provider;
        callers must handle disk cleanup separately to avoid accidental data loss.
        """
        if not confirm:
            return {
                "name": name,
                "state": "not_deleted",
                "message": "Deletion requires explicit confirmation (confirm=true)",
            }
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return {"name": name, "state": "not_found", "message": "Domain not found"}
        try:
            # If running, destroy first
            try:
                state_code, _ = dom.state()
                if state_code == libvirt.VIR_DOMAIN_RUNNING:
                    dom.destroy()
            except libvirt.libvirtError:
                pass
            dom.undefine()
            logger.info("Deleted domain: %s", name)
            return {"name": name, "state": "deleted", "message": "Domain deleted"}
        except libvirt.libvirtError as exc:
            logger.error("Failed to delete domain %s: %s", name, exc)
            raise

    def get_console_info(self, name: str) -> Optional[Dict[str, Any]]:
        """Retrieve console connection information for a domain.

        Returns serial/pty console info when available.
        """
        if not self.is_connected():
            raise RuntimeError("Not connected to libvirt")
        try:
            dom = self._conn.lookupByName(name)
        except libvirt.libvirtError:
            return None
        try:
            xml_desc = dom.XMLDesc(0)
            # Parse console devices from XML
            import xml.etree.ElementTree as ET
            root = ET.fromstring(xml_desc)
            consoles = []
            for console in root.findall(".//console"):
                target = console.find("target")
                consoles.append({
                    "type": console.get("type", "unknown"),
                    "target_port": target.get("port") if target is not None else None,
                })
            for serial in root.findall(".//serial"):
                target = serial.find("target")
                consoles.append({
                    "type": serial.get("type", "unknown"),
                    "target_port": target.get("port") if target is not None else None,
                })
            return {
                "name": name,
                "consoles": consoles,
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get console info for %s: %s", name, exc)
            raise
