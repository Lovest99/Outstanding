import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { HandshakePayload, OrgSettings } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';

interface OrgContextValue {
  org: OrgSettings | null;
  actor: HandshakePayload['actor'] | null;
  primaryPortalToken: string | null;
  handshakeReady: boolean;
  setOrg: (org: OrgSettings) => void;
  refreshOrg: () => Promise<void>;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [org, setOrg] = useState<OrgSettings | null>(null);
  const [actor, setActor] = useState<HandshakePayload['actor'] | null>(null);
  const [primaryPortalToken, setPrimaryPortalToken] = useState<string | null>(null);
  const [handshakeReady, setHandshakeReady] = useState(false);

  const refreshOrg = useCallback(async () => {
    try {
      const hs = await outstandingApi.handshake(true);
      setOrg(hs.org);
      setActor(hs.actor);
      setPrimaryPortalToken(hs.primary_portal_token);
      setHandshakeReady(hs.ok);
    } catch {
      // Non-blocking for initial shell render; individual routes retry handshake automatically
    }
  }, []);

  useEffect(() => {
    let active = true;
    outstandingApi
      .handshake(false)
      .then((hs) => {
        if (!active) return;
        setOrg(hs.org);
        setActor(hs.actor);
        setPrimaryPortalToken(hs.primary_portal_token);
        setHandshakeReady(hs.ok);
      })
      .catch(() => {
        // Non-blocking for initial shell render
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <OrgContext.Provider
      value={{
        org,
        actor,
        primaryPortalToken,
        handshakeReady,
        setOrg,
        refreshOrg,
      }}
    >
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
