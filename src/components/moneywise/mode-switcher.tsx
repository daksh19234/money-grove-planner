import { Check, ChevronDown, FlaskConical, Smartphone } from "lucide-react";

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
  className?: string;
  onChoose: (mode: DataMode) => void;
};

export function modeLabel(mode: DataMode): string {
  return mode === "mock" ? "Mock Data" : "My Data";
}

export function ModeSwitcher({ mode, className, onChoose }: ModeSwitcherProps) {
  const label = modeLabel(mode);
  const Icon = mode === "mock" ? FlaskConical : Smartphone;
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
        <DropdownMenuItem className="mw-mode-menu-item" onSelect={() => onChoose("browser")}>
          <Smartphone aria-hidden="true" />
          <span><strong>My Data</strong><small>Saved only in this browser</small></span>
          {mode === "browser" ? <Check aria-hidden="true" /> : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
