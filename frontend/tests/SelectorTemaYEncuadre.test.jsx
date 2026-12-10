import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { toHaveNoViolations } from 'vitest-axe/matchers';
import { SelectorTema } from '../src/components/SelectorTema.jsx';
import { claseEncuadreImagen } from '../src/utils/imagenesHover.js';

expect.extend({ toHaveNoViolations });

describe('SelectorTema y claseEncuadreImagen', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.tema;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete document.documentElement.dataset.tema;
  });

  it('muestra un único botón circular sin texto que alterna entre modo oscuro y claro sin violaciones axe', async () => {
    const { container } = render(<SelectorTema />);

    const btn = screen.getByRole('button');
    expect(btn.textContent).toBe('');
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(btn);
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(btn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(btn);
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('clasifica correctamente el encuadre según proporción de foto Poseidon vs GW/CaliBike', () => {
    expect(
      claseEncuadreImagen(
        'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBBLANCAGENERAL.jpg?v=1787070836&width=1280'
      )
    ).toBe('img-estudio-vertical-cover');

    expect(
      claseEncuadreImagen(
        'https://poseidonbogota.com/cdn/shop/files/sillin-gw-lapize-ergonomico-ruta-mtb_1.jpg?v=1775844342&width=1280'
      )
    ).toBe('img-estudio-vertical-contain');

    expect(
      claseEncuadreImagen(
        'https://poseidonbogota.com/cdn/shop/files/Astra_negro_cenital.jpg?v=1778195584&width=1280'
      )
    ).toBe('img-estudio-vertical-contain');

    expect(
      claseEncuadreImagen(
        'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/79d9b0b3-acfd-4f3e-9d01-f2cd0e78e1e6_1.jpg?v=1782130506'
      )
    ).toBe('img-estudio-estandar');

    expect(
      claseEncuadreImagen(
        'https://calibike.co/wp-content/uploads/2025/07/D_871518-MCO71282826561_082023-F.jpg'
      )
    ).toBe('img-estudio-estandar');
  });
});
