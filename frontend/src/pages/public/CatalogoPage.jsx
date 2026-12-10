import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { catalogoApi } from '../../api/client.js';
import { ComparadorProductos } from '../../components/ComparadorProductos.jsx';
import { Icono } from '../../components/Iconos.jsx';
import { Paginacion } from '../../components/Paginacion.jsx';
import { ProductCard } from '../../components/ProductCard.jsx';
import { VitrinaCatalogo } from '../../components/VitrinaCatalogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTituloPagina } from '../../hooks/useTituloPagina.js';
import {
  actualizarCantidadProductoEnCarrito,
  agregarProductoAlCarrito,
  eliminarProductoDelCarrito,
} from '../../utils/carritoHelper.js';

function coincideRangoPrecio(precioRaw, rango) {
  if (!rango) return true;
  const precio = Number(precioRaw || 0);
  if (rango === 'bajo') return precio <= 500000;
  if (rango === 'medio') return precio > 500000 && precio <= 3000000;
  if (rango === 'alto') return precio > 3000000;
  return true;
}

export function CatalogoPage({ onNotificar }) {
  useTituloPagina('Catálogo', {
    descripcion:
      'Catálogo BikeStore de bicicletas, cascos, repuestos y equipamiento con precios transparentes en pesos colombianos (COP).',
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    estaAutenticado,
    esAdmin,
    cantidadesCarrito,
    setCantidadCarrito,
    sincronizarItemsCarrito,
  } = useAuth();

  const idCategoriaUrl = searchParams.get('id_categoria') || '';
  const qUrl = searchParams.get('q') || '';
  const ordenUrl = searchParams.get('orden_precio') || '';
  const pageUrl = Math.max(1, Number(searchParams.get('page') || 1));

  const [textoBusqueda, setTextoBusqueda] = useState(qUrl);
  const [ordenPrecio, setOrdenPrecio] = useState(ordenUrl);
  const [rangoPrecio, setRangoPrecio] = useState('');
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const [comparados, setComparados] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recargaTick, setRecargaTick] = useState(0);

  useEffect(() => {
    setTextoBusqueda(qUrl);
    setOrdenPrecio(ordenUrl);
  }, [qUrl, ordenUrl]);

  useEffect(() => {
    const controller = new AbortController();
    catalogoApi
      .categorias({ signal: controller.signal })
      .then((r) => setCategorias(r?.datos || []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let activo = true;
    setCargando(true);
    setError('');

    catalogoApi
      .productos(
        {
          id_categoria: idCategoriaUrl,
          q: qUrl,
          orden_precio: ordenUrl,
          page: pageUrl,
          limit: 12,
        },
        { signal: controller.signal }
      )
      .then((resp) => {
        if (!activo) return;
        const lista = resp?.datos || [];
        setProductos(lista);
        setMeta(resp?.meta || null);
        // Sincroniza comparados con datos frescos de PostgreSQL (stock, agotado y precio)
        if (lista.length > 0) {
          const porId = new Map(lista.map((p) => [p.id_producto, p]));
          setComparados((prev) => prev.map((item) => porId.get(item.id_producto) || item));
        }
      })
      .catch((err) => {
        if (!activo || err?.name === 'AbortError') return;
        setError(err?.mensaje || 'No pudimos cargar los productos.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
      controller.abort();
    };
  }, [idCategoriaUrl, qUrl, ordenUrl, pageUrl, recargaTick]);

  const productosFiltrados = useMemo(
    () =>
      productos.filter((prod) => {
        if (soloDisponibles && (Boolean(prod.agotado) || Number(prod.existencias ?? 0) <= 0)) {
          return false;
        }
        return coincideRangoPrecio(prod.precio, rangoPrecio);
      }),
    [productos, soloDisponibles, rangoPrecio]
  );

  const comparadosIds = useMemo(
    () => comparados.map((p) => p.id_producto),
    [comparados]
  );

  const actualizarFiltrosUrl = (cambios) => {
    const next = new URLSearchParams(searchParams);
    for (const [clave, valor] of Object.entries(cambios)) {
      const texto = valor === undefined || valor === null ? '' : String(valor).trim();
      if (!texto) next.delete(clave);
      else next.set(clave, texto);
    }
    setSearchParams(next);
  };

  const manejarBuscar = (ev) => {
    ev.preventDefault();
    actualizarFiltrosUrl({
      q: textoBusqueda,
      orden_precio: ordenPrecio,
      page: '1',
    });
  };

  const limpiarFiltros = () => {
    setTextoBusqueda('');
    setOrdenPrecio('');
    setRangoPrecio('');
    setSoloDisponibles(false);
    setSearchParams({});
  };

  const manejarToggleComparar = (producto) => {
    setComparados((prev) => {
      const existe = prev.some((p) => p.id_producto === producto.id_producto);
      if (existe) return prev.filter((p) => p.id_producto !== producto.id_producto);
      if (prev.length >= 2) {
        onNotificar?.('info', 'Comparando los 2 productos más recientes seleccionados.');
        return [prev[1], producto];
      }
      return [...prev, producto];
    });
  };

  const manejarAgregar = async (producto) => {
    const ok = await agregarProductoAlCarrito({
      producto,
      cantidad: 1,
      estaAutenticado,
      esAdmin,
      setCantidadCarrito,
      sincronizarItemsCarrito,
      notificar: onNotificar,
    });
    if (!ok) {
      setRecargaTick((t) => t + 1);
    }
    return ok;
  };

  const manejarCambiarCantidad = async (producto, nuevaCantidad) => {
    const ok = await actualizarCantidadProductoEnCarrito({
      producto,
      nuevaCantidad,
      estaAutenticado,
      esAdmin,
      setCantidadCarrito,
      sincronizarItemsCarrito,
      notificar: onNotificar,
    });
    if (!ok) {
      setRecargaTick((t) => t + 1);
    }
    return ok;
  };

  const manejarEliminar = async (producto) =>
    eliminarProductoDelCarrito({
      producto,
      estaAutenticado,
      esAdmin,
      setCantidadCarrito,
      sincronizarItemsCarrito,
      notificar: onNotificar,
    });

  const hayFiltrosActivos = Boolean(
    idCategoriaUrl || qUrl || ordenUrl || rangoPrecio || soloDisponibles
  );

  return (
    <section className="contenedor seccion">
        <div className="seccion-encabezado">
          <div>
            <p className="antetitulo">Bicicletas y equipamiento</p>
            <h1 className="titulo-seccion">Catálogo de productos</h1>
          </div>
          <p>Explora bicicletas, cascos y accesorios con inventario disponible en tiempo real.</p>
        </div>

        {categorias.length > 0 && (
          <div className="pestanas-categoria" role="group" aria-label="Filtrar por categoría">
            <button
              type="button"
              className="pestana-btn"
              aria-pressed={idCategoriaUrl === ''}
              onClick={() => actualizarFiltrosUrl({ id_categoria: '', page: '1' })}
            >
              Todas
            </button>
            {categorias.map((cat) => (
              <button
                key={cat.id_categoria}
                type="button"
                className="pestana-btn"
                aria-pressed={idCategoriaUrl === String(cat.id_categoria)}
                onClick={() =>
                  actualizarFiltrosUrl({ id_categoria: String(cat.id_categoria), page: '1' })
                }
              >
                {cat.nombre}
              </button>
            ))}
          </div>
        )}

        <search>
          <form className="filtros-barra" onSubmit={manejarBuscar}>
            <div className="campo">
              <label htmlFor="filtro-q">Buscar producto</label>
              <input
                id="filtro-q"
                name="q"
                type="search"
                className="campo-control"
                value={textoBusqueda}
                onChange={(ev) => setTextoBusqueda(ev.target.value)}
                maxLength={100}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Ej. ruta, casco, luces..."
              />
            </div>

            <div className="campo">
              <label htmlFor="filtro-orden">Ordenar por precio</label>
              <select
                id="filtro-orden"
                name="orden_precio"
                className="campo-control"
                value={ordenPrecio}
                onChange={(ev) => setOrdenPrecio(ev.target.value)}
              >
                <option value="">Más recientes primero</option>
                <option value="asc">Menor a mayor precio</option>
                <option value="desc">Mayor a menor precio</option>
              </select>
            </div>

            <div className="campo">
              <label htmlFor="filtro-rango">Rango de precio</label>
              <select
                id="filtro-rango"
                name="rango_precio"
                className="campo-control"
                value={rangoPrecio}
                onChange={(ev) => setRangoPrecio(ev.target.value)}
              >
                <option value="">Todos los precios</option>
                <option value="bajo">Hasta $500.000</option>
                <option value="medio">$500.000 – $3.000.000</option>
                <option value="alto">Más de $3.000.000</option>
              </select>
            </div>

            <label className="filtro-check">
              <input
                type="checkbox"
                checked={soloDisponibles}
                onChange={(ev) => setSoloDisponibles(ev.target.checked)}
              />
              <span>Solo disponibles</span>
            </label>

            <button type="submit" className="btn btn-primario">
              Filtrar
            </button>
            {hayFiltrosActivos && (
              <button type="button" className="btn btn-contorno" onClick={limpiarFiltros}>
                Limpiar filtros
              </button>
            )}
          </form>
        </search>

        {error && (
          <div className="alerta alerta-error" role="alert" style={{ marginBottom: '1.5rem' }}>
            <Icono tipo="error" size={20} />
            <p>{error}</p>
          </div>
        )}

        {cargando ? (
          <div className="grilla-productos">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="esqueleto esqueleto-tarjeta" aria-hidden="true" />
            ))}
          </div>
        ) : productosFiltrados.length > 0 ? (
          <>
            <VitrinaCatalogo
              productos={productosFiltrados}
              onAgregar={manejarAgregar}
              cantidadesCarrito={cantidadesCarrito}
              onCambiarCantidad={manejarCambiarCantidad}
              onEliminar={manejarEliminar}
              comparadosIds={comparadosIds}
              onToggleComparar={manejarToggleComparar}
            />

            <ComparadorProductos
              productos={comparados}
              onAgregar={manejarAgregar}
              onQuitar={(id) =>
                setComparados((prev) => prev.filter((item) => item.id_producto !== id))
              }
              onLimpiar={() => setComparados([])}
            />

            <h2 className="sr-only">Listado de productos</h2>
            <div className="grilla-productos">
              {productosFiltrados.map((prod) => (
                <ProductCard
                  key={prod.id_producto}
                  producto={prod}
                  onAgregar={manejarAgregar}
                  cantidadEnCarrito={Number(cantidadesCarrito?.[prod.id_producto] || 0)}
                  onCambiarCantidad={manejarCambiarCantidad}
                  onEliminar={manejarEliminar}
                  comparado={comparadosIds.includes(prod.id_producto)}
                  onToggleComparar={manejarToggleComparar}
                />
              ))}
            </div>
            <Paginacion
              meta={meta}
              onCambiarPagina={(nueva) => actualizarFiltrosUrl({ page: String(nueva) })}
            />
          </>
        ) : (
          <div className="estado-vacio">
            <p>No encontramos productos que coincidan con tu búsqueda actual.</p>
            <button type="button" className="btn btn-contorno" onClick={limpiarFiltros}>
              Mostrar todo el catálogo
            </button>
          </div>
        )}
    </section>
  );
}
