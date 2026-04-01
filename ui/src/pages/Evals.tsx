import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { FlaskConical, Plus, Play, Trash2, X } from "lucide-react";

export default function Evals() {
  const queryClient = useQueryClient();
  const { data: evalsList, isLoading } = useQuery({ queryKey: ["evals"], queryFn: () => api.evals.list() });
  const { data: agents } = useQuery({ queryKey: ["agents"], queryFn: () => api.agents.list() });
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ agentId: "", name: "", description: "" });
  const [testCases, setTestCases] = useState<{ input: string; expectedOutput: string }[]>([
    { input: "", expectedOutput: "" },
  ]);

  const createMutation = useMutation({
    mutationFn: () =>
      api.evals.create({
        agentId: form.agentId,
        name: form.name,
        description: form.description,
        testCases: testCases.filter((tc) => tc.input.trim()),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["evals"] });
      setShowCreate(false);
      setForm({ agentId: "", name: "", description: "" });
      setTestCases([{ input: "", expectedOutput: "" }]);
    },
  });

  const runMutation = useMutation({
    mutationFn: (id: string) => api.evals.run(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["evals"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.evals.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["evals"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Evals</h1>
          <p className="text-muted-foreground">Test suites and evaluation benchmarks for your agents</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Cancel" : "New Eval"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
          className="rounded-lg border border-border bg-card p-5 space-y-4"
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Agent</label>
              <select
                value={form.agentId}
                onChange={(e) => setForm({ ...form, agentId: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Select agent...</option>
                {agents?.map((a: any) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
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
              <label className="text-sm font-medium">Test Cases</label>
              <button
                type="button"
                onClick={() => setTestCases([...testCases, { input: "", expectedOutput: "" }])}
                className="text-xs text-primary hover:underline"
              >
                + Add Test Case
              </button>
            </div>
            {testCases.map((tc, i) => (
              <div key={i} className="mb-2 grid gap-2 md:grid-cols-2">
                <input
                  value={tc.input}
                  onChange={(e) => {
                    const updated = [...testCases];
                    updated[i].input = e.target.value;
                    setTestCases(updated);
                  }}
                  placeholder="Input prompt..."
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
                <input
                  value={tc.expectedOutput}
                  onChange={(e) => {
                    const updated = [...testCases];
                    updated[i].expectedOutput = e.target.value;
                    setTestCases(updated);
                  }}
                  placeholder="Expected output (substring match)..."
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            Create Eval
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : evalsList?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <FlaskConical className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No evals yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Create test suites to evaluate agent quality</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {evalsList?.map((ev: any) => (
            <EvalCard key={ev.id} eval={ev} onRun={() => runMutation.mutate(ev.id)} onDelete={() => deleteMutation.mutate(ev.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function EvalCard({ eval: ev, onRun, onDelete }: { eval: any; onRun: () => void; onDelete: () => void }) {
  const { data: evalRuns } = useQuery({
    queryKey: ["eval-runs", ev.id],
    queryFn: () => api.evals.runs(ev.id),
  });

  const latestRun = evalRuns?.[0];
  const testCases = JSON.parse(ev.testCases || "[]");

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold">{ev.name}</h3>
          {ev.description && <p className="text-sm text-muted-foreground mt-1">{ev.description}</p>}
          <p className="text-xs text-muted-foreground mt-2">{testCases.length} test cases</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onRun} className="rounded-md bg-success/15 p-2 text-success hover:bg-success/25">
            <Play className="h-4 w-4" />
          </button>
          <button onClick={onDelete} className="rounded-md p-2 text-destructive hover:bg-destructive/10">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {latestRun && (
        <div className="mt-3 rounded-md bg-background p-3">
          <div className="flex items-center justify-between text-xs">
            <span className={latestRun.status === "completed" ? "text-success" : "text-warning"}>
              {latestRun.status}
            </span>
            {latestRun.score !== null && (
              <span className="font-mono font-bold">{(latestRun.score * 100).toFixed(0)}%</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
