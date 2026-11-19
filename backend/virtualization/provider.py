"""Abstract virtualization provider interface.

Defines the contract for virtualization operations so the implementation
can be extended (e.g., to other hypervisors) without rewriting the API layer.
"""

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional


class VirtualizationProvider(ABC):
    """Abstract base class for virtualization providers."""

    @abstractmethod
    def connect(self) -> bool:
        """Establish connection to the hypervisor."""
        ...

    @abstractmethod
    def disconnect(self) -> bool:
        """Close connection to the hypervisor."""
        ...

    @abstractmethod
    def is_connected(self) -> bool:
        """Return True if currently connected."""
        ...

    @abstractmethod
    def list_domains(self) -> List[Dict[str, Any]]:
        """List all domains (VMs) with basic info."""
        ...

    @abstractmethod
    def get_domain_details(self, name: str) -> Optional[Dict[str, Any]]:
        """Get detailed information about a domain by name."""
        ...

    @abstractmethod
    def get_domain_state(self, name: str) -> Optional[Dict[str, Any]]:
        """Get the current state of a domain."""
        ...

    @abstractmethod
    def create_domain(self, xml_config: str) -> Dict[str, Any]:
        """Create and define a domain from libvirt XML."""
        ...

    @abstractmethod
    def start_domain(self, name: str) -> Dict[str, Any]:
        """Start a defined domain."""
        ...

    @abstractmethod
    def shutdown_domain(self, name: str) -> Dict[str, Any]:
        """Gracefully shutdown a domain."""
        ...

    @abstractmethod
    def stop_domain(self, name: str) -> Dict[str, Any]:
        """Force stop (destroy) a domain."""
        ...

    @abstractmethod
    def reboot_domain(self, name: str) -> Dict[str, Any]:
        """Reboot a domain."""
        ...

    @abstractmethod
    def delete_domain(self, name: str, confirm: bool = False) -> Dict[str, Any]:
        """Delete a domain. Requires explicit confirmation."""
        ...

    @abstractmethod
    def get_console_info(self, name: str) -> Optional[Dict[str, Any]]:
        """Retrieve console connection information for a domain."""
        ...
