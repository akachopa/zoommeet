import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { formatMeetingWhen } from "@/lib/services/invitation";
import { CalendarDays, History, Plus } from "lucide-react";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [upcoming, monthCount, pendingCount] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        deletedAt: null,
        startAt: { gte: now },
        status: { in: ["SCHEDULED", "APPROVED", "PENDING"] },
        OR: [
          { createdById: user.id },
          { picUserId: user.id },
          { organizationId: user.organizationId },
        ],
      },
      include: { organization: true },
      orderBy: { startAt: "asc" },
      take: 5,
    }),
    prisma.meeting.count({
      where: {
        deletedAt: null,
        startAt: { gte: monthStart },
        status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
        OR: [
          { createdById: user.id },
          { picUserId: user.id },
          { organizationId: user.organizationId },
        ],
      },
    }),
    prisma.meeting.count({
      where: {
        deletedAt: null,
        status: "PENDING",
        OR: [
          { createdById: user.id },
          { picUserId: user.id },
          { organizationId: user.organizationId },
        ],
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <header className="animate-rise">
        <p className="text-sm text-tda-ink/60">Halo, {user.name.split(" ")[0]}</p>
        <h1 className="font-display mt-1 text-3xl font-semibold text-tda-ink">Meeting Center</h1>
      </header>

      <Link
        href="/meetings/new"
        className="animate-rise-delay flex items-center justify-between rounded-[24px] bg-tda-forest px-5 py-4 text-white shadow-[0_14px_30px_rgba(26,92,74,0.28)]"
      >
        <div>
          <p className="font-display text-lg font-semibold">+ Buat Meeting</p>
          <p className="text-sm text-white/75">Ajukan Zoom dalam hitungan detik</p>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
          <Plus className="h-5 w-5" />
        </span>
      </Link>

      <section className="grid grid-cols-3 gap-3 animate-rise-delay">
        <Stat label="Bulan ini" value={String(monthCount)} />
        <Stat label="Mendatang" value={String(upcoming.length)} />
        <Stat label="Pending" value={String(pendingCount)} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Upcoming</h2>
          <Link href="/history" className="text-sm font-medium text-tda-leaf">
            Lihat semua
          </Link>
        </div>

        <div className="space-y-3">
          {upcoming.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-tda-line bg-white/70 px-4 py-8 text-center text-sm text-tda-ink/55">
              Belum ada meeting mendatang.
            </p>
          ) : (
            upcoming.map((m) => {
              const when = formatMeetingWhen(m.startAt, m.endAt, m.timezone);
              return (
                <Link
                  key={m.id}
                  href={`/meetings/${m.id}`}
                  className="block rounded-2xl border border-tda-line/70 bg-white/80 px-4 py-3 transition hover:border-tda-leaf/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-tda-leaf">{when.time.split(" - ")[0]}</p>
                      <p className="mt-1 font-semibold text-tda-ink">{m.title}</p>
                      <p className="mt-1 text-xs text-tda-ink/55">
                        {when.date} · {m.organization?.name ?? "TDA"}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 pb-2">
        <QuickLink href="/calendar" icon={<CalendarDays className="h-4 w-4" />} label="Kalender" />
        <QuickLink href="/history" icon={<History className="h-4 w-4" />} label="Histori" />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-tda-line/70 bg-white/75 px-3 py-3">
      <p className="text-[11px] uppercase tracking-wide text-tda-ink/45">{label}</p>
      <p className="font-display mt-1 text-2xl font-semibold text-tda-ink">{value}</p>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-2xl border border-tda-line/70 bg-white/75 px-4 py-3 text-sm font-semibold text-tda-ink"
    >
      <span className="text-tda-leaf">{icon}</span>
      {label}
    </Link>
  );
}
