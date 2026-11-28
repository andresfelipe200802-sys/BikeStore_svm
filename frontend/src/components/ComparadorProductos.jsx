import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearCOP } from '../utils/formato.js';
import { Icono, IlustracionBicicletaFallback } from './Iconos.jsx';

/**
 * Comparador rápido lado a lado para hasta 2 bicicletas/productos seleccionados.
 */
export function ComparadorProductos({ productos, onQuitar, onLimpiar, onAgregar }) {
  const [imagenesRotas, setImagenesRotas] = useState({});

  if (!productos || productos.length === 0) return null;

  const marcarImagenRota = (idProducto) => {
    setImagenesRotas((prev) => (prev[idProducto] ? prev : { ...prev, [idProducto]: true }));
  };

  return (
    <section
      className="comparador-panel panel"
      aria-labelledby="titulo-comparador"
    >
      <div className="comparador-cabecera">
        <div>
          <p className="antetitulo">Comparador lado a lado</p>
          <h2 id="titulo-comparador">
            Comparando {productos.length} de 2 productos
          </h2>
        </div>
        <button type="button" className="btn btn-contorno btn-pequeno" onClick={onLimpiar}>
          Limpiar comparación
        </button>
      </div>

      <div className="comparador-rejilla">
        {productos.map((prod) => {
          const existencias = Number(prod.existencias ?? 0);
          const agotado = Boolean(prod.agotado) || existencias <= 0;
          const mostrarImg = Boolean(prod.imagen_url) && !imagenesRotas[prod.id_producto];

          return (
            <article key={prod.id_producto} className="comparador-columna">
              <div className="comparador-media">
                {mostrarImg ? (
                  <img
                    src={prod.imagen_url}
                    alt={prod.nombre}
                    loading="lazy"
                    onError={() => marcarImagenRota(prod.id_producto)}
                  />
                ) : (
                  <div
                    className="tarjeta-sin-imagen"
                    role="img"
                    aria-label={`Sin imagen disponible para ${prod.nombre}`}
                  >
                    <IlustracionBicicletaFallback />
                  </div>
                )}
              </div>

              <h3>
                <Link to={`/producto/${prod.id_producto}`}>{prod.nombre}</Link>
              </h3>
              <p className="comparador-precio tabular">{formatearCOP(prod.precio)}</p>

              <dl className="comparador-tabla">
                <div>
                  <dt>Categoría</dt>
                  <dd>{prod.categoria_nombre || 'General'}</dd>
                </div>
                <div>
                  <dt>Estado</dt>
                  <dd>
                    {agotado
                      ? 'Agotado — No disponible temporalmente'
                      : `${existencias} ${existencias === 1 ? 'unidad' : 'unidades'}`}
                  </dd>
                </div>
                {prod.descripcion && (
                  <div>
                    <dt>Descripción</dt>
                    <dd>{prod.descripcion}</dd>
                  </div>
                )}
              </dl>

              <div className="comparador-acciones">
                <button
                  type="button"
                  className={`btn btn-pequeno ${agotado ? 'btn-contorno' : 'btn-primario'}`}
                  disabled={agotado}
                  onClick={() => onAgregar?.(prod)}
                >
                  <Icono tipo={agotado ? 'candado' : 'carrito'} size={15} />
                  <span>{agotado ? 'Agotado' : 'Agregar al carrito'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-contorno btn-pequeno"
                  onClick={() => onQuitar?.(prod.id_producto)}
                >
                  Quitar
                </button>
              </div>
            </article>
          );
        })}

        {productos.length === 1 && (
          <div className="comparador-vacio">
            <Icono tipo="comparar" size={24} />
            <p>Selecciona un segundo producto en la vitrina o el catálogo para comparar lado a lado.</p>
          </div>
        )}
      </div>
    </section>
  );
}
