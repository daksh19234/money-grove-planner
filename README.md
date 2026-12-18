# MoneyWise — Pocket Money and Savings Tracker

MoneyWise is a browser-based money tracker for students. It records pocket money received and money spent, shows where the money goes by category, and turns a savings goal with a target date into a simple daily plan.

Built for the **IAIB 2026** problem statement "MoneyWise — Pocket Money and Savings Tracker".

**Live app:** https://moneywise12.lovable.app (opens without login or password)

## Who it helps

Students whose pocket money disappears quickly and who want to save for something specific, such as headphones by the end of January. MoneyWise shows the balance, the biggest spending category and how much to save each day to reach the goal on time.

## How to try it

When the app opens it asks how you want to start:

| Option | What it does |
| --- | --- |
| **Judge Demo / Mock Data** | One click. Loads fictional income, expenses and a savings goal so every chart, filter and alert can be reviewed straight away. Nothing is saved. |
| **Continue as Guest** | Asks for a name, then starts an empty tracker. Entries and the goal are saved only in this browser (`localStorage`) and stay after a refresh. No account or server is needed. |
| **Sign In with Email / Google** | Optional. Saves entries and the goal to a personal account so they are available on another device. |

The active mode is always shown at the top of the page, where it can be switched at any time. Demo data is kept completely separate from guest and account data.

## The six required features

| # | Feature | In MoneyWise |
| --- | --- | --- |
| F1 | Add an entry | A form with date, money in or out, category, amount in rupees and an optional note. Blank fields, zero or negative amounts, more than two decimal places and impossible dates (such as 31 February) are rejected with a clear message. |
| F2 | Saved history | The Activity page lists every entry, newest first. Guest entries are stored in the browser and remain after a refresh or reopening. |
| F3 | Edit and delete | Any entry can be corrected or removed. Totals, the chart, goal progress and alerts update immediately. |
| F4 | Filter or search | Filter by category and by a date range, and search notes, categories and dates from one search box. |
| F5 | Goal and dashboard | Set a goal name, a target amount in rupees and a target date. The dashboard shows money received, money spent, current balance, a spending-by-category chart and a progress bar towards the goal. |
| F6 | Smart alerts | Two messages that change with the data: a dated daily plan ("Save ₹55.00 a day to reach your goal in 20 days.") and a spending snapshot ("Food & snacks is 45% of your spending."). |

### How the alerts are calculated

- **Daily plan:** amount still needed = target − current balance. Days remaining = target date − today. Daily amount = amount still needed ÷ days remaining, rounded up to the next paisa. If the target date has passed, the alert asks for a new date instead.
- **Spending snapshot:** the category with the highest total spending, shown as a share of all recorded expenses.

### Extras

- Savings milestones at 25%, 50%, 75% and 100% of the goal.
- Works on laptop and phone, including small phone screens.

## Screenshots

| Start screen | Dashboard |
| --- | --- |
| ![Start screen with the three ways to begin](docs/screenshots/welcome.png) | ![Dashboard with balance, goal, chart and alerts](docs/screenshots/dashboard.png) |

| Activity: history, filters and search | Savings goal |
| --- | --- |
| ![Activity page with search and filters](docs/screenshots/activity.png) | ![Savings goal page with progress and daily plan](docs/screenshots/goal.png) |

<img src="docs/screenshots/phone.png" alt="MoneyWise on a phone" width="300" />

All data in the screenshots is fictional sample data.

## Tools and libraries used

**AI tools and app builders**

- [Lovable](https://lovable.dev) — AI app builder used to design, write and test the app.

**Framework and language**

- TanStack Start and TanStack Router
- React 19
- TypeScript
- Vite

**Design**

- Tailwind CSS v4
- shadcn/ui components built on Radix UI (dialogs and menus)
- lucide-react icons
- Google Fonts: DM Sans and Manrope

**Data**

- Browser `localStorage` for guest data
- Lovable Cloud (database and sign-in with email or Google) for the optional account mode, through `@supabase/supabase-js` and `@lovable.dev/cloud-auth-js`
- Zod for reading filters from the page address
- TanStack Query

**Testing**

- Vitest for the calculation and validation rules
- Playwright for browser checks on laptop and phone sizes

**Hosting**

- Lovable hosting

No passwords, private API keys or other secrets are stored in this repository.

## Run it locally

You need Node.js and npm.

```sh
git clone <this-repository-url>
cd <repository-name>
npm install
npm run dev
```

Run the tests with `npm test`.

## Project structure

| Path | What is inside |
| --- | --- |
| `src/routes/index.tsx` | The app's pages: overview, activity and savings goal |
| `src/lib/moneywise.ts` | Validation, totals, category shares, goal progress and alerts |
| `src/lib/moneywise-modes.ts` | The three data modes and how each one stores data |
| `src/hooks/use-moneywise-data.ts` | Loads and saves entries and the goal for the active mode |
| `src/components/moneywise/` | Entry form, goal form, start screen and mode switcher |
| `src/test/` | Tests for the rules above |
