import { useCallback, useEffect, useState } from 'react';

const CLAVE_TEMA = 'bikestore_tema';

function leerTemaInicial() {
  if (typeof window === 'undefined') return 'oscuro';
  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    if (guardado === 'claro' || guardado === 'oscuro') return guardado;
  } catch {
    // localStorage no disponible
  }
  return 'oscuro';
}

function aplicarTemaAlDocumento(tema) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.tema = tema;
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaColorScheme) {
    metaColorScheme.setAttribute('content', tema === 'claro' ? 'light' : 'dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', tema === 'claro' ? '#F8FAFC' : '#060A12');
  }
}

export function useTema() {
  const [tema, setTema] = useState(leerTemaInicial);

  useEffect(() => {
    aplicarTemaAlDocumento(tema);
    try {
      window.localStorage.setItem(CLAVE_TEMA, tema);
    } catch {
      // Ignora error de cuota/privacidad
    }
  }, [tema]);

  const alternarTema = useCallback(() => {
    setTema((prev) => (prev === 'claro' ? 'oscuro' : 'claro'));
  }, []);

  const seleccionarTema = useCallback((nuevoTema) => {
    if (nuevoTema === 'claro' || nuevoTema === 'oscuro') {
      setTema(nuevoTema);
    }
  }, []);

  return { tema, alternarTema, seleccionarTema };
}
