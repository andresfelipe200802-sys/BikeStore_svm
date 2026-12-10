/**
 * Iconos vectoriales decorativos (aria-hidden="true") para acompañar etiquetas textuales.
 */

export function Icono({ tipo, size = 18 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };

  switch (tipo) {
    case 'exito':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5 11 15l4.5-5" />
        </svg>
      );
    case 'alerta':
      return (
        <svg {...props}>
          <path d="M12 3 2.5 19.5h19L12 3Z" />
          <path d="M12 9v5" />
          <circle cx="12" cy="17" r="0.6" fill="currentColor" />
        </svg>
      );
    case 'error':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15 9-6 6M9 9l6 6" />
        </svg>
      );
    case 'info':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <circle cx="12" cy="8" r="0.6" fill="currentColor" />
        </svg>
      );
    case 'carrito':
      return (
        <svg {...props}>
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="18" cy="20" r="1.5" />
          <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L21 7H6" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...props}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case 'cerrar':
      return (
        <svg {...props}>
          <path d="m18 6-12 12M6 6l12 12" />
        </svg>
      );
    case 'mas':
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'menos':
      return (
        <svg {...props}>
          <path d="M5 12h14" />
        </svg>
      );
    case 'basura':
      return (
        <svg {...props}>
          <path d="M3 6h18" />
          <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6M14 11v6" />
        </svg>
      );
    case 'pausa':
      return (
        <svg {...props}>
          <rect x="6" y="5" width="4" height="14" rx="1" />
          <rect x="14" y="5" width="4" height="14" rx="1" />
        </svg>
      );
    case 'reproducir':
      return (
        <svg {...props}>
          <polygon points="7 5 19 12 7 19 7 5" fill="currentColor" />
        </svg>
      );
    case 'flecha':
      return (
        <svg {...props}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case 'escudo':
      return (
        <svg {...props}>
          <path d="M12 3 4 6v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'candado':
      return (
        <svg {...props}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case 'comparar':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="7" height="16" rx="1.5" />
          <rect x="14" y="4" width="7" height="16" rx="1.5" />
        </svg>
      );
    case 'sol':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      );
    case 'luna':
      return (
        <svg {...props}>
          <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
        </svg>
      );
    case 'caja-agotado':
      return (
        <svg {...props} viewBox="0 0 32 32">
          <path d="M4.5 9.5 16 4l11.5 5.5v9.2M4.5 9.5v13L16 28l3.5-1.7M4.5 9.5 16 15l11.5-5.5M16 15v13M10.2 6.8l11.5 5.5" />
          <circle cx="24" cy="23.5" r="5.5" fill="currentColor" stroke="none" />
          <path
            d="m22 21.5 4 4m0-4-4 4"
            stroke="#060A12"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'inicio':
      return (
        <svg {...props}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case 'catalogo':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'usuario':
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      );
    case 'pedidos':
      return (
        <svg {...props}>
          <path d="M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case 'estrella':
      return (
        <svg {...props} fill="currentColor" stroke="none">
          <path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z" />
        </svg>
      );
    case 'bicicleta':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 52"
          fill="currentColor"
          aria-hidden="true"
          focusable="false"
        >
          {/* Casco aerodinámico y cabeza */}
          <path d="M31.5 6.8c4.6-2.4 10.6-1.5 12.6 2.8.8 1.8.2 4.1-1.6 5.2-2.2 1.3-5.2.8-6.6-1.2-.5-.8-.8-1.8-.8-2.8l-5.6-.4c-1.1-.1-1.3-1.4-.2-2l2.2-1.6z" />
          {/* Cuerpo del ciclista y líneas de velocidad */}
          <path d="M12.2 15.6h16.6c4.2 0 7.1 2.2 9.4 6 1.5 2.5 3.3 4.7 6.3 5.4l3.5.7c.7.2.6 1-.2 1.3-2.5 1-5.8 1.5-8.4.1-2.5-1.3-4.2-4-5.9-6.6l-11.2.4c4.5 2.2 8.7 4.2 11.4 6.6 2 1.8 2.2 4.6.8 7-1.9 3.2-5 6.2-8.4 9l-2.3-1.1c2.2-2.8 4-5.7 5-8.6.5-1.4-.2-2.5-1.6-2.8-3.6-.7-7.7-.6-10.7-1.8-2.9-1.1-4.1-3.4-3-5.8.8-1.8 2.6-3.1 4.7-4h-6.1l-4.5-1.1 4.6-1.1-5.6-1.5 5.6-1.1z" />
          {/* Cuadro estilizado y horquilla */}
          <path d="M40.6 29.8h3.6l3.4 12.2h-1.8l-3.1-9.4-10.2 8.8h-2l9.6-10.2-1.5-1.4zm-2.8 1.2c-5.8-.5-11.6.9-16.6 4.7-1.9 1.5-3.4 3.4-4.7 5.3l-1.3-.9c1.5-2.3 3.4-4.4 5.6-6.1 4.9-3.8 11.2-5.4 17.5-4.7l-.5 1.7z" />
          <path d="M27.3 43.2c-1 2.3-3.6 3.5-5.7 2.2l1.2-1.6c1.1.6 2.3.1 2.9-1l1.6.4z" />
          {/* Rueda trasera en media luna */}
          <path d="M12.8 31.4c4.8-1.6 10.2.3 12.6 4.8 2.6 4.9.8 11-4 13.7-4.7 2.7-10.8 1.1-13.8-3.6 2.8 2.4 7 2.8 10.3.7 3.7-2.3 4.8-7.2 2.4-10.8-2-3.1-5.8-4.4-9.3-3.4l1.8-1.4z" />
          {/* Rueda delantera en media luna */}
          <path d="M44.6 31.4c4.8-1.6 10.2.3 12.6 4.8 2.6 4.9.8 11-4 13.7-4.7 2.7-10.8 1.1-13.8-3.6 2.8 2.4 7 2.8 10.3.7 3.7-2.3 4.8-7.2 2.4-10.8-2-3.1-5.8-4.4-9.3-3.4l1.8-1.4z" />
        </svg>
      );
  }
}

export function LogoMarcaBS({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Arco superior dentado de plato/cadena con perforaciones de anclaje */}
      <path
        fill="#38BDF8"
        fillRule="evenodd"
        d="M17.91 17.11 L15.40 13.31 L17.88 11.37 L20.96 14.73 L22.25 13.97 L20.81 9.65 L23.70 8.42 L25.80 12.46 L27.25 12.06 L26.97 7.51 L30.08 7.07 L31.07 11.52 L32.93 11.52 L33.92 7.07 L37.03 7.51 L36.75 12.06 L38.20 12.46 L40.30 8.42 L43.19 9.65 L41.75 13.97 L43.04 14.73 L46.12 11.37 L48.60 13.31 L46.09 17.11 L43.0 20.5 A14.5 14.5 0 0 0 21.0 20.5 Z M26.15 16.23 A1.5 1.5 0 1 0 23.15 16.23 A1.5 1.5 0 1 0 26.15 16.23 Z M33.6 14.60 A1.6 1.6 0 1 0 30.4 14.60 A1.6 1.6 0 1 0 33.6 14.60 Z M40.85 16.23 A1.5 1.5 0 1 0 37.85 16.23 A1.5 1.5 0 1 0 40.85 16.23 Z"
      />
      {/* Arco inferior dentado de plato/cadena con perforaciones de anclaje */}
      <path
        fill="#38BDF8"
        fillRule="evenodd"
        d="M46.09 46.89 L48.60 50.69 L46.12 52.63 L43.04 49.27 L41.75 50.03 L43.19 54.35 L40.30 55.58 L38.20 51.54 L36.75 51.94 L37.03 56.49 L33.92 56.93 L32.93 52.48 L31.07 52.48 L30.08 56.93 L26.97 56.49 L27.25 51.94 L25.80 51.54 L23.70 55.58 L20.81 54.35 L22.25 50.03 L20.96 49.27 L17.88 52.63 L15.40 50.69 L17.91 46.89 L21.0 43.5 A14.5 14.5 0 0 0 43.0 43.5 Z M40.85 47.77 A1.5 1.5 0 1 0 37.85 47.77 A1.5 1.5 0 1 0 40.85 47.77 Z M33.6 49.40 A1.6 1.6 0 1 0 30.4 49.40 A1.6 1.6 0 1 0 33.6 49.40 Z M26.15 47.77 A1.5 1.5 0 1 0 23.15 47.77 A1.5 1.5 0 1 0 26.15 47.77 Z"
      />
      {/* Monograma geométrico central BS */}
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7.5 22.5 H24.5 C28.2 22.5 30.4 24.4 30.4 27.3 C30.4 29.4 29.2 30.9 27.3 31.6 C29.6 32.3 31 34.0 31 36.4 C31 39.6 28.6 41.5 24.6 41.5 H7.5 Z M13 26.3 V30.1 H23.4 C24.6 30.1 25.3 29.4 25.3 28.2 C25.3 27.0 24.6 26.3 23.4 26.3 Z M13 33.6 V37.7 H23.9 C25.2 37.7 25.9 36.9 25.9 35.65 C25.9 34.4 25.2 33.6 23.9 33.6 Z"
      />
      <path
        fill="currentColor"
        d="M39.5 22.5 H56.8 L54.6 26.6 H40.1 C38.8 26.6 38.1 27.2 38.1 28.2 C38.1 29.1 38.8 29.7 40.2 29.8 L49.6 30.3 C54.1 30.5 56.5 32.5 56.5 35.9 C56.5 39.5 53.7 41.5 48.8 41.5 H32.6 L34.8 37.4 H48.4 C50.1 37.4 51.0 36.8 51.0 35.8 C51.0 34.8 50.1 34.2 48.5 34.1 L39.2 33.6 C34.9 33.4 32.7 31.4 32.7 28.1 C32.7 24.5 35.2 22.5 39.5 22.5 Z"
      />
    </svg>
  );
}

export function IlustracionBicicletaFallback({ size = 88 }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.8)}
      viewBox="0 0 64 52"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M31.5 6.8c4.6-2.4 10.6-1.5 12.6 2.8.8 1.8.2 4.1-1.6 5.2-2.2 1.3-5.2.8-6.6-1.2-.5-.8-.8-1.8-.8-2.8l-5.6-.4c-1.1-.1-1.3-1.4-.2-2l2.2-1.6z" />
      <path d="M12.2 15.6h16.6c4.2 0 7.1 2.2 9.4 6 1.5 2.5 3.3 4.7 6.3 5.4l3.5.7c.7.2.6 1-.2 1.3-2.5 1-5.8 1.5-8.4.1-2.5-1.3-4.2-4-5.9-6.6l-11.2.4c4.5 2.2 8.7 4.2 11.4 6.6 2 1.8 2.2 4.6.8 7-1.9 3.2-5 6.2-8.4 9l-2.3-1.1c2.2-2.8 4-5.7 5-8.6.5-1.4-.2-2.5-1.6-2.8-3.6-.7-7.7-.6-10.7-1.8-2.9-1.1-4.1-3.4-3-5.8.8-1.8 2.6-3.1 4.7-4h-6.1l-4.5-1.1 4.6-1.1-5.6-1.5 5.6-1.1z" />
      <path d="M40.6 29.8h3.6l3.4 12.2h-1.8l-3.1-9.4-10.2 8.8h-2l9.6-10.2-1.5-1.4zm-2.8 1.2c-5.8-.5-11.6.9-16.6 4.7-1.9 1.5-3.4 3.4-4.7 5.3l-1.3-.9c1.5-2.3 3.4-4.4 5.6-6.1 4.9-3.8 11.2-5.4 17.5-4.7l-.5 1.7z" />
      <path d="M27.3 43.2c-1 2.3-3.6 3.5-5.7 2.2l1.2-1.6c1.1.6 2.3.1 2.9-1l1.6.4z" />
      <path d="M12.8 31.4c4.8-1.6 10.2.3 12.6 4.8 2.6 4.9.8 11-4 13.7-4.7 2.7-10.8 1.1-13.8-3.6 2.8 2.4 7 2.8 10.3.7 3.7-2.3 4.8-7.2 2.4-10.8-2-3.1-5.8-4.4-9.3-3.4l1.8-1.4z" />
      <path d="M44.6 31.4c4.8-1.6 10.2.3 12.6 4.8 2.6 4.9.8 11-4 13.7-4.7 2.7-10.8 1.1-13.8-3.6 2.8 2.4 7 2.8 10.3.7 3.7-2.3 4.8-7.2 2.4-10.8-2-3.1-5.8-4.4-9.3-3.4l1.8-1.4z" />
    </svg>
  );
}
