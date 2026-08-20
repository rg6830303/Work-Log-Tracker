"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartIcon,
  DashboardIcon,
  ListIcon,
  MoneyIcon,
  PeopleIcon,
} from "@/components/icons";

type NavItem = {
  href: string;
  label: string;
  short: string;
  Icon: (props: { className?: string }) => JSX.Element;
};

const ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", short: "Home", Icon: DashboardIcon },
  { href: "/jobs", label: "All jobs", short: "Jobs", Icon: ListIcon },
  { href: "/owed", label: "Money owed", short: "Owed", Icon: MoneyIcon },
  { href: "/reports", label: "Reports", short: "Reports", Icon: ChartIcon },
  { href: "/customers", label: "Customers", short: "People", Icon: PeopleIcon },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar navigation, shown from `lg` up. */
export function SideNav({ owedCount }: { owedCount: number }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {ITEMS.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-[rgb(var(--surface-2))]"
            style={
              active
                ? {
                    backgroundColor: "rgb(var(--primary))",
                    color: "rgb(var(--primary-fg))",
                  }
                : undefined
            }
            aria-current={active ? "page" : undefined}
          >
            <span className="flex items-center gap-3">
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </span>
            {href === "/owed" && owedCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  active ? "bg-black/15" : "chip-unpaid"
                }`}
              >
                {owedCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Bottom tab bar for phones. */
export function TabBar({ owedCount }: { owedCount: number }) {
  const pathname = usePathname();

  return (
    <nav
      className="surface safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t lg:hidden"
      aria-label="Primary"
    >
      {ITEMS.map(({ href, short, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold"
            style={{ color: active ? "rgb(var(--primary))" : "rgb(var(--text-muted))" }}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-5 w-5" />
            {short}
            {href === "/owed" && owedCount > 0 && (
              <span
                className="absolute right-[22%] top-1.5 min-w-[16px] rounded-full px-1 text-[10px] font-bold leading-4"
                style={{
                  backgroundColor: "rgb(var(--danger))",
                  color: "rgb(var(--surface))",
                }}
              >
                {owedCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
