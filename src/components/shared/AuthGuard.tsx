import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { apiRequest, getAdminToken } from "../../supabase/client";

export const AuthGuard = () => {
  const [autenticado, setAutenticado] = useState<boolean | null>(null);

  useEffect(() => {
    const verificarSesion = async () => {
      if (!getAdminToken()) {
        setAutenticado(false);
        return;
      }
      try {
        const res = await apiRequest<{ authenticated?: boolean }>("/api/auth/me", {
          auth: true,
        });
        setAutenticado(Boolean(res?.authenticated));
      } catch {
        setAutenticado(false);
      }
    };

    verificarSesion();
  }, []);

  // Mientras verifica, mostramos una pantalla en blanco o de carga
  if (autenticado === null) return null;

  // Si está autenticado lo deja pasar (Outlet). Si no, lo patea al login (Navigate).
  return autenticado ? <Outlet /> : <Navigate to="/login" replace />;
};