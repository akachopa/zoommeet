import Link from "next/link";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { formatMeetingWhen } from "@/lib/services/invitation";

export default async function AdminMeetingsPage() {
  const meetings = await prisma.meeting.findMany({
    where: { deletedAt: null },
    include: { organization: true, resource: true, pic: true },
    orderBy: { startAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold">Semua Meeting</h1>
        <p className="text-sm text-tda-ink/60">Termasuk pending, scheduled, dan cancelled</p>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-tda-line bg-white/85">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-tda-line bg-tda-sky/40 text-xs uppercase tracking-wide text-tda-ink/55">
            <tr>
              <th className="px-4 py-3">Meeting</th>
              <th className="px-4 py-3">Jadwal</th>
              <th className="px-4 py-3">Org</th>
              <th className="px-4 py-3">Resource</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {meetings.map((m) => {
              const when = formatMeetingWhen(m.startAt, m.endAt, m.timezone);
              return (
                <tr key={m.id} className="border-b border-tda-line/60">
                  <td className="px-4 py-3">
                    <Link href={`/meetings/${m.id}`} className="font-semibold text-tda-forest">
                      {m.title}
                    </Link>
                    <p className="text-xs text-tda-ink/50">{m.pic?.name}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{when.date}</p>
                    <p className="text-xs text-tda-ink/50">{when.time}</p>
                  </td>
                  <td className="px-4 py-3">{m.organization?.name ?? "-"}</td>
                  <td className="px-4 py-3">{m.resource?.name ?? "-"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
