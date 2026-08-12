import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { canManageResources } from "@/lib/constants";
import { resourceSchema } from "@/lib/validators";

export async function GET() {
  try {
    await requireUser();
    const resources = await prisma.meetingResource.findMany({
      orderBy: [{ priority: "desc" }, { name: "asc" }],
    });
    return jsonOk(
      resources.map((r) => ({
        ...r,
        features: safeJsonArray(r.features),
      }))
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!canManageResources(user.role)) {
      return jsonError("Akses ditolak", 403, "FORBIDDEN");
    }

    const body = await req.json();
    const parsed = resourceSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data resource tidak valid", 422);

    const data = parsed.data;
    const resource = await prisma.meetingResource.create({
      data: {
        name: data.name,
        zoomUserId: data.zoomUserId,
        zoomEmail: data.zoomEmail,
        capacity: data.capacity,
        licenseType: data.licenseType,
        status: data.status,
        priority: data.priority,
        dailyLimit: data.dailyLimit ?? null,
        monthlyLimit: data.monthlyLimit ?? null,
        features: JSON.stringify(data.features ?? ["waiting_room"]),
        notes: data.notes ?? null,
      },
    });

    return jsonOk(resource, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

function safeJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
