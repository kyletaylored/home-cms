import type { AnchorHTMLAttributes } from "react";

// The styleguide renders app components that use next/link. On the static site a link is a plain anchor.
export default function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={href} {...rest} />;
}
