"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLogoutButton({
  className = "admin-sidebar__logout",
}: {
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/gestion-ssjblue/login");
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={className}
    >
      {loading ? "Cerrando sesión…" : "Cerrar sesión"}
    </button>
  );
}
