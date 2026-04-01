import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { GEMINI_MODELS, MODEL_PRICING } from "@undertaker/shared";
import { Save, ArrowLeft } from "lucide-react";

export default function AgentBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditing = Boolean(id);

  const { data: existingAgent } = useQuery({
    queryKey: ["agent", id],
    queryFn: () => api.agents.get(id!),
    enabled: isEditing,
  });

  const { data: workspaces } = useQuery({
    queryKey: ["workspaces"],
    queryFn: api.workspaces.list,
  });

  const [form, setForm] = useState({
    workspaceId: "",
    name: "",
    description: "",
    systemPrompt: "",
    model: "gemini-2.5-flash",
    provider: "gemini",
    temperature: 0.7,
    maxTokens: 8192,
    status: "draft",
    maxCostCents: "" as string | number,
    maxTotalTokens: "" as string | number,
  });

  useEffect(() => {
    if (existingAgent) {
      setForm({
        workspaceId: existingAgent.workspaceId,
        name: existingAgent.name,
        description: existingAgent.description || "",
        systemPrompt: existingAgent.systemPrompt || "",
        model: existingAgent.model,
        provider: existingAgent.provider,
        temperature: existingAgent.temperature,
        maxTokens: existingAgent.maxTokens,
        status: existingAgent.status,
        maxCostCents: existingAgent.maxCostCents ?? "",
        maxTotalTokens: existingAgent.maxTotalTokens ?? "",
      });
    }
  }, [existingAgent]);

  const createMutation = useMutation({
    mutationFn: (data: any) => api.agents.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      navigate("/agents");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.agents.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      queryClient.invalidateQueries({ queryKey: ["agent", id] });
      navigate("/agents");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      maxCostCents: form.maxCostCents !== "" ? Number(form.maxCostCents) : undefined,
      maxTotalTokens: form.maxTotalTokens !== "" ? Number(form.maxTotalTokens) : undefined,
    };
    if (isEditing) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate("/agents")} className="rounded-md p-2 hover:bg-secondary">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold">{isEditing ? "Edit Agent" : "New Agent"}</h1>
          <p className="text-muted-foreground">Configure your agent's model, prompt, and parameters</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-2">
        {/* Left column - Basic info */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h2 className="font-semibold">Basic Information</h2>

            {!isEditing && (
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
            )}

            <div>
              <label className="mb-1 block text-sm font-medium">Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                placeholder="My Agent"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                rows={2}
                placeholder="What does this agent do?"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h2 className="font-semibold">Model Configuration</h2>

            <div>
              <label className="mb-1 block text-sm font-medium">Model</label>
              <select
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Temperature: {form.temperature}
              </label>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })}
                className="w-full accent-primary"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Max Tokens</label>
              <input
                type="number"
                value={form.maxTokens}
                onChange={(e) => setForm({ ...form, maxTokens: parseInt(e.target.value) || 8192 })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h2 className="font-semibold">Cost & Token Caps</h2>
            <p className="text-xs text-muted-foreground">
              Set limits to prevent runaway spending. Model pricing: {MODEL_PRICING[form.model] ? `${MODEL_PRICING[form.model].inputPerMillion}c/M input, ${MODEL_PRICING[form.model].outputPerMillion}c/M output` : "Unknown model"}
            </p>

            <div>
              <label className="mb-1 block text-sm font-medium">Cumulative Cost Cap (cents)</label>
              <input
                type="number"
                value={form.maxCostCents}
                onChange={(e) => setForm({ ...form, maxCostCents: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                placeholder="No limit"
                min="0"
                step="0.01"
              />
              <p className="mt-1 text-xs text-muted-foreground">Total cost across all runs before blocking</p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Cumulative Token Cap</label>
              <input
                type="number"
                value={form.maxTotalTokens}
                onChange={(e) => setForm({ ...form, maxTotalTokens: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                placeholder="No limit"
                min="1"
              />
              <p className="mt-1 text-xs text-muted-foreground">Total tokens across all runs before blocking</p>
            </div>
          </div>
        </div>

        {/* Right column - System prompt */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-5 space-y-4 h-full flex flex-col">
            <h2 className="font-semibold">System Prompt</h2>
            <textarea
              value={form.systemPrompt}
              onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
              className="w-full flex-1 min-h-[400px] rounded-md border border-border bg-background px-3 py-2 text-sm font-mono"
              placeholder="You are a helpful assistant that..."
            />
          </div>
        </div>

        {/* Submit */}
        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={isPending}
            className="flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {isPending ? "Saving..." : isEditing ? "Update Agent" : "Create Agent"}
          </button>
        </div>
      </form>
    </div>
  );
}
