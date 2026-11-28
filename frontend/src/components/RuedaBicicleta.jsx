/**
 * Rueda de bicicleta vectorial animada solo con CSS (sin JS de animación, sin eval, CSP-safe).
 * - Ensamblaje desde el centro (~0.9 s): neumático, aro, radios y buje celeste #38BDF8.
 * - `girando` activa un giro suave continuo (p. ej. validación/envío en curso).
 * - Con `prefers-reduced-motion: reduce` se muestra estática (ver motion.css).
 * - Es puramente decorativa (aria-hidden) y nunca intercepta clics (pointer-events: none),
 *   por lo que no bloquea ni retrasa el envío de formularios.
 */
const ANGULOS_RADIOS = Array.from({ length: 18 }, (_, i) => i * 20);

export function RuedaBicicleta({ size = 96, girando = false, className = '' }) {
  const clases = ['rueda-bici', girando ? 'rueda-bici--girando' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      className={clases}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-girando={girando ? 'true' : 'false'}
    >
      <g className="rueda-bici-giro">
        {/* Neumático con taco perimetral */}
        <circle className="rueda-bici-neumatico" cx="50" cy="50" r="44" strokeWidth="7" />
        <circle
          className="rueda-bici-taco"
          cx="50"
          cy="50"
          r="47.6"
          strokeWidth="1.6"
          strokeDasharray="2.2 3.4"
        />
        {/* Aro */}
        <circle className="rueda-bici-aro" cx="50" cy="50" r="38.6" strokeWidth="2.4" />
        {/* Radios cruzados desde el buje hasta el aro */}
        <g className="rueda-bici-radios" strokeWidth="1.1" strokeLinecap="round">
          {ANGULOS_RADIOS.map((angulo, i) => (
            <line
              key={angulo}
              x1={i % 2 === 0 ? 46 : 54}
              y1="50"
              x2="50"
              y2="12"
              transform={`rotate(${angulo} 50 50)`}
            />
          ))}
        </g>
        {/* Buje central naranja (10 % acento) */}
        <circle className="rueda-bici-buje" cx="50" cy="50" r="7.5" />
        <circle className="rueda-bici-eje" cx="50" cy="50" r="2.6" />
      </g>
    </svg>
  );
}
