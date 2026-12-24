import Link from "next/link";
import { FEED_CATEGORIES } from "@/lib/validation/search";

interface CategoryBarProps {
  activeSlug: string;
}

export function CategoryBar({ activeSlug }: CategoryBarProps) {
  return (
    <nav
      aria-label="Pin categories"
      className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {FEED_CATEGORIES.map((category) => {
        const isActive = category.slug === activeSlug;
        const href =
          category.slug === "all"
            ? "/"
            : `/?category=${encodeURIComponent(category.slug)}`;

        return (
          <Link
            key={category.slug}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`relative shrink-0 rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
              isActive
                ? "text-foreground after:absolute after:right-3.5 after:bottom-0.5 after:left-3.5 after:h-[2.5px] after:rounded-full after:bg-foreground"
                : "text-foreground/75 hover:bg-secondary hover:text-foreground"
            }`}
          >
            {category.label}
          </Link>
        );
      })}
    </nav>
  );
}
