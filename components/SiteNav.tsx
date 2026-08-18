"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Builder" },
  { href: "/collection", label: "Collection" },
] as const;

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Site" className="flex items-center gap-2">
      <Link
        href="/"
        className="inline-flex shrink-0 items-center"
        aria-label="Riftdweller home"
      >
        <Image
          src="/logo.png"
          alt="Riftdweller"
          width={502}
          height={192}
          className="h-10 w-auto sm:h-12"
          priority
        />
      </Link>
      <div className="flex items-center gap-1 text-sm">
        {LINKS.map((link) => {
          const active =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-md px-2 py-1 text-muted-foreground hover:text-foreground",
                active && "bg-muted font-medium text-foreground",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
