"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";

export function DeleteAnalysis({ id }: { id: string }) {
  const { t } = useT();
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  return (
    <button
      className="btn btn-danger btn-sm"
      onClick={async () => {
        if (!armed) return setArmed(true);
        await fetch(`/api/analyses/${id}`, { method: "DELETE" });
        router.push("/app/analyses");
        router.refresh();
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? t.result.confirmDelete : t.result.delete}
    </button>
  );
}
