import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { GitBranch, Plus, Play, Trash2, X } from "lucide-react";

export default function Pipelines() {
  const queryClient = useQueryClient();
  const { data: pipelines, isLoading } = useQuery({ queryKey: ["pipelines"], queryFn: () => api.pipelines.list() });
  const { data: workspaces } = useQuery({ queryKey: ["workspaces"], queryFn: api.workspaces.list });
  const { data: agents } = useQuery({ queryKey: ["agents"], queryFn: () => api.agents.list() });
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ workspaceId: "", name: "", description: "" });
  const [nodes, setNodes] = useState<{ id: string; agentId: string; label: string }[]>([]);
  const [edges, setEdges] = useState<{ from: string; to: string }[]>([]);

  const createMutation = useMutation({
    mutationFn: () =>
      api.pipelines.create({
        workspaceId: form.workspaceId,
        name: form.name,
        description: form.description,
        graph: { nodes, edges },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipelines"] });
      setShowCreate(false);
      setForm({ workspaceId: "", name: "", description: "" });
      setNodes([]);
      setEdges([]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.pipelines.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pipelines"] }),
  });

  const triggerMutation = useMutation({
    mutationFn: (id: string) => api.pipelines.trigger(id),
  });

  const addNode = () => {
    setNodes([...nodes, { id: `node-${nodes.length + 1}`, agentId: "", label: "" }]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Pipelines</h1>
          <p className="text-muted-foreground">Multi-agent workflows and orchestration chains</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Cancel" : "New Pipeline"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
          className="rounded-lg border border-border bg-card p-5 space-y-4"
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Workspace</label>
              <select
                value={form.workspaceId}
                onChange={(e) => setForm({ ...form, workspaceId: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Select...</option>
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
              <label className="mb-1 block text-sm font-medium">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Pipeline Nodes</label>
              <button type="button" onClick={addNode} className="text-xs text-primary hover:underline">+ Add Node</button>
            </div>
            {nodes.map((node, i) => (
              <div key={node.id} className="mb-2 flex gap-2">
                <select
                  value={node.agentId}
                  onChange={(e) => {
                    const updated = [...nodes];
                    updated[i].agentId = e.target.value;
                    setNodes(updated);
                  }}
                  className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select agent...</option>
                  {agents?.map((a: any) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                <input
                  value={node.label}
                  onChange={(e) => {
                    const updated = [...nodes];
                    updated[i].label = e.target.value;
                    setNodes(updated);
                  }}
                  placeholder="Label"
                  className="w-40 rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            Create Pipeline
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : pipelines?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <GitBranch className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No pipelines yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Create multi-agent workflows to chain agents together</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {pipelines?.map((p: any) => (
            <div key={p.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{p.name}</h3>
                  {p.description && <p className="text-sm text-muted-foreground mt-1">{p.description}</p>}
                  <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                    p.status === "active" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                  }`}>{p.status}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => triggerMutation.mutate(p.id)}
                    className="rounded-md bg-success/15 p-2 text-success hover:bg-success/25"
                  >
                    <Play className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(p.id)}
                    className="rounded-md p-2 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
