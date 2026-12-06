export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="vn-logo">
      <g stroke="var(--outline)" strokeWidth="1.6" strokeLinejoin="round">
        <polygon points="16,4 28,11 16,18 4,11" fill="var(--l3-soft)" />
        <polygon points="4,11 16,18 16,29 4,22" fill="color-mix(in srgb, var(--l3-soft) 75%, var(--ink) 18%)" />
        <polygon points="28,11 16,18 16,29 28,22" fill="color-mix(in srgb, var(--l3-soft) 88%, var(--ink) 9%)" />
      </g>
      <circle cx="16" cy="11" r="2.4" fill="var(--l2)" stroke="var(--outline)" strokeWidth="1.2" />
    </svg>
  );
}
