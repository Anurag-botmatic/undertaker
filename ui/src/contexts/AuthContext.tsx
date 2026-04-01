import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import type { AuthUser, OrgMemberRole } from "@undertaker/shared";

interface OrgWithRole {
  id: string;
  name: string;
  slug: string;
  role: OrgMemberRole;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  organizations: OrgWithRole[];
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; orgName?: string }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  organizations: [],
  isLoading: true,
  login: async () => {},
  register: async () => {},
  logout: () => {},
});

const TOKEN_KEY = "undertaker_token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [organizations, setOrganizations] = useState<OrgWithRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Validate token on mount
  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    api.auth.me()
      .then((data) => {
        setUser(data.user);
        setOrganizations(data.organizations);
      })
      .catch(() => {
        // Token invalid/expired
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
        setOrganizations([]);
      })
      .finally(() => setIsLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.auth.login({ email, password });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setOrganizations(data.organizations);
  }, []);

  const register = useCallback(async (input: { name: string; email: string; password: string; orgName?: string }) => {
    const data = await api.auth.register(input);
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setOrganizations(data.organizations);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("undertaker_org_id");
    setToken(null);
    setUser(null);
    setOrganizations([]);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ user, token, organizations, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
