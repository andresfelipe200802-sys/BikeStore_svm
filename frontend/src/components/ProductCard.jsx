import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearCOP } from '../utils/formato.js';
import { claseEncuadreImagen, obtenerImagenHover } from '../utils/imagenesHover.js';
import { ControlCantidadCarrito } from './ControlCantidadCarrito.jsx';
import { Icono, IlustracionBicicletaFallback } from './Iconos.jsx';

/**
 * Tarjeta reutilizable de producto (grilla 4:3, efecto 3D pop-out + doble ángulo al hover,
 * fallback SVG, overlay "AGOTADO" y botón deshabilitado).
 */
export function ProductCard({
  producto,
  onAgregar,
  cantidadEnCarrito = 0,
  onCambiarCantidad,
  onEliminar,
  priority = false,
  comparado = false,
  onToggleComparar,
}) {
  const [errorImagen, setErrorImagen] = useState(false);
  const [errorHoverImagen, setErrorHoverImagen] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    setErrorImagen(false);
    setErrorHoverImagen(false);
  }, [producto?.imagen_url]);

  if (!producto) return null;

  const existencias = Number(producto.existencias ?? 0);
  const estaAgotado = Boolean(producto.agotado) || existencias <= 0;
  const mostrarImagen = Boolean(producto.imagen_url) && !errorImagen;
  const clasePrincipal = mostrarImagen ? claseEncuadreImagen(producto.imagen_url) : 'img-estudio-estandar';
  const hoverImagenUrl = mostrarImagen ? obtenerImagenHover(producto.imagen_url) : null;
  const tieneHoverImagen = Boolean(hoverImagenUrl) && !errorHoverImagen;
  const claseHover = tieneHoverImagen ? claseEncuadreImagen(hoverImagenUrl) : 'img-estudio-estandar';

  const manejarPointerMove = (ev) => {
    if (estaAgotado || ev.pointerType === 'touch') return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.max(-0.5, Math.min(0.5, (ev.clientX - rect.left) / rect.width - 0.5));
    const py = Math.max(-0.5, Math.min(0.5, (ev.clientY - rect.top) / rect.height - 0.5));

    el.style.setProperty('--tilt-x', `${(-py * 10).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(px * 12).toFixed(2)}deg`);
    el.style.setProperty('--pop-x', `${(px * 8).toFixed(2)}px`);
    el.style.setProperty('--pop-y', `${(py * 5).toFixed(2)}px`);
    el.style.setProperty('--brillo-x', `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--brillo-y', `${((py + 0.5) * 100).toFixed(1)}%`);
  };

  const manejarPointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.removeProperty('--tilt-x');
    el.style.removeProperty('--tilt-y');
    el.style.removeProperty('--pop-x');
    el.style.removeProperty('--pop-y');
    el.style.removeProperty('--brillo-x');
    el.style.removeProperty('--brillo-y');
  };

  return (
    <article
      ref={cardRef}
      className={`tarjeta-producto${estaAgotado ? ' is-agotado' : ''}${tieneHoverImagen ? ' tiene-doble-angulo' : ''}`}
      onPointerMove={manejarPointerMove}
      onPointerLeave={manejarPointerLeave}
    >
      <div className="tarjeta-media">
        {mostrarImagen ? (
          <div className="tarjeta-media-escenario tarjeta-media-escenario--foto">
            <div className="tarjeta-media-3d">
              <img
                className={`tarjeta-img-principal ${clasePrincipal}`}
                src={producto.imagen_url}
                alt={producto.nombre}
                width="400"
                height="300"
                loading={priority ? undefined : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                onError={() => setErrorImagen(true)}
              />
              {tieneHoverImagen && (
                <img
                  className={`tarjeta-img-hover ${claseHover}`}
                  src={hoverImagenUrl}
                  alt=""
                  aria-hidden="true"
                  width="400"
                  height="300"
                  loading="lazy"
                  fetchPriority="low"
                  onError={() => setErrorHoverImagen(true)}
                />
              )}
              <span className="tarjeta-brillo-3d" aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div
            className="tarjeta-sin-imagen"
            role="img"
            aria-label={`Sin imagen disponible para ${producto.nombre}`}
          >
            <IlustracionBicicletaFallback />
          </div>
        )}

        {estaAgotado && (
          <div className="tarjeta-agotado-overlay" role="status">
            <div className="tarjeta-agotado-linea" aria-hidden="true">
              <span className="tarjeta-agotado-trazo" />
              <Icono tipo="caja-agotado" size={38} />
              <span className="tarjeta-agotado-trazo" />
            </div>
            <span className="tarjeta-agotado-texto">Agotado</span>
          </div>
        )}
      </div>

      <div className="tarjeta-cuerpo">
        {producto.categoria_nombre && <p className="tarjeta-etiqueta">{producto.categoria_nombre}</p>}

        <h3 className="tarjeta-titulo">
          <Link to={`/producto/${producto.id_producto}`}>{producto.nombre}</Link>
        </h3>

        <p className="tarjeta-precio">{formatearCOP(producto.precio)}</p>
        <p className="tarjeta-existencias">
          {estaAgotado
            ? 'Sin existencias disponibles'
            : `${existencias} ${existencias === 1 ? 'unidad disponible' : 'unidades disponibles'}`}
        </p>

        <div className="tarjeta-accion">
          {!estaAgotado && cantidadEnCarrito > 0 && onCambiarCantidad && onEliminar ? (
            <ControlCantidadCarrito
              producto={producto}
              cantidadEnCarrito={cantidadEnCarrito}
              onCambiarCantidad={onCambiarCantidad}
              onEliminar={onEliminar}
              bloque
            />
          ) : (
            <button
              type="button"
              className={`btn btn-bloque ${estaAgotado ? 'btn-contorno' : 'btn-primario'}`}
              disabled={estaAgotado}
              onClick={() => onAgregar?.(producto)}
            >
              {!estaAgotado && <Icono tipo="carrito" size={17} />}
              <span>{estaAgotado ? 'Agotado' : 'Agregar al carrito'}</span>
            </button>
          )}

          {onToggleComparar && (
            <button
              type="button"
              className="btn btn-contorno btn-bloque btn-pequeno"
              aria-pressed={comparado}
              onClick={() => onToggleComparar(producto)}
            >
              <Icono tipo="comparar" size={15} />
              <span>Comparar</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
