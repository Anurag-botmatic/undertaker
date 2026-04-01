import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Link } from "react-router-dom";
import { Plus, Bot, Pencil, Trash2, DollarSign, Zap } from "lucide-react";

export default function Agents() {
  const queryClient = useQueryClient();
  const { data: agents, isLoading } = useQuery({ queryKey: ["agents"], queryFn: () => api.agents.list() });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.agents.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agents"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Agents</h1>
          <p className="text-muted-foreground">Build, configure, and manage your AI agents</p>
        </div>
        <Link
          to="/agents/new"
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          New Agent
        </Link>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : agents?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <Bot className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No agents yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Create your first agent to get started</p>
          <Link
            to="/agents/new"
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create Agent
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {agents?.map((agent: any) => (
            <div key={agent.id} className="rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/50">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-primary/15 p-2">
                    <Bot className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{agent.name}</h3>
                    <p className="text-xs text-muted-foreground">{agent.model} / {agent.provider}</p>
                  </div>
                </div>
                <StatusBadge status={agent.status} />
              </div>

              {agent.description && (
                <p className="mt-3 text-sm text-muted-foreground line-clamp-2">{agent.description}</p>
              )}

              {(agent.maxCostCents != null || agent.maxTotalTokens != null) && (
                <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                  {agent.maxCostCents != null && (
                    <span className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3" />
                      Cap: {agent.maxCostCents}c
                    </span>
                  )}
                  {agent.maxTotalTokens != null && (
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" />
                      Cap: {agent.maxTotalTokens.toLocaleString()} tokens
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center gap-2">
                <Link
                  to={`/agents/${agent.id}`}
                  className="flex items-center gap-1 rounded-md bg-secondary px-3 py-1.5 text-xs font-medium hover:bg-secondary/80"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </Link>
                <button
                  onClick={() => deleteMutation.mutate(agent.id)}
                  className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: "bg-muted text-muted-foreground",
    active: "bg-success/15 text-success",
    paused: "bg-warning/15 text-warning",
    archived: "bg-secondary text-muted-foreground",
  };

  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}>
      {status}
    </span>
  );
}
