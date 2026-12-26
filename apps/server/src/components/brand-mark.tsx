/**
 * The Home CMS mark, "Growing at home". It follows the theme and is decorative: the name or the page title is always
 * beside it. Set the size with `className`. apps/site/src/assets/brand/mark.svg has the same shapes for the icon
 * files: change both, then run `pnpm --filter site brand`.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="4 4 56 56" className={className} aria-hidden="true">
      <path
        d="M32 9.5 55 28.5V55H9V28.5Z"
        fill="var(--primary)"
        stroke="var(--primary)"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path d="M32 51V41.5" stroke="var(--primary-foreground)" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M32 40C32 30 38.5 24.5 48 24.5 48 34.5 42 40 32 40ZM32 46C32 38.5 27 34 18.5 34 18.5 41.5 23.5 46 32 46Z"
        fill="var(--primary-foreground)"
      />
    </svg>
  );
}
