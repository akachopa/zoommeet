import { prisma } from "@/lib/db";

export async function notifyMeetingEvent(params: {
  meetingId: string;
  userId?: string | null;
  event: string;
  title: string;
  body: string;
  channels?: Array<"IN_APP" | "EMAIL" | "WHATSAPP" | "PUSH">;
}) {
  const channels = params.channels ?? ["IN_APP"];

  const created = [];
  for (const channel of channels) {
    const row = await prisma.meetingNotification.create({
      data: {
        meetingId: params.meetingId,
        userId: params.userId ?? null,
        channel,
        event: params.event,
        title: params.title,
        body: params.body,
        status: channel === "IN_APP" ? "SENT" : "PENDING",
        sentAt: channel === "IN_APP" ? new Date() : null,
      },
    });
    created.push(row);
  }

  // Phase 2: enqueue to notify.tangandiatas.com
  return created;
}

export async function scheduleReminders(meetingId: string, startAt: Date) {
  const offsets = [
    { type: "24h", ms: 24 * 60 * 60 * 1000 },
    { type: "1h", ms: 60 * 60 * 1000 },
    { type: "10m", ms: 10 * 60 * 1000 },
  ];

  const now = Date.now();
  for (const offset of offsets) {
    const scheduledAt = new Date(startAt.getTime() - offset.ms);
    if (scheduledAt.getTime() <= now) continue;

    await prisma.meetingReminder.create({
      data: {
        meetingId,
        type: offset.type,
        scheduledAt,
        status: "PENDING",
        jobKey: `${meetingId}:${offset.type}`,
      },
    });
  }
}

export async function cancelReminders(meetingId: string) {
  await prisma.meetingReminder.updateMany({
    where: { meetingId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
}
