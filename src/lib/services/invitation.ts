import { formatInTimeZone } from "date-fns-tz";
import { id as localeId } from "date-fns/locale";
import { format } from "date-fns";

export type InvitationMeeting = {
  title: string;
  startAt: Date;
  endAt: Date;
  timezone?: string;
  zoomJoinUrl?: string | null;
  zoomMeetingId?: string | null;
  passcode?: string | null;
  organizationName?: string | null;
  picName?: string | null;
};

const DEFAULT_TEMPLATE = `{{title}}

{{date}}
{{time}} WIB

Zoom Meeting:
{{join_url}}

Meeting ID:
{{meeting_id}}

Passcode:
{{passcode}}`;

export function buildInvitation(
  meeting: InvitationMeeting,
  template = DEFAULT_TEMPLATE
): string {
  const tz = meeting.timezone ?? "Asia/Jakarta";
  const dateStr = formatInTimeZone(meeting.startAt, tz, "EEEE, d MMMM yyyy", {
    locale: localeId,
  });
  const start = formatInTimeZone(meeting.startAt, tz, "HH.mm");
  const end = formatInTimeZone(meeting.endAt, tz, "HH.mm");

  return template
    .replace(/\{\{title\}\}/g, meeting.title)
    .replace(/\{\{date\}\}/g, dateStr)
    .replace(/\{\{time\}\}/g, `${start} - ${end}`)
    .replace(/\{\{join_url\}\}/g, meeting.zoomJoinUrl ?? "-")
    .replace(/\{\{meeting_id\}\}/g, meeting.zoomMeetingId ?? "-")
    .replace(/\{\{passcode\}\}/g, meeting.passcode ?? "-")
    .replace(/\{\{organization\}\}/g, meeting.organizationName ?? "")
    .replace(/\{\{pic\}\}/g, meeting.picName ?? "");
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function formatMeetingWhen(startAt: Date, endAt: Date, timezone = "Asia/Jakarta") {
  try {
    return {
      date: formatInTimeZone(startAt, timezone, "d MMMM yyyy", { locale: localeId }),
      time: `${formatInTimeZone(startAt, timezone, "HH:mm")} - ${formatInTimeZone(endAt, timezone, "HH:mm")} WIB`,
      dayLabel: formatInTimeZone(startAt, timezone, "EEEE", { locale: localeId }),
    };
  } catch {
    return {
      date: format(startAt, "d MMMM yyyy", { locale: localeId }),
      time: `${format(startAt, "HH:mm")} - ${format(endAt, "HH:mm")} WIB`,
      dayLabel: format(startAt, "EEEE", { locale: localeId }),
    };
  }
}
