import { handleApiError, ok } from "@/lib/api-response";
import { listProfessionals } from "@/lib/professionals";
import { CATEGORIES } from "@/lib/constants";
import { z } from "zod";

const querySchema = z.object({
  q: z.string().trim().max(100, "Search must be 100 characters or fewer.").default(""),
  category: z.enum(CATEGORIES).optional(),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = querySchema.parse({
      q: url.searchParams.get("q") ?? "",
      category: url.searchParams.get("category") || undefined,
    });
    return ok(await listProfessionals(query));
  } catch (error) {
    return handleApiError(error);
  }
}
