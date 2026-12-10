import { Icono } from './Iconos.jsx';

/**
 * Control en línea para sumar, restar o quitar un producto ya agregado al carrito
 * sin tener que salir de la vitrina, el catálogo, el inicio o la ficha de producto.
 */
export function ControlCantidadCarrito({
  producto,
  cantidadEnCarrito,
  onCambiarCantidad,
  onEliminar,
  bloque = false,
  ocupado = false,
}) {
  if (!producto || cantidadEnCarrito <= 0) return null;

  const existencias = Number(producto.existencias ?? 0);
  const enMaximo = existencias > 0 && cantidadEnCarrito >= existencias;
  const esUno = cantidadEnCarrito <= 1;

  return (
    <div
      className={`control-cantidad-carrito${bloque ? ' control-cantidad-bloque' : ''}`}
      role="group"
      aria-label={`Cantidad de ${producto.nombre} en el carrito`}
    >
      <button
        type="button"
        className={`control-cantidad-btn${esUno ? ' control-cantidad-btn--peligro' : ''}`}
        disabled={ocupado}
        aria-label={
          esUno
            ? `Quitar ${producto.nombre} del carrito`
            : `Disminuir cantidad de ${producto.nombre}`
        }
        title={esUno ? 'Quitar del carrito' : 'Disminuir cantidad'}
        onClick={() =>
          esUno
            ? onEliminar?.(producto)
            : onCambiarCantidad?.(producto, cantidadEnCarrito - 1)
        }
      >
        <Icono tipo={esUno ? 'basura' : 'menos'} size={16} />
      </button>

      <span className="control-cantidad-valor tabular" aria-live="polite">
        <strong>{cantidadEnCarrito}</strong>
        {!bloque && <span className="control-cantidad-etiqueta">en carrito</span>}
      </span>

      <button
        type="button"
        className="control-cantidad-btn"
        disabled={ocupado || enMaximo}
        aria-label={`Aumentar cantidad de ${producto.nombre}`}
        title={enMaximo ? 'Máximo disponible alcanzado' : 'Aumentar cantidad'}
        onClick={() => onCambiarCantidad?.(producto, cantidadEnCarrito + 1)}
      >
        <Icono tipo="mas" size={16} />
      </button>

      {!esUno && (
        <button
          type="button"
          className="control-cantidad-btn control-cantidad-btn--peligro"
          disabled={ocupado}
          aria-label={`Quitar ${producto.nombre} del carrito`}
          title="Quitar del carrito"
          onClick={() => onEliminar?.(producto)}
        >
          <Icono tipo="basura" size={16} />
        </button>
      )}
    </div>
  );
}
