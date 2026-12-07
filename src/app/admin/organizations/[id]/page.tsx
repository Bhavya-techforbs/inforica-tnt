"use client";

import { useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AdminOrganizationDetailRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();

  useEffect(() => {
    if (resolvedParams?.id) {
      router.replace(`/superadmin/organizations/${resolvedParams.id}`);
    } else {
      router.replace("/superadmin/organizations");
    }
  }, [resolvedParams, router]);

  return (
    <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
      <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
      <p className="text-xs">Redirecting to Super Admin Organization Details...</p>
    </div>
  );
}
