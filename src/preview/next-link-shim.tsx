/** Plain anchor in place of next/link for the stand-alone preview build. */
import type { AnchorHTMLAttributes } from "react";

export default function Link({ href, prefetch: _prefetch, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  return <a href={href} {...rest} />;
}
