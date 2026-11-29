"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { ExpenseList } from "@/components/expense-list";
import { CATEGORIES } from "@/lib/categories";
import { filterExpenses, NO_FILTER } from "@/lib/expense-filter";
import type { ExpenseRow } from "@/lib/expense-math";

/** The group's expenses with search, person and category filters (all in the browser). */
export function FilterableExpenseList({
  expenses,
  me,
  groupId,
  people,
}: {
  expenses: ExpenseRow[];
  me: string;
  groupId: string;
  people: { id: string; name: string }[];
}) {
  const [f, setF] = useState(NO_FILTER);
  const shown = useMemo(() => filterExpenses(expenses, f), [expenses, f]);
  const usedCategories = CATEGORIES.filter((c) => expenses.some((e) => e.category === c.id));
  const active = f.text !== "" || f.personId !== null || f.category !== null;

  if (expenses.length <= 3) return <ExpenseList expenses={expenses} me={me} groupId={groupId} />;

  return (
    <div>
      <div className="mb-3 space-y-2">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search expenses</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={f.text}
              onChange={(e) => setF({ ...f, text: e.target.value })}
              placeholder="Search expenses"
              className="w-full rounded-xl border border-line bg-surface-2 py-2 pr-3 pl-9 text-sm outline-none placeholder:text-muted focus:border-accent"
            />
          </label>
          <label className="w-36 shrink-0">
            <span className="sr-only">Filter by person</span>
            <select
              value={f.personId ?? ""}
              onChange={(e) => setF({ ...f, personId: e.target.value || null })}
              className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
            >
              <option value="">Everyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === me ? "Me" : p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {usedCategories.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {usedCategories.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={f.category === id}
                onClick={() => setF({ ...f, category: f.category === id ? null : id })}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition ${
                  f.category === id ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted hover:text-fg"
                }`}
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
        )}
        {active && (
          <p className="flex items-center justify-between text-xs text-muted">
            {shown.length} of {expenses.length} expenses
            <button type="button" onClick={() => setF(NO_FILTER)} className="flex items-center gap-1 hover:text-fg">
              <X className="size-3" /> Clear
            </button>
          </p>
        )}
      </div>
      {shown.length > 0 ? (
        <ExpenseList expenses={shown} me={me} groupId={groupId} />
      ) : (
        <p className="py-6 text-center text-sm text-muted">No expenses match.</p>
      )}
    </div>
  );
}
