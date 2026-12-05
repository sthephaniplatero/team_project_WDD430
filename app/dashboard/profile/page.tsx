import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProfileForm } from "@/components/professionals/ProfileForm";
import { Skeleton } from "@/components/ui/Skeleton";
import { getProfessionalUser } from "@/lib/auth";
import { getProfessionalProfileForEditing } from "@/lib/professionals";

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
    <div className="flex flex-col" role="status" aria-label="Loading your profile">
      <Skeleton className="h-52 rounded-3xl" />
      <div className="relative z-10 -mt-14 grid gap-6 sm:-mt-16 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[30rem] rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}
