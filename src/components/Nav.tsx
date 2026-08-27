"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartIcon,
  DashboardIcon,
  ListIcon,
  MoneyIcon,
  PeopleIcon,
  ReceiptIcon,
  SettingsIcon,
  ShieldIcon,
  TruckIcon,
} from "@/components/icons";
import { stagger } from "@/lib/motion";

type NavItem = {
  href: string;
  label: string;
  short: string;
  Icon: (props: { className?: string }) => JSX.Element;
};

/** The full list, shown in the desktop sidebar. */
const ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", short: "Home", Icon: DashboardIcon },
  { href: "/jobs", label: "All jobs", short: "Jobs", Icon: ListIcon },
  { href: "/expenses", label: "Expenses", short: "Spend", Icon: ReceiptIcon },
  { href: "/owed", label: "Money owed", short: "Owed", Icon: MoneyIcon },
  { href: "/reports", label: "Reports", short: "Reports", Icon: ChartIcon },
  { href: "/taxes", label: "Taxes", short: "Taxes", Icon: TruckIcon },
  { href: "/customers", label: "Customers", short: "People", Icon: PeopleIcon },
  { href: "/settings", label: "Settings", short: "Setup", Icon: SettingsIcon },
];

/**
 * Only the administrator sees this, and only ever as a convenience — the
 * page behind it 404s and every action it offers is refused by the
 * database for anyone else. Hiding a link is not a permission.
 */
const ADMIN_ITEM: NavItem = {
  href: "/accounts",
  label: "Accounts",
  short: "Users",
  Icon: ShieldIcon,
};

function itemsFor(isAdmin: boolean): NavItem[] {
  return isAdmin ? [...ITEMS, ADMIN_ITEM] : ITEMS;
}

/**
 * What the phone tab bar shows. Five is the most that fits legibly across a
 * phone, so this is the five you reach for standing in someone's kitchen;
 * Reports, Taxes and Settings are a tap away from the dashboard and the
 * header instead of being crammed in here.
 */
const TAB_HREFS = ["/", "/jobs", "/expenses", "/owed", "/customers"];
const TABS: NavItem[] = TAB_HREFS.map(
  (href) => ITEMS.find((item) => item.href === href)!,
);

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar navigation, shown from `lg` up. */
export function SideNav({
  owedCount,
  isAdmin = false,
}: {
  owedCount: number;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {itemsFor(isAdmin).map(({ href, label, Icon }, index) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className="anim-slide-right stagger group relative flex items-center justify-between gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm font-medium"
            style={{
              ...stagger(index),
              color: active ? "rgb(var(--primary-fg))" : undefined,
              transition: "color var(--dur) var(--ease-out)",
            }}
            aria-current={active ? "page" : undefined}
          >
            {/* The filled pill sits behind the label and scales in, so
                switching tabs reads as movement rather than a hard swap. */}
            <span
              className="absolute inset-0 -z-10 rounded-lg"
              style={{
                backgroundColor: active
                  ? "rgb(var(--primary))"
                  : "rgb(var(--surface-2))",
                opacity: active ? 1 : 0,
                transform: active ? "scale(1)" : "scale(0.96)",
                transition:
                  "opacity var(--dur) var(--ease-out), transform var(--dur) var(--ease-spring)",
              }}
              aria-hidden
            />
            <span
              className="absolute inset-0 -z-10 rounded-lg opacity-0 transition-opacity group-hover:opacity-100"
              style={{
                backgroundColor: active ? "transparent" : "rgb(var(--surface-2))",
              }}
              aria-hidden
            />

            <span className="flex items-center gap-3">
              <Icon
                className={`h-[18px] w-[18px] transition-transform duration-200 ${
                  active ? "scale-110" : "group-hover:scale-110"
                }`}
              />
              {label}
            </span>

            {href === "/owed" && owedCount > 0 && (
              <span
                className={`nums rounded-full px-2 py-0.5 text-xs font-bold ${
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
      style={{ backdropFilter: "saturate(1.4)" }}
    >
      {TABS.map(({ href, short, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold active:scale-95"
            style={{
              color: active ? "rgb(var(--primary))" : "rgb(var(--text-muted))",
              transition:
                "color var(--dur) var(--ease-out), transform var(--dur-fast) var(--ease-spring)",
            }}
            aria-current={active ? "page" : undefined}
          >
            {/* Active tab gets a little bar above it that slides into place. */}
            <span
              className="absolute inset-x-5 top-0 h-[3px] rounded-b-full"
              style={{
                backgroundColor: "rgb(var(--primary))",
                transformOrigin: "center",
                transform: active ? "scaleX(1)" : "scaleX(0)",
                opacity: active ? 1 : 0,
                transition:
                  "transform var(--dur) var(--ease-spring), opacity var(--dur) var(--ease-out)",
              }}
              aria-hidden
            />
            <Icon className="h-5 w-5" />
            {short}
            {href === "/owed" && owedCount > 0 && (
              <span
                className="nums absolute right-[22%] top-1.5 min-w-[16px] rounded-full px-1 text-[10px] font-bold leading-4"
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
