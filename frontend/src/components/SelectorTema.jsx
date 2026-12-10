import { useTema } from '../hooks/useTema.js';
import { Icono } from './Iconos.jsx';

/**
 * Selector flotante circular de tema (Claro / Oscuro) ubicado en la esquina inferior izquierda.
 * Muestra un único botón circular con el ícono del modo actual (luna en oscuro, sol en claro)
 * y alterna al modo opuesto al pulsarlo.
 */
export function SelectorTema() {
  const { tema, alternarTema } = useTema();
  const esClaro = tema === 'claro';

  return (
    <button
      type="button"
      className="selector-tema-flotante"
      onClick={alternarTema}
      aria-pressed={esClaro}
      aria-label={esClaro ? 'Modo claro activo. Cambiar a modo oscuro' : 'Modo oscuro activo. Cambiar a modo claro'}
      title={esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
    >
      <Icono tipo={esClaro ? 'sol' : 'luna'} size={20} />
    </button>
  );
}
