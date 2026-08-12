import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { canApprove } from "@/lib/constants";
import { approveMeeting, serializeMeeting } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    if (!canApprove(user.role)) return jsonError("Akses ditolak", 403, "FORBIDDEN");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const meeting = await approveMeeting(user, id, body.comment);
    return jsonOk(serializeMeeting(meeting, { includePasscode: true }));
  } catch (error) {
    return handleApiError(error);
  }
}
