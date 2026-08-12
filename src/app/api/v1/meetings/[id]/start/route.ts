import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonOk, handleApiError } from "@/lib/api";
import { getStartUrl } from "@/lib/services/meeting";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const startUrl = await getStartUrl(user, id);
    return jsonOk({ startUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
