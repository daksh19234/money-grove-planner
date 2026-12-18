import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ChevronRight, FlaskConical, MailCheck, Smartphone, UserRound } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { cleanGuestName, GUEST_NAME_MAX, type DataMode } from "@/lib/moneywise-modes";

type Step = "choose" | "auth" | "guest";
type AuthView = "sign-in" | "sign-up" | "forgot";

type WelcomeDialogProps = {
  open: boolean;
  /** No way to close it without picking a mode (first visit). */
  required?: boolean;
  startAt?: Step;
  /** Email of the person already signed in, if any. */
  accountEmail: string | null;
  /** Name the guest already gave in this browser, if any. */
  guestName: string | null;
  /** Saves the guest's name and opens guest mode. */
  onGuestName: (name: string) => void;
  onOpenChange?: (open: boolean) => void;
  onChoose: (mode: DataMode) => void;
  /** Remember (or forget) that a sign-in is in flight, so returning from Google or an email link lands in the account. */
  onAccountPending: (pending: boolean) => void;
};

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function friendlyAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "That email and password don’t match. Check them and try again.";
  if (text.includes("email not confirmed")) return "Confirm your email first — open the link we sent you, then sign in.";
  if (text.includes("already registered")) return "That email already has an account. Try signing in instead.";
  if (text.includes("rate limit") || text.includes("security purposes")) return "Too many tries just now. Wait a minute and try again.";
  if (text.includes("password")) return message;
  return "Something went wrong. Please try again.";
}

export function WelcomeDialog({
  open,
  required = false,
  startAt = "choose",
  accountEmail,
  guestName,
  onGuestName,
  onOpenChange,
  onChoose,
  onAccountPending,
}: WelcomeDialogProps) {
  const [step, setStep] = useState<Step>(startAt);
  const [view, setView] = useState<AuthView>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  useEffect(() => {
    if (!open) return;
    setStep(startAt);
    setNameDraft(guestName ?? "");
    setView("sign-in");
    setPassword("");
    setError("");
    setNotice("");
    setBusy(false);
  }, [open, startAt, guestName]);

  function handleGuestSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = cleanGuestName(nameDraft);
    if (!name) {
      setError(`Enter a name of up to ${GUEST_NAME_MAX} characters.`);
      return;
    }
    onGuestName(name);
  }

  function changeView(next: AuthView) {
    setView(next);
    setError("");
    setNotice("");
  }

  async function continueWithGoogle() {
    setBusy(true);
    setError("");
    onAccountPending(true);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) {
      onAccountPending(false);
      setError("Google sign-in didn’t finish. Please try again.");
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    onChoose("account");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError("Enter a valid email address.");
      return;
    }
    if (view !== "forgot" && password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (view === "forgot") {
        const result = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw result.error;
        setNotice("If that email has an account, a link to set a new password is on its way.");
      } else if (view === "sign-up") {
        const result = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (result.error) throw result.error;
        if (result.data.session) {
          onChoose("account");
        } else {
          onAccountPending(true);
          setNotice("Check your email and open the link we sent to finish creating your account.");
        }
      } else {
        const result = await supabase.auth.signInWithPassword({ email: address, password });
        if (result.error) throw result.error;
        onChoose("account");
      }
    } catch (caught) {
      setError(friendlyAuthError(caught instanceof Error ? caught.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (required && !next ? undefined : onOpenChange?.(next))}>
      <DialogContent
        className={`mw-dialog-content mw-welcome-dialog${required ? " is-required" : ""}`}
        onEscapeKeyDown={(event) => required && event.preventDefault()}
        onInteractOutside={(event) => required && event.preventDefault()}
      >
        {step === "choose" ? (
          <>
            <DialogHeader className="mw-dialog-header">
              <span className="mw-eyebrow">Welcome to MoneyWise</span>
              <DialogTitle className="mw-dialog-title">How would you like to start?</DialogTitle>
              <DialogDescription className="mw-dialog-description">
                Pick one now — you can switch any time from the top of the page.
              </DialogDescription>
            </DialogHeader>
            <div className="mw-mode-options">
              <button type="button" className="mw-mode-option" onClick={() => onChoose("mock")}>
                <span className="mw-mode-option-icon is-lavender"><FlaskConical size={19} aria-hidden="true" /></span>
                <span className="mw-mode-option-copy">
                  <strong>Judge Demo / Mock Data</strong>
                  <small>Ready-made income, spending and a savings goal. One click, no sign-in.</small>
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
              <button type="button" className="mw-mode-option" onClick={() => (guestName ? onChoose("guest") : setStep("guest"))}>
                <span className="mw-mode-option-icon is-mint"><Smartphone size={19} aria-hidden="true" /></span>
                <span className="mw-mode-option-copy">
                  <strong>Continue as Guest</strong>
                  <small>{guestName ? `Welcome back, ${guestName}. Your entries are in this browser.` : "Tell us your name and track your own money, kept in this browser only."}</small>
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
              {accountEmail ? (
                <button type="button" className="mw-mode-option" onClick={() => onChoose("account")}>
                  <span className="mw-mode-option-icon is-peach"><UserRound size={19} aria-hidden="true" /></span>
                  <span className="mw-mode-option-copy">
                    <strong>Use my account</strong>
                    <small>Signed in as {accountEmail}</small>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="mw-mode-option" onClick={() => setStep("auth")}>
                  <span className="mw-mode-option-icon is-peach"><UserRound size={19} aria-hidden="true" /></span>
                  <span className="mw-mode-option-copy">
                    <strong>Sign In with Email / Google</strong>
                    <small>Your entries saved to your account, on any device.</small>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        ) : step === "guest" ? (
          <>
            <DialogHeader className="mw-dialog-header">
              <button type="button" className="mw-auth-back" onClick={() => { setStep("choose"); setError(""); }}>
                <ArrowLeft size={14} aria-hidden="true" /> All options
              </button>
              <DialogTitle className="mw-dialog-title">What should we call you?</DialogTitle>
              <DialogDescription className="mw-dialog-description">
                Your name and your entries stay in this browser. No sign-in needed.
              </DialogDescription>
            </DialogHeader>
            <form className="mw-form" onSubmit={handleGuestSubmit} noValidate>
              <label className="mw-field">
                <span>Your name</span>
                <input type="text" autoComplete="given-name" maxLength={GUEST_NAME_MAX} placeholder="Asha" value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} />
              </label>
              {error ? <p className="mw-form-error" role="alert">{error}</p> : null}
              <button type="submit" className="mw-button mw-button-primary mw-auth-submit">
                {guestName ? "Save name" : "Start tracking"}
              </button>
            </form>
          </>
        ) : (
          <>
            <DialogHeader className="mw-dialog-header">
              <button type="button" className="mw-auth-back" onClick={() => { setStep("choose"); setError(""); setNotice(""); }}>
                <ArrowLeft size={14} aria-hidden="true" /> All options
              </button>
              <DialogTitle className="mw-dialog-title">
                {view === "sign-up" ? "Create your account" : view === "forgot" ? "Set a new password" : "Sign in to your account"}
              </DialogTitle>
              <DialogDescription className="mw-dialog-description">
                {view === "forgot"
                  ? "Enter your email and we’ll send you a link."
                  : "We only keep your email and your money entries."}
              </DialogDescription>
            </DialogHeader>
            {view !== "forgot" ? (
              <>
                <button type="button" className="mw-google-button" onClick={continueWithGoogle} disabled={busy}>
                  <GoogleLogo />
                  <span>Continue with Google</span>
                </button>
                <div className="mw-auth-divider"><span>or use email</span></div>
              </>
            ) : null}
            <form className="mw-form" onSubmit={handleSubmit} noValidate>
              <label className="mw-field">
                <span>Email</span>
                <input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              {view !== "forgot" ? (
                <label className="mw-field">
                  <span>Password</span>
                  <input
                    type="password"
                    autoComplete={view === "sign-up" ? "new-password" : "current-password"}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
              ) : null}
              {error ? <p className="mw-form-error" role="alert">{error}</p> : null}
              {notice ? <p className="mw-form-notice" role="status"><MailCheck size={15} aria-hidden="true" /> {notice}</p> : null}
              <button type="submit" className="mw-button mw-button-primary mw-auth-submit" disabled={busy}>
                {busy ? "One moment…" : view === "sign-up" ? "Create account" : view === "forgot" ? "Send reset link" : "Sign in"}
              </button>
            </form>
            <div className="mw-auth-links">
              {view === "sign-in" ? (
                <>
                  <button type="button" onClick={() => changeView("sign-up")}>New here? Create an account</button>
                  <button type="button" onClick={() => changeView("forgot")}>Forgot password?</button>
                </>
              ) : (
                <button type="button" onClick={() => changeView("sign-in")}>Already have an account? Sign in</button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
