import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

interface OrgContextType {
  currentOrgId: string | null;
  setCurrentOrgId: (id: string | null) => void;
}

const OrgContext = createContext<OrgContextType>({
  currentOrgId: null,
  setCurrentOrgId: () => {},
});

const STORAGE_KEY = "undertaker_org_id";

export function OrgProvider({ children }: { children: ReactNode }) {
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEY);
  });

  useEffect(() => {
    if (currentOrgId) {
      localStorage.setItem(STORAGE_KEY, currentOrgId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [currentOrgId]);

  return (
    <OrgContext.Provider value={{ currentOrgId, setCurrentOrgId }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  return useContext(OrgContext);
}
