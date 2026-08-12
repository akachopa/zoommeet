import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { buildInvitation, buildWhatsAppShareUrl } from "@/lib/services/invitation";
import { getPasscode } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    await requireUser();
    const { id } = await params;
    const meeting = await prisma.meeting.findFirst({
      where: { id, deletedAt: null },
      include: { organization: true, pic: true },
    });
    if (!meeting) return jsonError("Meeting tidak ditemukan", 404, "NOT_FOUND");

    const template = await prisma.invitationTemplate.findFirst({ where: { isDefault: true } });
    const invitation = buildInvitation(
      {
        title: meeting.title,
        startAt: meeting.startAt,
        endAt: meeting.endAt,
        timezone: meeting.timezone,
        zoomJoinUrl: meeting.zoomJoinUrl,
        zoomMeetingId: meeting.zoomMeetingId,
        passcode: getPasscode(meeting),
        organizationName: meeting.organization?.name,
        picName: meeting.pic?.name,
      },
      template?.template
    );

    return jsonOk({
      invitation,
      whatsappUrl: buildWhatsAppShareUrl(invitation),
      joinUrl: meeting.zoomJoinUrl,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
