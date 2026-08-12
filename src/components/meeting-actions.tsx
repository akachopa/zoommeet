"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Copy, Share2, Play, CalendarPlus } from "lucide-react";

type Props = {
  meetingId: string;
  status: string;
  joinUrl?: string | null;
  canStart: boolean;
  canModerate: boolean;
  hasStartUrl: boolean;
};

export function MeetingActions({
  meetingId,
  status,
  joinUrl,
  canStart,
  canModerate,
  hasStartUrl,
}: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function copyInvitation() {
    const res = await fetch(`/api/v1/meetings/${meetingId}/invitation`);
    const json = await res.json();
    if (!res.ok) {
      setMessage(json?.error?.message ?? "Gagal memuat undangan");
      return;
    }
    await navigator.clipboard.writeText(json.data.invitation);
    setMessage("Undangan disalin");
  }

  async function shareWhatsApp() {
    const res = await fetch(`/api/v1/meetings/${meetingId}/invitation`);
    const json = await res.json();
    if (!res.ok) return;
    window.open(json.data.whatsappUrl, "_blank");
  }

  async function startMeeting() {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/start`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Gagal start");
      window.open(json.data.startUrl, "_blank");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal start");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    await fetch(`/api/v1/meetings/${meetingId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    router.refresh();
    setBusy(false);
  }

  async function reject() {
    const reason = prompt("Alasan penolakan?");
    if (!reason) return;
    setBusy(true);
    await fetch(`/api/v1/meetings/${meetingId}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    router.refresh();
    setBusy(false);
  }

  async function cancel() {
    const reason = prompt("Alasan pembatalan?");
    if (!reason) return;
    setBusy(true);
    await fetch(`/api/v1/meetings/${meetingId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    router.refresh();
    setBusy(false);
  }

  async function reschedule() {
    const meetingDate = prompt("Tanggal baru (YYYY-MM-DD)?");
    const startTime = prompt("Jam baru (HH:mm)?", "19:00");
    if (!meetingDate || !startTime) return;
    setBusy(true);
    const res = await fetch(`/api/v1/meetings/${meetingId}/reschedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ meetingDate, startTime, reason: "Reschedule by user" }),
    });
    const json = await res.json();
    if (!res.ok) setMessage(json?.error?.message ?? "Gagal reschedule");
    router.refresh();
    setBusy(false);
  }

  function addToCalendar() {
    if (!joinUrl) return;
    window.open(
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("TDA Meeting")}&details=${encodeURIComponent(joinUrl)}`,
      "_blank"
    );
  }

  return (
    <div className="space-y-3">
      {joinUrl ? (
        <a
          href={joinUrl}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-tda-forest py-3.5 text-sm font-semibold text-white"
        >
          <ExternalLink className="h-4 w-4" /> Join Meeting
        </a>
      ) : (
        <div className="rounded-2xl border border-dashed border-tda-line bg-white/70 px-4 py-3 text-center text-sm text-tda-ink/60">
          Link Zoom sedang diproses atau menunggu approval.
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <ActionButton onClick={copyInvitation} icon={<Copy className="h-4 w-4" />} label="Copy Undangan" />
        <ActionButton onClick={shareWhatsApp} icon={<Share2 className="h-4 w-4" />} label="Share WA" />
        <ActionButton onClick={addToCalendar} icon={<CalendarPlus className="h-4 w-4" />} label="Kalender" />
        {canStart && hasStartUrl ? (
          <ActionButton
            onClick={startMeeting}
            icon={<Play className="h-4 w-4" />}
            label={busy ? "..." : "Start Host"}
          />
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {!["CANCELLED", "ENDED", "REJECTED"].includes(status) ? (
          <>
            <button onClick={reschedule} className="text-sm font-semibold text-tda-forest">
              Reschedule
            </button>
            <button onClick={cancel} className="text-sm font-semibold text-tda-coral">
              Cancel
            </button>
          </>
        ) : null}
        {canModerate && status === "PENDING" ? (
          <>
            <button onClick={approve} className="text-sm font-semibold text-tda-forest">
              Approve
            </button>
            <button onClick={reject} className="text-sm font-semibold text-tda-coral">
              Reject
            </button>
          </>
        ) : null}
      </div>

      {message ? <p className="text-sm text-tda-leaf">{message}</p> : null}
    </div>
  );
}

function ActionButton({
  onClick,
  icon,
  label,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-2xl border border-tda-line bg-white/80 px-3 py-3 text-sm font-semibold text-tda-ink"
    >
      {icon}
      {label}
    </button>
  );
}
