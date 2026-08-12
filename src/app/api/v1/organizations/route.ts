import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { jsonOk, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    await requireUser();
    const orgs = await prisma.organization.findMany({
      where: { isActive: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
    return jsonOk(orgs);
  } catch (error) {
    return handleApiError(error);
  }
}
