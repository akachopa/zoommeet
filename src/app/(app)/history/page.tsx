import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { formatMeetingWhen } from "@/lib/services/invitation";
import { isAdmin } from "@/lib/constants";

export default async function HistoryPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const where: Record<string, unknown> = { deletedAt: null };
  if (!isAdmin(user.role)) {
    where.OR = [
      { createdById: user.id },
      { picUserId: user.id },
      { organizationId: user.organizationId },
    ];
  }

  const meetings = await prisma.meeting.findMany({
    where,
    include: { organization: true },
    orderBy: { startAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold">Histori</h1>
        <p className="mt-1 text-sm text-tda-ink/60">Meeting yang pernah diajukan</p>
      </header>

      <div className="space-y-3">
        {meetings.map((m) => {
          const when = formatMeetingWhen(m.startAt, m.endAt, m.timezone);
          return (
            <Link
              key={m.id}
              href={`/meetings/${m.id}`}
              className="block rounded-2xl border border-tda-line/70 bg-white/80 px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{m.title}</p>
                  <p className="mt-1 text-xs text-tda-ink/55">
                    {when.date} · {when.time}
                  </p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
