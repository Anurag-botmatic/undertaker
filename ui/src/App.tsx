import { Routes, Route } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Agents from "./pages/Agents";
import AgentBuilder from "./pages/AgentBuilder";
import Playground from "./pages/Playground";
import Runs from "./pages/Runs";
import Tools from "./pages/Tools";
import Pipelines from "./pages/Pipelines";
import Evals from "./pages/Evals";
import SettingsPage from "./pages/Settings";
import AdminDashboard from "./pages/AdminDashboard";
import OrganizationsPage from "./pages/Organizations";
import OrganizationDetail from "./pages/OrganizationDetail";

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="agents" element={<Agents />} />
          <Route path="agents/new" element={<AgentBuilder />} />
          <Route path="agents/:id" element={<AgentBuilder />} />
          <Route path="playground" element={<Playground />} />
          <Route path="runs" element={<Runs />} />
          <Route path="tools" element={<Tools />} />
          <Route path="pipelines" element={<Pipelines />} />
          <Route path="evals" element={<Evals />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="admin/organizations" element={<OrganizationsPage />} />
          <Route path="admin/organizations/:id" element={<OrganizationDetail />} />
        </Route>
      </Route>
    </Routes>
  );
}
