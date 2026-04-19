"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { BrandMark } from "./BrandMark";

const TABS = [
  { key: "overview", label: "Overview", href: "/dashboard" },
  { key: "admin", label: "Simulator", href: "/admin" },
  { key: "settings", label: "Settings", href: "/settings" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface Props {
  active?: TabKey;
  caseCount?: number;
  inboxCount?: number;
}

export function TopNav({ active = "overview", caseCount }: Props) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [hover, setHover] = useState<TabKey | null>(null);
  const [menu, setMenu] = useState(false);

  const initial = (user?.displayName?.trim()?.[0] ?? user?.email?.[0] ?? "U").toUpperCase();

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/85 backdrop-blur">
      <div className="mx-auto max-w-7xl px-6 py-3 flex items-center gap-6">
        <Link href="/dashboard">
          <BrandMark size="md" />
        </Link>

        <nav className="hidden md:flex items-center gap-1 ml-4">
          {TABS.map((t) => {
            const isActive = active === t.key;
            const isHover = hover === t.key;
            const count = t.key === "overview" ? caseCount : undefined;
            return (
              <Link
                key={t.key}
                href={t.href}
                onMouseEnter={() => setHover(t.key)}
                onMouseLeave={() => setHover(null)}
                className={[
                  "relative px-3 py-1.5 text-sm font-medium rounded-lg transition-colors",
                  isActive ? "text-ink-900" : "text-ink-500 hover:text-ink-800",
                ].join(" ")}
              >
                {isActive && (
                  <span className="absolute inset-0 -z-10 rounded-lg bg-ink-100" />
                )}
                {isHover && !isActive && (
                  <span className="absolute inset-0 -z-10 rounded-lg bg-ink-50" />
                )}
                <span className="flex items-center gap-1.5">
                  {t.label}
                  {count != null && count > 0 && (
                    <span className="chip bg-ink-900 text-white text-[10px] px-1.5 py-0">
                      {count}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <span className="chip bg-moss-50 text-moss-700 border border-moss-100">
            <span className="h-1.5 w-1.5 rounded-full bg-moss-500 animate-breath" />
            Agents online
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              className="flex items-center gap-2 pl-3 border-l border-ink-100 hover:bg-ink-50 rounded-r-lg pr-2 py-1 transition"
            >
              <div className="h-7 w-7 rounded-full bg-brand-gradient text-white grid place-items-center text-[11px] font-semibold">
                {initial}
              </div>
              <div className="text-[11px] leading-tight text-left">
                <div className="font-semibold text-ink-800">
                  {user?.displayName ?? "Account"}
                </div>
                <div className="text-ink-500 truncate max-w-[160px]">
                  {user?.email ?? "—"}
                </div>
              </div>
            </button>
            {menu && (
              <div
                className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-ink-100 bg-white shadow-pop py-1 z-40"
                onMouseLeave={() => setMenu(false)}
              >
                <Link
                  href="/settings"
                  className="block px-3 py-2 text-sm text-ink-700 hover:bg-ink-50"
                  onClick={() => setMenu(false)}
                >
                  Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
