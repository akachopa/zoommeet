import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, handleApiError } from "@/lib/api";
import { isAdmin } from "@/lib/constants";
import { serializeMeeting, meetingInclude } from "@/lib/services/meeting";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const view = searchParams.get("view") ?? "meetings"; // meetings | resources

    const fromDate = from ? new Date(from) : startOfMonth(new Date());
    const toDate = to ? new Date(to) : endOfMonth(new Date());

    const where: Record<string, unknown> = {
      deletedAt: null,
      startAt: { lte: toDate },
      endAt: { gte: fromDate },
      status: { notIn: ["CANCELLED", "REJECTED", "DRAFT"] },
    };

    if (!isAdmin(user.role)) {
      where.OR = [
        { createdById: user.id },
        { picUserId: user.id },
        { organizationId: user.organizationId },
      ];
    }

    const meetings = await prisma.meeting.findMany({
      where,
      include: meetingInclude,
      orderBy: { startAt: "asc" },
    });

    if (view === "resources") {
      const resources = await prisma.meetingResource.findMany({
        where: { status: "ACTIVE" },
        orderBy: { name: "asc" },
      });

      return jsonOk({
        view: "resources",
        from: fromDate,
        to: toDate,
        resources: resources.map((r) => ({
          id: r.id,
          name: r.name,
          meetings: meetings
            .filter((m) => m.resourceId === r.id)
            .map((m) => serializeMeeting(m)),
        })),
      });
    }

    return jsonOk({
      view: "meetings",
      from: fromDate,
      to: toDate,
      meetings: meetings.map((m) => serializeMeeting(m)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
}
