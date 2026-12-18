import { useEffect, useState, type FormEvent } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  validateGoalDraft,
  type GoalDraft,
  type SavingsGoal,
} from "@/lib/moneywise";

type GoalDialogProps = {
  open: boolean;
  goal: SavingsGoal;
  onOpenChange: (open: boolean) => void;
  onSave: (goal: SavingsGoal) => void;
};

function goalToDraft(goal: SavingsGoal): GoalDraft {
  return {
    title: goal.title,
    amount: (goal.targetCents / 100).toFixed(2),
    targetDate: goal.targetDate,
  };
}

export function GoalDialog({ open, goal, onOpenChange, onSave }: GoalDialogProps) {
  const [draft, setDraft] = useState<GoalDraft>(() => goalToDraft(goal));
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setDraft(goalToDraft(goal));
      setError("");
    }
  }, [goal, open]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationMessage = validateGoalDraft(draft);
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    const amount = Number(draft.amount);
    onSave({
      title: draft.title.trim() || "My savings goal",
      targetCents: Math.round(amount * 100),
      targetDate: draft.targetDate,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mw-dialog-content">
        <DialogHeader className="mw-dialog-header">
          <span className="mw-eyebrow">Make it something real</span>
          <DialogTitle className="mw-dialog-title">Set a savings goal</DialogTitle>
          <DialogDescription className="mw-dialog-description">
            Pick a target and a date. We’ll work out the daily plan.
          </DialogDescription>
        </DialogHeader>
        <form className="mw-form" onSubmit={handleSubmit} noValidate>
          <label className="mw-field">
            <span>What are you saving for?</span>
            <input
              type="text"
              maxLength={48}
              placeholder="A new pair of headphones"
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            />
          </label>
          <label className="mw-field">
            <span>Target amount <span className="mw-field-hint">in rupees</span></span>
            <div className="mw-amount-input">
              <span aria-hidden="true">₹</span>
              <input
                aria-label="Target amount in rupees"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={draft.amount}
                onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))}
              />
            </div>
          </label>
          <label className="mw-field">
            <span>Target date</span>
            <input
              aria-label="Target date"
              type="date"
              value={draft.targetDate}
              onChange={(event) => setDraft((current) => ({ ...current, targetDate: event.target.value }))}
            />
          </label>
          {error ? <p className="mw-form-error" role="alert">{error}</p> : null}
          <div className="mw-dialog-actions">
            <button type="button" className="mw-button mw-button-secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button type="submit" className="mw-button mw-button-primary">Save goal</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}