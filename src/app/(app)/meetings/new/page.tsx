"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MEETING_TYPES } from "@/lib/constants";

type Org = { id: string; name: string; type: string };

const fieldClass =
  "w-full rounded-2xl border border-tda-line bg-white/85 px-4 py-3 text-sm outline-none focus:border-tda-leaf";

export default function NewMeetingPage() {
  const router = useRouter();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [availability, setAvailability] = useState<string>("");

  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }, []);

  const [form, setForm] = useState({
    title: "",
    meetingDate: tomorrow,
    startTime: "19:00",
    durationMinutes: 120,
    estimatedParticipants: 30,
    organizationId: "",
    meetingType: "Rapat",
    agenda: "",
    notes: "",
  });

  useEffect(() => {
    fetch("/api/v1/organizations")
      .then((r) => r.json())
      .then((j) => setOrgs(j.data ?? []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!form.meetingDate || !form.startTime) return;
    const t = setTimeout(() => {
      const params = new URLSearchParams({
        date: form.meetingDate,
        start: form.startTime,
        duration: String(form.durationMinutes),
        participants: String(form.estimatedParticipants),
      });
      fetch(`/api/v1/meeting-resources/availability?${params}`)
        .then((r) => r.json())
        .then((j) => {
          if (!j.success) return;
          const count = (j.data.resources as Array<{ available: boolean }>).filter(
            (r) => r.available
          ).length;
          setAvailability(
            j.data.available
              ? `${count} Zoom tersedia`
              : "Tidak ada Zoom tersedia pada slot ini"
          );
        })
        .catch(() => undefined);
    }, 300);
    return () => clearTimeout(t);
  }, [form.meetingDate, form.startTime, form.durationMinutes, form.estimatedParticipants]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const org = orgs.find((o) => o.id === form.organizationId);
      const res = await fetch("/api/v1/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          organizationId: form.organizationId || null,
          organizationType: org?.type ?? null,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Gagal membuat meeting");
      router.push(`/meetings/${json.data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat meeting");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-tda-leaf">
          Quick Create
        </p>
        <h1 className="font-display mt-1 text-2xl font-semibold">Meeting Baru</h1>
        <p className="mt-1 text-sm text-tda-ink/60">Isi 4 field utama — sistem yang mengatur Zoom.</p>
      </header>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Judul Meeting">
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Rakor TDA Bengkulu"
            className={fieldClass}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal">
            <input
              type="date"
              required
              value={form.meetingDate}
              onChange={(e) => setForm({ ...form, meetingDate: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Jam Mulai">
            <input
              type="time"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className={fieldClass}
            />
          </Field>
        </div>

        <Field label="Durasi (menit)">
          <select
            value={form.durationMinutes}
            onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
            className={fieldClass}
          >
            {[30, 60, 90, 120, 150, 180, 240].map((m) => (
              <option key={m} value={m}>
                {m} menit
              </option>
            ))}
          </select>
        </Field>

        {availability ? (
          <p
            className={`text-sm font-medium ${
              availability.includes("Tidak") ? "text-tda-coral" : "text-tda-leaf"
            }`}
          >
            {availability}
          </p>
        ) : null}

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="text-sm font-semibold text-tda-forest"
        >
          {showAdvanced ? "Sembunyikan opsi lanjutan" : "Opsi lanjutan"}
        </button>

        {showAdvanced ? (
          <div className="space-y-4 rounded-2xl border border-tda-line bg-white/70 p-4">
            <Field label="Penyelenggara">
              <select
                value={form.organizationId}
                onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
                className={fieldClass}
              >
                <option value="">Organisasi saya</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jenis Meeting">
              <select
                value={form.meetingType}
                onChange={(e) => setForm({ ...form, meetingType: e.target.value })}
                className={fieldClass}
              >
                {MEETING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estimasi Peserta">
              <input
                type="number"
                min={1}
                value={form.estimatedParticipants}
                onChange={(e) =>
                  setForm({ ...form, estimatedParticipants: Number(e.target.value) })
                }
                className={fieldClass}
              />
            </Field>
            <Field label="Agenda">
              <textarea
                value={form.agenda}
                onChange={(e) => setForm({ ...form, agenda: e.target.value })}
                rows={3}
                className={fieldClass}
              />
            </Field>
          </div>
        ) : null}

        {error ? <p className="text-sm text-tda-coral">{error}</p> : null}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-tda-forest py-3.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Memproses jadwal & Zoom..." : "Buat Meeting"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-tda-ink">{label}</span>
      {children}
    </label>
  );
}
