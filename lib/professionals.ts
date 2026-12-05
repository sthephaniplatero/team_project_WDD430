import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Service } from "@/models/Service";
import { User } from "@/models/User";
import type { Category } from "@/lib/constants";

export type ProfessionalDirectoryEntry = {
  id: string;
  name: string;
  image: string | null;
  headline: string;
  category: string;
  location: string | null;
  workingDays: number[];
  workingHoursStart: string;
  workingHoursEnd: string;
  timezone: string;
};

export type PublicProfessional = {
  id: string;
  name: string;
  image: string | null;
  phone: string | null;
  profile: {
    headline: string;
    bio: string;
    category: string;
    location: string | null;
    workingDays: number[];
    workingHoursStart: string;
    workingHoursEnd: string;
    timezone: string;
  };
  services: {
    serviceId: string;
    title: string;
    description: string;
    durationMinutes: number;
    price: number;
    currency: "USD" | "KES";
    isActive: true;
  }[];
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listProfessionals({
  q = "",
  category,
}: {
  q?: string;
  category?: Category;
} = {}): Promise<ProfessionalDirectoryEntry[]> {
  await connectToDatabase();

  const query = User.find({ role: "PROFESSIONAL" });
  if (category) query.where("professionalProfile.category").equals(category);
  if (q) query.where("name").regex(new RegExp(escapeRegex(q), "i"));
  const professionals = await query
    .select("name image professionalProfile")
    .sort({ name: 1, _id: 1 })
    .lean()
    .exec();

  return professionals
    .filter((professional) => professional.professionalProfile)
    .map((professional) => {
      const profile = professional.professionalProfile!;
      return {
        id: professional._id.toString(),
        name: professional.name,
        image: professional.image ?? null,
        headline: profile.headline,
        category: profile.category,
        location: profile.location ?? null,
        workingDays: profile.workingDays,
        workingHoursStart: profile.workingHoursStart,
        workingHoursEnd: profile.workingHoursEnd,
        timezone: profile.timezone,
      };
    });
}

export async function getProfessionalProfileForEditing(id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return null;
  }

  await connectToDatabase();

  const professional = await User.findOne({
    _id: new Types.ObjectId(id),
    role: "PROFESSIONAL",
  })
    .select("name phone image professionalProfile")
    .lean()
    .exec();

  if (!professional?.professionalProfile) {
    return null;
  }

  return {
    id: professional._id.toString(),
    name: professional.name,
    image: professional.image ?? null,
    phone: professional.phone ?? "",
    profile: {
      headline: professional.professionalProfile.headline,
      bio: professional.professionalProfile.bio,
      category: professional.professionalProfile.category,
      location: professional.professionalProfile.location ?? "",
      workingDays: professional.professionalProfile.workingDays,
      workingHoursStart: professional.professionalProfile.workingHoursStart,
      workingHoursEnd: professional.professionalProfile.workingHoursEnd,
      timezone: professional.professionalProfile.timezone,
    },
  };
}

export async function getProfessionalProfile(
  id: string,
): Promise<PublicProfessional | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return null;
  }

  await connectToDatabase();

  const professional = await User.findOne({
    _id: new Types.ObjectId(id),
    role: "PROFESSIONAL",
  })
    .select("name image phone professionalProfile")
    .lean()
    .exec();

  if (!professional?.professionalProfile) {
    return null;
  }

  const services = await Service.find({
    professionalId: professional._id,
    isActive: true,
  })
    .select("title description durationMinutes price currency isActive")
    .lean()
    .exec();

  const profile = professional.professionalProfile;
  return {
    id: professional._id.toString(),
    name: professional.name,
    image: professional.image ?? null,
    phone: professional.phone ?? null,
    profile: {
      headline: profile.headline,
      bio: profile.bio,
      category: profile.category,
      location: profile.location ?? null,
      workingDays: profile.workingDays,
      workingHoursStart: profile.workingHoursStart,
      workingHoursEnd: profile.workingHoursEnd,
      timezone: profile.timezone,
    },
    services: services.map((service) => ({
      serviceId: service._id.toString(),
      title: service.title,
      description: service.description,
      durationMinutes: service.durationMinutes,
      price: service.price,
      currency: service.currency,
      isActive: true,
    })),
  };
}
