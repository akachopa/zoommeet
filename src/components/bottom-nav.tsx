"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Clock3, Home, Plus, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Kalender", icon: CalendarDays },
  { href: "/meetings/new", label: "Meeting", icon: Plus, primary: true },
  { href: "/history", label: "Histori", icon: Clock3 },
  { href: "/profile", label: "Profil", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-tda-line/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-2 pb-[env(safe-area-inset-bottom)]">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          if (item.primary) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative -top-4 flex flex-col items-center"
              >
                <span className="animate-cta flex h-14 w-14 items-center justify-center rounded-full bg-tda-forest text-white shadow-[0_10px_24px_rgba(26,92,74,0.35)]">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="mt-1 text-[11px] font-semibold text-tda-forest">{item.label}</span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-w-[4.2rem] flex-col items-center gap-1 px-2 py-3 text-[11px] font-medium",
                active ? "text-tda-forest" : "text-tda-ink/45"
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
