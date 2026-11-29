/** Turn an activity row into a short sentence. Pure, so it's easy to test. */
export type ActivityItem = {
  id: string;
  kind:
    | "expense_added" | "expense_edited" | "expense_deleted" | "expense_restored"
    | "settlement_added" | "settlement_edited" | "settlement_deleted"
    | "member_joined" | "member_left" | "member_removed";
  actorId: string | null;
  actorName: string | null;
  title: string | null;
  amountPaise: number | null;
  payerId: string | null;
  payerName: string | null;
  payeeId: string | null;
  payeeName: string | null;
  /** The other person for member_removed. */
  subjectId?: string | null;
  subjectName?: string | null;
  groupId: string;
  groupName: string;
  expenseId: string | null;
  createdAt: string;
};

export function describe(a: ActivityItem, me: string): string {
  const who = (id: string | null, name: string | null) => (id === me ? "You" : name ?? "Someone");
  const whom = (id: string | null, name: string | null) => (id === me ? "you" : name ?? "someone");
  const actor = who(a.actorId, a.actorName);
  const t = a.title ? `“${a.title}”` : "an expense";

  switch (a.kind) {
    case "expense_added": return `${actor} added ${t}`;
    case "expense_edited": return `${actor} edited ${t}`;
    case "expense_deleted": return `${actor} deleted ${t}`;
    case "expense_restored": return `${actor} restored ${t}`;
    case "settlement_added": return `${who(a.payerId, a.payerName)} paid ${whom(a.payeeId, a.payeeName)}`;
    case "settlement_edited": return `${actor} changed a payment to ${whom(a.payeeId, a.payeeName)}`;
    case "settlement_deleted": return `${actor} undid a payment to ${whom(a.payeeId, a.payeeName)}`;
    case "member_joined": return `${actor} joined`;
    case "member_left": return `${actor} left`;
    case "member_removed": return `${actor} removed ${whom(a.subjectId ?? null, a.subjectName ?? null)}`;
  }
}

const rtf = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" });
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/** "just now", "5 minutes ago", "yesterday", "12 Nov" */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  if (s > -60) return "just now";
  if (s > -3600) return rtf.format(Math.round(s / 60), "minute");
  if (s > -86400) return rtf.format(Math.round(s / 3600), "hour");
  if (s > -2 * 86400) return rtf.format(-1, "day");
  return dateFmt.format(new Date(iso));
}
