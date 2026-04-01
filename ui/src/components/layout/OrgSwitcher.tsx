import { useOrg } from "@/contexts/OrgContext";
import { useAuth } from "@/contexts/AuthContext";
import { Building2, ChevronDown } from "lucide-react";
import { useEffect } from "react";

export function OrgSwitcher() {
  const { currentOrgId, setCurrentOrgId } = useOrg();
  const { organizations } = useAuth();

  // Auto-select first org if none selected
  useEffect(() => {
    if (!currentOrgId && organizations.length > 0) {
      setCurrentOrgId(organizations[0].id);
    }
    // If current org is not in user's orgs, reset
    if (currentOrgId && organizations.length > 0 && !organizations.find(o => o.id === currentOrgId)) {
      setCurrentOrgId(organizations[0].id);
    }
  }, [currentOrgId, organizations, setCurrentOrgId]);

  if (organizations.length === 0) return null;

  return (
    <div className="px-3 py-2">
      <div className="relative">
        <select
          value={currentOrgId || ""}
          onChange={(e) => setCurrentOrgId(e.target.value || null)}
          className="w-full appearance-none rounded-md border border-border bg-background px-3 py-2 pl-8 pr-8 text-sm font-medium transition-colors hover:bg-secondary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          {organizations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
        <Building2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  );
}
