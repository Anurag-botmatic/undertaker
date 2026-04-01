const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem("undertaker_token");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  if (res.status === 204) return undefined as T;

  // Global 401 handler — redirect to login
  if (res.status === 401 && !path.startsWith("/auth/")) {
    localStorage.removeItem("undertaker_token");
    window.location.href = "/login";
    throw new Error("Session expired");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }

  return res.json();
}

export const api = {
  // Auth
  auth: {
    login: (data: { email: string; password: string }) =>
      request<any>("/auth/login", { method: "POST", body: JSON.stringify(data) }),
    register: (data: { name: string; email: string; password: string; orgName?: string }) =>
      request<any>("/auth/register", { method: "POST", body: JSON.stringify(data) }),
    me: () => request<any>("/auth/me"),
  },

  // Health
  health: () => request<{ status: string; version: string }>("/health"),

  // Workspaces
  workspaces: {
    list: (organizationId?: string) =>
      request<any[]>(`/workspaces${organizationId ? `?organizationId=${organizationId}` : ""}`),
    get: (id: string) => request<any>(`/workspaces/${id}`),
    create: (data: { name: string; description?: string }) =>
      request<any>("/workspaces", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<{ name: string; description: string }>) =>
      request<any>(`/workspaces/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/workspaces/${id}`, { method: "DELETE" }),
  },

  // Agents
  agents: {
    list: (workspaceId?: string) =>
      request<any[]>(`/agents${workspaceId ? `?workspaceId=${workspaceId}` : ""}`),
    get: (id: string) => request<any>(`/agents/${id}`),
    create: (data: any) => request<any>("/agents", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      request<any>(`/agents/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/agents/${id}`, { method: "DELETE" }),
    tools: (id: string) => request<any[]>(`/agents/${id}/tools`),
    attachTool: (id: string, toolId: string) =>
      request<any>(`/agents/${id}/tools`, { method: "POST", body: JSON.stringify({ toolId }) }),
    detachTool: (id: string, toolId: string) =>
      request<void>(`/agents/${id}/tools/${toolId}`, { method: "DELETE" }),
  },

  // Runs
  runs: {
    list: (params?: { agentId?: string; workspaceId?: string; organizationId?: string }) => {
      const filtered = Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v));
      const qs = new URLSearchParams(filtered as Record<string, string>).toString();
      return request<any[]>(`/runs${qs ? `?${qs}` : ""}`);
    },
    get: (id: string) => request<any>(`/runs/${id}`),
    steps: (id: string) => request<any[]>(`/runs/${id}/steps`),
    create: (data: { agentId: string; input: string }) =>
      request<any>("/runs", { method: "POST", body: JSON.stringify(data) }),
    cancel: (id: string) => request<any>(`/runs/${id}/cancel`, { method: "POST" }),
  },

  // Tools
  tools: {
    list: (workspaceId?: string) =>
      request<any[]>(`/tools${workspaceId ? `?workspaceId=${workspaceId}` : ""}`),
    get: (id: string) => request<any>(`/tools/${id}`),
    create: (data: any) => request<any>("/tools", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      request<any>(`/tools/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/tools/${id}`, { method: "DELETE" }),
  },

  // Pipelines
  pipelines: {
    list: (workspaceId?: string) =>
      request<any[]>(`/pipelines${workspaceId ? `?workspaceId=${workspaceId}` : ""}`),
    get: (id: string) => request<any>(`/pipelines/${id}`),
    create: (data: any) => request<any>("/pipelines", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      request<any>(`/pipelines/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/pipelines/${id}`, { method: "DELETE" }),
    runs: (id: string) => request<any[]>(`/pipelines/${id}/runs`),
    trigger: (id: string, input?: any) =>
      request<any>(`/pipelines/${id}/run`, { method: "POST", body: JSON.stringify({ input }) }),
  },

  // Evals
  evals: {
    list: (params?: { agentId?: string; workspaceId?: string }) => {
      const qs = new URLSearchParams(params as Record<string, string>).toString();
      return request<any[]>(`/evals${qs ? `?${qs}` : ""}`);
    },
    get: (id: string) => request<any>(`/evals/${id}`),
    create: (data: any) => request<any>("/evals", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/evals/${id}`, { method: "DELETE" }),
    run: (id: string) => request<any>(`/evals/${id}/run`, { method: "POST" }),
    runs: (id: string) => request<any[]>(`/evals/${id}/runs`),
  },

  // Organizations
  organizations: {
    list: () => request<any[]>("/organizations"),
    get: (id: string) => request<any>(`/organizations/${id}`),
    create: (data: { name: string; slug: string; description?: string; maxCostCentsMonthly?: number; maxTotalTokensMonthly?: number }) =>
      request<any>("/organizations", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      request<any>(`/organizations/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/organizations/${id}`, { method: "DELETE" }),
    stats: (id: string) => request<any>(`/organizations/${id}/stats`),
    workspaces: (id: string) => request<any[]>(`/organizations/${id}/workspaces`),
  },

  // Admin
  admin: {
    overview: () => request<any>("/admin/overview"),
    organizations: () => request<any[]>("/admin/organizations"),
  },

  // Settings
  settings: {
    list: () => request<Record<string, string>>("/settings"),
    get: (key: string) => request<{ key: string; value: string }>(`/settings/${key}`),
    set: (key: string, value: string) =>
      request<any>(`/settings/${key}`, { method: "PUT", body: JSON.stringify({ value }) }),
  },
};
