import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { formatMeetingWhen } from "@/lib/services/invitation";
import { isAdmin } from "@/lib/constants";

export default async function CalendarPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const where: Record<string, unknown> = {
    deletedAt: null,
    startAt: { lte: to },
    endAt: { gte: from },
    status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
  };

  if (!isAdmin(user.role)) {
    where.OR = [
      { createdById: user.id },
      { picUserId: user.id },
      { organizationId: user.organizationId },
    ];
  }

  const [meetings, resources] = await Promise.all([
    prisma.meeting.findMany({
      where,
      include: { organization: true, resource: true },
      orderBy: { startAt: "asc" },
    }),
    prisma.meetingResource.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold">Kalender</h1>
        <p className="mt-1 text-sm text-tda-ink/60">
          {from.toLocaleString("id-ID", { month: "long", year: "numeric" })}
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold">Jadwal Meeting</h2>
        {meetings.length === 0 ? (
          <Empty text="Belum ada meeting bulan ini." />
        ) : (
          meetings.map((m) => {
            const when = formatMeetingWhen(m.startAt, m.endAt, m.timezone);
            return (
              <Link
                key={m.id}
                href={`/meetings/${m.id}`}
                className="block rounded-2xl border border-tda-line/70 bg-white/80 px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-tda-leaf">{when.date}</p>
                    <p className="mt-1 font-semibold">{m.title}</p>
                    <p className="mt-1 text-xs text-tda-ink/55">
                      {when.time}
                      {m.resource ? ` · ${m.resource.name}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
              </Link>
            );
          })
        )}
      </section>

      {isAdmin(user.role) ? (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold">Resource View</h2>
          {resources.map((r) => {
            const booked = meetings.filter((m) => m.resourceId === r.id);
            return (
              <div key={r.id} className="rounded-2xl border border-tda-line/70 bg-white/80 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{r.name}</p>
                  <span className="text-xs text-tda-ink/50">{booked.length} meeting</span>
                </div>
                <div className="mt-3 space-y-1">
                  {booked.length === 0 ? (
                    <p className="text-xs text-tda-leaf">FREE sepanjang bulan (slot aktif)</p>
                  ) : (
                    booked.map((m) => {
                      const when = formatMeetingWhen(m.startAt, m.endAt, m.timezone);
                      return (
                        <p key={m.id} className="text-xs text-tda-ink/70">
                          BUSY · {when.date} {when.time.split(" - ")[0]} — {m.title}
                        </p>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ) : null}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-tda-line bg-white/70 px-4 py-8 text-center text-sm text-tda-ink/55">
      {text}
    </p>
  );
}
