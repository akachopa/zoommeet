import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createSessionToken, setSessionCookie, clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { jsonError, jsonOk, handleApiError } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Belum login", 401, "UNAUTHORIZED");

  const full = await prisma.user.findUnique({
    where: { id: user.id },
    include: { organization: true },
  });

  return jsonOk(full);
}

export async function POST(req: NextRequest) {
  try {
    if (process.env.DEMO_AUTH_ENABLED !== "true") {
      return jsonError("Gunakan TDA SSO", 501, "SSO_REQUIRED");
    }

    const body = await req.json();
    const email = String(body.email ?? "").toLowerCase().trim();
    if (!email) return jsonError("Email wajib diisi");

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) return jsonError("User tidak ditemukan", 404);

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as never,
      organizationId: user.organizationId,
    });
    await setSessionCookie(token);

    return jsonOk({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return jsonOk({ loggedOut: true });
}
