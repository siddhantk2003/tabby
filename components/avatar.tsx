export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-lg bg-highlight text-xs font-bold text-highlight-fg ${className}`}
    >
      {initials(name)}
    </span>
  );
}
