import { useEffect, useState, type FormEvent } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildEntry,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  localDateValue,
  validateEntryDraft,
  type EntryDraft,
  type MoneyEntry,
} from "@/lib/moneywise";

type EntryDialogProps = {
  open: boolean;
  entry: MoneyEntry | null;
  onOpenChange: (open: boolean) => void;
  onSave: (entry: MoneyEntry) => void;
};

function emptyDraft(): EntryDraft {
  return {
    date: localDateValue(new Date()),
    type: "out",
    category: EXPENSE_CATEGORIES[0],
    amount: "",
    note: "",
  };
}

export function EntryDialog({ open, entry, onOpenChange, onSave }: EntryDialogProps) {
  const [draft, setDraft] = useState<EntryDraft>(emptyDraft);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setDraft({
        date: entry.date,
        type: entry.type,
        category: entry.category,
        amount: (entry.amountCents / 100).toFixed(2),
        note: entry.note,
      });
    } else {
      setDraft(emptyDraft());
    }
    setError("");
  }, [entry, open]);

  const categories = draft.type === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function updateField<K extends keyof EntryDraft>(key: K, value: EntryDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    if (error) setError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationMessage = validateEntryDraft(draft);
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    try {
      onSave(buildEntry(draft, entry ?? undefined));
      onOpenChange(false);
    } catch {
      setError("We couldn't save that entry. Check the details and try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mw-dialog-content">
        <DialogHeader className="mw-dialog-header">
          <span className="mw-eyebrow">A little more clarity</span>
          <DialogTitle className="mw-dialog-title">
            {entry ? "Edit entry" : "Add an entry"}
          </DialogTitle>
          <DialogDescription className="mw-dialog-description">
            Keep the small stuff visible. It all adds up.
          </DialogDescription>
        </DialogHeader>
        <form className="mw-form" onSubmit={handleSubmit} noValidate>
          <label className="mw-field">
            <span>Money in or out</span>
            <select
              value={draft.type}
              onChange={(event) => {
                const type = event.target.value === "in" ? "in" : "out";
                const nextCategories = type === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                setDraft((current) => ({
                  ...current,
                  type,
                  category: nextCategories[0],
                }));
                setError("");
              }}
            >
              <option value="out">Money out · spent</option>
              <option value="in">Money in · received</option>
            </select>
          </label>

          <div className="mw-form-row">
            <label className="mw-field">
              <span>Category</span>
              <select
                value={draft.category}
                onChange={(event) => updateField("category", event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className="mw-field">
              <span>Date</span>
              <input
                aria-label="Date"
                type="date"
                value={draft.date}
                onChange={(event) => updateField("date", event.target.value)}
              />
            </label>
          </div>

          <label className="mw-field">
            <span>Amount <span className="mw-field-hint">in rupees</span></span>
            <div className="mw-amount-input">
              <span aria-hidden="true">₹</span>
              <input
                aria-label="Amount in rupees"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={draft.amount}
                onChange={(event) => updateField("amount", event.target.value)}
              />
            </div>
          </label>

          <label className="mw-field">
            <span>Note <span className="mw-field-hint">optional</span></span>
            <input
              type="text"
              maxLength={80}
              placeholder="What was it for?"
              value={draft.note}
              onChange={(event) => updateField("note", event.target.value)}
            />
          </label>

          {error ? <p className="mw-form-error" role="alert">{error}</p> : null}
          <div className="mw-dialog-actions">
            <button type="button" className="mw-button mw-button-secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button type="submit" className="mw-button mw-button-primary">
              {entry ? "Save changes" : "Save entry"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}