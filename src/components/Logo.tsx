export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#C2410C" />
        <circle cx="16" cy="16" r="8" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="16" cy="16" r="3" fill="#FDBA74" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">DineFlow</span>
    </span>
  );
}
