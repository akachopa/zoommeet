import { prisma } from "@/lib/db";
import Link from "next/link";

export default async function AdminDashboardPage() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayEnd = new Date(dayStart.getTime() + 86400000);

  const [
    today,
    month,
    pending,
    cancelled,
    hoursRows,
    resources,
    byType,
  ] = await Promise.all([
    prisma.meeting.count({
      where: {
        deletedAt: null,
        startAt: { gte: dayStart, lt: dayEnd },
        status: { notIn: ["CANCELLED", "REJECTED"] },
      },
    }),
    prisma.meeting.count({
      where: {
        deletedAt: null,
        startAt: { gte: monthStart },
        status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
      },
    }),
    prisma.meeting.count({ where: { status: "PENDING", deletedAt: null } }),
    prisma.meeting.count({
      where: { status: "CANCELLED", startAt: { gte: monthStart } },
    }),
    prisma.meeting.findMany({
      where: {
        deletedAt: null,
        startAt: { gte: monthStart },
        status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
      },
      select: { durationMinutes: true },
    }),
    prisma.meetingResource.findMany({ where: { status: "ACTIVE" } }),
    prisma.meeting.groupBy({
      by: ["meetingType"],
      where: { deletedAt: null, startAt: { gte: monthStart } },
      _count: true,
    }),
  ]);

  const totalHours = Math.round(
    (hoursRows.reduce((s, m) => s + m.durationMinutes, 0) / 60) * 10
  ) / 10;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-tda-ink/60">Ringkasan aktivitas Meeting Center nasional</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Meetings Today" value={String(today)} />
        <Card title="This Month" value={String(month)} />
        <Card title="Total Hours" value={`${totalHours}j`} />
        <Card title="Pending Requests" value={String(pending)} />
        <Card title="Cancelled (Month)" value={String(cancelled)} />
        <Card title="Active Zoom" value={String(resources.length)} />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-tda-line bg-white/80 p-5">
          <h2 className="font-display text-lg font-semibold">Meeting by Type</h2>
          <ul className="mt-4 space-y-2">
            {byType.map((row) => (
              <li key={row.meetingType} className="flex justify-between text-sm">
                <span>{row.meetingType}</span>
                <span className="font-semibold">{row._count}</span>
              </li>
            ))}
            {byType.length === 0 ? (
              <li className="text-sm text-tda-ink/50">Belum ada data bulan ini</li>
            ) : null}
          </ul>
        </div>

        <div className="rounded-2xl border border-tda-line bg-white/80 p-5">
          <h2 className="font-display text-lg font-semibold">Zoom Resources</h2>
          <ul className="mt-4 space-y-2">
            {resources.map((r) => (
              <li key={r.id} className="flex justify-between text-sm">
                <span>{r.name}</span>
                <span className="font-semibold text-tda-leaf">{r.status}</span>
              </li>
            ))}
          </ul>
          <Link href="/admin/resources" className="mt-4 inline-block text-sm font-semibold text-tda-forest">
            Kelola resources →
          </Link>
        </div>
      </section>
    </div>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-tda-line bg-white/85 p-4">
      <p className="text-xs uppercase tracking-wide text-tda-ink/45">{title}</p>
      <p className="font-display mt-2 text-3xl font-semibold text-tda-ink">{value}</p>
    </div>
  );
}
