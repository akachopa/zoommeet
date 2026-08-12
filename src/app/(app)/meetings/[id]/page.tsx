import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { formatMeetingWhen } from "@/lib/services/invitation";
import { getPasscode } from "@/lib/services/meeting";
import { MeetingActions } from "@/components/meeting-actions";
import { canApprove, isAdmin } from "@/lib/constants";

type Props = { params: Promise<{ id: string }> };

export default async function MeetingDetailPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, deletedAt: null },
    include: { organization: true, pic: true, resource: true, createdBy: true },
  });
  if (!meeting) notFound();

  const when = formatMeetingWhen(meeting.startAt, meeting.endAt, meeting.timezone);
  const passcode = getPasscode(meeting);
  const canStart =
    isAdmin(user.role) || meeting.picUserId === user.id || meeting.createdById === user.id;

  return (
    <div className="space-y-5">
      <Link href="/" className="text-sm font-medium text-tda-leaf">
        ← Kembali
      </Link>

      <header className="space-y-3">
        <StatusBadge status={meeting.status} />
        <h1 className="font-display text-2xl font-semibold leading-snug">{meeting.title}</h1>
        <p className="text-sm text-tda-ink/60">
          {when.date}
          <br />
          {when.time}
        </p>
      </header>

      <section className="space-y-2 rounded-2xl border border-tda-line/70 bg-white/80 p-4 text-sm">
        <Row label="Penyelenggara" value={meeting.organization?.name ?? "-"} />
        <Row label="PIC" value={meeting.pic?.name ?? "-"} />
        <Row label="Jenis" value={meeting.meetingType} />
        <Row label="Estimasi peserta" value={String(meeting.estimatedParticipants)} />
        {meeting.resource ? <Row label="Resource" value={meeting.resource.name} /> : null}
      </section>

      {(meeting.zoomJoinUrl || meeting.zoomMeetingId) && (
        <section className="space-y-2 rounded-2xl border border-tda-line/70 bg-tda-sky/50 p-4 text-sm">
          <p className="font-display text-base font-semibold">Zoom</p>
          <Row label="Meeting ID" value={meeting.zoomMeetingId ?? "-"} />
          <Row label="Passcode" value={passcode ?? "-"} />
        </section>
      )}

      {meeting.agenda ? (
        <section className="rounded-2xl border border-tda-line/70 bg-white/80 p-4">
          <p className="text-sm font-semibold">Agenda</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-tda-ink/70">{meeting.agenda}</p>
        </section>
      ) : null}

      <MeetingActions
        meetingId={meeting.id}
        status={meeting.status}
        joinUrl={meeting.zoomJoinUrl}
        canStart={canStart}
        canModerate={canApprove(user.role)}
        hasStartUrl={Boolean(meeting.zoomStartUrlEncrypted)}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-tda-ink/50">{label}</span>
      <span className="text-right font-medium text-tda-ink">{value}</span>
    </div>
  );
}
