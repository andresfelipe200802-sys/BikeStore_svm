import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearCOP } from '../utils/formato.js';
import { Icono, IlustracionBicicletaFallback } from './Iconos.jsx';

/**
 * Tarjeta reutilizable de producto (grilla 4:3, fallback SVG, overlay "AGOTADO" y botón deshabilitado).
 */
export function ProductCard({
  producto,
  onAgregar,
  priority = false,
  comparado = false,
  onToggleComparar,
}) {
  const [errorImagen, setErrorImagen] = useState(false);

  useEffect(() => {
    setErrorImagen(false);
  }, [producto?.imagen_url]);

  if (!producto) return null;

  const existencias = Number(producto.existencias ?? 0);
  const estaAgotado = Boolean(producto.agotado) || existencias <= 0;
  const mostrarImagen = Boolean(producto.imagen_url) && !errorImagen;

  return (
    <article className={`tarjeta-producto${estaAgotado ? ' is-agotado' : ''}`}>
      <div className="tarjeta-media">
        {mostrarImagen ? (
          <img
            src={producto.imagen_url}
            alt={producto.nombre}
            width="400"
            height="300"
            loading={priority ? undefined : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            onError={() => setErrorImagen(true)}
          />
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
          <button
            type="button"
            className={`btn btn-bloque ${estaAgotado ? 'btn-contorno' : 'btn-primario'}`}
            disabled={estaAgotado}
            onClick={() => onAgregar?.(producto)}
          >
            {!estaAgotado && <Icono tipo="carrito" size={17} />}
            <span>{estaAgotado ? 'Agotado' : 'Agregar al carrito'}</span>
          </button>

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
