import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/constants";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdmin(user.role)) redirect("/");

  const links = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/meetings", label: "Meetings" },
    { href: "/admin/resources", label: "Resources" },
    { href: "/admin/logs", label: "Audit Logs" },
  ];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-tda-line/80 bg-tda-ink text-white lg:block">
        <div className="px-5 py-6">
          <p className="text-xs tracking-[0.16em] text-tda-mint">TDA 9.0</p>
          <h1 className="font-display mt-2 text-xl font-semibold">Meeting Admin</h1>
        </div>
        <nav className="space-y-1 px-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block rounded-xl px-3 py-2.5 text-sm text-white/80 hover:bg-white/10 hover:text-white"
            >
              {l.label}
            </Link>
          ))}
          <Link href="/" className="mt-6 block rounded-xl px-3 py-2.5 text-sm text-tda-mint">
            ← App User
          </Link>
        </nav>
      </aside>

      <div>
        <div className="flex gap-2 overflow-x-auto border-b border-tda-line bg-white/80 px-4 py-3 lg:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="whitespace-nowrap rounded-full bg-tda-sky px-3 py-1.5 text-xs font-semibold text-tda-forest"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <main className="mx-auto max-w-6xl px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
