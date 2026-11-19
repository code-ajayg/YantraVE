"""Network provider module.

Lists libvirt networks, network interfaces, bridge status, and guest network
addresses. Uses libvirt Python bindings and /sys only; no shell commands.
"""

import libvirt
import os
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)


class NetworkProvider:
    """Networking operations backed by libvirt and host network interfaces."""

    def __init__(self, conn: libvirt.virConnect):
        self._conn = conn

    def list_networks(self) -> List[Dict[str, Any]]:
        """List all libvirt networks with state and autostart."""
        networks: List[Dict[str, Any]] = []
        try:
            for net in self._conn.listAllNetworks():
                try:
                    is_active = net.isActive()
                    networks.append({
                        "name": net.name(),
                        "uuid": net.UUIDString(),
                        "state": "active" if is_active else "inactive",
                        "state_code": 1 if is_active else 0,
                        "autostart": net.autostart(),
                        "persistent": net.isPersistent(),
                        "bridge": net.bridgeName() if is_active else None,
                    })
                except libvirt.libvirtError as exc:
                    logger.warning("Failed to get info for network %s: %s", net.name(), exc)
        except libvirt.libvirtError as exc:
            logger.error("Failed to list networks: %s", exc)
            raise
        return networks

    @staticmethod
    def _net_state_str(code: int) -> str:
        states = {
            libvirt.VIR_NETWORK_INACTIVE: "inactive",
            libvirt.VIR_NETWORK_ACTIVE: "active",
        }
        return states.get(code, f"unknown({code})")

    @staticmethod
    def _get_bridge(net) -> Optional[str]:
        """Get bridge device name for a network."""
        try:
            xml_desc = net.XMLDesc(0)
            import xml.etree.ElementTree as ET
            root = ET.fromstring(xml_desc)
            bridge = root.find(".//bridge")
            if bridge is not None:
                return bridge.get("name")
        except Exception:
            pass
        return None

    def get_network_info(self, name: str) -> Optional[Dict[str, Any]]:
        """Get detailed info about a specific libvirt network."""
        try:
            net = self._conn.networkLookupByName(name)
        except libvirt.libvirtError:
            return None
        try:
            is_active = net.isActive()
            return {
                "name": net.name(),
                "uuid": net.UUIDString(),
                "state": "active" if is_active else "inactive",
                "state_code": 1 if is_active else 0,
                "autostart": net.autostart(),
                "persistent": net.isPersistent(),
                "bridge": net.bridgeName() if is_active else None,
                "dhcp_leases": self._get_dhcp_leases(net),
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get network info for %s: %s", name, exc)
            raise

    def _get_dhcp_leases(self, net) -> List[Dict[str, Any]]:
        """Get DHCP leases for a network."""
        leases: List[Dict[str, Any]] = []
        try:
            for lease in net.DHCPLeases():
                leases.append({
                    "mac": lease.get("mac", ""),
                    "ipaddr": lease.get("ipaddr", ""),
                    "expiry": lease.get("expiry", 0),
                    "type": lease.get("type", ""),
                })
        except libvirt.libvirtError:
            pass
        return leases

    def list_host_interfaces(self) -> List[Dict[str, Any]]:
        """List host network interfaces with operstate and MAC from /sys/class/net."""
        interfaces: List[Dict[str, Any]] = []
        net_dir = "/sys/class/net"
        try:
            ifaces = os.listdir(net_dir)
        except (OSError, IOError):
            return interfaces
        for iface in sorted(ifaces):
            iface_path = os.path.join(net_dir, iface)
            operstate = self._read_sysfs(os.path.join(iface_path, "operstate"))
            addr = self._read_sysfs(os.path.join(iface_path, "address"))
            # Check if it's a bridge
            is_bridge = os.path.isdir(os.path.join(iface_path, "bridge"))
            interfaces.append({
                "name": iface,
                "operstate": operstate,
                "mac_address": addr,
                "is_bridge": is_bridge,
            })
        return interfaces

    @staticmethod
    def _read_sysfs(path: str) -> str:
        try:
            with open(path, "r") as f:
                return f.read().strip()
        except (OSError, IOError):
            return ""

    def get_bridge_status(self) -> List[Dict[str, Any]]:
        """Report bridge status for all bridge interfaces."""
        bridges: List[Dict[str, Any]] = []
        for iface in self.list_host_interfaces():
            if iface["is_bridge"]:
                br_path = os.path.join("/sys/class/net", iface["name"], "bridge")
                interfaces: List[str] = []
                try:
                    if os.path.isdir(br_path):
                        interfaces = os.listdir(br_path)
                except (OSError, IOError):
                    pass
                bridges.append({
                    "name": iface["name"],
                    "operstate": iface["operstate"],
                    "mac_address": iface["mac_address"],
                    "member_interfaces": interfaces,
                })
        return bridges

    def get_guest_network_addresses(self) -> List[Dict[str, Any]]:
        """Report guest network addresses by inspecting DHCP leases across all libvirt networks."""
        guests: List[Dict[str, Any]] = []
        try:
            for net in self._conn.listAllNetworks():
                net_name = net.name()
                try:
                    leases = net.DHCPLeases()
                except libvirt.libvirtError:
                    continue
                for lease in leases:
                    guests.append({
                        "mac": lease.get("mac", ""),
                        "ipaddr": lease.get("ipaddr", ""),
                        "network": net_name,
                        "expiry": lease.get("expiry", 0),
                    })
        except libvirt.libvirtError as exc:
            logger.error("Failed to get guest network addresses: %s", exc)
            raise
        return guests
