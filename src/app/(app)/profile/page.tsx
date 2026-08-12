import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/constants";
import { LogoutButton } from "@/components/logout-button";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const full = await prisma.user.findUnique({
    where: { id: user.id },
    include: { organization: true },
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold">Profil</h1>
      </header>

      <section className="rounded-2xl border border-tda-line/70 bg-white/80 p-4">
        <p className="font-display text-xl font-semibold">{full?.name}</p>
        <p className="mt-1 text-sm text-tda-ink/60">{full?.email}</p>
        <p className="mt-3 text-sm">
          <span className="text-tda-ink/50">Peran:</span>{" "}
          <span className="font-semibold">{full?.role}</span>
        </p>
        <p className="mt-1 text-sm">
          <span className="text-tda-ink/50">Organisasi:</span>{" "}
          <span className="font-semibold">{full?.organization?.name ?? "-"}</span>
        </p>
      </section>

      {isAdmin(user.role) ? (
        <Link
          href="/admin"
          className="block rounded-2xl bg-tda-ink px-4 py-3 text-center text-sm font-semibold text-white"
        >
          Buka Admin Dashboard
        </Link>
      ) : null}

      <LogoutButton />
    </div>
  );
}
