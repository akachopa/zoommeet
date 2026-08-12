"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/v1/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={logout}
      className="w-full rounded-2xl border border-tda-line bg-white/80 py-3 text-sm font-semibold text-tda-coral"
    >
      Keluar
    </button>
  );
}
