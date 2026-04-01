import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Wrench, Plus, Trash2, X } from "lucide-react";

export default function Tools() {
  const queryClient = useQueryClient();
  const { data: tools, isLoading } = useQuery({ queryKey: ["tools"], queryFn: () => api.tools.list() });
  const { data: workspaces } = useQuery({ queryKey: ["workspaces"], queryFn: api.workspaces.list });
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ workspaceId: "", name: "", description: "", type: "function" as const, config: "{}" });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.tools.create({ ...data, config: JSON.parse(data.config) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tools"] });
      setShowCreate(false);
      setForm({ workspaceId: "", name: "", description: "", type: "function", config: "{}" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.tools.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tools"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tools</h1>
          <p className="text-muted-foreground">Register functions, MCP servers, and API tools for your agents</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Cancel" : "New Tool"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }}
          className="rounded-lg border border-border bg-card p-5 space-y-4"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Workspace</label>
              <select
                value={form.workspaceId}
                onChange={(e) => setForm({ ...form, workspaceId: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Select workspace...</option>
                {workspaces?.map((ws: any) => (
                  <option key={ws.id} value={ws.id}>{ws.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="function">Function</option>
                <option value="mcp">MCP Server</option>
                <option value="api">API</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Config (JSON)</label>
            <textarea
              value={form.config}
              onChange={(e) => setForm({ ...form, config: e.target.value })}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono"
              rows={4}
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {createMutation.isPending ? "Creating..." : "Create Tool"}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : tools?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <Wrench className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No tools registered</h3>
          <p className="mt-1 text-sm text-muted-foreground">Add tools that your agents can use</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tools?.map((tool: any) => (
            <div key={tool.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-warning/15 p-2">
                    <Wrench className="h-4 w-4 text-warning" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{tool.name}</h3>
                    <span className="text-xs rounded bg-secondary px-1.5 py-0.5">{tool.type}</span>
                  </div>
                </div>
                <button
                  onClick={() => deleteMutation.mutate(tool.id)}
                  className="text-destructive hover:bg-destructive/10 rounded-md p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {tool.description && (
                <p className="mt-3 text-sm text-muted-foreground">{tool.description}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
