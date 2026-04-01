import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Bot, Play, Wrench, GitBranch, FlaskConical, Plus, DollarSign, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { useOrg } from "@/contexts/OrgContext";

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <div className={`rounded-md p-2 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { currentOrgId } = useOrg();
  const { data: workspaces } = useQuery({ queryKey: ["workspaces", currentOrgId], queryFn: () => api.workspaces.list(currentOrgId || undefined) });
  const { data: agents } = useQuery({ queryKey: ["agents"], queryFn: () => api.agents.list() });
  const { data: runs } = useQuery({ queryKey: ["runs", currentOrgId], queryFn: () => api.runs.list(currentOrgId ? { organizationId: currentOrgId } : undefined) });
  const { data: tools } = useQuery({ queryKey: ["tools"], queryFn: () => api.tools.list() });
  const { data: pipelines } = useQuery({ queryKey: ["pipelines"], queryFn: () => api.pipelines.list() });
  const { data: orgStats } = useQuery({
    queryKey: ["org-stats", currentOrgId],
    queryFn: () => api.organizations.stats(currentOrgId!),
    enabled: !!currentOrgId,
  });

  const recentRuns = (runs || []).slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your agent development workspace</p>
        </div>
        <Link
          to="/agents/new"
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          New Agent
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard icon={Bot} label="Agents" value={agents?.length || 0} color="bg-primary/15 text-primary" />
        <StatCard icon={Play} label="Runs" value={runs?.length || 0} color="bg-success/15 text-success" />
        <StatCard icon={Wrench} label="Tools" value={tools?.length || 0} color="bg-warning/15 text-warning" />
        <StatCard icon={GitBranch} label="Pipelines" value={pipelines?.length || 0} color="bg-accent/15 text-accent-foreground" />
        <StatCard icon={FlaskConical} label="Workspaces" value={workspaces?.length || 0} color="bg-destructive/15 text-destructive" />
        <StatCard icon={DollarSign} label="Monthly Cost" value={orgStats ? `${orgStats.monthlyCostCents.toFixed(2)}c` : "0c"} color="bg-warning/15 text-warning" />
        <StatCard icon={Zap} label="Monthly Tokens" value={orgStats ? orgStats.monthlyTokens.toLocaleString() : "0"} color="bg-primary/15 text-primary" />
      </div>

      {/* Recent Runs */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Recent Runs</h2>
        {recentRuns.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground">No runs yet. Create an agent and start testing!</p>
            <Link
              to="/playground"
              className="mt-3 inline-flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <Play className="h-4 w-4" />
              Go to Playground
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {recentRuns.map((run: any) => (
              <div key={run.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                <div className="flex items-center gap-3">
                  <StatusBadge status={run.status} />
                  <div>
                    <p className="text-sm font-medium truncate max-w-md">{run.input}</p>
                    <p className="text-xs text-muted-foreground">{new Date(run.createdAt).toLocaleString()}</p>
                  </div>
                </div>
                <Link to="/runs" className="text-xs text-primary hover:underline">View</Link>
              </div>
            ))}
          </div>
        )}
      </div>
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
