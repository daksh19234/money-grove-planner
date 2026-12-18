import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export type SessionUser = { id: string; email: string };

type AuthSessionValue = { user: SessionUser | null; ready: boolean };

const AuthSessionContext = createContext<AuthSessionValue>({ user: null, ready: false });

/** The app's only auth listener. Mounted once in the root route. */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<AuthSessionValue>({ user: null, ready: false });

  useEffect(() => {
    let active = true;
    function apply(session: Session | null) {
      if (!active) return;
      const next = session?.user ? { id: session.user.id, email: session.user.email ?? "" } : null;
      setValue((current) =>
        current.ready && current.user?.id === next?.id && current.user?.email === next?.email
          ? current
          : { user: next, ready: true },
      );
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      apply(session);
    });
    supabase.auth
      .getSession()
      .then((result) => apply(result.data.session))
      .catch(() => apply(null));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionValue {
  return useContext(AuthSessionContext);
}
