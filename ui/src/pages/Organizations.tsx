import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Plus, Trash2, Building2 } from "lucide-react";
import { Link } from "react-router-dom";

export default function Organizations() {
  const queryClient = useQueryClient();
  const { data: orgs, isLoading } = useQuery({ queryKey: ["organizations"], queryFn: api.organizations.list });

  const [form, setForm] = useState({ name: "", slug: "", description: "", maxCostCentsMonthly: "", maxTotalTokensMonthly: "" });

  const createOrg = useMutation({
    mutationFn: () =>
      api.organizations.create({
        name: form.name,
        slug: form.slug,
        description: form.description || undefined,
        maxCostCentsMonthly: form.maxCostCentsMonthly ? Number(form.maxCostCentsMonthly) : undefined,
        maxTotalTokensMonthly: form.maxTotalTokensMonthly ? Number(form.maxTotalTokensMonthly) : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      setForm({ name: "", slug: "", description: "", maxCostCentsMonthly: "", maxTotalTokensMonthly: "" });
    },
  });

  const deleteOrg = useMutation({
    mutationFn: (id: string) => api.organizations.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["organizations"] }),
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Organizations</h1>
        <p className="text-muted-foreground">Manage tenant organizations and their spending limits</p>
      </div>

      {/* Create Form */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <h2 className="text-lg font-semibold">Create Organization</h2>
        <form
          onSubmit={(e) => { e.preventDefault(); createOrg.mutate(); }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Acme Corp"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Slug</label>
              <input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
                placeholder="acme-corp"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional description"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Monthly Cost Cap (cents)</label>
              <input
                type="number"
                value={form.maxCostCentsMonthly}
                onChange={(e) => setForm({ ...form, maxCostCentsMonthly: e.target.value })}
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
                value={form.maxTotalTokensMonthly}
                onChange={(e) => setForm({ ...form, maxTotalTokensMonthly: e.target.value })}
                placeholder="No limit"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                min="1"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={createOrg.isPending || !form.name || !form.slug}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create
          </button>
        </form>
      </div>

      {/* Org List */}
      <div className="space-y-3">
        {isLoading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : !orgs || orgs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground">No organizations yet. Create one above.</p>
          </div>
        ) : (
          orgs.map((org: any) => (
            <div key={org.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-5 py-4">
              <div className="flex items-center gap-4">
                <div className="rounded-md bg-primary/15 p-2">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <Link to={`/admin/organizations/${org.id}`} className="font-medium text-primary hover:underline">
                    {org.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{org.slug}</p>
                  {org.description && <p className="text-sm text-muted-foreground mt-0.5">{org.description}</p>}
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right text-sm">
                  <p className="text-muted-foreground">
                    Cost cap: {org.maxCostCentsMonthly != null ? `${org.maxCostCentsMonthly}c/mo` : "None"}
                  </p>
                  <p className="text-muted-foreground">
                    Token cap: {org.maxTotalTokensMonthly != null ? `${org.maxTotalTokensMonthly.toLocaleString()}/mo` : "None"}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${org.status === "active" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                  {org.status}
                </span>
                <button
                  onClick={() => deleteOrg.mutate(org.id)}
                  className="text-destructive hover:bg-destructive/10 rounded-md p-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
