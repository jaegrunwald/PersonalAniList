"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/list", label: "My List" },
  { href: "/recommendations", label: "Recommendations" },
];

/** Signed-in nav items, highlighted from the current path. Rendered by AuthHeader only when there's a session. */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={active ? "font-medium text-foreground underline underline-offset-4" : "text-muted hover:text-foreground"}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
