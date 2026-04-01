import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Settings, Plus, Trash2, Save } from "lucide-react";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: workspaces, isLoading: wsLoading } = useQuery({ queryKey: ["workspaces"], queryFn: api.workspaces.list });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: api.settings.list });
  const [wsForm, setWsForm] = useState({ name: "", description: "" });
  const [geminiKey, setGeminiKey] = useState("");

  const createWorkspace = useMutation({
    mutationFn: () => api.workspaces.create(wsForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setWsForm({ name: "", description: "" });
    },
  });

  const deleteWorkspace = useMutation({
    mutationFn: (id: string) => api.workspaces.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspaces"] }),
  });

  const saveGeminiKey = useMutation({
    mutationFn: () => api.settings.set("gemini_api_key", geminiKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      setGeminiKey("");
    },
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure workspaces and platform settings</p>
      </div>

      {/* API Keys */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <h2 className="text-lg font-semibold">API Keys</h2>
        <div>
          <label className="mb-1 block text-sm font-medium">Gemini API Key</label>
          <div className="flex gap-2">
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={settings?.gemini_api_key ? "••••••••  (saved)" : "Enter your Gemini API key"}
              className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <button
              onClick={() => saveGeminiKey.mutate()}
              disabled={!geminiKey || saveGeminiKey.isPending}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Set the GEMINI_API_KEY environment variable or save it here
          </p>
        </div>
      </div>

      {/* Workspaces */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <h2 className="text-lg font-semibold">Workspaces</h2>

        <form
          onSubmit={(e) => { e.preventDefault(); createWorkspace.mutate(); }}
          className="flex gap-2"
        >
          <input
            value={wsForm.name}
            onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })}
            placeholder="Workspace name"
            className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
            required
          />
          <input
            value={wsForm.description}
            onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })}
            placeholder="Description (optional)"
            className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createWorkspace.isPending}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        {wsLoading ? (
          <div className="text-muted-foreground">Loading...</div>
        ) : workspaces?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workspaces. Create one to get started.</p>
        ) : (
          <div className="space-y-2">
            {workspaces?.map((ws: any) => (
              <div key={ws.id} className="flex items-center justify-between rounded-md bg-background px-4 py-3">
                <div>
                  <p className="font-medium">{ws.name}</p>
                  {ws.description && <p className="text-sm text-muted-foreground">{ws.description}</p>}
                </div>
                <button
                  onClick={() => deleteWorkspace.mutate(ws.id)}
                  className="text-destructive hover:bg-destructive/10 rounded-md p-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Health */}
      <HealthCheck />
    </div>
  );
}

function HealthCheck() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
    refetchInterval: 30000,
  });

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <h2 className="text-lg font-semibold mb-2">System Health</h2>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Checking...</p>
      ) : error ? (
        <p className="text-sm text-destructive">Server unreachable</p>
      ) : (
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-success" />
          <span className="text-sm text-success">Connected</span>
          <span className="text-xs text-muted-foreground ml-2">v{data?.version}</span>
        </div>
      )}
    </div>
  );
}
