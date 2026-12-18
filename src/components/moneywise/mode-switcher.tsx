import { Check, ChevronDown, FlaskConical, LogIn, LogOut, Pencil, Smartphone, UserRound } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DataMode } from "@/lib/moneywise-modes";

type ModeSwitcherProps = {
  mode: DataMode;
  email: string | null;
  guestName: string | null;
  className?: string;
  onRenameGuest: () => void;
  onChoose: (mode: DataMode) => void;
  onSignIn: () => void;
  onSignOut: () => void;
};

export function modeLabel(mode: DataMode, email: string | null, guestName: string | null): string {
  if (mode === "mock") return "Mock Data";
  if (mode === "guest") return guestName ? `Guest · ${guestName}` : "Guest";
  return email || "My account";
}

export function ModeSwitcher({ mode, email, guestName, className, onChoose, onSignIn, onSignOut, onRenameGuest }: ModeSwitcherProps) {
  const label = modeLabel(mode, email, guestName);
  const Icon = mode === "mock" ? FlaskConical : mode === "guest" ? Smartphone : UserRound;
  const signedIn = email !== null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={`mw-mode-chip is-${mode}${className ? ` ${className}` : ""}`} aria-label={`Data mode: ${label}. Switch mode`}>
          <Icon size={15} aria-hidden="true" />
          <span className="mw-mode-chip-label">{label}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="mw-mode-menu">
        <DropdownMenuLabel className="mw-mode-menu-label">Whose data to show</DropdownMenuLabel>
        <DropdownMenuItem className="mw-mode-menu-item" onSelect={() => onChoose("mock")}>
          <FlaskConical aria-hidden="true" />
          <span><strong>Mock Data</strong><small>Demo entries, nothing saved</small></span>
          {mode === "mock" ? <Check aria-hidden="true" /> : null}
        </DropdownMenuItem>
        <DropdownMenuItem className="mw-mode-menu-item" onSelect={() => onChoose("guest")}>
          <Smartphone aria-hidden="true" />
          <span><strong>Guest</strong><small>{guestName ? `${guestName} · saved only in this browser` : "Saved only in this browser"}</small></span>
          {mode === "guest" ? <Check aria-hidden="true" /> : null}
        </DropdownMenuItem>
        {mode === "guest" ? (
          <DropdownMenuItem className="mw-mode-menu-item" onSelect={onRenameGuest}>
            <Pencil aria-hidden="true" />
            <span><strong>Change my name</strong></span>
          </DropdownMenuItem>
        ) : null}
        {signedIn ? (
          <DropdownMenuItem className="mw-mode-menu-item" onSelect={() => onChoose("account")}>
            <UserRound aria-hidden="true" />
            <span><strong>My account</strong><small>{email}</small></span>
            {mode === "account" ? <Check aria-hidden="true" /> : null}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem className="mw-mode-menu-item" onSelect={onSignIn}>
            <LogIn aria-hidden="true" />
            <span><strong>Sign in</strong><small>Email or Google, saved to your account</small></span>
          </DropdownMenuItem>
        )}
        {signedIn ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="mw-mode-menu-item" onSelect={onSignOut}>
              <LogOut aria-hidden="true" />
              <span><strong>Sign out</strong></span>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
