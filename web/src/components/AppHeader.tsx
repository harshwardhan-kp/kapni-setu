"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

const NAV_ITEMS = [
  { href: "/", label: "Harvest board" },
  { href: "/test-next", label: "Test next" },
  { href: "/register", label: "Register" },
  { href: "/sms", label: "Farmer SMS" },
  { href: "/method", label: "Method" },
];

export function AppHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="no-print sticky top-0 z-20 bg-paper shadow-[inset_0_-1px_0_var(--rule)]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-16 py-8 sm:px-32 lg:h-[56px] lg:flex-row lg:items-center lg:gap-40 lg:py-0">
        <div className="flex items-center justify-between gap-16">
          <Link href="/" className="flex items-baseline gap-12 no-underline">
            <span className="font-serif text-[28px] leading-[32px] text-ink">KapniSetu</span>
            <span className="meta hidden text-ink-faint sm:inline">eYIC 2026–27 · Team spark #1461</span>
          </Link>
          <ThemeToggle theme={theme} onToggle={toggleTheme} className="lg:hidden" />
        </div>

        <nav aria-label="Primary navigation" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex items-center gap-24 py-8 lg:py-0">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/field/")
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className="fo-navlink whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <ThemeToggle theme={theme} onToggle={toggleTheme} className="hidden lg:ml-auto lg:inline-flex" />
      </div>
    </header>
  );
}

function ThemeToggle({
  theme,
  onToggle,
  className = "",
}: {
  theme: "light" | "dark";
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === "dark" ? "Switch to paper edition" : "Switch to night edition"}
      className={`fo-btn fo-btn--ghost fo-btn--sm ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="h-16 w-16" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon className="h-16 w-16" strokeWidth={1.5} aria-hidden="true" />
      )}
      <span>{theme === "dark" ? "Paper" : "Night"}</span>
    </button>
  );
}
