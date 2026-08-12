import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { cancelSchema } from "@/lib/validators";
import { cancelMeeting, serializeMeeting } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = await req.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) return jsonError("Alasan pembatalan wajib diisi", 422);
    const meeting = await cancelMeeting(user, id, parsed.data.reason);
    return jsonOk(serializeMeeting(meeting));
  } catch (error) {
    return handleApiError(error);
  }
}
