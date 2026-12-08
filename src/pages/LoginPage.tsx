import { useState } from "react";
import { apiRequest, setAdminToken } from "../supabase/client";
import { Eye, EyeOff, Lock } from "lucide-react";

export const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const iniciarSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");

    try {
      const data = await apiRequest<{ token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: email.trim(),
          password,
        }),
      });

      if (data?.token) {
        setAdminToken(data.token);
        window.location.href = "/admin";
      } else {
        setError("Usuario o contraseña incorrecta.");
        setCargando(false);
      }
    } catch {
      setError("Usuario o contraseña incorrecta.");
      setCargando(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 font-sans">
      <div className="max-w-md w-full bg-white border border-gray-100 rounded-3xl p-8 shadow-xl">
        <div className="text-center mb-8">
          <h2 className="text-sm uppercase font-bold tracking-widest text-rose-500 mb-2">Acceso Restringido</h2>
          <h1 className="text-2xl font-black text-gray-900 uppercase">Panel Administrativo</h1>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 text-xs font-bold p-3 rounded-lg mb-6 text-center">
            {error}
          </div>
        )}

        <form onSubmit={iniciarSesion} className="space-y-5">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">usuario o Correo</label>
            <input
              type="text"
              required
              value={email} 
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-200 rounded-xl p-3.5 text-sm focus:outline-none focus:border-rose-400 transition"
              placeholder="admin@isabellasandoval.com"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-600 uppercase">Contraseña</label>
            <div className="relative mt-1">
              <Lock className="absolute left-3 top-3 text-gray-400" size={18} />
              <input
                type={mostrarPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-rose-500"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setMostrarPassword(!mostrarPassword)}
                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 transition"
              >
                {mostrarPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full bg-gray-950 text-white py-4 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-rose-600 transition disabled:bg-gray-300 mt-4"
          >
            {cargando ? "Verificando..." : "Ingresar al Sistema"}
          </button>
        </form>
      </div>
    </div>
  );
};