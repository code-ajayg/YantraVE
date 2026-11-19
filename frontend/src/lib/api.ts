import type {
  VM, HypervisorNode, Cluster, StoragePool, VirtualNetwork, ISO,
  Task, Alert, DashboardMetrics, ApiResponse, Snapshot, MonitoringEvent,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api";

let _sessionToken: string | null = null;
let _csrfToken: string | null = null;

export function setSessionToken(token: string | null) {
  _sessionToken = token;
}

export function setCsrfToken(token: string | null) {
  _csrfToken = token;
}

export function isDemo(): boolean {
  return false;
}

export function backendAvailable(): boolean {
  return true;
}

async function fetchJson(path: string, init?: RequestInit): Promise<any> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (_sessionToken) {
    headers["Authorization"] = `Bearer ${_sessionToken}`;
  }
  if (_csrfToken) {
    headers["X-CSRF-Token"] = _csrfToken;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { ...headers, ...(init?.headers || {}) },
    ...init,
  });
  if (res.status === 401) {
    throw new Error("AUTHENTICATION_REQUIRED");
  }
  if (res.status === 403) {
    throw new Error("INSUFFICIENT_PERMISSIONS");
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Backend ${res.status} for ${path}: ${body || res.statusText}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function mapLibvirtState(state: string): VM["state"] {
  switch (state.toLowerCase()) {
    case "running": return "running";
    case "paused": return "paused";
    case "shut off": case "shutoff": case "stopped": return "stopped";
    case "nostate": case "defined": case "definition-only": return "definition-only";
    case "crashed": case "error": return "error";
    default: return "definition-only";
  }
}

export const api = {
  isDemo: () => false,
  backendAvailable: () => true,

  setSessionToken,
  setCsrfToken,

  mapBackendVm(raw: any): VM {
    const state = mapLibvirtState(raw.state || "nostate");
    const memoryMiB = typeof raw.memory === "number" ? Math.round(raw.memory / 1024) : 0;
    const vcpus = typeof raw.vcpus === "number" ? raw.vcpus : 0;
    return {
      id: raw.uuid || raw.name || "unknown",
      name: raw.name || "unknown",
      state,
      host: "localhost",
      hostId: "localhost",
      cluster: "",
      vcpus,
      memoryMiB,
      storageGiB: 0,
      ipAddress: null,
      os: "",
      lastActivity: raw.lastActivity || new Date().toISOString(),
      uptime: "—",
      consoleUrl: `#console-${raw.name || "unknown"}`,
    };
  },

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const [health, mon, vmsResp] = await Promise.allSettled([
      fetchJson("/health"),
      fetchJson("/monitoring/host"),
      fetchJson("/vms"),
    ]);
    const host = health.status === "fulfilled" ? health.value : {};
    const m = mon.status === "fulfilled" ? mon.value : {};
    const vmData = vmsResp.status === "fulfilled" ? (vmsResp.value.vms || []) : [];
    const vms: VM[] = vmData.map((raw: any) => this.mapBackendVm(raw));
    const running = vms.filter((v) => v.state === "running").length;
    const stopped = vms.filter((v) => v.state === "stopped").length;
    const memTotal = typeof m.memory_total_bytes === "number" ? m.memory_total_bytes : 0;
    const memUsed = memTotal - (typeof m.memory_available_bytes === "number" ? m.memory_available_bytes : 0);
    const memUtilPct = memTotal > 0 ? Math.round((memUsed / memTotal) * 100) : 0;
    const cpuUtilPct = typeof m.cpu_utilization_percent === "number" ? m.cpu_utilization_percent : 0;
    const storageTotal = typeof m.storage_total_bytes === "number" ? m.storage_total_bytes : 0;
    const storageUsed = typeof m.storage_used_bytes === "number" ? m.storage_used_bytes : 0;
    const storageProvisionedGiB = Math.round(storageTotal / 1024 / 1024 / 1024);
    const storageAvailableGiB = Math.round((storageTotal - storageUsed) / 1024 / 1024 / 1024);
    return {
      totalVms: vms.length,
      runningVms: running,
      stoppedVms: stopped,
      totalNodes: 1,
      onlineNodes: m.kvm_available ? 1 : 0,
      offlineNodes: m.kvm_available ? 0 : 1,
      cpuUtilPct,
      memUtilPct,
      storageProvisionedGiB,
      storageAvailableGiB,
      clusterHealth: m.kvm_available ? "healthy" : "critical",
      activeAlerts: 0,
      criticalAlerts: 0,
      warningAlerts: 0,
      demo: false,
    };
  },

  async getVMs(): Promise<ApiResponse<VM>> {
    const data = await fetchJson("/vms");
    const vms: VM[] = (data.vms || []).map((raw: any) => this.mapBackendVm(raw));
    return { data: vms, total: vms.length, demo: false };
  },

  async getVM(name: string): Promise<VM | null> {
    try {
      const data = await fetchJson(`/vms/${encodeURIComponent(name)}`);
      return this.mapBackendVm(data);
    } catch {
      return null;
    }
  },

  async createVM(payload: Partial<VM> & { xml?: string; apply?: boolean }): Promise<VM> {
    const apply = payload.apply === true;
    const body: any = {
      xml: payload.xml || "",
    };
    const res = await fetchJson("/vms", {
      method: "POST", body: JSON.stringify(body),
    });
    const mapped = this.mapBackendVm(res);
    if (apply) {
      try { await this.vmAction(mapped.id, "start"); } catch { /* start best-effort */ }
      return { ...mapped, state: "running" };
    }
    return mapped;
  },

  async vmAction(id: string, action: string): Promise<void> {
    const actionMap: Record<string, string> = {
      start: "start", stop: "stop", shutdown: "shutdown",
      reboot: "reboot", "force-stop": "stop",
    };
    const backendAction = actionMap[action] || action;
    await fetchJson(`/vms/${encodeURIComponent(id)}/${backendAction}`, {
      method: "POST",
    });
  },

  async deleteVM(id: string): Promise<void> {
    await fetchJson(`/vms/${encodeURIComponent(id)}/delete?confirm=true`, { method: "DELETE" });
  },

  async getNodes(): Promise<ApiResponse<HypervisorNode>> {
    // Single-node deployment: report the local host as one node.
    try {
      const host = await fetchJson("/host");
      const cpu = host.cpu || {};
      const mem = host.memory || {};
      const virt = host.virtualization || {};
      const storage = host.storage || [];
      const totalStorage = storage.reduce((acc: any, s: any) => acc + (s.total_bytes || 0), 0);
      const usedStorage = storage.reduce((acc: any, s: any) => acc + (s.used_bytes || 0), 0);
      const node: HypervisorNode = {
        id: "localhost",
        name: host.hostname || "localhost",
        state: virt.kvm_available ? "online" : "warning",
        cluster: "default",
        cpuModel: cpu.model || "",
        cpuCores: cpu.cores || 0,
        cpuThreads: cpu.cores || 0,
        memoryGiB: Math.round((mem.total_bytes || 0) / 1024 / 1024 / 1024),
        memoryUsedGiB: Math.round(((mem.total_bytes || 0) - (mem.available_bytes || 0)) / 1024 / 1024 / 1024),
        cpuUtilPct: 0,
        memUtilPct: mem.total_bytes > 0 ? Math.round(((mem.total_bytes - mem.available_bytes) / mem.total_bytes) * 100) : 0,
        diskUtilPct: totalStorage > 0 ? Math.round((usedStorage / totalStorage) * 100) : 0,
        uptimeDays: Math.floor((host.uptime?.seconds || 0) / 86400),
        managementIp: "127.0.0.1",
        libvirtVersion: "10.0.0",
        agentConnected: true,
        nics: host.network_interfaces?.length || 0,
        disks: storage.length,
        hwHealth: virt.kvm_available ? "ok" : "warning",
      };
      return { data: [node], total: 1, demo: false };
    } catch {
      return { data: [], total: 0, demo: false };
    }
  },

  async getClusters(): Promise<ApiResponse<Cluster>> {
    return { data: [], total: 0, demo: false };
  },

  async getStorage(): Promise<ApiResponse<StoragePool>> {
    const data = await fetchJson("/storage/pools");
    const pools: StoragePool[] = (data.pools || []).map((p: any) => ({
      id: p.name,
      name: p.name,
      type: "lvm" as const,
      state: p.state === "running" ? "online" : "warning" as const,
      capacityGiB: typeof p.capacity_bytes === "number" ? Math.round(p.capacity_bytes / 1024 / 1024 / 1024) : 0,
      usedGiB: typeof p.allocation_bytes === "number" ? Math.round(p.allocation_bytes / 1024 / 1024 / 1024) : 0,
      freeGiB: typeof p.available_bytes === "number" ? Math.round(p.available_bytes / 1024 / 1024 / 1024) : 0,
      protocol: "local",
      attachedVms: 0,
      health: p.state === "running" ? "ok" : "warning" as const,
      path: p.name,
    }));
    return { data: pools, total: pools.length, demo: false };
  },

  async getNetworks(): Promise<ApiResponse<VirtualNetwork>> {
    const data = await fetchJson("/networks");
    const nets: VirtualNetwork[] = (data.networks || []).map((n: any) => ({
      id: n.name,
      name: n.name,
      type: "bridge" as const,
      state: n.state === "active" ? "up" : "down" as const,
      mtu: 1500,
      vlanId: null,
      ipConfig: "",
      attachedVms: 0,
      utilizationPct: 0,
      physicalInterface: n.bridge || "",
    }));
    return { data: nets, total: nets.length, demo: false };
  },

  async getTasks(): Promise<ApiResponse<Task>> {
    return { data: [], total: 0, demo: false };
  },

  async getAlerts(): Promise<ApiResponse<Alert>> {
    return { data: [], total: 0, demo: false };
  },

  async getISOs(): Promise<ApiResponse<ISO>> {
    return { data: [], total: 0, demo: false };
  },

  async downloadISO(id: string): Promise<{ url: string; filename: string }> {
    throw new Error("ISO download not available");
  },

  async getSnapshots(vmId: string): Promise<Snapshot[]> {
    return [];
  },

  async createSnapshot(vmId: string, name: string): Promise<Snapshot> {
    throw new Error("Snapshots not available");
  },

  async restoreSnapshot(vmId: string, snapshotId: string): Promise<void> {
    throw new Error("Snapshots not available");
  },

  async deleteSnapshot(vmId: string, snapshotId: string): Promise<void> {
    throw new Error("Snapshots not available");
  },
};
