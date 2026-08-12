"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const DEMO_USERS = [
  { email: "robbi@tangandiatas.com", label: "Pelayan Daerah — Robbi" },
  { email: "admin@tangandiatas.com", label: "Super Admin" },
  { email: "pusat@tangandiatas.com", label: "Pelayan Pusat" },
  { email: "sumatera1@tangandiatas.com", label: "Pelayan Wilayah" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(DEMO_USERS[0]!.email);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Login gagal");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-lg flex-col justify-end overflow-hidden px-5 pb-10 pt-16">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-16 top-10 h-64 w-64 rounded-full bg-tda-mint/50 blur-3xl" />
        <div className="absolute -right-10 top-40 h-72 w-72 rounded-full bg-tda-coral/20 blur-3xl" />
        <div
          className="absolute inset-x-0 top-0 h-[58vh] opacity-90"
          style={{
            backgroundImage:
              "linear-gradient(160deg, rgba(15,42,36,0.88), rgba(26,92,74,0.72)), url('https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
      </div>

      <div className="relative z-10 mb-auto animate-rise text-white">
        <p className="text-sm font-semibold tracking-[0.18em] text-tda-mint">TANGAN DI ATAS 9.0</p>
        <h1 className="font-display mt-3 max-w-[14ch] text-4xl font-semibold leading-tight">
          TDA Meeting Center
        </h1>
        <p className="mt-4 max-w-[28ch] text-base text-white/85">
          Jadwalkan Zoom organisasi tanpa ribet akun dan bentrok.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="relative z-10 animate-rise-delay rounded-[28px] bg-white/95 p-5 shadow-[0_20px_50px_rgba(15,42,36,0.18)]"
      >
        <label className="text-sm font-semibold text-tda-ink">Masuk sebagai (Demo SSO)</label>
        <select
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-2 w-full rounded-2xl border border-tda-line bg-tda-sky/40 px-4 py-3 text-sm outline-none focus:border-tda-leaf"
        >
          {DEMO_USERS.map((u) => (
            <option key={u.email} value={u.email}>
              {u.label}
            </option>
          ))}
        </select>

        {error ? <p className="mt-3 text-sm text-tda-coral">{error}</p> : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-2xl bg-tda-forest py-3.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Masuk..." : "Masuk ke Meeting Center"}
        </button>
        <p className="mt-3 text-center text-xs text-tda-ink/50">
          Produksi: auth.tangandiatas.com (SSO)
        </p>
      </form>
    </div>
  );
}
