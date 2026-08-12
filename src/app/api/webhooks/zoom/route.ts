import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { jsonOk, jsonError } from "@/lib/api";
import { zoomService } from "@/lib/services/zoom";
import { MEETING_STATUS } from "@/lib/constants";
import { writeAuditLog } from "@/lib/services/audit";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-zm-signature") ?? "";
  const timestamp = req.headers.get("x-zm-request-timestamp") ?? "";

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON", 400);
  }

  // Zoom URL validation challenge
  if (payload.event === "endpoint.url_validation") {
    const plainToken = (payload.payload as { plainToken?: string })?.plainToken ?? "";
    const crypto = await import("crypto");
    const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN ?? "";
    const encryptedToken = crypto
      .createHmac("sha256", secret)
      .update(plainToken)
      .digest("hex");
    return Response.json({ plainToken, encryptedToken });
  }

  if (signature && !zoomService.verifyWebhook(rawBody, signature, timestamp)) {
    return jsonError("Invalid signature", 401);
  }

  const eventType = String(payload.event ?? "unknown");
  const eventPayload = (payload.payload ?? {}) as Record<string, unknown>;
  const object = (eventPayload.object ?? {}) as Record<string, unknown>;
  const eventId =
    (payload.event_ts ? `${eventType}:${payload.event_ts}:${object.id ?? ""}` : null) ??
    `${eventType}:${object.uuid ?? object.id ?? Date.now()}`;

  const existing = await prisma.zoomWebhookEvent.findUnique({ where: { eventId } });
  if (existing) {
    await prisma.zoomWebhookEvent.create({
      data: {
        eventType,
        payload: rawBody,
        status: "DUPLICATE",
        processedAt: new Date(),
      },
    });
    return jsonOk({ duplicate: true });
  }

  const event = await prisma.zoomWebhookEvent.create({
    data: {
      eventId,
      eventType,
      payload: rawBody,
      status: "PENDING",
    },
  });

  try {
    await processZoomEvent(eventType, object);
    await prisma.zoomWebhookEvent.update({
      where: { id: event.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });
  } catch (error) {
    await prisma.zoomWebhookEvent.update({
      where: { id: event.id },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "unknown",
        processedAt: new Date(),
      },
    });
  }

  return jsonOk({ received: true });
}

async function processZoomEvent(eventType: string, object: Record<string, unknown>) {
  const zoomMeetingId = object.id != null ? String(object.id) : null;
  if (!zoomMeetingId) return;

  const meeting = await prisma.meeting.findFirst({
    where: { zoomMeetingId },
  });
  if (!meeting) return;

  if (eventType === "meeting.started") {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: MEETING_STATUS.STARTED, startedAt: new Date() },
    });
    await writeAuditLog({
      action: "meeting.started",
      entity: "meeting",
      entityId: meeting.id,
    });
  }

  if (eventType === "meeting.ended") {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: MEETING_STATUS.ENDED, endedAt: new Date() },
    });
    await writeAuditLog({
      action: "meeting.ended",
      entity: "meeting",
      entityId: meeting.id,
    });
  }

  if (eventType === "recording.completed") {
    const recordingFiles = (object.recording_files as Array<Record<string, unknown>>) ?? [];
    for (const file of recordingFiles) {
      await prisma.meetingRecording.create({
        data: {
          meetingId: meeting.id,
          recordingId: file.id ? String(file.id) : null,
          recordingType: file.recording_type ? String(file.recording_type) : null,
          fileSize: typeof file.file_size === "number" ? file.file_size : null,
          playUrl: file.play_url ? String(file.play_url) : null,
          downloadUrl: file.download_url ? String(file.download_url) : null,
        },
      });
    }
  }
}
