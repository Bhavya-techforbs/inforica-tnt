"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AdminOrganizationsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/superadmin/organizations");
  }, [router]);

  return (
    <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
      <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
      <p className="text-xs">Redirecting to Super Admin Organizations Control Plane...</p>
    </div>
  );
}
