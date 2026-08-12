import { prisma } from "@/lib/db";
import { ResourceForm } from "@/components/resource-form";

export default async function AdminResourcesPage() {
  const resources = await prisma.meetingResource.findMany({
    orderBy: [{ priority: "desc" }, { name: "asc" }],
  });

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const allocations = await prisma.meetingResourceAllocation.groupBy({
    by: ["resourceId"],
    where: { status: "ACTIVE", startAt: { gte: monthStart } },
    _count: true,
  });

  const usageMap = Object.fromEntries(allocations.map((a) => [a.resourceId, a._count]));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-semibold">Zoom Resources</h1>
        <p className="text-sm text-tda-ink/60">
          Credential API tidak disimpan di sini — gunakan environment secret.
        </p>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        {resources.map((r) => (
          <div key={r.id} className="rounded-2xl border border-tda-line bg-white/85 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-semibold">{r.name}</p>
                <p className="text-sm text-tda-ink/55">{r.zoomEmail}</p>
              </div>
              <span className="text-xs font-semibold text-tda-leaf">{r.status}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-tda-ink/70">
              <div>
                <p className="text-tda-ink/45">Capacity</p>
                <p className="font-semibold">{r.capacity}</p>
              </div>
              <div>
                <p className="text-tda-ink/45">License</p>
                <p className="font-semibold">{r.licenseType}</p>
              </div>
              <div>
                <p className="text-tda-ink/45">Usage bln ini</p>
                <p className="font-semibold">{usageMap[r.id] ?? 0}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ResourceForm />
    </div>
  );
}
