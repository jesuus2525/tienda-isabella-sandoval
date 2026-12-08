import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, MessageCircle, LogIn, UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const WHATSAPP_NUMERO = '573151635851';
const MENSAJE_ESPERA = 'Quiero ser mayorista ya estoy a la espera';

export function MayoristaLoginPage() {
  const navigate = useNavigate();
  const [modo, setModo] = useState<'login' | 'registro'>('login');

  // Estado Login
  const [usuarioLogin, setUsuarioLogin] = useState('');
  const [passwordLogin, setPasswordLogin] = useState('');

  // Estado Registro
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [passwordRegistro, setPasswordRegistro] = useState('');

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registroExitoso, setRegistroExitoso] = useState(false);

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(MENSAJE_ESPERA)}`;

  useEffect(() => {
  const token = localStorage.getItem('mayorista_token');
  if (!token) return;

  fetch(`${API_BASE}/api/mayoristas/me`, {
    headers: { Authorization: `Bearer ${token}` },
  })
    .then((res) => {
      if (!res.ok) throw new Error('Sesión expirada');
      return res.json();
    })
    .then((data) => {
      if (data?.mayorista) {
        localStorage.setItem('mayorista_user', JSON.stringify(data.mayorista));
        navigate('/mayorista', { replace: true });
      }
    })
    .catch(() => {
      localStorage.removeItem('mayorista_token');
      localStorage.removeItem('mayorista_user');
    });
}, [navigate]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch(`${API_BASE}/api/mayoristas/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: usuarioLogin, password: passwordLogin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo iniciar sesión');
        return;
      }
      localStorage.setItem('mayorista_token', data.token);
      localStorage.setItem('mayorista_user', JSON.stringify(data.mayorista));
      navigate('/mayorista');
    } catch {
      setError('Error de conexión con el servidor');
    } finally {
      setCargando(false);
    }
  };

  const handleRegistro = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRegistroExitoso(false);
    setCargando(true);
    try {
      const res = await fetch(`${API_BASE}/api/mayoristas/registro`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          apellido,
          telefono,
          correo,
          ciudad,
          password: passwordRegistro,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo completar el registro');
        return;
      }
      setRegistroExitoso(true);
      setNombre('');
      setApellido('');
      setTelefono('');
      setCorreo('');
      setCiudad('');
      setPasswordRegistro('');
    } catch {
      setError('Error de conexión al registrar la solicitud');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-gray-50 py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center">
              <Store size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 uppercase tracking-wide">
                Portal Mayoristas
              </h1>
              <p className="text-xs text-gray-500">Isabella Sandoval · Precios al por mayor</p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-gray-500 hover:text-gray-900">
            ← Volver a la tienda
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => { setModo('login'); setError(null); }}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
              modo === 'login' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <LogIn size={15} /> Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => { setModo('registro'); setError(null); setRegistroExitoso(false); }}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
              modo === 'registro' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <UserPlus size={15} /> Crear cuenta
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {modo === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Correo o teléfono registrado
              </label>
              <input
                type="text"
                name="username"
                autoComplete="username"
                required
                value={usuarioLogin}
                onChange={(e) => setUsuarioLogin(e.target.value)}
                placeholder="distribuidor@correo.com o 315..."
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Contraseña
              </label>
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={passwordLogin}
                onChange={(e) => setPasswordLogin(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-rose-500"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="w-full py-3 rounded-xl bg-gray-900 hover:bg-rose-600 text-white text-xs font-bold uppercase tracking-wider transition disabled:opacity-50"
            >
              {cargando ? 'Validando acceso...' : 'Ingresar al catálogo mayorista'}
            </button>
          </form>
        ) : registroExitoso ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={26} />
            </div>
            <h2 className="text-base font-bold text-gray-900">¡Solicitud registrada con éxito!</h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Tus datos ya fueron guardados en el sistema. Nuestro equipo revisará y activará tu cuenta mayorista.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition"
            >
              <MessageCircle size={17} />
              {MENSAJE_ESPERA}
            </a>
            <button
              type="button"
              onClick={() => { setRegistroExitoso(false); setModo('login'); }}
              className="text-xs font-semibold text-gray-500 hover:text-gray-900 underline"
            >
              Ir a iniciar sesión
            </button>
          </div>
        ) : (
          <form onSubmit={handleRegistro} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Nombre *</label>
                <input
                  type="text"
                  name="given-name"
                  autoComplete="given-name"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Apellido *</label>
                <input
                  type="text"
                  name="family-name"
                  autoComplete="family-name"
                  required
                  value={apellido}
                  onChange={(e) => setApellido(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Teléfono *</label>
                <input
                  type="tel"
                  name="tel"
                  autoComplete="tel"
                  required
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="3150000000"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Ciudad</label>
                <input
                  type="text"
                  name="city"
                  autoComplete="address-level2"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Cúcuta / Bogotá..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Correo (Usuario) *</label>
              <input
                type="email"
                name="username"
                autoComplete="username"
                required
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Contraseña (mín. 8 caracteres) *
              </label>
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
                required
                minLength={8}
                value={passwordRegistro}
                onChange={(e) => setPasswordRegistro(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider transition disabled:opacity-50"
            >
              {cargando ? 'Guardando solicitud...' : 'Crear cuenta de mayorista'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}