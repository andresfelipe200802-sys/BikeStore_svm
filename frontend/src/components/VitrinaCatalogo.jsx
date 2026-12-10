import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearCOP } from '../utils/formato.js';
import { claseEncuadreImagen } from '../utils/imagenesHover.js';
import { ControlCantidadCarrito } from './ControlCantidadCarrito.jsx';
import { Icono, IlustracionBicicletaFallback } from './Iconos.jsx';

/**
 * Vitrina principal deslizable (especificaciones2 + especificaciones3):
 * - Bicicleta protagonista en el centro sobre fondo #0B0C0E sin texto superpuesto.
 * - Tira inferior horizontal de miniaturas con desplazamiento direccional (izq <-> der),
 *   soporte táctil (swipe) y navegación por teclado (ArrowLeft / ArrowRight).
 * - Panel de características fuera de la imagen y sello/candado claro para agotados.
 */
export function VitrinaCatalogo({
  productos,
  onAgregar,
  cantidadesCarrito = {},
  onCambiarCantidad,
  onEliminar,
  comparadosIds = [],
  onToggleComparar,
}) {
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [direccion, setDireccion] = useState('ninguna');
  const [errorImagen, setErrorImagen] = useState(false);
  const swipeInicioX = useRef(null);
  const firmaProductos = (productos || []).map((p) => p.id_producto).join(',');
  const ultimaFirmaRef = useRef(firmaProductos);

  useEffect(() => {
    if (ultimaFirmaRef.current === firmaProductos) return;
    ultimaFirmaRef.current = firmaProductos;
    setIndiceActivo(0);
    setDireccion('ninguna');
    setErrorImagen(false);
  }, [firmaProductos]);

  if (!productos || productos.length === 0) return null;

  const indiceSeguro = Math.min(indiceActivo, productos.length - 1);
  const producto = productos[indiceSeguro];
  const existencias = Number(producto.existencias ?? 0);
  const estaAgotado = Boolean(producto.agotado) || existencias <= 0;
  const cantidadEnCarrito = Number(cantidadesCarrito?.[producto.id_producto] || 0);
  const mostrarImagen = Boolean(producto.imagen_url) && !errorImagen;
  const claseEncuadre = mostrarImagen ? claseEncuadreImagen(producto.imagen_url) : 'img-estudio-estandar';
  const enComparador = comparadosIds.includes(producto.id_producto);

  const seleccionarIndice = (nuevoIndice) => {
    if (nuevoIndice < 0 || nuevoIndice >= productos.length || nuevoIndice === indiceSeguro) return;
    setDireccion(nuevoIndice > indiceSeguro ? 'derecha' : 'izquierda');
    setErrorImagen(false);
    setIndiceActivo(nuevoIndice);
  };

  const manejarPointerDown = (ev) => {
    swipeInicioX.current = ev.clientX;
  };

  const manejarPointerUp = (ev) => {
    if (swipeInicioX.current === null) return;
    const delta = ev.clientX - swipeInicioX.current;
    swipeInicioX.current = null;
    if (Math.abs(delta) < 42) return;
    if (delta < 0) seleccionarIndice(indiceSeguro + 1);
    else seleccionarIndice(indiceSeguro - 1);
  };

  const manejarKeyDown = (ev) => {
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      seleccionarIndice(indiceSeguro + 1);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      seleccionarIndice(indiceSeguro - 1);
    }
  };

  const claseEntrada =
    direccion === 'derecha'
      ? 'vitrina-entrada-derecha'
      : direccion === 'izquierda'
        ? 'vitrina-entrada-izquierda'
        : '';

  return (
    <section
      className="vitrina-catalogo zona-oscura"
      aria-labelledby="titulo-vitrina"
      onKeyDown={manejarKeyDown}
    >
      <div className="vitrina-cabecera">
        <div>
          <p className="antetitulo">Vitrina interactiva</p>
          <h2 id="titulo-vitrina" className="titulo-vitrina">
            Selección protagonista
          </h2>
        </div>
        <p className="vitrina-contador tabular" aria-live="polite">
          {indiceSeguro + 1} / {productos.length} · {producto.nombre}
        </p>
      </div>

      {/* Escenario protagonista: bicicleta limpia en el centro, sin texto encima de la foto */}
      <div className="vitrina-grid">
        <div
          className="vitrina-escenario"
          onPointerDown={manejarPointerDown}
          onPointerUp={manejarPointerUp}
          onPointerCancel={() => {
            swipeInicioX.current = null;
          }}
        >
          <span className="vitrina-marca-agua" aria-hidden="true">
            {producto.categoria_nombre || 'BIKESTORE'}
          </span>

          <div key={producto.id_producto} className={`vitrina-media ${claseEntrada}`}>
            {mostrarImagen ? (
              <img
                className={claseEncuadre}
                src={producto.imagen_url}
                alt={producto.nombre}
                width="640"
                height="480"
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
          </div>
        </div>

        {/* Panel de características fuera de la bicicleta (especificaciones3) */}
        <div className="vitrina-ficha">
          {producto.categoria_nombre && (
            <p className="vitrina-categoria">{producto.categoria_nombre}</p>
          )}
          <h3 className="vitrina-nombre">{producto.nombre}</h3>
          <p className="vitrina-precio tabular">{formatearCOP(producto.precio)}</p>

          {estaAgotado ? (
            <p className="vitrina-estado vitrina-estado-agotado" role="status">
              <Icono tipo="candado" size={16} />
              <span>Agotado — No disponible temporalmente</span>
            </p>
          ) : (
            <p className="vitrina-estado vitrina-estado-disponible">
              <Icono tipo="exito" size={16} />
              <span>
                {existencias} {existencias === 1 ? 'unidad disponible' : 'unidades disponibles'}
              </span>
            </p>
          )}

          {producto.descripcion && (
            <p className="vitrina-descripcion">{producto.descripcion}</p>
          )}

          <dl className="vitrina-especs">
            <div>
              <dt>Categoría</dt>
              <dd>{producto.categoria_nombre || 'Ciclismo'}</dd>
            </div>
            <div>
              <dt>Disponibilidad</dt>
              <dd>{estaAgotado ? 'Agotado' : `${existencias} en stock`}</dd>
            </div>
          </dl>

          <div className="vitrina-acciones">
            {!estaAgotado && cantidadEnCarrito > 0 && onCambiarCantidad && onEliminar ? (
              <ControlCantidadCarrito
                producto={producto}
                cantidadEnCarrito={cantidadEnCarrito}
                onCambiarCantidad={onCambiarCantidad}
                onEliminar={onEliminar}
              />
            ) : (
              <button
                type="button"
                className={`btn ${estaAgotado ? 'btn-contorno' : 'btn-primario'}`}
                disabled={estaAgotado}
                onClick={() => onAgregar?.(producto)}
              >
                <Icono tipo={estaAgotado ? 'candado' : 'carrito'} size={17} />
                <span>{estaAgotado ? 'Agotado — No disponible' : 'Agregar al carrito'}</span>
              </button>
            )}

            <Link className="btn btn-contorno" to={`/producto/${producto.id_producto}`}>
              Ver ficha completa
            </Link>

            {onToggleComparar && (
              <button
                type="button"
                className="btn btn-contorno"
                aria-pressed={enComparador}
                onClick={() => onToggleComparar(producto)}
              >
                <Icono tipo="comparar" size={16} />
                <span>Comparar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tira inferior horizontal de miniaturas (navegación principal sin flechas invasivas) */}
      <div
        className="vitrina-miniaturas"
        role="region"
        aria-label="Selector de productos en vitrina"
      >
        {productos.map((item, idx) => {
          const itemAgotado = Boolean(item.agotado) || Number(item.existencias ?? 0) <= 0;
          const activo = idx === indiceSeguro;
          return (
            <button
              key={item.id_producto}
              type="button"
              className={`vitrina-miniatura${activo ? ' is-activa' : ''}${itemAgotado ? ' is-agotada' : ''}`}
              aria-pressed={activo}
              onClick={() => seleccionarIndice(idx)}
            >
              <span className="vitrina-miniatura-titulo">{item.nombre}</span>
              <span className="vitrina-miniatura-meta">
                {itemAgotado ? 'Agotado' : formatearCOP(item.precio)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
