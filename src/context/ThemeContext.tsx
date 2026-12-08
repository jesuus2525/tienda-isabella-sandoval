import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { apiRequest, resolveImageUrl } from "../supabase/client";

export interface ConfigTienda {
  nombreTienda: string;
  eslogan: string;
  colorPrimario: string;
  colorTextoNombre: string;
  colorFondoPagina_adm: string;
  colorFondoTarjeta: string;
  colorFondoCatalogo: string; // NUEVO: Fondo específico del catálogo
  tipoRubro: "cosmeticos" | "ropa" | "comida" | "general";
  logoUrl: string;
  textoAnuncio: string;
  bannersPromocionales: string[]; // Supabase (JSONB) guarda arreglos nativamente sin problema
}
// 👇 mensaje x se puede borrar
const configDefecto: ConfigTienda = {
  nombreTienda: "ISABELLA SANDOVAL",
  eslogan: "makeup",
  colorPrimario: "#d331a0",
  colorTextoNombre: "#915fa8",
  colorFondoPagina_adm: "#ffffff",
  colorFondoTarjeta: "#ffffff",
  colorFondoCatalogo: "#f9fafb",
  tipoRubro: "cosmeticos",
  logoUrl: "/uploads/productos/tienda/1785463603191_logo.png",
  textoAnuncio: "⚡ ENVÍOS SEGUROS A TODO COLOMBIA | OBSEQUIO POR COMPRAS SUPERIORES A $160.000 ⚡",
  bannersPromocionales: [
    "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?q=80&w=1200&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1596462502278-27bfdc403348?q=80&w=1200&auto=format&fit=crop",
  ],
};
//// mantenemos esta version pero debemos act
interface ThemeContextType {
  config: ConfigTienda;
  actualizarConfig: (nuevaConfig: Partial<ConfigTienda>) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const normalizarConfig = (dato: any): ConfigTienda => {
  const banners = Array.isArray(dato?.bannersPromocionales) && dato.bannersPromocionales.length > 0
    ? dato.bannersPromocionales.map((b: string) => resolveImageUrl(b))
    : configDefecto.bannersPromocionales;

  return {
    ...configDefecto,
    ...dato,
    logoUrl: dato?.logoUrl ? resolveImageUrl(dato.logoUrl) : configDefecto.logoUrl,
    bannersPromocionales: banners,
  };
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState<ConfigTienda>(configDefecto);

  // 1. Cargar desde la API del VPS al iniciar
  useEffect(() => {
    const cargarConfiguracion = async () => {
      try {
        const filas = await apiRequest<any[]>("/api/configuracion");
        const itemTema = Array.isArray(filas)
          ? filas.find((f) => f.etiqueta === "tema_general")
          : null;

        if (itemTema && itemTema.dato) {
          setConfig(normalizarConfig(itemTema.dato));
          return;
        }

        await apiRequest("/api/configuracion/tema_general", {
          method: "PUT",
          body: JSON.stringify({ dato: configDefecto }),
        });
      } catch {
        setConfig(configDefecto);
      }
    };
    cargarConfiguracion();
  }, []);

  // 2. Guardar los cambios (Actualiza estado y hace Upsert en BD vía API)
  const actualizarConfig = async (nuevaConfig: Partial<ConfigTienda>) => {
    const actualizada = { ...config, ...nuevaConfig };

    // Cambia en la UI instantáneamente
    setConfig(actualizada);

    try {
      await apiRequest("/api/configuracion/tema_general", {
        method: "PUT",
        body: JSON.stringify({ dato: actualizada }),
      });
    } catch (err) {
      console.error("Error guardando configuración:", err);
    }
  };

  return (
    <ThemeContext.Provider value={{ config, actualizarConfig }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme debe usarse dentro de ThemeProvider");
  return context;
};