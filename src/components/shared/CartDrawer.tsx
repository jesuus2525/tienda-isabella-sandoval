import { useState, useEffect, useRef } from "react";
import { Trash2, Send, Plus, Minus, ShoppingCart, AlertTriangle } from "lucide-react";
import { apiRequest, resolveImageUrl } from "../../supabase/client";
import { useNotification } from "../../context/NotificationContext";

const MINIMO_MAYORISTA = 150000;

interface CartDrawerProps {
  carrito: any[];
  setCarrito: any;
  isCarritoAbierto: boolean;
  cerrarCarrito: () => void;
}

export const CartDrawer = ({ carrito, setCarrito, isCarritoAbierto, cerrarCarrito }: CartDrawerProps) => {
  const [recomendados, setRecomendados] = useState<any[]>([]);
  const [nombreCliente, setNombreCliente] = useState("");
  const [telefonoCliente, setTelefonoCliente] = useState("");
  const [direccionEnvio, setDireccionEnvio] = useState("");
  const [errorDireccion, setErrorDireccion] = useState(false);
  const [cargando, setCargando] = useState(false);

  const direccionInputRef = useRef<HTMLInputElement | null>(null);
  const { notify } = useNotification();

  const totalCarrito = carrito.reduce((acc, item) => acc + Number(item.precio || 0) * Number(item.cantidad || 1), 0);

  const esPedidoMayorista =
    Boolean(localStorage.getItem("mayorista_token")) ||
    carrito.some((item) => Boolean(item.esMayorista));

  const faltaParaMinimo = Math.max(0, MINIMO_MAYORISTA - totalCarrito);
  const incumpleMinimoMayorista = esPedidoMayorista && totalCarrito < MINIMO_MAYORISTA;

  // Autocompletar nombre y teléfono del mayorista al abrir el carrito
  useEffect(() => {
    if (!isCarritoAbierto) return;

    try {
      const rawUser = localStorage.getItem("mayorista_user");
      if (rawUser) {
        const mayorista = JSON.parse(rawUser);
        const nombreCompleto = `${mayorista?.nombre || ""} ${mayorista?.apellido || ""}`.trim();
        if (nombreCompleto && !nombreCliente) setNombreCliente(nombreCompleto);
        if (mayorista?.telefono && !telefonoCliente) setTelefonoCliente(String(mayorista.telefono));
      }
    } catch {
      // Ignorar error de parseo
    }

    const obtenerRecomendados = async () => {
      try {
        const data = await apiRequest<any[]>("/api/productos");
        if (Array.isArray(data)) {
          setRecomendados(data.slice(0, 8));
        }
      } catch (err) {
        console.error("Error cargando recomendados:", err);
      }
    };
    obtenerRecomendados();
  }, [isCarritoAbierto]);

  const idsEnCarrito = carrito.map((item) => item.id);
  const sugerenciasFiltradas = recomendados.filter((prod) => !idsEnCarrito.includes(prod.id)).slice(0, 3);

  const modificarCantidad = (idCarrito: string, cambio: number) => {
    setCarrito(
      carrito.map((item) => {
        if (item.idCarrito === idCarrito) {
          const nuevaCantidad = item.cantidad + cambio;
          return nuevaCantidad > 0 ? { ...item, cantidad: nuevaCantidad } : item;
        }
        return item;
      })
    );
  };

  const eliminarDelCarrito = (idCarrito: string) => {
    setCarrito(carrito.filter((item) => item.idCarrito !== idCarrito));
  };

  const finalizarPedido = async () => {
    if (carrito.length === 0) {
      notify({ title: "Carrito vacío", message: "Agrega productos antes de continuar.", type: "info" });
      return;
    }

    if (incumpleMinimoMayorista) {
      notify({
        title: "Monto mínimo mayorista",
        message: `El pedido mínimo mayorista es de $${MINIMO_MAYORISTA.toLocaleString("es-CO")}. Te faltan $${faltaParaMinimo.toLocaleString("es-CO")}.`,
        type: "warning",
      });
      return;
    }

    if (!direccionEnvio.trim()) {
      setErrorDireccion(true);
      direccionInputRef.current?.focus();
      notify({
        title: "Dirección requerida",
        message: "Ingresa la dirección de envío para continuar.",
        type: "warning",
      });
      return;
    }

    if (!nombreCliente.trim() || !telefonoCliente.trim()) {
      notify({
        title: "Falta información",
        message: "Completa tu nombre y teléfono.",
        type: "warning",
      });
      return;
    }

    setCargando(true);
    try {
      const numRef = esPedidoMayorista ? `MAY-${Date.now()}` : `PED-${Date.now()}`;
      await apiRequest("/api/pedidos", {
        method: "POST",
        body: JSON.stringify({
          num_ref: numRef,
          pedido_detallado: carrito,
          precio_total: totalCarrito,
          cliente_nombre: nombreCliente.trim(),
          cliente_telefono: telefonoCliente.trim(),
          direccion_envio: direccionEnvio.trim(),
          estado: esPedidoMayorista ? "Pedido Mayorista" : "En espera",
        }),
      });

      const detalleTexto = carrito
        .map(
          (item) =>
            `• ${item.nombre}${item.tonoSeleccionado ? ` (Tono: ${item.tonoSeleccionado})` : ""} x${
              item.cantidad
            } — $${(item.precio * item.cantidad).toLocaleString("es-CO")}`
        )
        .join("\n");

      const mensaje = [
        esPedidoMayorista
          ? `Hola, quiero generar mi *Pedido Mayorista* *${numRef}*`
          : `Hola, quiero confirmar mi pedido *${numRef}*`,
        `*Cliente:* ${nombreCliente.trim()}`,
        `*Teléfono:* ${telefonoCliente.trim()}`,
        `*Dirección:* ${direccionEnvio.trim()}`,
        "",
        "*Productos:*",
        detalleTexto,
        "",
        `*Total:* $${totalCarrito.toLocaleString("es-CO")}`,
      ].join("\n");

      const numeroDestino = (import.meta.env.VITE_WHATSAPP_PHONE || "573151635851").replace(/\D/g, "");
      const urlWhatsApp = numeroDestino
        ? `https://wa.me/${numeroDestino}?text=${encodeURIComponent(mensaje)}`
        : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;

      window.open(urlWhatsApp, "_blank", "noopener,noreferrer");
      setCarrito([]);
      setDireccionEnvio("");
      setErrorDireccion(false);
      cerrarCarrito();
      notify({
        title: "Pedido registrado",
        message: "Tu pedido fue enviado y el carrito se ha vaciado.",
        type: "success",
      });
    } catch (err: any) {
      notify({
        title: "Error al registrar pedido",
        message: err?.message || "No se pudo guardar el pedido en el servidor.",
        type: "error",
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {isCarritoAbierto && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
          onClick={cerrarCarrito}
        />
      )}

      <aside
        className={`fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col ${
          isCarritoAbierto ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <div>
            <h2 className="text-base font-bold text-gray-900 tracking-wider uppercase">
              Tu Pedido ({carrito.length})
            </h2>
            {esPedidoMayorista && (
              <p className="text-[10px] font-bold uppercase text-rose-600">
                Mínimo mayorista: ${MINIMO_MAYORISTA.toLocaleString("es-CO")}
              </p>
            )}
          </div>

          <button
            onClick={cerrarCarrito}
            className="px-4 py-2 text-[10px] font-bold text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-full uppercase tracking-widest transition-all border border-transparent"
          >
            Seguir comprando X
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {carrito.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-3">
              <ShoppingCart size={40} className="text-gray-200" />
              <p className="text-xs font-semibold tracking-widest uppercase text-gray-400">
                El carrito está vacío
              </p>
            </div>
          ) : (
            <>
              {carrito.map((item) => (
                <div
                  key={item.idCarrito}
                  className="flex gap-4 items-center p-3 border border-gray-100 rounded-xl hover:shadow-sm transition bg-white"
                >
                  <div className="w-16 h-20 bg-gray-50 rounded-lg overflow-hidden shrink-0">
                    <img
                      src={resolveImageUrl(item.imagen)}
                      alt={item.nombre}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-xs text-gray-900 uppercase tracking-wide">{item.nombre}</h4>
                    {item.tonoSeleccionado && (
                      <span className="inline-block mt-1 text-[10px] bg-gray-100 text-gray-600 font-semibold px-2 py-0.5 rounded-full">
                        Tono: {item.tonoSeleccionado}
                      </span>
                    )}
                    <div className="flex items-center gap-3 mt-2">
                      <div className="flex items-center gap-2 border border-gray-200 rounded-lg p-0.5 bg-gray-50">
                        <button
                          onClick={() => modificarCantidad(item.idCarrito, -1)}
                          className="p-1 hover:bg-white rounded-md"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="text-xs font-bold w-4 text-center">{item.cantidad}</span>
                        <button
                          onClick={() => modificarCantidad(item.idCarrito, 1)}
                          className="p-1 hover:bg-white rounded-md"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <p className="text-sm font-extrabold text-rose-600">
                        ${(item.precio * item.cantidad).toLocaleString("es-CO")}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => eliminarDelCarrito(item.idCarrito)}
                    className="text-gray-300 hover:text-red-500 p-2 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}

              {sugerenciasFiltradas.length > 0 && (
                <div className="pt-6 pb-2 space-y-3">
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    ¿Te falta algo?
                  </h3>
                  {sugerenciasFiltradas.map((sug) => {
                    const precioSug = esPedidoMayorista
                      ? Number(sug.precio_al_mayor ?? sug.precio_mayor ?? sug.precio)
                      : Number(sug.precio);
                    return (
                      <div
                        key={sug.id}
                        className="flex items-center justify-between border border-gray-100 p-2.5 rounded-xl bg-gray-50/50 hover:bg-gray-50 transition"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(sug.imagen)}
                            className="w-10 h-10 object-cover rounded-md bg-white border border-gray-100"
                          />
                          <div>
                            <h4 className="text-[10px] font-bold uppercase text-gray-900 truncate w-32">
                              {sug.nombre}
                            </h4>
                            <p className="text-[10px] text-rose-500 font-bold">
                              ${precioSug.toLocaleString("es-CO")}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setCarrito([
                              ...carrito,
                              {
                                ...sug,
                                precio: precioSug,
                                esMayorista: esPedidoMayorista,
                                idCarrito: `${sug.id}-${sug.tonos?.[0] || ""}`,
                                tonoSeleccionado: sug.tonos?.[0],
                                cantidad: 1,
                              },
                            ])
                          }
                          className="text-[10px] bg-gray-900 text-white font-bold uppercase px-3 py-1.5 rounded-lg hover:bg-rose-600 transition"
                        >
                          Añadir
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {carrito.length > 0 && (
          <div className="p-6 bg-gray-50 border-t border-gray-100 space-y-4 shadow-[0_-10px_30px_rgba(0,0,0,0.02)] z-10">
            <div className="space-y-2 bg-white p-4 rounded-xl border border-gray-500 shadow-sm">
              <input
                type="text"
                placeholder="Tu Nombre Completo"
                value={nombreCliente}
                onChange={(e) => setNombreCliente(e.target.value)}
                className="w-full border border-gray-400 rounded-lg p-2.5 text-xs focus:outline-none focus:border-rose-400 bg-gray-50"
              />
              <input
                type="text"
                placeholder="Teléfono"
                value={telefonoCliente}
                onChange={(e) => setTelefonoCliente(e.target.value)}
                className="w-full border border-gray-400 rounded-lg p-2.5 text-xs focus:outline-none focus:border-rose-400 bg-gray-50"
              />
              <div>
                <input
                  ref={direccionInputRef}
                  type="text"
                  placeholder="Dirección de Envío *"
                  value={direccionEnvio}
                  onChange={(e) => {
                    setDireccionEnvio(e.target.value);
                    if (errorDireccion && e.target.value.trim()) setErrorDireccion(false);
                  }}
                  className={`w-full rounded-lg p-2.5 text-xs focus:outline-none transition ${
                    errorDireccion
                      ? "border-2 border-red-500 bg-red-50 text-red-900 ring-2 ring-red-200 placeholder-red-400"
                      : "border border-gray-400 bg-gray-50 focus:border-rose-400"
                  }`}
                />
                {errorDireccion && (
                  <p className="text-[11px] font-bold text-red-600 mt-1">
                    La dirección de envío es obligatoria.
                  </p>
                )}
              </div>
            </div>

            {incumpleMinimoMayorista && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-xs flex items-start gap-2">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Pedido mínimo mayorista: ${MINIMO_MAYORISTA.toLocaleString("es-CO")}
                  </p>
                  <p className="text-[11px]">
                    Te faltan <strong>${faltaParaMinimo.toLocaleString("es-CO")}</strong> para poder generar tu pedido.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-between items-end px-1">
              <span className="text-xs text-gray-600 font-bold uppercase tracking-wider">Subtotal</span>
              <span className="text-xl font-black text-gray-900">${totalCarrito.toLocaleString("es-CO")}</span>
            </div>

            <button
              onClick={finalizarPedido}
              disabled={cargando || incumpleMinimoMayorista}
              className="w-full bg-emerald-600 text-white py-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-700 transition shadow-lg shadow-emerald-100 rounded-xl disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed"
            >
              <Send size={16} />
              {cargando
                ? "Registrando..."
                : incumpleMinimoMayorista
                ? `Mínimo $${MINIMO_MAYORISTA.toLocaleString("es-CO")}`
                : esPedidoMayorista
                ? "Generar Pedido y Continuar por WhatsApp"
                : "Generar Pedido y Abrir WhatsApp"}
            </button>
          </div>
        )}
      </aside>
    </>
  );
};