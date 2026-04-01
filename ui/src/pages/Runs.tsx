import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Play, ChevronDown, ChevronRight } from "lucide-react";

export default function Runs() {
  const { data: runs, isLoading } = useQuery({ queryKey: ["runs"], queryFn: () => api.runs.list() });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Runs</h1>
        <p className="text-muted-foreground">Execution history for all agent runs</p>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : runs?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <Play className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No runs yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Run an agent from the Playground to see results here</p>
        </div>
      ) : (
        <div className="space-y-2">
          {runs?.map((run: any) => (
            <RunRow
              key={run.id}
              run={run}
              isExpanded={expandedId === run.id}
              onToggle={() => setExpandedId(expandedId === run.id ? null : run.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RunRow({ run, isExpanded, onToggle }: { run: any; isExpanded: boolean; onToggle: () => void }) {
  const { data: steps } = useQuery({
    queryKey: ["run-steps", run.id],
    queryFn: () => api.runs.steps(run.id),
    enabled: isExpanded,
  });

  const tokenUsage = run.tokenUsage ? JSON.parse(run.tokenUsage) : null;

  return (
    <div className="rounded-lg border border-border bg-card">
      <button onClick={onToggle} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <div className="flex items-center gap-3">
          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <StatusBadge status={run.status} />
          <span className="text-sm font-medium truncate max-w-md">{run.input}</span>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {run.costCents != null && (
            <span className="text-warning">{run.costCents.toFixed(2)}c</span>
          )}
          {tokenUsage && (
            <span>{tokenUsage.totalTokens} tokens</span>
          )}
          <span>{new Date(run.createdAt).toLocaleString()}</span>
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-border px-4 py-3 space-y-3">
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase">Input</h4>
            <p className="mt-1 text-sm">{run.input}</p>
          </div>

          {run.output && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase">Output</h4>
              <pre className="mt-1 text-sm whitespace-pre-wrap bg-background rounded-md p-3">{run.output}</pre>
            </div>
          )}

          {(run.costCents != null || tokenUsage) && (
            <div className="flex gap-6">
              {run.costCents != null && (
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground uppercase">Cost</h4>
                  <p className="mt-1 text-sm font-medium text-warning">{run.costCents.toFixed(2)} cents</p>
                </div>
              )}
              {tokenUsage && (
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground uppercase">Tokens</h4>
                  <p className="mt-1 text-sm">{tokenUsage.inputTokens} in / {tokenUsage.outputTokens} out / {tokenUsage.totalTokens} total</p>
                </div>
              )}
            </div>
          )}

          {run.error && (
            <div>
              <h4 className="text-xs font-medium text-destructive uppercase">Error</h4>
              <pre className="mt-1 text-sm text-destructive whitespace-pre-wrap bg-destructive/10 rounded-md p-3">{run.error}</pre>
            </div>
          )}

          {steps && steps.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">Steps</h4>
              {steps.map((step: any, i: number) => (
                <div key={step.id} className="mb-2 rounded-md bg-background p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">Step {i + 1}</span>
                    <span className="rounded bg-secondary px-1.5 py-0.5">{step.type}</span>
                    {step.durationMs && <span>{step.durationMs}ms</span>}
                  </div>
                  {step.output && <pre className="mt-2 text-sm whitespace-pre-wrap">{step.output}</pre>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: "bg-warning/15 text-warning",
    running: "bg-primary/15 text-primary",
    completed: "bg-success/15 text-success",
    failed: "bg-destructive/15 text-destructive",
    cancelled: "bg-muted text-muted-foreground",
  };

  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] || colors.pending}`}>
      {status}
    </span>
  );
}
