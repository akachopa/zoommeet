import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, handleApiError, jsonError } from "@/lib/api";
import { createMeetingSchema } from "@/lib/validators";
import { createMeeting, meetingInclude, serializeMeeting } from "@/lib/services/meeting";
import { isAdmin } from "@/lib/constants";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q");
    const scope = searchParams.get("scope"); // mine | all | upcoming | pending

    const where: Record<string, unknown> = {
      deletedAt: null,
    };

    if (!isAdmin(user.role)) {
      where.OR = [
        { createdById: user.id },
        { picUserId: user.id },
        { organizationId: user.organizationId },
      ];
    }

    if (status) where.status = status;
    if (scope === "upcoming") {
      where.startAt = { gte: new Date() };
      where.status = { in: ["SCHEDULED", "APPROVED", "PENDING"] };
    }
    if (scope === "pending") where.status = "PENDING";
    if (scope === "mine") {
      where.OR = [{ createdById: user.id }, { picUserId: user.id }];
    }
    if (q) {
      where.AND = [
        {
          OR: [
            { title: { contains: q } },
            { zoomMeetingId: { contains: q } },
          ],
        },
      ];
    }

    const meetings = await prisma.meeting.findMany({
      where,
      include: meetingInclude,
      orderBy: { startAt: "asc" },
      take: 100,
    });

    return jsonOk(meetings.map((m) => serializeMeeting(m, { includePasscode: true })));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = createMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Input tidak valid", 422);
    }

    const result = await createMeeting(user, parsed.data);
    return jsonOk(
      {
        ...serializeMeeting(result.meeting, { includePasscode: true }),
        duplicate: result.duplicate,
      },
      { status: result.duplicate ? 200 : 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
