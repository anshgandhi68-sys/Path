export function PathLogo({
  size = 28,
  variant = "dark",
  showWordmark = true,
}: {
  size?: number;
  variant?: "dark" | "light";
  showWordmark?: boolean;
}) {
  const strokeMain = variant === "light" ? "#F6F5F1" : "#0E1621";
  const accent = variant === "light" ? "#45B7BF" : "#0D7377";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="14"
          fill={variant === "light" ? "rgba(255,255,255,0.12)" : "#0E1621"}
          stroke={variant === "light" ? "rgba(255,255,255,0.22)" : "none"}
          strokeWidth="2"
        />
        <path
          d="M16 46V24C16 19.5817 19.5817 16 24 16H36C41.5228 16 46 20.4772 46 26C46 31.5228 41.5228 36 36 36H26C22.6863 36 20 38.6863 20 42V46"
          stroke="#F6F5F1"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="16" cy="46" r="4.5" fill={accent} />
        <circle cx="46" cy="26" r="4.5" fill="#F6F5F1" />
        <path
          d="M32 46H48"
          stroke={accent}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M43 41L48 46L43 51"
          stroke={accent}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className="text-lg font-medium tracking-[0.06em]"
          style={{ color: strokeMain }}
        >
          PATH
        </span>
      )}
    </span>
  );
}
