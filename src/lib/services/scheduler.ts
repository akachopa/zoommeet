import { prisma } from "@/lib/db";
import { RESOURCE_STATUS } from "@/lib/constants";

export type ScheduleWindow = {
  startAt: Date;
  endAt: Date;
  participantCapacity: number;
  meetingType?: string;
  organizationId?: string | null;
  requiredFeatures?: string[];
  excludeMeetingId?: string;
};

export type ScoredResource = {
  id: string;
  name: string;
  zoomUserId: string;
  zoomEmail: string;
  capacity: number;
  score: number;
  available: boolean;
};

function getBufferMinutes(): number {
  return Number(process.env.MEETING_BUFFER_MINUTES ?? 15);
}

export function withBuffer(startAt: Date, endAt: Date, bufferMinutes = getBufferMinutes()) {
  const bufferMs = bufferMinutes * 60 * 1000;
  return {
    bufferStartAt: new Date(startAt.getTime() - bufferMs),
    bufferEndAt: new Date(endAt.getTime() + bufferMs),
  };
}

/**
 * Conflict rule: existing.start < new.end AND existing.end > new.start
 * Applied on buffered windows.
 */
export async function checkConflict(
  resourceId: string,
  startAt: Date,
  endAt: Date,
  excludeMeetingId?: string
): Promise<boolean> {
  const { bufferStartAt, bufferEndAt } = withBuffer(startAt, endAt);

  const conflicts = await prisma.meetingResourceAllocation.findMany({
    where: {
      resourceId,
      status: "ACTIVE",
      bufferStartAt: { lt: bufferEndAt },
      bufferEndAt: { gt: bufferStartAt },
      ...(excludeMeetingId ? { meetingId: { not: excludeMeetingId } } : {}),
    },
    take: 1,
  });

  return conflicts.length > 0;
}

export async function findAvailableResources(
  input: ScheduleWindow
): Promise<ScoredResource[]> {
  const resources = await prisma.meetingResource.findMany({
    where: { status: RESOURCE_STATUS.ACTIVE },
    orderBy: { priority: "desc" },
  });

  const scored: ScoredResource[] = [];

  for (const resource of resources) {
    const conflict = await checkConflict(
      resource.id,
      input.startAt,
      input.endAt,
      input.excludeMeetingId
    );

    if (conflict) {
      scored.push({
        id: resource.id,
        name: resource.name,
        zoomUserId: resource.zoomUserId,
        zoomEmail: resource.zoomEmail,
        capacity: resource.capacity,
        score: -1,
        available: false,
      });
      continue;
    }

    const score = await calculateResourceScore(resource.id, resource, input);
    scored.push({
      id: resource.id,
      name: resource.name,
      zoomUserId: resource.zoomUserId,
      zoomEmail: resource.zoomEmail,
      capacity: resource.capacity,
      score,
      available: true,
    });
  }

  return scored.sort((a, b) => b.score - a.score);
}

async function calculateResourceScore(
  resourceId: string,
  resource: {
    capacity: number;
    priority: number;
    features: string;
  },
  input: ScheduleWindow
): Promise<number> {
  let score = 0;

  // capacity_match = +30
  if (resource.capacity >= input.participantCapacity) {
    score += 30;
    // prefer closer capacity fit
    const overflow = resource.capacity - input.participantCapacity;
    if (overflow <= 50) score += 5;
  } else {
    score -= 50;
  }

  // lowest_daily_usage = +20
  const dayStart = new Date(input.startAt);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const dailyCount = await prisma.meetingResourceAllocation.count({
    where: {
      resourceId,
      status: "ACTIVE",
      startAt: { gte: dayStart, lt: dayEnd },
    },
  });
  score += Math.max(0, 20 - dailyCount * 4);

  // lowest_monthly_usage = +20
  const monthStart = new Date(input.startAt.getFullYear(), input.startAt.getMonth(), 1);
  const monthEnd = new Date(input.startAt.getFullYear(), input.startAt.getMonth() + 1, 1);
  const monthlyCount = await prisma.meetingResourceAllocation.count({
    where: {
      resourceId,
      status: "ACTIVE",
      startAt: { gte: monthStart, lt: monthEnd },
    },
  });
  score += Math.max(0, 20 - monthlyCount);

  // organization_priority from resource.priority (+ up to 20)
  score += Math.min(20, Math.round(resource.priority / 5));

  // feature_match = +10
  if (input.requiredFeatures?.length) {
    try {
      const features = JSON.parse(resource.features) as string[];
      const matched = input.requiredFeatures.every((f) => features.includes(f));
      if (matched) score += 10;
    } catch {
      // ignore
    }
  } else {
    score += 5;
  }

  return score;
}

export async function selectResource(input: ScheduleWindow): Promise<ScoredResource | null> {
  const available = await findAvailableResources(input);
  const best = available.find((r) => r.available && r.score >= 0);
  return best ?? null;
}

export async function allocateResource(params: {
  meetingId: string;
  resourceId: string;
  startAt: Date;
  endAt: Date;
}) {
  const { bufferStartAt, bufferEndAt } = withBuffer(params.startAt, params.endAt);

  // Re-check conflict inside allocation
  const conflict = await checkConflict(params.resourceId, params.startAt, params.endAt);
  if (conflict) {
    throw new Error("RESOURCE_CONFLICT");
  }

  return prisma.meetingResourceAllocation.create({
    data: {
      meetingId: params.meetingId,
      resourceId: params.resourceId,
      startAt: params.startAt,
      endAt: params.endAt,
      bufferStartAt,
      bufferEndAt,
      status: "ACTIVE",
    },
  });
}

export async function releaseResource(meetingId: string) {
  return prisma.meetingResourceAllocation.updateMany({
    where: { meetingId, status: "ACTIVE" },
    data: { status: "RELEASED" },
  });
}

export async function checkAvailability(input: ScheduleWindow) {
  const resources = await findAvailableResources(input);
  const available = resources.filter((r) => r.available);
  return {
    available: available.length > 0,
    resources: resources.map((r) => ({
      id: r.id,
      name: r.name,
      available: r.available,
      score: r.score,
      capacity: r.capacity,
    })),
  };
}
