import { revalidatePath } from "next/cache";
import { handleApiError, notFound, ok, forbidden } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { getProfessionalProfile } from "@/lib/professionals";
import { User } from "@/models/User";
import { professionalProfileSchema } from "@/lib/validations/professional";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const professional = await getProfessionalProfile(id);

    if (!professional) {
      return notFound("Professional not found.");
    }

    return ok(professional);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const user = await requireRole("PROFESSIONAL");
    const { id } = await params;
    if (id !== user.id) {
      return forbidden("You can only edit your own professional profile.");
    }

    const profile = professionalProfileSchema.parse(await request.json());
    await connectToDatabase();
    const updated = await User.findOneAndUpdate(
      { _id: user.id, role: "PROFESSIONAL" },
      {
        $set: {
          phone: profile.phone || null,
          professionalProfile: {
            headline: profile.headline,
            bio: profile.bio,
            category: profile.category,
            location: profile.location,
            workingDays: profile.workingDays,
            workingHoursStart: profile.workingHoursStart,
            workingHoursEnd: profile.workingHoursEnd,
            timezone: profile.timezone,
          },
        },
      },
      { new: true, runValidators: true },
    )
      .select("_id")
      .exec();

    if (!updated) {
      return notFound("Professional not found.");
    }

    revalidatePath(`/professionals/${id}`);
    revalidatePath("/professionals");
    return ok({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
