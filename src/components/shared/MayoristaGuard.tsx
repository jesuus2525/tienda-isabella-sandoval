import { useEffect, useState } from 'react';
import { Navigate, Outlet, useOutletContext } from 'react-router-dom';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function MayoristaGuard() {
  const outletContext = useOutletContext<any>();
  const token = localStorage.getItem('mayorista_token');
  const [estado, setEstado] = useState<'loading' | 'ok' | 'denied'>(token ? 'loading' : 'denied');

  useEffect(() => {
    if (!token) {
      setEstado('denied');
      return;
    }
    fetch(`${API_BASE}/api/mayoristas/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('No autorizado');
        return res.json();
      })
      .then((data) => {
        if (data?.mayorista) {
          localStorage.setItem('mayorista_user', JSON.stringify(data.mayorista));
          setEstado('ok');
        } else {
          setEstado('denied');
        }
      })
      .catch(() => {
        localStorage.removeItem('mayorista_token');
        localStorage.removeItem('mayorista_user');
        setEstado('denied');
      });
  }, [token]);

  if (estado === 'loading') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs font-bold uppercase tracking-wider text-gray-500">
        Verificando sesión mayorista...
      </div>
    );
  }
  if (estado === 'denied') {
    return <Navigate to="/mayorista/login" replace />;
  }
  return <Outlet context={outletContext} />;
}