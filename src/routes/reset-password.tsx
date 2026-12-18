import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { WalletCards } from "lucide-react";

import { useAuthSession } from "@/hooks/use-auth-session";
import { supabase } from "@/integrations/supabase/client";
import { MODE_STORAGE_KEY } from "@/lib/moneywise-modes";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — MoneyWise" },
      { name: "description", content: "Choose a new password for your MoneyWise account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Set a new password — MoneyWise" },
      { property: "og:description", content: "Choose a new password for your MoneyWise account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuthSession();
  const [fromRecoveryLink, setFromRecoveryLink] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setFromRecoveryLink(true);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await supabase.auth.updateUser({ password });
    if (result.error) {
      setError("We couldn’t save that password. Ask for a new link and try again.");
      setBusy(false);
      return;
    }
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, "account");
    } catch {
      // The home page asks which mode to use when this could not be remembered.
    }
    void navigate({ to: "/", replace: true });
  }

  const canReset = Boolean(user);
  return (
    <main className="mw-loading-shell">
      <div className="mw-reset-card">
        <span className="mw-brand-mark"><WalletCards size={21} strokeWidth={2.2} /></span>
        <span className="mw-eyebrow">MoneyWise</span>
        {!ready ? (
          <p>Checking your link…</p>
        ) : canReset ? (
          <>
            <h1>Set a new password</h1>
            <p>{fromRecoveryLink ? "Choose a new password to get back into your account." : `Signed in as ${user?.email ?? "your account"}.`}</p>
            <form className="mw-form" onSubmit={handleSubmit} noValidate>
              <label className="mw-field">
                <span>New password</span>
                <input type="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
              {error ? <p className="mw-form-error" role="alert">{error}</p> : null}
              <button type="submit" className="mw-button mw-button-primary" disabled={busy}>
                {busy ? "Saving…" : "Save password"}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>This link has expired</h1>
            <p>Go back to MoneyWise and ask for a new password link.</p>
            <Link to="/" className="mw-button mw-button-secondary">Back to MoneyWise</Link>
          </>
        )}
      </div>
    </main>
  );
}
