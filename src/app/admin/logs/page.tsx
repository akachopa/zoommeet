import { prisma } from "@/lib/db";

export default async function AdminLogsPage() {
  const [audit, integration] = await Promise.all([
    prisma.auditLog.findMany({
      include: { actor: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.integrationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-semibold">Logs</h1>
      </header>

      <section className="rounded-2xl border border-tda-line bg-white/85 p-5">
        <h2 className="font-display text-lg font-semibold">Audit Log</h2>
        <ul className="mt-4 space-y-3">
          {audit.map((log) => (
            <li key={log.id} className="border-b border-tda-line/50 pb-3 text-sm">
              <p className="font-semibold">
                {log.action} · {log.entity}
              </p>
              <p className="text-xs text-tda-ink/55">
                {log.actor?.name ?? "system"} · {log.createdAt.toLocaleString("id-ID")}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-tda-line bg-white/85 p-5">
        <h2 className="font-display text-lg font-semibold">Zoom Integration Log</h2>
        <ul className="mt-4 space-y-3">
          {integration.map((log) => (
            <li key={log.id} className="border-b border-tda-line/50 pb-3 text-sm">
              <p className="font-semibold">
                {log.method} {log.endpoint}
              </p>
              <p className="text-xs text-tda-ink/55">
                {log.status} · {log.responseCode ?? "-"} · {log.durationMs ?? "-"}ms ·{" "}
                {log.createdAt.toLocaleString("id-ID")}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
