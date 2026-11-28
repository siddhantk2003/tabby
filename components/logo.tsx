export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-lg font-black text-accent-fg">
        t
      </span>
      <span className="text-xl font-bold tracking-tight">tabby</span>
    </div>
  );
}
