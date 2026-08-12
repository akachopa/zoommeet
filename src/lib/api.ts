import { NextResponse } from "next/server";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function jsonError(message: string, status = 400, code?: string) {
  return NextResponse.json(
    { success: false, error: { message, code: code ?? message } },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof Error) {
    const map: Record<string, { status: number; message: string }> = {
      UNAUTHORIZED: { status: 401, message: "Silakan login terlebih dahulu" },
      FORBIDDEN: { status: 403, message: "Akses ditolak" },
      NO_RESOURCE_AVAILABLE: {
        status: 409,
        message: "Tidak ada Zoom resource tersedia pada jadwal tersebut",
      },
      RESOURCE_CONFLICT: { status: 409, message: "Jadwal bentrok dengan meeting lain" },
      INVALID_STATUS: { status: 400, message: "Status meeting tidak valid untuk aksi ini" },
      INVALID_DURATION: { status: 400, message: "Durasi meeting tidak valid" },
      START_URL_UNAVAILABLE: { status: 404, message: "Start URL belum tersedia" },
      NOT_FOUND: { status: 404, message: "Data tidak ditemukan" },
    };

    const known = map[error.message];
    if (known) return jsonError(known.message, known.status, error.message);
  }

  console.error(error);
  return jsonError("Terjadi kesalahan server", 500, "INTERNAL_ERROR");
}
