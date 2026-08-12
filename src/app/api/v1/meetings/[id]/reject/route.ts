import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { canApprove } from "@/lib/constants";
import { rejectSchema } from "@/lib/validators";
import { rejectMeeting, serializeMeeting } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    if (!canApprove(user.role)) return jsonError("Akses ditolak", 403, "FORBIDDEN");
    const { id } = await params;
    const body = await req.json();
    const parsed = rejectSchema.safeParse(body);
    if (!parsed.success) return jsonError("Alasan penolakan wajib diisi", 422);
    const meeting = await rejectMeeting(user, id, parsed.data.reason);
    return jsonOk(serializeMeeting(meeting));
  } catch (error) {
    return handleApiError(error);
  }
}
