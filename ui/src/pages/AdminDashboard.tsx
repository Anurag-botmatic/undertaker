import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Building2, Bot, Play, DollarSign, Zap, Link } from "lucide-react";
import { Link as RouterLink } from "react-router-dom";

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

export default function AdminDashboard() {
  const { data: overview } = useQuery({ queryKey: ["admin-overview"], queryFn: api.admin.overview });
  const { data: orgs } = useQuery({ queryKey: ["admin-organizations"], queryFn: api.admin.organizations });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground">Platform-wide overview across all organizations</p>
      </div>

      {/* Global Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Building2} label="Organizations" value={overview?.organizations ?? 0} color="bg-primary/15 text-primary" />
        <StatCard icon={Building2} label="Workspaces" value={overview?.workspaces ?? 0} color="bg-accent/15 text-accent-foreground" />
        <StatCard icon={Bot} label="Agents" value={overview?.agents ?? 0} color="bg-success/15 text-success" />
        <StatCard icon={Play} label="Total Runs" value={overview?.runs ?? 0} color="bg-warning/15 text-warning" />
        <StatCard icon={DollarSign} label="Total Cost" value={`${(overview?.totalCostCents ?? 0).toFixed(2)}c`} color="bg-destructive/15 text-destructive" />
        <StatCard icon={Zap} label="Total Tokens" value={(overview?.totalTokens ?? 0).toLocaleString()} color="bg-primary/15 text-primary" />
      </div>

      {/* Organizations Table */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Organizations</h2>
          <RouterLink to="/admin/organizations" className="text-sm text-primary hover:underline">
            Manage
          </RouterLink>
        </div>

        {!orgs || orgs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground">No organizations yet.</p>
          </div>
        ) : (
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="px-4 py-3 text-left font-medium">Organization</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Workspaces</th>
                  <th className="px-4 py-3 text-right font-medium">Agents</th>
                  <th className="px-4 py-3 text-right font-medium">Runs</th>
                  <th className="px-4 py-3 text-right font-medium">Monthly Cost</th>
                  <th className="px-4 py-3 text-right font-medium">Monthly Tokens</th>
                  <th className="px-4 py-3 text-right font-medium">Cost Cap</th>
                  <th className="px-4 py-3 text-right font-medium">Token Cap</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((org: any) => {
                  const costCapPct = org.maxCostCentsMonthly ? Math.round((org.monthlyCostCents / org.maxCostCentsMonthly) * 100) : null;
                  const tokenCapPct = org.maxTotalTokensMonthly ? Math.round((org.monthlyTokens / org.maxTotalTokensMonthly) * 100) : null;

                  return (
                    <tr key={org.id} className="border-b border-border last:border-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <RouterLink to={`/admin/organizations/${org.id}`} className="font-medium text-primary hover:underline">
                          {org.name}
                        </RouterLink>
                        <p className="text-xs text-muted-foreground">{org.slug}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${org.status === "active" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                          {org.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">{org.workspaceCount}</td>
                      <td className="px-4 py-3 text-right">{org.agentCount}</td>
                      <td className="px-4 py-3 text-right">{org.runCount}</td>
                      <td className="px-4 py-3 text-right">{org.monthlyCostCents.toFixed(2)}c</td>
                      <td className="px-4 py-3 text-right">{org.monthlyTokens.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">
                        {org.maxCostCentsMonthly != null ? (
                          <span className={costCapPct! >= 90 ? "text-destructive" : costCapPct! >= 70 ? "text-warning" : ""}>
                            {costCapPct}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {org.maxTotalTokensMonthly != null ? (
                          <span className={tokenCapPct! >= 90 ? "text-destructive" : tokenCapPct! >= 70 ? "text-warning" : ""}>
                            {tokenCapPct}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
