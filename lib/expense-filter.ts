import type { ExpenseRow } from "./expense-math";

export type ExpenseFilter = {
  text: string;
  /** Only expenses this person paid for or is part of. */
  personId: string | null;
  category: string | null;
};

export const NO_FILTER: ExpenseFilter = { text: "", personId: null, category: null };

/** Case- and accent-insensitive search over title and note, plus person and category filters. */
export function filterExpenses(expenses: ExpenseRow[], f: ExpenseFilter): ExpenseRow[] {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const words = norm(f.text).split(/\s+/).filter(Boolean);
  return expenses.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.personId && e.paidBy !== f.personId && !e.splits.some((s) => s.userId === f.personId && s.sharePaise > 0)) {
      return false;
    }
    if (words.length) {
      const hay = norm(`${e.title} ${e.note ?? ""}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}
