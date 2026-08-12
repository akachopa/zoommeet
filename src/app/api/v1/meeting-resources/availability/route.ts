import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/api";
import { checkAvailability } from "@/lib/services/scheduler";
import { fromZonedTime } from "date-fns-tz";

export async function GET(req: NextRequest) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");
    const start = searchParams.get("start");
    const duration = Number(searchParams.get("duration") ?? 60);
    const participants = Number(searchParams.get("participants") ?? 10);
    const timezone = searchParams.get("timezone") ?? "Asia/Jakarta";

    if (!date || !start) {
      return jsonError("Parameter date dan start wajib", 422);
    }

    const startAt = fromZonedTime(`${date}T${start}:00`, timezone);
    const endAt = new Date(startAt.getTime() + duration * 60_000);

    const result = await checkAvailability({
      startAt,
      endAt,
      participantCapacity: participants,
    });

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
