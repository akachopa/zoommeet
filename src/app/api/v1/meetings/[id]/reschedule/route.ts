import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { rescheduleSchema } from "@/lib/validators";
import { rescheduleMeeting, serializeMeeting } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = await req.json();
    const parsed = rescheduleSchema.safeParse(body);
    if (!parsed.success) return jsonError("Jadwal baru tidak valid", 422);
    const meeting = await rescheduleMeeting(user, id, parsed.data);
    return jsonOk(serializeMeeting(meeting, { includePasscode: true }));
  } catch (error) {
    return handleApiError(error);
  }
}
