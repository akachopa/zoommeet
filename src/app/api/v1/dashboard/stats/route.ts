import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, handleApiError } from "@/lib/api";
import { isAdmin } from "@/lib/constants";

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const baseWhere = isAdmin(user.role)
      ? { deletedAt: null }
      : {
          deletedAt: null,
          OR: [
            { createdById: user.id },
            { picUserId: user.id },
            { organizationId: user.organizationId },
          ],
        };

    const [monthMeetings, upcoming, pending, today, resources] = await Promise.all([
      prisma.meeting.findMany({
        where: {
          ...baseWhere,
          startAt: { gte: monthStart, lt: monthEnd },
          status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
        },
        select: { durationMinutes: true, status: true },
      }),
      prisma.meeting.count({
        where: {
          ...baseWhere,
          startAt: { gte: now },
          status: { in: ["SCHEDULED", "APPROVED", "PENDING"] },
        },
      }),
      prisma.meeting.count({
        where: { ...baseWhere, status: "PENDING" },
      }),
      prisma.meeting.count({
        where: {
          ...baseWhere,
          startAt: { gte: dayStart, lt: dayEnd },
          status: { notIn: ["CANCELLED", "REJECTED"] },
        },
      }),
      prisma.meetingResource.findMany({ where: { status: "ACTIVE" } }),
    ]);

    const totalHours = monthMeetings.reduce((sum, m) => sum + m.durationMinutes, 0) / 60;
    const activeMeetings = monthMeetings.filter((m) => m.status === "STARTED").length;

    // Simple utilization: occupied minutes / (resources * business minutes in month so far)
    const occupied = await prisma.meetingResourceAllocation.aggregate({
      where: {
        status: "ACTIVE",
        startAt: { gte: monthStart, lt: monthEnd },
      },
      _count: true,
    });

    return jsonOk({
      meetingsThisMonth: monthMeetings.length,
      meetingsToday: today,
      upcoming,
      pending,
      totalHours: Math.round(totalHours * 10) / 10,
      activeMeetings,
      activeResources: resources.length,
      allocationsThisMonth: occupied._count,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
