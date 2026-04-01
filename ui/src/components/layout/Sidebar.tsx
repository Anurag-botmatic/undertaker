import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Bot,
  Play,
  Wrench,
  GitBranch,
  FlaskConical,
  Settings,
  Skull,
  Shield,
  Building2,
  LogOut,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OrgSwitcher } from "./OrgSwitcher";
import { useAuth } from "@/contexts/AuthContext";

const adminItems = [
  { to: "/admin", icon: Shield, label: "Admin Dashboard" },
  { to: "/admin/organizations", icon: Building2, label: "Organizations" },
];

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/agents", icon: Bot, label: "Agents" },
  { to: "/playground", icon: Play, label: "Playground" },
  { to: "/runs", icon: Play, label: "Runs" },
  { to: "/tools", icon: Wrench, label: "Tools" },
  { to: "/pipelines", icon: GitBranch, label: "Pipelines" },
  { to: "/evals", icon: FlaskConical, label: "Evals" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

function NavItem({ to, icon: Icon, label, end }: { to: string; icon: any; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )
      }
    >
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  );
}

export function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="flex h-screen w-60 flex-col border-r border-border bg-card">
      {/* Logo */}
      <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <Skull className="h-7 w-7 text-primary" />
        <span className="text-lg font-bold tracking-tight">Undertaker</span>
      </div>

      {/* Admin Section */}
      <div className="space-y-1 px-3 pt-4 pb-2">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Admin</p>
        {adminItems.map((item) => (
          <NavItem key={item.to} to={item.to} icon={item.icon} label={item.label} end={item.to === "/admin"} />
        ))}
      </div>

      <div className="border-b border-border mx-3" />

      {/* Org Switcher */}
      <OrgSwitcher />

      <div className="border-b border-border mx-3" />

      {/* Main Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-2">
        {navItems.map((item) => (
          <NavItem key={item.to} to={item.to} icon={item.icon} label={item.label} end={item.to === "/"} />
        ))}
      </nav>

      {/* User + Logout */}
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <User className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
