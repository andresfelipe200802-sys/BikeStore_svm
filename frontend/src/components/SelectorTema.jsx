import { useTema } from '../hooks/useTema.js';
import { Icono } from './Iconos.jsx';

/**
 * Selector flotante de tema (claro / oscuro) ubicado en la esquina inferior izquierda,
 * fuera de la barra de navegación y opuesto a ToastRegion (inferior derecha).
 */
export function SelectorTema() {
  const { tema, alternarTema } = useTema();
  const esClaro = tema === 'claro';

  return (
    <button
      type="button"
      className="selector-tema-flotante"
      onClick={alternarTema}
      aria-label={esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
      title={esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
    >
      <Icono tipo={esClaro ? 'luna' : 'sol'} size={18} />
      <span className="selector-tema-etiqueta">{esClaro ? 'Oscuro' : 'Claro'}</span>
    </button>
  );
}
