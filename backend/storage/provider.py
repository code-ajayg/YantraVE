"""Storage provider module.

Lists libvirt storage pools and volumes, reports disk capacity and allocation,
and identifies VM disk usage. Uses libvirt Python bindings only.
"""

import libvirt
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)


class StorageProvider:
    """Storage operations backed by libvirt storage pools and volumes."""

    def __init__(self, conn: libvirt.virConnect):
        self._conn = conn

    def list_pools(self) -> List[Dict[str, Any]]:
        """List all storage pools with state and capacity."""
        pools: List[Dict[str, Any]] = []
        try:
            for pool in self._conn.listAllStoragePools():
                try:
                    info = pool.info()
                    state_code = info[0]
                    pools.append({
                        "name": pool.name(),
                        "uuid": pool.UUIDString(),
                        "state": self._pool_state_str(state_code),
                        "state_code": state_code,
                        "autostart": pool.autostart(),
                        "persistent": pool.isPersistent(),
                        "capacity_bytes": info[1],
                        "allocation_bytes": info[2],
                        "available_bytes": info[1] - info[2],
                    })
                except libvirt.libvirtError as exc:
                    logger.warning("Failed to get info for pool %s: %s", pool.name(), exc)
        except libvirt.libvirtError as exc:
            logger.error("Failed to list storage pools: %s", exc)
            raise
        return pools

    @staticmethod
    def _pool_state_str(code: int) -> str:
        states = {
            libvirt.VIR_STORAGE_POOL_INACTIVE: "inactive",
            libvirt.VIR_STORAGE_POOL_BUILDING: "building",
            libvirt.VIR_STORAGE_POOL_RUNNING: "running",
            libvirt.VIR_STORAGE_POOL_DEGRADED: "degraded",
            libvirt.VIR_STORAGE_POOL_INACCESSIBLE: "inaccessible",
        }
        return states.get(code, f"unknown({code})")

    def list_volumes(self, pool_name: str) -> List[Dict[str, Any]]:
        """List all volumes in a storage pool."""
        volumes: List[Dict[str, Any]] = []
        try:
            pool = self._conn.storagePoolLookupByName(pool_name)
        except libvirt.libvirtError:
            return volumes
        try:
            for vol in pool.listAllVolumes():
                try:
                    info = vol.info()
                    volumes.append({
                        "name": vol.name(),
                        "pool": pool_name,
                        "path": vol.path(),
                        "capacity_bytes": info[1],
                        "allocation_bytes": info[2],
                        "type": vol.type(),
                    })
                except libvirt.libvirtError as exc:
                    logger.warning("Failed to get info for volume %s: %s", vol.name(), exc)
        except libvirt.libvirtError as exc:
            logger.error("Failed to list volumes in pool %s: %s", pool_name, exc)
            raise
        return volumes

    def get_pool_info(self, pool_name: str) -> Optional[Dict[str, Any]]:
        """Get detailed info about a specific storage pool."""
        try:
            pool = self._conn.storagePoolLookupByName(pool_name)
        except libvirt.libvirtError:
            return None
        try:
            info = pool.info()
            return {
                "name": pool.name(),
                "uuid": pool.UUIDString(),
                "state": self._pool_state_str(info[0]),
                "state_code": info[0],
                "autostart": pool.autostart(),
                "persistent": pool.isPersistent(),
                "capacity_bytes": info[1],
                "allocation_bytes": info[2],
                "available_bytes": info[1] - info[2],
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get pool info for %s: %s", pool_name, exc)
            raise

    def get_volume_info(self, pool_name: str, volume_name: str) -> Optional[Dict[str, Any]]:
        """Get detailed info about a specific volume."""
        try:
            pool = self._conn.storagePoolLookupByName(pool_name)
        except libvirt.libvirtError:
            return None
        try:
            vol = pool.storageVolLookupByName(volume_name)
        except libvirt.libvirtError:
            return None
        try:
            info = vol.info()
            return {
                "name": vol.name(),
                "pool": pool_name,
                "path": vol.path(),
                "capacity_bytes": info[1],
                "allocation_bytes": info[2],
                "type": vol.type(),
            }
        except libvirt.libvirtError as exc:
            logger.error("Failed to get volume info for %s/%s: %s", pool_name, volume_name, exc)
            raise

    def identify_vm_disk_usage(self) -> List[Dict[str, Any]]:
        """Identify VM disk usage by correlating domains with their disk volumes.

        Returns a list of VMs with their associated disk images, capacity, and allocation.
        """
        results: List[Dict[str, Any]] = []
        try:
            domains = self._conn.listAllDomains()
        except libvirt.libvirtError as exc:
            logger.error("Failed to list domains for disk usage: %s", exc)
            raise
        import xml.etree.ElementTree as ET
        for dom in domains:
            try:
                xml_desc = dom.XMLDesc(0)
                root = ET.fromstring(xml_desc)
                disks = []
                for disk in root.findall(".//devices/disk"):
                    source = disk.find("source")
                    target = disk.find("target")
                    if source is not None and source.get("file"):
                        file_path = source.get("file")
                        # Try to match against volume info
                        disk_info = {
                            "file": file_path,
                            "device": target.get("dev") if target is not None else None,
                            "bus": target.get("bus") if target is not None else None,
                            "capacity_bytes": None,
                            "allocation_bytes": None,
                        }
                        # Try to find the volume in any pool
                        try:
                            for pool in self._conn.listAllStoragePools():
                                for vol in pool.listAllVolumes():
                                    if vol.path() == file_path:
                                        info = vol.info()
                                        disk_info["capacity_bytes"] = info[1]
                                        disk_info["allocation_bytes"] = info[2]
                                        disk_info["pool"] = pool.name()
                                        disk_info["volume"] = vol.name()
                                        break
                        except libvirt.libvirtError:
                            pass
                        disks.append(disk_info)
                results.append({
                    "name": dom.name(),
                    "uuid": dom.UUIDString(),
                    "disks": disks,
                })
            except libvirt.libvirtError as exc:
                logger.warning("Failed to get disk info for domain %s: %s", dom.name(), exc)
        return results
