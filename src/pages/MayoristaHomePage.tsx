import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { LogOut, Search, Tag, ShoppingCart, Send, X, AlertTriangle } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../supabase/client';
import { useNotification } from '../context/NotificationContext';

const MINIMO_MAYORISTA = 150000;

export function MayoristaHomePage() {

    
  const navigate = useNavigate();
  const outletContext = useOutletContext<any>() || {};
  const agregarAlCarritoContext = outletContext.agregarAlCarrito;
  const { notify } = useNotification();
const abrirCarritoContext = outletContext.abrirCarrito;

  const [productos, setProductos] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState('Todos');
  const [cargando, setCargando] = useState(true);
  const [tonosSeleccionados, setTonosSeleccionados] = useState<{ [key: number]: string }>({});
  const [productoModal, setProductoModal] = useState<any | null>(null);

  // Modal Pedido Mayorista (estilo Compra Rápida)
  const [pedidoRapido, setPedidoRapido] = useState<{ producto: any; tono: string } | null>(null);
  const [cantidadRapida, setCantidadRapida] = useState(1);
  const [datosMayorista, setDatosMayorista] = useState({ nombre: '', telefono: '', direccion: '' });
  const [errorDireccionRapida, setErrorDireccionRapida] = useState(false);
  const [enviandoRapido, setEnviandoRapido] = useState(false);

  const direccionRapidaRef = useRef<HTMLInputElement | null>(null);

  const mayoristaRaw = localStorage.getItem('mayorista_user');
  const mayorista = mayoristaRaw ? JSON.parse(mayoristaRaw) : null;

  

  const carritoActual: any[] = Array.isArray(outletContext.carrito) ? outletContext.carrito : [];


const totalCarritoActual = carritoActual.reduce(
  (acc, item) => acc + Number(item.precio || 0) * Number(item.cantidad || 1),
  0
);

const manejarClickGenerarPedidoSuperior = () => {
  if (carritoActual.length === 0) {
    notify({
      title: 'Carrito vacío',
      message: `Agrega productos por un mínimo de $${MINIMO_MAYORISTA.toLocaleString('es-CO')} para generar tu pedido.`,
      type: 'warning',
    });
    return;
  }

  if (totalCarritoActual < MINIMO_MAYORISTA) {
    const faltante = MINIMO_MAYORISTA - totalCarritoActual;
    notify({
      title: 'Mínimo mayorista no alcanzado',
      message: `Llevas $${totalCarritoActual.toLocaleString('es-CO')}. Te faltan $${faltante.toLocaleString('es-CO')} para completar el mínimo de $${MINIMO_MAYORISTA.toLocaleString('es-CO')}.`,
      type: 'warning',
    });
    return;
  }

  if (typeof abrirCarritoContext === 'function') {
    abrirCarritoContext();
  }
};

  useEffect(() => {
    apiRequest<any[]>('/api/productos')
      .then((data) => {
        const lista = Array.isArray(data) ? data : [];
        setProductos(lista);
        const tonosInit = lista.reduce(
          (acc, prod) => ({ ...acc, [prod.id]: prod.tonos?.[0] || 'Único' }),
          {}
        );
        setTonosSeleccionados(tonosInit);
      })
      .catch(() => setProductos([]))
      .finally(() => setCargando(false));
  }, []);

  const cerrarSesion = () => {
    localStorage.removeItem('mayorista_token');
    localStorage.removeItem('mayorista_user');
    navigate('/mayorista/login');
  };

  const getPrecioMayor = (p: any): number => {
    const val = Number(p.precio_al_mayor ?? p.precio_mayor ?? p.precioMayor);
    return Number.isFinite(val) && val > 0 ? val : Number(p.precio || 0);
  };

  const abrirPedidoMayorista = (prod: any, tono?: string) => {
    const nombreAuto = `${mayorista?.nombre || ''} ${mayorista?.apellido || ''}`.trim();
    const telefonoAuto = mayorista?.telefono ? String(mayorista.telefono) : '';
    const pMayor = getPrecioMayor(prod);
    const cantInicial = pMayor > 0 && pMayor < MINIMO_MAYORISTA ? Math.ceil(MINIMO_MAYORISTA / pMayor) : 1;

    setDatosMayorista({
      nombre: nombreAuto,
      telefono: telefonoAuto,
      direccion: '',
    });
    setCantidadRapida(cantInicial);
    setErrorDireccionRapida(false);
    setPedidoRapido({
      producto: prod,
      tono: tono || tonosSeleccionados[prod.id] || prod.tonos?.[0] || 'Único',
    });
  };

  const confirmarPedidoMayorista = async () => {
    if (!pedidoRapido) return;

    const pMayor = getPrecioMayor(pedidoRapido.producto);
    const subtotalRapido = pMayor * cantidadRapida;

    if (subtotalRapido < MINIMO_MAYORISTA) {
      notify({
        title: 'Mínimo mayorista de $150.000',
        message: `Aumenta la cantidad para alcanzar los $${MINIMO_MAYORISTA.toLocaleString('es-CO')}.`,
        type: 'warning',
      });
      return;
    }

    if (!datosMayorista.direccion.trim()) {
      setErrorDireccionRapida(true);
      direccionRapidaRef.current?.focus();
      notify({
        title: 'Dirección requerida',
        message: 'Completa la dirección de envío para continuar.',
        type: 'warning',
      });
      return;
    }

    if (!datosMayorista.nombre.trim() || !datosMayorista.telefono.trim()) {
      notify({
        title: 'Datos incompletos',
        message: 'Verifica tu nombre y teléfono.',
        type: 'warning',
      });
      return;
    }

    setEnviandoRapido(true);
    const numRef = `MAY-${Math.floor(100000 + Math.random() * 900000)}`;

    try {
      await apiRequest('/api/pedidos', {
        method: 'POST',
        body: JSON.stringify({
          num_ref: numRef,
          pedido_detallado: [
            {
              ...pedidoRapido.producto,
              precio: pMayor,
              cantidad: cantidadRapida,
              tonoSeleccionado: pedidoRapido.tono || 'Único',
              esMayorista: true,
            },
          ],
          precio_total: subtotalRapido,
          cliente_nombre: datosMayorista.nombre.trim(),
          cliente_telefono: datosMayorista.telefono.trim(),
          direccion_envio: datosMayorista.direccion.trim(),
          estado: 'Pedido Mayorista',
        }),
      });

      const numeroDestino = (import.meta.env.VITE_WHATSAPP_PHONE || '573151635851').replace(/\D/g, '');
      const mensaje =
        `¡Hola! Quiero generar mi *Pedido Mayorista*.\n\n` +
        `*Referencia:* ${numRef}\n` +
        `*Producto:* ${pedidoRapido.producto.nombre}\n` +
        `*Tono:* ${pedidoRapido.tono || 'Único'}\n` +
        `*Cantidad:* ${cantidadRapida}\n` +
        `*Precio Mayorista Unitario:* $${pMayor.toLocaleString('es-CO')}\n` +
        `*Total a Pagar:* $${subtotalRapido.toLocaleString('es-CO')}\n\n` +
        `📍 *Datos para Envío:*\n` +
        `- Nombre: ${datosMayorista.nombre.trim()}\n` +
        `- Teléfono: ${datosMayorista.telefono.trim()}\n` +
        `- Dirección: ${datosMayorista.direccion.trim()}`;

      window.open(`https://wa.me/${numeroDestino}?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener,noreferrer');
      setPedidoRapido(null);
      setErrorDireccionRapida(false);
      notify({
        title: 'Pedido mayorista registrado',
        message: 'Tu pedido fue guardado y se abrió WhatsApp.',
        type: 'success',
      });
    } catch {
      notify({
        title: 'Error al registrar',
        message: 'No se pudo registrar el pedido mayorista.',
        type: 'error',
      });
    } finally {
      setEnviandoRapido(false);
    }
  };

  const anadirProductoAlCarrito = (prod: any, tono?: string) => {
    const precioMayor = getPrecioMayor(prod);
    const tonoElegido = tono || tonosSeleccionados[prod.id] || prod.tonos?.[0] || 'Único';
    const productoConPrecioMayor = {
      ...prod,
      precio_detal: prod.precio,
      precio: precioMayor,
      esMayorista: true,
    };

    if (typeof agregarAlCarritoContext === 'function') {
      agregarAlCarritoContext(productoConPrecioMayor, tonoElegido);
    }
    notify({
      title: 'Agregado al carrito mayorista',
      message: `${prod.nombre} (${tonoElegido}) añadido con precio al por mayor ($${precioMayor.toLocaleString('es-CO')}).`,
      type: 'success',
    });
  };

  const categoriasExtraidas = [...new Set(productos.map((p) => p.categoria_producto || 'Otros'))];
  const categoriasDisponibles = [
    'Todos',
    ...categoriasExtraidas.filter((c) => c !== 'Otros'),
    ...(categoriasExtraidas.includes('Otros') ? ['Otros'] : []),
  ];

  const filtrados = productos.filter((p) => {
    const coincideTexto = `${p.nombre} ${p.descripcion || ''} ${p.categoria_producto || ''}`
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase());
    if (!coincideTexto) return false;
    if (categoriaActiva === 'Todos') return true;
    return (p.categoria_producto || 'Otros') === categoriaActiva;
  });

  const productosRecomendados = productoModal
    ? productos
        .filter((p) => p.categoria_producto === productoModal.categoria_producto && p.id !== productoModal.id)
        .slice(0, 4)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gray-900 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-rose-600 px-3 py-1 rounded-full mb-2">
            <Tag size={12} /> Catálogo Mayorista Activo · Mínimo ${MINIMO_MAYORISTA.toLocaleString('es-CO')}
          </span>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
            Bienvenida/o, {mayorista?.nombre || 'Mayorista'} {mayorista?.apellido || ''}
          </h1>
          <p className="text-xs text-gray-300 mt-1">
            Visualiza precios al por mayor y al detal en tiempo real y genera tu pedido por WhatsApp.
          </p>
        </div>

        <button
    type="button"
    onClick={cerrarSesion}
    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-rose-600 text-xs font-bold uppercase tracking-wider transition"
  >
    <LogOut size={15} /> Cerrar sesión mayorista
  </button>

  
  </div>
  

{/* Barra inferior: Buscador + Botón Generar Pedido */}
<div className="space-y-4">
  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
    <div className="relative w-full sm:max-w-md">
      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600" />
      <input
        type="text"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar producto o categoría..."
        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-400 rounded-full text-md font-semibold focus:outline-none focus:border-gray-900"
      />
    </div>


<button
      type="button"
      onClick={manejarClickGenerarPedidoSuperior}
      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider transition shadow-md shadow-emerald-100"
    >
      <Send size={15} />
      <span>
        Generar pedido y abrir WhatsApp
        {totalCarritoActual > 0 ? ` ($${totalCarritoActual.toLocaleString('es-CO')})` : ''}
      </span>
    </button>
    
  </div>
        
      </div>

      <div className="space-y-4">
        

        <div className="flex overflow-x-auto gap-2 pb-2 justify-start md:justify-center scrollbar-hide">
          {categoriasDisponibles.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoriaActiva(cat)}
              className={`px-5 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition ${
                categoriaActiva === cat
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-500 border border-gray-200 hover:border-gray-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {cargando ? (
        <div className="flex flex-col justify-center items-center py-16 space-y-3">
          <div className="w-10 h-10 border-4 border-gray-200 border-t-rose-500 rounded-full animate-spin" />
          <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">Cargando catálogo mayorista...</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-8">
          {filtrados.map((prod) => {
            const pMayor = getPrecioMayor(prod);
            const tonoActual = tonosSeleccionados[prod.id] || prod.tonos?.[0] || 'Único';

            return (
              <div
                key={prod.id}
                className="bg-white flex flex-col group border border-gray-100 rounded-2xl p-2.5 hover:shadow-xl transition-all duration-300 relative"
              >
                <div
                  onClick={() => setProductoModal(prod)}
                  className="relative overflow-hidden aspect-[4/5] bg-gray-50 rounded-xl mb-4 cursor-pointer"
                >
                  <img
                    src={resolveImageUrl(prod.imagen)}
                    alt={prod.nombre}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?q=80&w=600';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-gray-900/90 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white">
                    Mayorista
                  </span>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-white text-gray-800 text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider transition shadow-sm">
                      Ver Detalles
                    </span>
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-400 tracking-wider">
                      {prod.categoria_producto || 'Catálogo'}
                    </span>
                    <h3
                      onClick={() => setProductoModal(prod)}
                      className="font-bold text-sm text-gray-900 uppercase tracking-wide mt-1 cursor-pointer hover:text-rose-600 transition"
                    >
                      {prod.nombre}
                    </h3>

                    <div className="mt-2 bg-rose-50/70 border border-rose-100 rounded-xl p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-gray-500">
                        <span className="font-semibold uppercase">Detal:</span>
                        <span className="line-through font-semibold">
                          ${Number(prod.precio || 0).toLocaleString('es-CO')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-black text-rose-600">
                        <span className="text-[11px] uppercase">Al por mayor:</span>
                        <span>${pMayor.toLocaleString('es-CO')}</span>
                      </div>
                    </div>

                    {Array.isArray(prod.tonos) && prod.tonos.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                          Variación de Tono:
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {prod.tonos.map((tono: string) => (
                            <button
                              key={tono}
                              type="button"
                              onClick={() => setTonosSeleccionados({ ...tonosSeleccionados, [prod.id]: tono })}
                              className={`text-[10px] font-semibold px-2.5 py-1 rounded-md uppercase transition tracking-wider border ${
                                tonoActual === tono
                                  ? 'bg-gray-900 text-white border-gray-900 shadow-sm'
                                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                              }`}
                            >
                              {tono}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => anadirProductoAlCarrito(prod, tonoActual)}
                    className="mt-5 w-full bg-rose-500 text-white py-3.5 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-rose-600 transition"
                  >
                    <ShoppingCart size={16} />
                    <span>Añadir al Carrito</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => abrirPedidoMayorista(prod, tonoActual)}
                    className="mt-2 w-full bg-fuchsia-500 text-white py-3.5 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-fuchsia-600 transition shadow-md shadow-rose-200"
                  >
                    <Send size={15} />
                    <span>Generar pedido</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL VISTA DETALLADA */}
      {productoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
            <button
              onClick={() => setProductoModal(null)}
              className="absolute top-4 right-4 p-2 bg-gray-100 rounded-full hover:bg-rose-100 hover:text-rose-600 transition z-10"
            >
              <X size={20} />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 md:p-10">
              <div className="aspect-square bg-gray-50 rounded-2xl overflow-hidden">
                <img
                  src={resolveImageUrl(productoModal.imagen)}
                  alt={productoModal.nombre}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?q=80&w=600';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-col justify-center space-y-5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-rose-500">
                    {productoModal.categoria_producto}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-gray-900 uppercase tracking-tight mt-2">
                    {productoModal.nombre}
                  </h2>

                  <div className="mt-3 bg-rose-50 border border-rose-100 rounded-2xl p-4 space-y-1.5">
                    <div className="flex justify-between text-xs text-gray-500">
                      <span className="font-bold uppercase">Precio Detal:</span>
                      <span className="line-through font-semibold">
                        ${Number(productoModal.precio || 0).toLocaleString('es-CO')}
                      </span>
                    </div>
                    <div className="flex justify-between text-lg font-black text-rose-600">
                      <span className="text-xs uppercase self-center">Precio Mayorista:</span>
                      <span>${getPrecioMayor(productoModal).toLocaleString('es-CO')}</span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-gray-500 leading-relaxed">
                  {productoModal.descripcion || 'Sin descripción disponible.'}
                </p>

                {Array.isArray(productoModal.tonos) && productoModal.tonos.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Selecciona tu tono:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {productoModal.tonos.map((tono: string) => (
                        <button
                          key={tono}
                          type="button"
                          onClick={() => setTonosSeleccionados({ ...tonosSeleccionados, [productoModal.id]: tono })}
                          className={`text-xs font-bold px-4 py-2 rounded-lg uppercase transition border ${
                            (tonosSeleccionados[productoModal.id] || productoModal.tonos?.[0]) === tono
                              ? 'bg-gray-900 text-white border-gray-900'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-gray-900'
                          }`}
                        >
                          {tono}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    anadirProductoAlCarrito(productoModal, tonosSeleccionados[productoModal.id]);
                    setProductoModal(null);
                  }}
                  className="w-full bg-gray-400 text-white py-3.5 px-4 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-rose-600 transition"
                >
                  <ShoppingCart size={16} />
                  <span>Añadir al Carrito</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const tonoSel = tonosSeleccionados[productoModal.id];
                    setProductoModal(null);
                    abrirPedidoMayorista(productoModal, tonoSel);
                  }}
                  className="w-full bg-rose-500 text-white py-3.5 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-rose-600 transition shadow-md shadow-rose-200"
                >
                  <Send size={15} />
                  <span>Generar pedido y continuar por WhatsApp</span>
                </button>
              </div>
            </div>

            {productosRecomendados.length > 0 && (
              <div className="bg-gray-50 p-6 md:p-10 border-t border-gray-100">
                <h3 className="text-sm font-bold uppercase tracking-widest text-gray-900 mb-6 text-center">
                  También te puede interesar
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {productosRecomendados.map((rec) => (
                    <div
                      key={rec.id}
                      onClick={() => setProductoModal(rec)}
                      className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition"
                    >
                      <img
                        src={resolveImageUrl(rec.imagen)}
                        alt={rec.nombre}
                        className="w-full aspect-square object-cover rounded-lg mb-3"
                      />
                      <h4 className="text-[10px] font-bold uppercase text-gray-900 truncate">{rec.nombre}</h4>
                      <p className="text-[10px] text-gray-400 line-through mt-0.5">
                        Detal: ${Number(rec.precio || 0).toLocaleString('es-CO')}
                      </p>
                      <p className="text-xs text-rose-600 font-black">
                        Mayor: ${getPrecioMayor(rec).toLocaleString('es-CO')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL PEDIDO MAYORISTA (ESTILO COMPRA RÁPIDA) */}
      {pedidoRapido && (() => {
        const pMayor = getPrecioMayor(pedidoRapido.producto);
        const totalRapido = pMayor * cantidadRapida;
        const faltaRapido = Math.max(0, MINIMO_MAYORISTA - totalRapido);
        const incumpleRapido = totalRapido < MINIMO_MAYORISTA;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm transition-opacity">
            <div className="bg-white rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl relative p-6 md:p-8">
              <button
                type="button"
                onClick={() => {
                  setPedidoRapido(null);
                  setErrorDireccionRapida(false);
                }}
                className="absolute top-4 right-4 z-10 flex items-center gap-2 rounded-full bg-gray-100 px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-rose-100 hover:text-rose-600 shadow-sm"
              >
                <X size={15} />
                Seguir viendo
              </button>

              <div className="text-center mb-6 mt-8">
                <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">Pedido Mayorista</h2>
                <p className="text-xs text-gray-500 mt-1">
                  Mínimo mayorista: ${MINIMO_MAYORISTA.toLocaleString('es-CO')}
                </p>
              </div>

              <div className="flex gap-4 items-center bg-gray-50 p-4 rounded-2xl border border-gray-100 mb-5">
                <img
                  src={resolveImageUrl(pedidoRapido.producto.imagen)}
                  alt={pedidoRapido.producto.nombre}
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1">
                  <h3 className="font-bold text-xs uppercase text-gray-900">{pedidoRapido.producto.nombre}</h3>
                  <p className="text-[10px] text-gray-500 font-semibold uppercase mt-0.5">
                    Tono: {pedidoRapido.tono || 'Único'}
                  </p>
                  <p className="font-black text-rose-600 text-sm mt-1">
                    ${pMayor.toLocaleString('es-CO')} c/u
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setCantidadRapida((c) => Math.max(1, c - 1))}
                    className="font-bold px-1.5 text-sm"
                  >
                    -
                  </button>
                  <span className="text-xs font-bold w-5 text-center">{cantidadRapida}</span>
                  <button
                    type="button"
                    onClick={() => setCantidadRapida((c) => c + 1)}
                    className="font-bold px-1.5 text-sm"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    value={datosMayorista.nombre}
                    onChange={(e) => setDatosMayorista({ ...datosMayorista, nombre: e.target.value })}
                    className="w-full mt-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-rose-400"
                    placeholder="Nombre del mayorista"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">
                    Teléfono (WhatsApp)
                  </label>
                  <input
                    type="tel"
                    value={datosMayorista.telefono}
                    onChange={(e) => setDatosMayorista({ ...datosMayorista, telefono: e.target.value })}
                    className="w-full mt-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-rose-400"
                    placeholder="Teléfono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">
                    Dirección de Envío *
                  </label>
                  <input
                    ref={direccionRapidaRef}
                    type="text"
                    value={datosMayorista.direccion}
                    onChange={(e) => {
                      setDatosMayorista({ ...datosMayorista, direccion: e.target.value });
                      if (errorDireccionRapida && e.target.value.trim()) {
                        setErrorDireccionRapida(false);
                      }
                    }}
                    className={`w-full mt-1 px-4 py-3 rounded-xl text-xs font-bold focus:outline-none transition ${
                      errorDireccionRapida
                        ? 'border-2 border-red-500 bg-red-50 text-red-900 ring-2 ring-red-200 placeholder-red-400'
                        : 'bg-gray-50 border border-gray-200 text-gray-900 focus:border-rose-400'
                    }`}
                    placeholder="Ej: Calle 123 # 45-67, Barrio X"
                  />
                  {errorDireccionRapida && (
                    <p className="text-[11px] font-bold text-red-600 mt-1 ml-1">
                      La dirección de envío es obligatoria.
                    </p>
                  )}
                </div>
              </div>

              {incumpleRapido ? (
                <div className="mt-4 bg-amber-50 text-amber-900 p-3.5 rounded-xl border border-amber-200 text-xs flex items-start gap-2">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Mínimo mayorista: ${MINIMO_MAYORISTA.toLocaleString('es-CO')}
                    </p>
                    <p className="text-[11px]">
                      Subtotal actual: <strong>${totalRapido.toLocaleString('es-CO')}</strong> · Te faltan{' '}
                      <strong>${faltaRapido.toLocaleString('es-CO')}</strong>.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 bg-blue-50 text-blue-800 p-3.5 rounded-xl border border-blue-100 text-[10px] text-center font-medium leading-relaxed">
                  Subtotal mayorista: <strong>${totalRapido.toLocaleString('es-CO')}</strong>. Al confirmar, se
                  registrará tu pedido y se abrirá WhatsApp.
                </div>
              )}

              <button
                type="button"
                onClick={confirmarPedidoMayorista}
                disabled={enviandoRapido || incumpleRapido}
                className="mt-4 w-full bg-rose-500 text-white py-4 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-rose-600 transition shadow-lg shadow-rose-200 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed"
              >
                {enviandoRapido
                  ? 'Registrando...'
                  : incumpleRapido
                  ? `Mínimo $${MINIMO_MAYORISTA.toLocaleString('es-CO')}`
                  : 'Generar Pedido y Continuar por WhatsApp'}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}