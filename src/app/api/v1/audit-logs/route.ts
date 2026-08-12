import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { isAdmin } from "@/lib/constants";

export async function GET() {
  try {
    const user = await requireUser();
    if (!isAdmin(user.role)) return jsonError("Akses ditolak", 403, "FORBIDDEN");

    const logs = await prisma.auditLog.findMany({
      include: { actor: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return jsonOk(logs);
  } catch (error) {
    return handleApiError(error);
  }
}
