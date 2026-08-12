"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResourceForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    name: "",
    zoomUserId: "",
    zoomEmail: "",
    capacity: 100,
    licenseType: "PRO",
    priority: 50,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    const res = await fetch("/api/v1/meeting-resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setMessage(json?.error?.message ?? "Gagal menambah resource");
      return;
    }
    setForm({
      name: "",
      zoomUserId: "",
      zoomEmail: "",
      capacity: 100,
      licenseType: "PRO",
      priority: 50,
    });
    setMessage("Resource ditambahkan");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-tda-line bg-white/85 p-5">
      <h2 className="font-display text-lg font-semibold">Tambah Zoom Resource</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <input
          required
          placeholder="Nama (Zoom TDA 06)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-xl border border-tda-line px-3 py-2 text-sm"
        />
        <input
          required
          placeholder="Zoom User ID"
          value={form.zoomUserId}
          onChange={(e) => setForm({ ...form, zoomUserId: e.target.value })}
          className="rounded-xl border border-tda-line px-3 py-2 text-sm"
        />
        <input
          required
          type="email"
          placeholder="Zoom Email"
          value={form.zoomEmail}
          onChange={(e) => setForm({ ...form, zoomEmail: e.target.value })}
          className="rounded-xl border border-tda-line px-3 py-2 text-sm"
        />
        <input
          type="number"
          placeholder="Capacity"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
          className="rounded-xl border border-tda-line px-3 py-2 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="mt-4 rounded-xl bg-tda-forest px-4 py-2.5 text-sm font-semibold text-white"
      >
        {loading ? "Menyimpan..." : "Simpan Resource"}
      </button>
      {message ? <p className="mt-2 text-sm text-tda-leaf">{message}</p> : null}
    </form>
  );
}
