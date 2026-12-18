import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Bus,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronRight,
  CircleDollarSign,
  Clapperboard,
  CreditCard,
  Gift,
  GraduationCap,
  LayoutDashboard,
  Lightbulb,
  ListFilter,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Utensils,
  Wallet,
  WalletCards,
  X,
} from "lucide-react";
import { z } from "zod";

import { EntryDialog } from "@/components/moneywise/entry-dialog";
import { GoalDialog } from "@/components/moneywise/goal-dialog";
import { ModeSwitcher } from "@/components/moneywise/mode-switcher";
import { WelcomeDialog } from "@/components/moneywise/welcome-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthSession } from "@/hooks/use-auth-session";
import { useMoneywiseData } from "@/hooks/use-moneywise-data";
import { supabase } from "@/integrations/supabase/client";
import {
  createEmptyData,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatDate,
  formatRupees,
  getDashboardTotals,
  getGoalAlert,
  getGoalProgress,
  getMonthlySpendingComparison,
  getSpendingAlert,
  localDateValue,
  sortEntriesNewestFirst,
  summarizeCategories,
  summarizeMonthlySpending,
  type EntryType,
  type MonthlySpendingSummary,
  type MoneyEntry,
  type SavingsGoal,
} from "@/lib/moneywise";
import { cleanGuestName, GUEST_NAME_KEY, MODE_STORAGE_KEY, parseMode, resolveActiveMode, type DataMode } from "@/lib/moneywise-modes";

const NO_ENTRIES: MoneyEntry[] = [];

const modeCopy = {
  mock: {
    status: "Demo data · changes aren’t saved",
    noteTitle: "Demo mode",
    footer: "You’re viewing demo data. Nothing here is saved.",
    removedFrom: "from the demo",
  },
  guest: {
    status: "Saved on this device",
    noteTitle: "Just for you",
    footer: "Your money stays right here in your browser.",
    removedFrom: "from this device",
  },
  account: {
    status: "Saved to your account",
    noteTitle: "Your account",
    footer: "Your money is saved to your account.",
    removedFrom: "from your account",
  },
} as const;

const spendColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

const sectionTitles = {
  overview: {
    title: "Make your money go further.",
    subtitle: "A little awareness today makes room for something great tomorrow.",
  },
  activity: {
    title: "Every rupee, in view.",
    subtitle: "Your saved entries, newest first. Edit or remove anything that changed.",
  },
  goal: {
    title: "Big plans start small.",
    subtitle: "A clear target turns saving into a plan you can actually follow.",
  },
  insights: {
    title: "Your spending, in perspective.",
    subtitle: "Spot monthly patterns and see what your everyday choices add up to.",
  },
} as const;

type Section = keyof typeof sectionTitles;

export const Route = createFileRoute("/")({
  validateSearch: z.object({
    view: z.string().optional(),
    q: z.string().optional(),
    category: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "MoneyWise — Student money & savings tracker" },
      { name: "description", content: "Track pocket money, understand spending and build a savings habit with MoneyWise." },
      { property: "og:title", content: "MoneyWise — Student money & savings tracker" },
      { property: "og:description", content: "A private, friendly pocket-money tracker that helps students save with a plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MoneywiseApp,
});

function parseSection(value: string | undefined): Section {
  return value === "activity" || value === "goal" || value === "insights" ? value : "overview";
}

function MoneywiseApp() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeSection = parseSection(search.view);
  const { user, ready: authReady } = useAuthSession();
  const [storedMode, setStoredMode] = useState<DataMode | null>(null);
  const [modeReady, setModeReady] = useState(false);
  const [guestName, setGuestName] = useState<string | null>(null);
  const [dialogStep, setDialogStep] = useState<"auth" | "guest" | null>(null);
  const [entryDialogOpen, setEntryDialogOpen] = useState(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MoneyEntry | null>(null);

  useEffect(() => {
    try {
      setStoredMode(parseMode(window.localStorage.getItem(MODE_STORAGE_KEY)));
      setGuestName(cleanGuestName(window.localStorage.getItem(GUEST_NAME_KEY)));
    } catch {
      setStoredMode(null);
    }
    setModeReady(true);
  }, []);

  function rememberMode(next: DataMode | null) {
    try {
      if (next) window.localStorage.setItem(MODE_STORAGE_KEY, next);
      else window.localStorage.removeItem(MODE_STORAGE_KEY);
    } catch {
      // Without browser storage the choice lasts until the page is closed.
    }
  }

  function chooseMode(next: DataMode | null) {
    setStoredMode(next);
    rememberMode(next);
    setDialogStep(null);
  }

  function saveGuestName(name: string) {
    setGuestName(name);
    try {
      window.localStorage.setItem(GUEST_NAME_KEY, name);
    } catch {
      // Without browser storage the name lasts until the page is closed.
    }
    chooseMode("guest");
  }

  async function signOut() {
    await supabase.auth.signOut();
    if (storedMode === "account") chooseMode(null);
  }

  const activeMode = modeReady ? resolveActiveMode(storedMode, Boolean(user)) : null;
  const money = useMoneywiseData(activeMode, user?.id ?? null);
  const fallbackGoal = useMemo(() => createEmptyData().goal, []);
  const entries = money.data?.entries ?? NO_ENTRIES;
  const goal = money.data?.goal ?? fallbackGoal;
  const storageError = money.saveError;

  const totals = useMemo(() => getDashboardTotals(entries), [entries]);
  const categorySummary = useMemo(() => summarizeCategories(entries), [entries]);
  const monthlySpending = useMemo(() => summarizeMonthlySpending(entries), [entries]);
  const spendingAlert = useMemo(() => getSpendingAlert(entries), [entries]);
  const goalAlert = useMemo(() => getGoalAlert(totals.balance, goal), [goal, totals.balance]);
  const orderedEntries = useMemo(() => sortEntriesNewestFirst(entries), [entries]);
  const editingEntry = editingId ? entries.find((entry) => entry.id === editingId) ?? null : null;

  function chooseSection(section: Section) {
    void navigate({ to: ".", search: (previous) => ({ ...previous, view: section }) });
  }

  function addEntry() {
    setEditingId(null);
    setEntryDialogOpen(true);
  }

  function saveEntry(nextEntry: MoneyEntry) {
    money.saveEntry(nextEntry);
    setEditingId(null);
  }

  function saveGoal(nextGoal: SavingsGoal) {
    money.saveGoal(nextGoal);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    money.deleteEntry(deleteTarget.id);
    setDeleteTarget(null);
  }

  function updateFilters(patch: Partial<{ q: string | undefined; category: string | undefined; from: string | undefined; to: string | undefined }>) {
    void navigate({ to: ".", search: (previous) => ({ ...previous, ...patch }) });
  }

  const normalizedCategory = search.category && [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].includes(search.category as never)
    ? search.category
    : "all";
  const validFrom = search.from && /^\d{4}-\d{2}-\d{2}$/.test(search.from) ? search.from : "";
  const validTo = search.to && /^\d{4}-\d{2}-\d{2}$/.test(search.to) ? search.to : "";
  const reversedDateRange = Boolean(validFrom && validTo && validFrom > validTo);
  const query = (search.q ?? "").trim().toLowerCase();
  const filteredEntries = reversedDateRange
    ? []
    : orderedEntries.filter((entry) => {
        if (normalizedCategory !== "all" && entry.category !== normalizedCategory) return false;
        if (validFrom && entry.date < validFrom) return false;
        if (validTo && entry.date > validTo) return false;
        if (query) {
          const searchable = `${entry.note} ${entry.category} ${entry.type} ${entry.date}`.toLowerCase();
          if (!searchable.includes(query)) return false;
        }
        return true;
      });

  const booting = !modeReady || (storedMode === "account" && !authReady);
  const welcomeDialog = (required: boolean) => (
    <WelcomeDialog
      open={required || dialogStep !== null}
      required={required}
      startAt={required ? "choose" : dialogStep ?? "auth"}
      accountEmail={user ? user.email || "your account" : null}
      guestName={guestName}
      onGuestName={saveGuestName}
      onOpenChange={(open) => !open && setDialogStep(null)}
      onChoose={chooseMode}
      onAccountPending={(pending) => rememberMode(pending ? "account" : storedMode)}
    />
  );

  if (booting || !activeMode || !money.data) {
    const failed = !booting && Boolean(activeMode) && money.loadError;
    return (
      <main className="mw-loading-shell" aria-live="polite">
        <div className="mw-loading-card">
          <span className="mw-brand-mark"><WalletCards size={21} strokeWidth={2.2} /></span>
          <span className="mw-eyebrow">MoneyWise</span>
          {failed ? (
            <>
              <p>We couldn’t load your saved entries. Check your connection and try again.</p>
              <div className="mw-loading-actions">
                <button type="button" className="mw-button mw-button-primary" onClick={money.retry}>Try again</button>
                <button type="button" className="mw-button mw-button-secondary" onClick={() => chooseMode(null)}>Choose another mode</button>
              </div>
            </>
          ) : booting || activeMode ? (
            <p>Getting your money picture ready…</p>
          ) : (
            <p>Choose how you’d like to use MoneyWise.</p>
          )}
        </div>
        {!booting && !activeMode ? welcomeDialog(true) : null}
      </main>
    );
  }

  const copy = modeCopy[activeMode];
  const statusText = storageError
    ? activeMode === "account" ? "Couldn’t save to your account" : "Browser storage unavailable"
    : money.saving ? "Saving…" : copy.status;
  const switcher = (className: string) => (
    <ModeSwitcher
      mode={activeMode}
      email={user ? user.email || "My account" : null}
      guestName={guestName}
      className={className}
      onChoose={(next) => (next === "guest" && !guestName ? setDialogStep("guest") : chooseMode(next))}
      onRenameGuest={() => setDialogStep("guest")}
      onSignIn={() => setDialogStep("auth")}
      onSignOut={() => void signOut()}
    />
  );

  return (
    <div className="mw-shell">
      <aside className="mw-sidebar">
        <Brand />
        <p className="mw-sidebar-label">YOUR MONEY</p>
        <Navigation activeSection={activeSection} onChoose={chooseSection} />
        <div className="mw-sidebar-spacer" />
        <div className="mw-private-note">
          <span className="mw-private-icon"><ShieldCheck size={17} /></span>
          <div>
            <strong>{copy.noteTitle}</strong>
            <span>{copy.status}</span>
          </div>
        </div>
        <div className="mw-sidebar-footer">Small steps. Big possibilities.</div>
      </aside>

      <main className="mw-main">
        <header className="mw-mobile-topbar">
          <Brand compact />
          <button type="button" className="mw-button mw-button-primary mw-mobile-add" onClick={addEntry}>
            <Plus size={17} /> Add entry
          </button>
        </header>
        <div className="mw-mobile-mode">
          {switcher("")}
          <span className={`mw-save-status${storageError ? " is-warning" : ""}`}>{statusText}</span>
        </div>

        <header className="mw-page-header">
          <div className="mw-heading-copy">
            <p className="mw-eyebrow">{activeMode === "guest" && guestName ? `Hi ${guestName} · ` : ""}{formatDate(localDateValue(new Date()), { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1>{sectionTitles[activeSection].title}</h1>
            <p className="mw-page-subtitle">{sectionTitles[activeSection].subtitle}</p>
          </div>
          <div className="mw-header-actions">
            {switcher("mw-desktop-mode")}
            <div className={`mw-save-status${storageError ? " is-warning" : ""}`} aria-live="polite">
              {storageError ? <X size={15} /> : <Check size={15} />}
              <span>{statusText}</span>
            </div>
            <button type="button" className="mw-button mw-button-primary mw-desktop-add" onClick={addEntry}>
              <Plus size={18} /> Add entry
            </button>
          </div>
        </header>

        {storageError ? (
          <div className="mw-storage-warning" role="status">
            {activeMode === "account"
              ? "Your last change wasn’t saved to your account. Check your connection and make the change again."
              : "Your browser couldn’t save changes. Check that local storage is available and try again."}
          </div>
        ) : null}

        {activeSection === "overview" ? (
          <OverviewSection
            entries={orderedEntries}
            totals={totals}
            goal={goal}
            categorySummary={categorySummary}
            spendingAlert={spendingAlert}
            goalAlert={goalAlert}
            showDemoNote={activeMode === "mock"}
            onAdd={addEntry}
            onEdit={(entry) => {
              setEditingId(entry.id);
              setEntryDialogOpen(true);
            }}
            onGoalEdit={() => setGoalDialogOpen(true)}
            onOpenGoal={() => chooseSection("goal")}
            onOpenActivity={() => chooseSection("activity")}
          />
        ) : null}

        {activeSection === "activity" ? (
          <ActivitySection
            entries={filteredEntries}
            totalCount={entries.length}
            category={normalizedCategory}
            from={validFrom}
            to={validTo}
            query={search.q ?? ""}
            reversedDateRange={reversedDateRange}
            onCategoryChange={(value) => updateFilters({ category: value === "all" ? undefined : value })}
            onFromChange={(value) => updateFilters({ from: value || undefined })}
            onToChange={(value) => updateFilters({ to: value || undefined })}
            onQueryChange={(value) => updateFilters({ q: value || undefined })}
            onClearFilters={() => updateFilters({ category: undefined, from: undefined, to: undefined, q: undefined })}
            onAdd={addEntry}
            onEdit={(entry) => {
              setEditingId(entry.id);
              setEntryDialogOpen(true);
            }}
            onDelete={setDeleteTarget}
          />
        ) : null}

        {activeSection === "goal" ? (
          <GoalSection
            goal={goal}
            balance={totals.balance}
            goalAlert={goalAlert}
            onEdit={() => setGoalDialogOpen(true)}
            onAdd={addEntry}
          />
        ) : null}

        {activeSection === "insights" ? (
          <InsightsSection entries={entries} monthlySpending={monthlySpending} onAdd={addEntry} />
        ) : null}

        <footer className="mw-page-footer">
          <span>MoneyWise</span>
          <span>{copy.footer}</span>
        </footer>
      </main>

      <nav className="mw-mobile-nav" aria-label="Main navigation">
        <Navigation activeSection={activeSection} onChoose={chooseSection} mobile />
        <button type="button" className="mw-mobile-nav-add" onClick={addEntry} aria-label="Add entry">
          <Plus size={23} strokeWidth={2.2} />
        </button>
      </nav>

      <EntryDialog
        open={entryDialogOpen}
        entry={editingEntry}
        onOpenChange={(open) => {
          setEntryDialogOpen(open);
          if (!open) setEditingId(null);
        }}
        onSave={saveEntry}
      />
      <GoalDialog
        open={goalDialogOpen}
        goal={goal}
        onOpenChange={setGoalDialogOpen}
        onSave={saveGoal}
      />
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="mw-dialog-content mw-delete-dialog">
          <DialogHeader className="mw-dialog-header">
            <span className="mw-delete-icon"><Trash2 size={20} /></span>
            <DialogTitle className="mw-dialog-title">Delete this entry?</DialogTitle>
            <DialogDescription className="mw-dialog-description">
              This entry will be removed {copy.removedFrom}. Your balance and insights will update straight away.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mw-dialog-actions">
            <button type="button" className="mw-button mw-button-secondary" onClick={() => setDeleteTarget(null)}>
              Keep entry
            </button>
            <button type="button" className="mw-button mw-button-danger" onClick={confirmDelete}>
              Delete entry
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {welcomeDialog(false)}
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`mw-brand${compact ? " is-compact" : ""}`}>
      <span className="mw-brand-mark"><WalletCards size={21} strokeWidth={2.2} /></span>
      <span className="mw-brand-word">Money<span>Wise</span></span>
    </div>
  );
}

function Navigation({
  activeSection,
  onChoose,
  mobile = false,
}: {
  activeSection: Section;
  onChoose: (section: Section) => void;
  mobile?: boolean;
}) {
  const items: { view: Section; label: string; icon: typeof LayoutDashboard }[] = [
    { view: "overview", label: "Overview", icon: LayoutDashboard },
    { view: "activity", label: "Activity", icon: ArrowLeftRight },
    { view: "goal", label: "Savings goal", icon: Target },
    { view: "insights", label: "Insights", icon: ChartNoAxesColumnIncreasing },
  ];
  return (
    <div className={mobile ? "mw-mobile-nav-links" : "mw-sidebar-nav"}>
      {items.map(({ view, label, icon: Icon }) => (
        <Link
          key={view}
          to="/"
          search={{ view }}
          onClick={() => onChoose(view)}
          className={`${mobile ? "mw-mobile-link" : "mw-sidebar-link"}${activeSection === view ? " is-active" : ""}`}
          aria-current={activeSection === view ? "page" : undefined}
        >
          <Icon size={18} strokeWidth={activeSection === view ? 2.2 : 1.8} />
          <span>{label}</span>
        </Link>
      ))}
    </div>
  );
}

function OverviewSection({
  entries,
  totals,
  goal,
  categorySummary,
  spendingAlert,
  goalAlert,
  showDemoNote,
  onAdd,
  onEdit,
  onGoalEdit,
  onOpenGoal,
  onOpenActivity,
}: {
  showDemoNote: boolean;
  entries: MoneyEntry[];
  totals: ReturnType<typeof getDashboardTotals>;
  goal: SavingsGoal;
  categorySummary: ReturnType<typeof summarizeCategories>;
  spendingAlert: string;
  goalAlert: string;
  onAdd: () => void;
  onEdit: (entry: MoneyEntry) => void;
  onGoalEdit: () => void;
  onOpenGoal: () => void;
  onOpenActivity: () => void;
}) {
  const progress = getGoalProgress(totals.balance, goal.targetCents);
  const recent = entries.slice(0, 5);
  return (
    <section className="mw-section-stack" aria-label="Money overview">
      <div className="mw-feature-grid">
        <article className="mw-balance-card">
          <div className="mw-card-orbit mw-orbit-one" />
          <div className="mw-card-orbit mw-orbit-two" />
          <div className="mw-balance-topline">
            <span className="mw-balance-label">MONEY LEFT TO PLAN WITH</span>
            <span className="mw-balance-icon"><Wallet size={19} /></span>
          </div>
          <p className="mw-balance-amount">{formatRupees(totals.balance)}</p>
          <p className="mw-balance-caption">Your current balance</p>
          <div className="mw-balance-divider" />
          <div className="mw-balance-bottom">
            <div>
              <span className="mw-balance-mini-label"><ArrowDownLeft size={14} /> Money in</span>
              <strong>{formatRupees(totals.totalReceived)}</strong>
            </div>
            <div>
              <span className="mw-balance-mini-label"><ArrowUpRight size={14} /> Money out</span>
              <strong>{formatRupees(totals.totalSpent)}</strong>
            </div>
            <span className="mw-balance-note">All entries</span>
          </div>
        </article>

        <article className="mw-goal-teaser">
          <div className="mw-goal-teaser-head">
            <span className="mw-soft-icon"><Target size={19} /></span>
            <button type="button" className="mw-icon-button mw-goal-edit" aria-label={`Edit ${goal.title} goal`} onClick={onGoalEdit}>
              <Pencil size={15} />
            </button>
          </div>
          <span className="mw-card-kicker">YOUR NEXT BIG THING</span>
          <h2>{goal.title}</h2>
          <div className="mw-goal-amounts">
            <strong>{formatRupees(Math.max(0, totals.balance))}</strong>
            <span>of {formatRupees(goal.targetCents)}</span>
          </div>
          <div className="mw-progress-track" aria-label={`${progress}% of savings goal`}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="mw-goal-meta">
            <span>{progress}% there</span>
            <span>by {formatDate(goal.targetDate, { day: "numeric", month: "short" })}</span>
          </div>
          <button type="button" className="mw-text-link" onClick={onOpenGoal}>
            See savings plan <ArrowRight size={14} />
          </button>
        </article>
      </div>

      <div className="mw-metric-grid">
        <MetricCard label="Money received" value={formatRupees(totals.totalReceived)} detail="Pocket money & more" icon={<ArrowDownLeft size={17} />} tone="mint" />
        <MetricCard label="Money spent" value={formatRupees(totals.totalSpent)} detail="Across all categories" icon={<ArrowUpRight size={17} />} tone="peach" />
        <MetricCard label="Entries tracked" value={String(entries.length)} detail="Every little bit counts" icon={<ListFilter size={17} />} tone="lavender" />
      </div>

      <div className="mw-insights-grid">
        <CategoryCard categories={categorySummary} totalSpent={totals.totalSpent} />
        <section className="mw-card mw-alert-card">
          <div className="mw-section-heading">
            <div>
              <span className="mw-eyebrow">A nudge in the right direction</span>
              <h2>Money notes</h2>
            </div>
            <span className="mw-soft-icon is-lavender"><Sparkles size={18} /></span>
          </div>
          <Insight icon={<CalendarDays size={17} />} title="Your daily plan" text={goalAlert} />
          <Insight icon={<Lightbulb size={17} />} title="Spending snapshot" text={spendingAlert} />
          <p className="mw-insight-footnote">These insights update as soon as your entries change.</p>
        </section>
      </div>

      <section className="mw-card mw-recent-card">
        <div className="mw-section-heading mw-recent-heading">
          <div>
            <span className="mw-eyebrow">Your latest money moves</span>
            <h2>Recent entries</h2>
          </div>
          <button type="button" className="mw-text-link" onClick={onOpenActivity}>
            See all <ArrowRight size={15} />
          </button>
        </div>
        {recent.length ? (
          <div className="mw-entry-list">
            {recent.map((entry) => <EntryRow key={entry.id} entry={entry} onEdit={() => onEdit(entry)} />)}
          </div>
        ) : (
          <EmptyState title="A fresh start" text="Add your first entry and start seeing where your money goes." onAdd={onAdd} />
        )}
      </section>
      {showDemoNote ? (
        <p className="mw-fictional-note"><ShieldCheck size={14} /> Demo entries are fictional. Changes you make here aren’t saved.</p>
      ) : null}
    </section>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone: "mint" | "peach" | "lavender";
}) {
  return (
    <article className="mw-metric-card">
      <span className={`mw-metric-icon is-${tone}`}>{icon}</span>
      <div className="mw-metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function CategoryCard({
  categories,
  totalSpent,
}: {
  categories: ReturnType<typeof summarizeCategories>;
  totalSpent: number;
}) {
  let runningPercent = 0;
  const gradientStops = categories.map((item, index) => {
    const start = runningPercent;
    const share = totalSpent > 0 ? (item.amountCents / totalSpent) * 100 : 0;
    runningPercent += share;
    const end = index === categories.length - 1 ? 100 : runningPercent;
    return `${spendColors[index % spendColors.length] ?? "var(--chart-1)"} ${start}% ${end}%`;
  });
  const chartStyle: CSSProperties = {
    background: categories.length ? `conic-gradient(${gradientStops.join(", ")})` : "var(--chart-track)",
  };

  return (
    <section className="mw-card mw-category-card">
      <div className="mw-section-heading">
        <div>
          <span className="mw-eyebrow">A clearer picture</span>
          <h2>Where it’s going</h2>
        </div>
        <span className="mw-category-period">All time</span>
      </div>
      {categories.length ? (
        <div className="mw-chart-layout">
          <div className="mw-donut" style={chartStyle} role="img" aria-label={`Spending by category. Total spent ${formatRupees(totalSpent)}.`}>
            <div className="mw-donut-center">
              <span>Total spent</span>
              <strong>{formatRupees(totalSpent)}</strong>
            </div>
          </div>
          <ul className="mw-category-legend">
            {categories.map((item, index) => (
              <li key={item.category}>
                <span className="mw-legend-dot" style={{ background: spendColors[index % spendColors.length] ?? "var(--chart-1)" }} />
                <span className="mw-legend-category">{item.category}</span>
                <span className="mw-legend-percent">{item.sharePercent}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mw-chart-empty"><CircleDollarSign size={28} /><span>Your spending chart will appear after your first expense.</span></div>
      )}
      <div className="mw-chart-summary"><span>Across {categories.length} {categories.length === 1 ? "category" : "categories"}</span><strong>{formatRupees(totalSpent)}</strong></div>
    </section>
  );
}

function InsightsSection({
  entries,
  monthlySpending,
  onAdd,
}: {
  entries: MoneyEntry[];
  monthlySpending: MonthlySpendingSummary[];
  onAdd: () => void;
}) {
  const currentMonth = monthlySpending.at(-1);
  const previousMonth = monthlySpending.at(-2);
  const currentMonthEntries = currentMonth
    ? entries.filter((entry) => entry.type === "out" && entry.date.startsWith(currentMonth.month))
    : [];
  const currentMonthCategories = summarizeCategories(currentMonthEntries);
  const currentMonthTotal = currentMonth?.amountCents ?? 0;
  const comparison = currentMonth && previousMonth
    ? getMonthlySpendingComparison(currentMonthTotal, previousMonth.amountCents)
    : "Add expenses to start building your monthly spending picture.";
  const sixMonthTotal = monthlySpending.reduce((sum, month) => sum + month.amountCents, 0);
  const maximum = Math.max(0, ...monthlySpending.map((month) => month.amountCents));

  return (
    <section className="mw-section-stack" aria-label="Spending insights">
      <section className="mw-card mw-month-chart-card" aria-label="Monthly spending chart">
        <div className="mw-section-heading">
          <div>
            <span className="mw-eyebrow">A six-month view</span>
            <h2>Monthly spending</h2>
          </div>
          <span className="mw-category-period">Last 6 months</span>
        </div>
        <div className="mw-month-chart" role="list" aria-label="Monthly expense totals for the last six calendar months">
          {monthlySpending.map((month, index) => {
            const height = maximum > 0 && month.amountCents > 0
              ? Math.max(4, (month.amountCents / maximum) * 100)
              : 0;
            return (
              <div className="mw-month-column" role="listitem" aria-label={`${month.fullLabel}: ${formatRupees(month.amountCents)}`} key={month.month}>
                <span className="mw-month-value">{formatRupees(month.amountCents)}</span>
                <div className="mw-month-track" aria-hidden="true">
                  <span
                    className={`mw-month-fill${index === monthlySpending.length - 1 ? " is-current" : ""}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
                <span className="mw-month-label">{month.label}</span>
              </div>
            );
          })}
        </div>
        <div className="mw-chart-summary">
          <span>Total across these six months</span>
          <strong>{formatRupees(sixMonthTotal)}</strong>
        </div>
      </section>

      <div className="mw-insights-grid mw-insight-detail-grid">
        <section className="mw-card mw-alert-card">
          <div className="mw-section-heading">
            <div>
              <span className="mw-eyebrow">Month in focus</span>
              <h2>{currentMonth?.fullLabel ?? "This month"}</h2>
            </div>
            <span className="mw-soft-icon is-lavender"><Sparkles size={18} /></span>
          </div>
          <Insight icon={<CalendarDays size={17} />} title="Compared with last month" text={comparison} />
          <Insight
            icon={<CircleDollarSign size={17} />}
            title="Spent so far"
            text={currentMonthTotal > 0
              ? `${formatRupees(currentMonthTotal)} recorded in expenses this month.`
              : "No expenses recorded this month yet."}
          />
          {currentMonthCategories[0] ? (
            <Insight
              icon={<Lightbulb size={17} />}
              title="Largest category"
              text={`${currentMonthCategories[0].category} is ${currentMonthCategories[0].sharePercent}% of this month’s spending.`}
            />
          ) : null}
          <p className="mw-insight-footnote">Insights use your saved expenses and update when entries change.</p>
        </section>

        <section className="mw-card mw-current-categories">
          <div className="mw-section-heading">
            <div>
              <span className="mw-eyebrow">Where it went</span>
              <h2>This month’s categories</h2>
            </div>
            <span className="mw-soft-icon is-peach"><Wallet size={18} /></span>
          </div>
          {currentMonthCategories.length ? (
            <ul className="mw-current-category-list">
              {currentMonthCategories.map((category, index) => (
                <li key={category.category}>
                  <div className="mw-current-category-heading">
                    <span className="mw-current-category-name">
                      <span className="mw-legend-dot" style={{ background: spendColors[index % spendColors.length] ?? "var(--chart-1)" }} />
                      {category.category}
                    </span>
                    <strong>{formatRupees(category.amountCents)}</strong>
                  </div>
                  <div className="mw-current-category-track" aria-label={`${category.sharePercent}% of this month’s spending`}>
                    <span style={{ width: `${category.sharePercent}%`, background: spendColors[index % spendColors.length] ?? "var(--chart-1)" }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No spending to break down"
              text="Add an expense this month and your category insights will show here."
              onAdd={onAdd}
              actionLabel="Add an expense"
            />
          )}
        </section>
      </div>
    </section>
  );
}

function Insight({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <article className="mw-insight">
      <span className="mw-insight-icon">{icon}</span>
      <div><h3>{title}</h3><p>{text}</p></div>
    </article>
  );
}

function EntryIcon({ entry }: { entry: MoneyEntry }) {
  let Icon = CircleDollarSign;
  if (entry.category === "Food & snacks") Icon = Utensils;
  else if (entry.category === "Travel") Icon = Bus;
  else if (entry.category === "Books & supplies") Icon = BookOpen;
  else if (entry.category === "Entertainment") Icon = Clapperboard;
  else if (entry.category === "School") Icon = GraduationCap;
  else if (entry.category === "Pocket money") Icon = Wallet;
  else if (entry.category === "Gift") Icon = Gift;
  else if (entry.type === "in") Icon = Banknote;
  return <span className={`mw-entry-icon ${entry.type === "in" ? "is-income" : "is-expense"}`}><Icon size={17} strokeWidth={1.9} /></span>;
}

function EntryRow({ entry, onEdit, onDelete }: { entry: MoneyEntry; onEdit?: () => void; onDelete?: () => void }) {
  const isIncome: EntryType = entry.type;
  return (
    <article className="mw-entry-row">
      <EntryIcon entry={entry} />
      <div className="mw-entry-main">
        <strong>{entry.note || entry.category}</strong>
        <span>{entry.category}</span>
      </div>
      <span className="mw-entry-date">{formatDate(entry.date, { day: "numeric", month: "short" })}</span>
      <strong className={`mw-entry-amount ${isIncome === "in" ? "is-income" : "is-expense"}`}>
        {isIncome === "in" ? "+" : "−"}{formatRupees(entry.amountCents)}
      </strong>
      {onEdit || onDelete ? (
        <div className="mw-entry-actions">
          {onEdit ? <button type="button" className="mw-icon-button" aria-label={`Edit ${entry.note || entry.category}`} onClick={onEdit}><Pencil size={15} /></button> : null}
          {onDelete ? <button type="button" className="mw-icon-button is-delete" aria-label={`Delete ${entry.note || entry.category}`} onClick={onDelete}><Trash2 size={15} /></button> : null}
        </div>
      ) : null}
    </article>
  );
}

function ActivitySection({
  entries,
  totalCount,
  category,
  from,
  to,
  query,
  reversedDateRange,
  onCategoryChange,
  onFromChange,
  onToChange,
  onQueryChange,
  onClearFilters,
  onAdd,
  onEdit,
  onDelete,
}: {
  entries: MoneyEntry[];
  totalCount: number;
  category: string;
  from: string;
  to: string;
  query: string;
  reversedDateRange: boolean;
  onCategoryChange: (value: string) => void;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onQueryChange: (value: string) => void;
  onClearFilters: () => void;
  onAdd: () => void;
  onEdit: (entry: MoneyEntry) => void;
  onDelete: (entry: MoneyEntry) => void;
}) {
  const hasFilters = Boolean(category !== "all" || from || to || query.trim());
  return (
    <section className="mw-section-stack" aria-label="Saved money entries">
      <div className="mw-card mw-filter-card">
        <div className="mw-filter-heading"><span className="mw-soft-icon"><ListFilter size={18} /></span><div><h2>Find an entry</h2><p>Search, pick a category or narrow down by date.</p></div></div>
        <label className="mw-search-field">
          <Search size={17} />
          <span className="mw-sr-only">Search entries</span>
          <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search notes, dates or categories" />
          {query ? <button type="button" aria-label="Clear search" onClick={() => onQueryChange("")}><X size={15} /></button> : null}
        </label>
        <div className="mw-filter-row">
          <label className="mw-filter-control">
            <span>Category</span>
            <select aria-label="Filter by category" value={category} onChange={(event) => onCategoryChange(event.target.value)}>
              <option value="all">All categories</option>
              {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="mw-filter-control">
            <span>From</span>
            <input aria-label="Start date" type="date" value={from} onChange={(event) => onFromChange(event.target.value)} />
          </label>
          <label className="mw-filter-control">
            <span>To</span>
            <input aria-label="End date" type="date" value={to} onChange={(event) => onToChange(event.target.value)} />
          </label>
          {hasFilters ? <button type="button" className="mw-clear-filters" onClick={onClearFilters}>Clear filters</button> : null}
        </div>
      </div>

      <section className="mw-card mw-activity-card">
        <div className="mw-section-heading mw-activity-heading">
          <div><span className="mw-eyebrow">A record of the little things</span><h2>All entries <span className="mw-count-pill">{entries.length}</span></h2></div>
          <span className="mw-sort-note">Newest first</span>
        </div>
        {reversedDateRange ? (
          <div className="mw-empty-state"><span className="mw-empty-icon"><CalendarDays size={22} /></span><h3>That date range is upside down</h3><p>Choose a start date before your end date.</p></div>
        ) : entries.length ? (
          <div className="mw-entry-list mw-entry-list-editable">
            {entries.map((entry) => <EntryRow key={entry.id} entry={entry} onEdit={() => onEdit(entry)} onDelete={() => onDelete(entry)} />)}
          </div>
        ) : (
          <EmptyState
            title={hasFilters ? "No entries found" : totalCount ? "Nothing matches just yet" : "Your money story starts here"}
            text={hasFilters ? "Try a different search or clear the filters." : "Add money in or out to see your full history here."}
            onAdd={hasFilters ? onClearFilters : onAdd}
            actionLabel={hasFilters ? "Clear filters" : "Add your first entry"}
          />
        )}
      </section>
    </section>
  );
}

function GoalSection({
  goal,
  balance,
  goalAlert,
  onEdit,
  onAdd,
}: {
  goal: SavingsGoal;
  balance: number;
  goalAlert: string;
  onEdit: () => void;
  onAdd: () => void;
}) {
  const progress = getGoalProgress(balance, goal.targetCents);
  const remaining = Math.max(0, goal.targetCents - Math.max(0, balance));
  const ringStyle: CSSProperties = {
    background: `conic-gradient(var(--primary) ${progress * 3.6}deg, var(--goal-track) 0deg)`,
  };
  return (
    <section className="mw-section-stack" aria-label="Savings goal details">
      <article className="mw-card mw-goal-detail-card">
        <div className="mw-goal-detail-top">
          <div className="mw-goal-detail-copy">
            <span className="mw-eyebrow">One goal, one step at a time</span>
            <h2>{goal.title}</h2>
            <p>Target date · {formatDate(goal.targetDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          </div>
          <button type="button" className="mw-button mw-button-secondary" onClick={onEdit}><Pencil size={16} /> Edit goal</button>
        </div>
        <div className="mw-goal-detail-content">
          <div className="mw-goal-ring" style={ringStyle} role="img" aria-label={`${progress}% of goal saved`}>
            <div><strong>{progress}%</strong><span>saved</span></div>
          </div>
          <div className="mw-goal-detail-stats">
            <div><span>Saved so far</span><strong>{formatRupees(Math.max(0, balance))}</strong></div>
            <div><span>Your target</span><strong>{formatRupees(goal.targetCents)}</strong></div>
            <div><span>Still to go</span><strong>{formatRupees(remaining)}</strong></div>
            <div className="mw-goal-detail-progress"><span style={{ width: `${progress}%` }} /></div>
          </div>
        </div>
        <div className="mw-goal-note"><span className="mw-soft-icon"><CalendarDays size={18} /></span><div><strong>Your daily plan</strong><p>{goalAlert}</p></div></div>
        <div className="mw-goal-actions">
          <button type="button" className="mw-button mw-button-primary" onClick={onAdd}><Plus size={17} /> Add money or spending</button>
          <span>Your current balance counts toward this goal.</span>
        </div>
      </article>
      <section className="mw-card mw-milestone-card">
        <div className="mw-section-heading"><div><span className="mw-eyebrow">Keep your momentum</span><h2>Little milestones</h2></div><span className="mw-soft-icon is-peach"><Sparkles size={17} /></span></div>
        <div className="mw-milestones">
          {[25, 50, 75, 100].map((milestone) => (
            <div className={`mw-milestone${progress >= milestone ? " is-reached" : ""}`} key={milestone}>
              <span className="mw-milestone-dot">{progress >= milestone ? <Check size={13} /> : null}</span>
              <span>{milestone}%</span>
              <small>{progress >= milestone ? "Reached" : "On the way"}</small>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}

function EmptyState({
  title,
  text,
  onAdd,
  actionLabel = "Add an entry",
}: {
  title: string;
  text: string;
  onAdd: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="mw-empty-state">
      <span className="mw-empty-icon"><CreditCard size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      <button type="button" className="mw-button mw-button-secondary" onClick={onAdd}><Plus size={16} /> {actionLabel}</button>
    </div>
  );
}