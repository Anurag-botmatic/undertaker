import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Save, Bot, Play, DollarSign, Zap, ArrowLeft } from "lucide-react";

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <div className={`rounded-md p-2 ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}

export default function OrganizationDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["org-stats", id],
    queryFn: () => api.organizations.stats(id!),
    enabled: !!id,
  });

  const { data: workspaces } = useQuery({
    queryKey: ["org-workspaces", id],
    queryFn: () => api.organizations.workspaces(id!),
    enabled: !!id,
  });

  const org = stats?.organization;

  const [editForm, setEditForm] = useState<{
    name: string;
    description: string;
    maxCostCentsMonthly: string;
    maxTotalTokensMonthly: string;
  } | null>(null);

  // Initialize edit form when data loads
  if (org && !editForm) {
    setEditForm({
      name: org.name,
      description: org.description || "",
      maxCostCentsMonthly: org.maxCostCentsMonthly != null ? String(org.maxCostCentsMonthly) : "",
      maxTotalTokensMonthly: org.maxTotalTokensMonthly != null ? String(org.maxTotalTokensMonthly) : "",
    });
  }

  const updateOrg = useMutation({
    mutationFn: () =>
      api.organizations.update(id!, {
        name: editForm!.name,
        description: editForm!.description || null,
        maxCostCentsMonthly: editForm!.maxCostCentsMonthly ? Number(editForm!.maxCostCentsMonthly) : null,
        maxTotalTokensMonthly: editForm!.maxTotalTokensMonthly ? Number(editForm!.maxTotalTokensMonthly) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-stats", id] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (!org) return <p className="text-destructive">Organization not found</p>;

  const costCapPct = org.maxCostCentsMonthly ? Math.round((stats.monthlyCostCents / org.maxCostCentsMonthly) * 100) : null;
  const tokenCapPct = org.maxTotalTokensMonthly ? Math.round((stats.monthlyTokens / org.maxTotalTokensMonthly) * 100) : null;

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/organizations" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Organizations
        </Link>
        <h1 className="text-2xl font-bold">{org.name}</h1>
        <p className="text-muted-foreground">{org.slug} &middot; {org.status}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Bot} label="Agents" value={stats.agentCount} color="bg-primary/15 text-primary" />
        <StatCard icon={Play} label="Total Runs" value={stats.runCount} color="bg-success/15 text-success" />
        <StatCard icon={DollarSign} label="Monthly Cost" value={`${stats.monthlyCostCents.toFixed(2)}c`} color="bg-warning/15 text-warning" />
        <StatCard icon={Zap} label="Monthly Tokens" value={stats.monthlyTokens.toLocaleString()} color="bg-destructive/15 text-destructive" />
      </div>

      {/* Cap Usage Bars */}
      {(costCapPct != null || tokenCapPct != null) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {costCapPct != null && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium">Cost Cap Usage</span>
                <span className={costCapPct >= 90 ? "text-destructive" : costCapPct >= 70 ? "text-warning" : "text-success"}>
                  {costCapPct}% ({stats.monthlyCostCents.toFixed(2)} / {org.maxCostCentsMonthly}c)
                </span>
              </div>
              <div className="h-2 rounded-full bg-secondary">
                <div
                  className={`h-full rounded-full ${costCapPct >= 90 ? "bg-destructive" : costCapPct >= 70 ? "bg-warning" : "bg-success"}`}
                  style={{ width: `${Math.min(costCapPct, 100)}%` }}
                />
              </div>
            </div>
          )}
          {tokenCapPct != null && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium">Token Cap Usage</span>
                <span className={tokenCapPct >= 90 ? "text-destructive" : tokenCapPct >= 70 ? "text-warning" : "text-success"}>
                  {tokenCapPct}% ({stats.monthlyTokens.toLocaleString()} / {org.maxTotalTokensMonthly.toLocaleString()})
                </span>
              </div>
              <div className="h-2 rounded-full bg-secondary">
                <div
                  className={`h-full rounded-full ${tokenCapPct >= 90 ? "bg-destructive" : tokenCapPct >= 70 ? "bg-warning" : "bg-success"}`}
                  style={{ width: `${Math.min(tokenCapPct, 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Settings */}
      {editForm && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="text-lg font-semibold">Organization Settings</h2>
          <form onSubmit={(e) => { e.preventDefault(); updateOrg.mutate(); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Name</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Description</label>
                <input
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Monthly Cost Cap (cents)</label>
                <input
                  type="number"
                  value={editForm.maxCostCentsMonthly}
                  onChange={(e) => setEditForm({ ...editForm, maxCostCentsMonthly: e.target.value })}
                  placeholder="No limit"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  min="0"
                  step="0.01"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Monthly Token Cap</label>
                <input
                  type="number"
                  value={editForm.maxTotalTokensMonthly}
                  onChange={(e) => setEditForm({ ...editForm, maxTotalTokensMonthly: e.target.value })}
                  placeholder="No limit"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  min="1"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={updateOrg.isPending}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save Changes
            </button>
          </form>
        </div>
      )}

      {/* Workspaces */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-3">
        <h2 className="text-lg font-semibold">Workspaces ({workspaces?.length ?? 0})</h2>
        {!workspaces || workspaces.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workspaces in this organization.</p>
        ) : (
          <div className="space-y-2">
            {workspaces.map((ws: any) => (
              <div key={ws.id} className="flex items-center justify-between rounded-md bg-background px-4 py-3">
                <div>
                  <p className="font-medium">{ws.name}</p>
                  {ws.description && <p className="text-sm text-muted-foreground">{ws.description}</p>}
                </div>
                <p className="text-xs text-muted-foreground">{new Date(ws.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
