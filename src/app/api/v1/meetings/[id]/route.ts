import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { meetingInclude, serializeMeeting } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    await requireUser();
    const { id } = await params;
    const meeting = await prisma.meeting.findFirst({
      where: { id, deletedAt: null },
      include: meetingInclude,
    });
    if (!meeting) return jsonError("Meeting tidak ditemukan", 404, "NOT_FOUND");
    return jsonOk(serializeMeeting(meeting, { includePasscode: true }));
  } catch (error) {
    return handleApiError(error);
  }
}
