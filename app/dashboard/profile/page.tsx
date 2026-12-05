import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProfileForm } from "@/components/professionals/ProfileForm";
import { getProfessionalUser } from "@/lib/auth";
import { getProfessionalProfileForEditing } from "@/lib/professionals";
import { notFound } from "next/navigation";

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileLoading />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await getProfessionalUser();
  const professional = await getProfessionalProfileForEditing(user.id);
  if (!professional) notFound();

  return <ProfileForm professional={professional} />;
}

function ProfileLoading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading your profile">
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-[34rem] rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
