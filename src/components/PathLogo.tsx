export function PathLogo({
  size = 32,
  variant = "dark",
  markOnly = false,
}: {
  size?: number;
  variant?: "dark" | "light";
  markOnly?: boolean;
}) {
  if (markOnly) {
    return (
      <img
        src="/brand/path-mark.png"
        alt="PATH logo"
        style={{ height: size, width: "auto" }}
        className="object-contain select-none"
      />
    );
  }

  if (variant === "dark") {
    return (
      <img
        src="/brand/path-full.png"
        alt="PATH — The Journey Continuity Engine"
        style={{ height: size, width: "auto" }}
        className="object-contain select-none"
      />
    );
  }

  // On dark backgrounds (#0E1621 hero/city bar), pair the amber medallion with crisp warm-white wordmark
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/brand/path-mark.png"
        alt=""
        aria-hidden="true"
        style={{ height: size, width: "auto" }}
        className="object-contain"
      />
      <span
        className="font-normal tracking-[0.08em] text-[#F6F5F1]"
        style={{ fontSize: Math.round(size * 0.68) }}
      >
        PATH
      </span>
    </span>
  );
}
