import { prisma } from "@/lib/db";
import { MEETING_STATUS } from "@/lib/constants";
import { evaluateApproval, nextStatusAfterApproval } from "@/lib/services/approval";
import {
  allocateResource,
  releaseResource,
  selectResource,
  checkAvailability,
} from "@/lib/services/scheduler";
import { zoomService } from "@/lib/services/zoom";
import { encryptSecret, decryptSecret, generatePasscode } from "@/lib/crypto";
import { writeAuditLog } from "@/lib/services/audit";
import { cancelReminders, notifyMeetingEvent, scheduleReminders } from "@/lib/services/notification";
import { slugify } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";
import { fromZonedTime } from "date-fns-tz";

export type CreateMeetingInput = {
  title: string;
  organizationId?: string | null;
  organizationType?: string | null;
  picUserId?: string | null;
  meetingDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  estimatedParticipants?: number;
  agenda?: string;
  meetingType?: string;
  waitingRoom?: boolean;
  recordingEnabled?: boolean;
  notes?: string;
  recurrenceRule?: string | null;
  timezone?: string;
  idempotencyKey?: string;
};

function parseLocalDateTime(date: string, time: string, timezone: string): Date {
  // Interpret as local Asia/Jakarta (or given tz) then convert to UTC Date
  const isoLocal = `${date}T${time}:00`;
  return fromZonedTime(isoLocal, timezone);
}

export async function createMeeting(user: SessionUser, input: CreateMeetingInput) {
  if (input.idempotencyKey) {
    const existing = await prisma.meeting.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: meetingInclude,
    });
    if (existing) return { meeting: existing, duplicate: true as const };
  }

  const timezone = input.timezone ?? process.env.DEFAULT_TIMEZONE ?? "Asia/Jakarta";
  const startAt = parseLocalDateTime(input.meetingDate, input.startTime, timezone);
  const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

  if (endAt <= startAt) {
    throw new Error("INVALID_DURATION");
  }

  const approval = await evaluateApproval({
    durationMinutes: input.durationMinutes,
    estimatedParticipants: input.estimatedParticipants ?? 10,
    meetingType: input.meetingType ?? "Rapat",
    recurrenceRule: input.recurrenceRule,
  });

  const availability = await checkAvailability({
    startAt,
    endAt,
    participantCapacity: input.estimatedParticipants ?? 10,
    organizationId: input.organizationId ?? user.organizationId,
  });

  if (!availability.available) {
    throw new Error("NO_RESOURCE_AVAILABLE");
  }

  const selected = await selectResource({
    startAt,
    endAt,
    participantCapacity: input.estimatedParticipants ?? 10,
    organizationId: input.organizationId ?? user.organizationId,
    meetingType: input.meetingType,
  });

  if (!selected) {
    throw new Error("NO_RESOURCE_AVAILABLE");
  }

  const status = nextStatusAfterApproval(approval.requiresApproval);

  const meeting = await prisma.meeting.create({
    data: {
      title: input.title,
      slug: slugify(input.title),
      agenda: input.agenda,
      organizationId: input.organizationId ?? user.organizationId,
      organizationType: input.organizationType,
      picUserId: input.picUserId ?? user.id,
      meetingType: input.meetingType ?? "Rapat",
      startAt,
      endAt,
      durationMinutes: input.durationMinutes,
      timezone,
      estimatedParticipants: input.estimatedParticipants ?? 10,
      resourceId: selected.id,
      status,
      waitingRoom: input.waitingRoom ?? true,
      recordingEnabled: input.recordingEnabled ?? false,
      notes: input.notes,
      recurrenceRule: input.recurrenceRule,
      createdById: user.id,
      idempotencyKey: input.idempotencyKey,
      zoomStatus: approval.requiresApproval ? null : "PENDING_CREATION",
      approvedAt: approval.requiresApproval ? null : new Date(),
      approvedById: approval.requiresApproval ? null : user.id,
    },
  });

  await allocateResource({
    meetingId: meeting.id,
    resourceId: selected.id,
    startAt,
    endAt,
  });

  if (approval.requiresApproval) {
    await prisma.meetingApproval.create({
      data: {
        meetingId: meeting.id,
        status: "PENDING",
        comment: approval.reason,
      },
    });
  } else {
    await provisionZoomMeeting(meeting.id);
  }

  await writeAuditLog({
    actorId: user.id,
    action: "meeting.created",
    entity: "meeting",
    entityId: meeting.id,
    newValue: { title: meeting.title, status: meeting.status, resourceId: selected.id },
  });

  await notifyMeetingEvent({
    meetingId: meeting.id,
    userId: user.id,
    event: "Meeting Created",
    title: "Meeting berhasil diajukan",
    body: approval.requiresApproval
      ? `${meeting.title} menunggu approval admin.`
      : `${meeting.title} telah dijadwalkan.`,
  });

  const full = await prisma.meeting.findUniqueOrThrow({
    where: { id: meeting.id },
    include: meetingInclude,
  });

  return { meeting: full, duplicate: false as const };
}

export async function provisionZoomMeeting(meetingId: string) {
  const meeting = await prisma.meeting.findUniqueOrThrow({
    where: { id: meetingId },
    include: { resource: true },
  });

  if (!meeting.resource) throw new Error("NO_RESOURCE");

  const passcode = generatePasscode();

  try {
    const zoom = await zoomService.createMeeting({
      topic: meeting.title,
      startTime: meeting.startAt,
      duration: meeting.durationMinutes,
      timezone: meeting.timezone,
      agenda: meeting.agenda ?? undefined,
      password: passcode,
      waitingRoom: meeting.waitingRoom,
      hostUserId: meeting.resource.zoomUserId,
    });

    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        zoomMeetingId: String(zoom.id),
        zoomUuid: zoom.uuid,
        zoomHostId: zoom.host_id,
        zoomHostEmail: zoom.host_email ?? meeting.resource.zoomEmail,
        zoomJoinUrl: zoom.join_url,
        zoomStartUrlEncrypted: encryptSecret(zoom.start_url),
        zoomPasscodeEncrypted: encryptSecret(zoom.password || passcode),
        zoomStatus: "CREATED",
        status: MEETING_STATUS.SCHEDULED,
      },
    });

    await scheduleReminders(meetingId, meeting.startAt);

    await writeAuditLog({
      action: "meeting.zoom_created",
      entity: "meeting",
      entityId: meetingId,
      newValue: { zoomMeetingId: String(zoom.id) },
    });
  } catch (error) {
    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        status: MEETING_STATUS.APPROVED,
        zoomStatus: "PENDING_CREATION",
      },
    });
    await writeAuditLog({
      action: "meeting.zoom_create_failed",
      entity: "meeting",
      entityId: meetingId,
      newValue: { error: error instanceof Error ? error.message : "unknown" },
    });
    throw error;
  }
}

export async function approveMeeting(user: SessionUser, meetingId: string, comment?: string) {
  const meeting = await prisma.meeting.findUniqueOrThrow({ where: { id: meetingId } });
  if (meeting.status !== MEETING_STATUS.PENDING) {
    throw new Error("INVALID_STATUS");
  }

  await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      status: MEETING_STATUS.APPROVED,
      approvedById: user.id,
      approvedAt: new Date(),
      zoomStatus: "PENDING_CREATION",
    },
  });

  await prisma.meetingApproval.updateMany({
    where: { meetingId, status: "PENDING" },
    data: {
      status: "APPROVED",
      reviewerId: user.id,
      comment,
      decidedAt: new Date(),
    },
  });

  await provisionZoomMeeting(meetingId);

  await writeAuditLog({
    actorId: user.id,
    action: "meeting.approved",
    entity: "meeting",
    entityId: meetingId,
  });

  await notifyMeetingEvent({
    meetingId,
    userId: meeting.createdById,
    event: "Meeting Approved",
    title: "Meeting disetujui",
    body: `${meeting.title} telah disetujui dan dijadwalkan.`,
  });

  return prisma.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: meetingInclude });
}

export async function rejectMeeting(user: SessionUser, meetingId: string, reason: string) {
  const meeting = await prisma.meeting.findUniqueOrThrow({ where: { id: meetingId } });
  if (meeting.status !== MEETING_STATUS.PENDING) {
    throw new Error("INVALID_STATUS");
  }

  await releaseResource(meetingId);

  await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      status: MEETING_STATUS.REJECTED,
      rejectionReason: reason,
    },
  });

  await prisma.meetingApproval.updateMany({
    where: { meetingId, status: "PENDING" },
    data: {
      status: "REJECTED",
      reviewerId: user.id,
      comment: reason,
      decidedAt: new Date(),
    },
  });

  await writeAuditLog({
    actorId: user.id,
    action: "meeting.rejected",
    entity: "meeting",
    entityId: meetingId,
    newValue: { reason },
  });

  await notifyMeetingEvent({
    meetingId,
    userId: meeting.createdById,
    event: "Meeting Rejected",
    title: "Meeting ditolak",
    body: reason,
  });

  return prisma.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: meetingInclude });
}

export async function rescheduleMeeting(
  user: SessionUser,
  meetingId: string,
  input: { meetingDate: string; startTime: string; durationMinutes?: number; reason?: string }
) {
  const meeting = await prisma.meeting.findUniqueOrThrow({
    where: { id: meetingId },
    include: { resource: true },
  });

  if ([MEETING_STATUS.CANCELLED, MEETING_STATUS.ENDED, MEETING_STATUS.REJECTED].includes(meeting.status as typeof MEETING_STATUS.CANCELLED)) {
    throw new Error("INVALID_STATUS");
  }

  const timezone = meeting.timezone;
  const duration = input.durationMinutes ?? meeting.durationMinutes;
  const startAt = parseLocalDateTime(input.meetingDate, input.startTime, timezone);
  const endAt = new Date(startAt.getTime() + duration * 60_000);
  const oldStart = meeting.startAt;

  // Try keep same resource
  let resourceId = meeting.resourceId;
  if (resourceId) {
    const { checkConflict } = await import("@/lib/services/scheduler");
    const conflict = await checkConflict(resourceId, startAt, endAt, meetingId);
    if (conflict) resourceId = null;
  }

  if (!resourceId) {
    const selected = await selectResource({
      startAt,
      endAt,
      participantCapacity: meeting.estimatedParticipants,
      excludeMeetingId: meetingId,
    });
    if (!selected) throw new Error("NO_RESOURCE_AVAILABLE");
    resourceId = selected.id;
  }

  await releaseResource(meetingId);
  await allocateResource({ meetingId, resourceId, startAt, endAt });

  const resource = await prisma.meetingResource.findUniqueOrThrow({ where: { id: resourceId } });

  if (meeting.zoomMeetingId && meeting.resourceId === resourceId) {
    await zoomService.updateMeeting(meeting.zoomMeetingId, {
      hostUserId: resource.zoomUserId,
      startTime: startAt,
      duration,
      timezone,
    });
  } else if (meeting.zoomMeetingId) {
    // Reassign: create new, delete old
    const passcode = meeting.zoomPasscodeEncrypted
      ? decryptSecret(meeting.zoomPasscodeEncrypted)
      : generatePasscode();

    const zoom = await zoomService.createMeeting({
      topic: meeting.title,
      startTime: startAt,
      duration,
      timezone,
      agenda: meeting.agenda ?? undefined,
      password: passcode,
      waitingRoom: meeting.waitingRoom,
      hostUserId: resource.zoomUserId,
    });

    try {
      await zoomService.deleteMeeting(meeting.zoomMeetingId);
    } catch {
      // compensation: keep new meeting, log orphan cleanup needed
    }

    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        zoomMeetingId: String(zoom.id),
        zoomUuid: zoom.uuid,
        zoomHostId: zoom.host_id,
        zoomHostEmail: zoom.host_email ?? resource.zoomEmail,
        zoomJoinUrl: zoom.join_url,
        zoomStartUrlEncrypted: encryptSecret(zoom.start_url),
        zoomPasscodeEncrypted: encryptSecret(zoom.password || passcode),
      },
    });
  }

  await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      startAt,
      endAt,
      durationMinutes: duration,
      resourceId,
      status:
        meeting.status === MEETING_STATUS.STARTED
          ? meeting.status
          : meeting.zoomMeetingId || meeting.zoomStatus === "CREATED"
            ? MEETING_STATUS.SCHEDULED
            : meeting.status,
    },
  });

  await cancelReminders(meetingId);
  await scheduleReminders(meetingId, startAt);

  await writeAuditLog({
    actorId: user.id,
    action: "meeting.rescheduled",
    entity: "meeting",
    entityId: meetingId,
    oldValue: { startAt: oldStart },
    newValue: { startAt, reason: input.reason },
  });

  await notifyMeetingEvent({
    meetingId,
    userId: meeting.picUserId,
    event: "Meeting Rescheduled",
    title: "Meeting dijadwal ulang",
    body: `${meeting.title} dipindah ke jadwal baru.`,
  });

  return prisma.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: meetingInclude });
}

export async function cancelMeeting(user: SessionUser, meetingId: string, reason: string) {
  const meeting = await prisma.meeting.findUniqueOrThrow({ where: { id: meetingId } });

  if ([MEETING_STATUS.CANCELLED, MEETING_STATUS.ENDED].includes(meeting.status as typeof MEETING_STATUS.CANCELLED)) {
    throw new Error("INVALID_STATUS");
  }

  if (meeting.zoomMeetingId) {
    try {
      await zoomService.deleteMeeting(meeting.zoomMeetingId);
      await writeAuditLog({
        actorId: user.id,
        action: "meeting.zoom_deleted",
        entity: "meeting",
        entityId: meetingId,
      });
    } catch {
      // continue cancel even if zoom delete fails
    }
  }

  await releaseResource(meetingId);
  await cancelReminders(meetingId);

  await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      status: MEETING_STATUS.CANCELLED,
      cancelReason: reason,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    action: "meeting.cancelled",
    entity: "meeting",
    entityId: meetingId,
    newValue: { reason },
  });

  await notifyMeetingEvent({
    meetingId,
    userId: meeting.picUserId,
    event: "Meeting Cancelled",
    title: "Meeting dibatalkan",
    body: reason,
  });

  return prisma.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: meetingInclude });
}

export async function getStartUrl(user: SessionUser, meetingId: string) {
  const meeting = await prisma.meeting.findUniqueOrThrow({ where: { id: meetingId } });
  const isPic = meeting.picUserId === user.id;
  const isCreator = meeting.createdById === user.id;
  const admin = user.role === "SUPER_ADMIN" || user.role === "ADMIN_MEETING";

  if (!admin && !isPic && !isCreator) {
    throw new Error("FORBIDDEN");
  }

  if (!meeting.zoomStartUrlEncrypted) {
    throw new Error("START_URL_UNAVAILABLE");
  }

  return decryptSecret(meeting.zoomStartUrlEncrypted);
}

export function getPasscode(meeting: { zoomPasscodeEncrypted?: string | null }) {
  if (!meeting.zoomPasscodeEncrypted) return null;
  try {
    return decryptSecret(meeting.zoomPasscodeEncrypted);
  } catch {
    return null;
  }
}

export const meetingInclude = {
  organization: true,
  pic: true,
  createdBy: true,
  resource: true,
  approvals: true,
} as const;

export function serializeMeeting<T extends { zoomStartUrlEncrypted?: string | null; zoomPasscodeEncrypted?: string | null }>(
  meeting: T,
  options?: { includePasscode?: boolean }
) {
  const { zoomStartUrlEncrypted: _s, zoomPasscodeEncrypted, ...rest } = meeting as T & {
    zoomStartUrlEncrypted?: string | null;
    zoomPasscodeEncrypted?: string | null;
  };

  return {
    ...rest,
    zoomPasscode: options?.includePasscode ? getPasscode({ zoomPasscodeEncrypted }) : undefined,
    hasStartUrl: Boolean(_s),
  };
}
