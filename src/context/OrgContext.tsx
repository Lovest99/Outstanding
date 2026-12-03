import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { OrgSettings } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';

interface OrgContextValue {
  org: OrgSettings | null;
  setOrg: (org: OrgSettings) => void;
  refreshOrg: () => Promise<void>;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [org, setOrg] = useState<OrgSettings | null>(null);

  const refreshOrg = useCallback(async () => {
    try {
      const res = await outstandingApi.getSettings();
      setOrg(res.org);
    } catch {
      // Non-blocking for initial shell render
    }
  }, []);

  useEffect(() => {
    void refreshOrg();
  }, [refreshOrg]);

  return (
    <OrgContext.Provider value={{ org, setOrg, refreshOrg }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const ctx = useContext(OrgContext);
  if (!ctx) {
    throw new Error('useOrg must be used within an OrgProvider');
  }
  return ctx;
}
