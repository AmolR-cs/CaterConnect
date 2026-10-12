export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="CaterConnect symbol"
      className="shrink-0"
    >
      <circle cx="16" cy="6.5" r="2.4" fill="var(--color-primary)" />
      <path
        d="M4.5 22a11.5 11.5 0 0 1 23 0"
        stroke="var(--color-primary)"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="2.5" y="24.5" width="27" height="2.8" rx="1.4" fill="var(--color-accent)" />
    </svg>
  );
}
