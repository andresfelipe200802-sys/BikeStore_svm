import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { toHaveNoViolations } from 'vitest-axe/matchers';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { CatalogoPage } from '../src/pages/public/CatalogoPage.jsx';
import { REFRESH_UID_KEY, reiniciarEstadoSyncParaTests } from '../src/utils/refreshSync.js';

expect.extend({ toHaveNoViolations });

const PRODUCTOS_MOCK = [
  {
    id_producto: 1,
    categoria_nombre: 'Ruta',
    nombre: 'BikeStore Carbono Pro',
    descripcion: 'Cuadro monocasco ultraligero.',
    precio: '6400000.00',
    existencias: 3,
    agotado: false,
    imagen_url: 'https://cdn.example.com/carbono.jpg',
  },
  {
    id_producto: 2,
    categoria_nombre: 'Montaña',
    nombre: 'Trail Enduro Agotada',
    descripcion: 'Suspensión de largo recorrido.',
    precio: '4200000.00',
    existencias: 0,
    agotado: true,
    imagen_url: 'https://cdn.example.com/enduro.jpg',
  },
  {
    id_producto: 3,
    categoria_nombre: 'Accesorios',
    nombre: 'Casco Urbano Lite',
    descripcion: 'Ventilación 360.',
    precio: '280000.00',
    existencias: 7,
    agotado: false,
    imagen_url: '',
  },
];

describe('Catálogo Hito 1.3 (vitrina deslizable, agotados, filtros y comparador)', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    reiniciarEstadoSyncParaTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('permite deslizar entre productos, bloquea agotados, filtra, compara 2 productos y pasa axe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/categorias')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [{ id_categoria: 1, nombre: 'Ruta', descripcion: 'Ruta.' }],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            datos: PRODUCTOS_MOCK,
            meta: { page: 1, limit: 12, total: 3, total_paginas: 1 },
          }),
          { status: 200 }
        );
      })
    );

    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <main>
            <CatalogoPage />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Selección protagonista')).toBeTruthy());

    // Al seleccionar la bicicleta agotada en la tira inferior, entra desde la derecha y deshabilita compra
    const miniaturaAgotada = screen.getByRole('button', { name: /Trail Enduro Agotada/i });
    fireEvent.click(miniaturaAgotada);
    await waitFor(() =>
      expect(screen.getByText('Agotado — No disponible temporalmente')).toBeTruthy()
    );
    const btnAgotadoVitrina = screen.getByRole('button', { name: 'Agotado — No disponible' });
    expect(btnAgotadoVitrina.disabled).toBe(true);
    expect(container.querySelector('.vitrina-entrada-derecha')).toBeTruthy();

    // Regresar al primer producto activa desplazamiento desde la izquierda
    fireEvent.click(screen.getByRole('button', { name: /BikeStore Carbono Pro/i }));
    expect(container.querySelector('.vitrina-entrada-izquierda')).toBeTruthy();

    // Comparar 2 productos distintos desde la grilla (índice 1 y 2; índice 0 es la vitrina)
    const botonesComparar = screen.getAllByRole('button', { name: 'Comparar' });
    fireEvent.click(botonesComparar[1]);
    fireEvent.click(botonesComparar[2]);
    expect(screen.getByText('Comparando 2 de 2 productos')).toBeTruthy();

    // Filtro rápido "Solo disponibles" oculta el producto agotado
    fireEvent.click(screen.getByLabelText('Solo disponibles'));
    expect(screen.queryByRole('button', { name: /Trail Enduro Agotada/i })).toBeNull();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('sincroniza stock del comparador tras 409 STOCK_INSUFICIENTE, maneja error de imagen y escapa payloads XSS/ILIKE', async () => {
    localStorage.setItem(REFRESH_UID_KEY, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    let rondaProductos = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, opts) => {
        if (url.endsWith('/auth/refresh')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                token: 'jwt-cliente',
                expires_in: 900,
                rotacion_uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
                usuario: { id_usuario: 4, nombre: 'Sofía', rol: 'CLIENTE' },
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/carrito') && (!opts?.method || opts.method === 'GET')) {
          return new Response(JSON.stringify({ ok: true, datos: { items: [], total: '0.00' } }), {
            status: 200,
          });
        }
        if (url.endsWith('/carrito/items') && opts?.method === 'POST') {
          return new Response(
            JSON.stringify({
              ok: false,
              codigo: 'STOCK_INSUFICIENTE',
              mensaje: 'No hay existencias suficientes.',
            }),
            { status: 409 }
          );
        }
        if (url.includes('/categorias')) {
          return new Response(JSON.stringify({ ok: true, datos: [] }), { status: 200 });
        }
        rondaProductos += 1;
        const sinStock = url.includes('recarga') || rondaProductos >= 3;
        return new Response(
          JSON.stringify({
            ok: true,
            datos: [
              {
                id_producto: 9,
                categoria_nombre: 'Ruta',
                nombre: 'Ruta 100%_especial',
                descripcion: '<img src=x onerror=alert(1)>',
                precio: '3100000.00',
                existencias: sinStock ? 0 : 1,
                agotado: sinStock,
                imagen_url: 'https://cdn.example.com/roto.jpg',
              },
            ],
            meta: { page: 1, limit: 12, total: 1, total_paginas: 1 },
          }),
          { status: 200 }
        );
      })
    );

    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <main>
            <CatalogoPage />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getAllByText('Ruta 100%_especial').length).toBeGreaterThanOrEqual(1));

    // XSS renderizado como texto literal, nunca como elemento <img> con onerror
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    expect(container.querySelector('img[src="x"]')).toBeNull();

    // Búsqueda con caracteres especiales ILIKE %/_ funciona sin errores
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: '100%_ruta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    await waitFor(() => expect(rondaProductos).toBeGreaterThanOrEqual(2));

    // Agregar al comparador y disparar fallo de imagen
    fireEvent.click(screen.getAllByRole('button', { name: 'Comparar' })[0]);
    expect(screen.getByText('Comparando 1 de 2 productos')).toBeTruthy();
    const imgComparador = container.querySelector('.comparador-media img');
    fireEvent.error(imgComparador);
    expect(container.querySelector('.comparador-media .tarjeta-sin-imagen')).toBeTruthy();

    // Al fallar POST /carrito/items con 409 STOCK_INSUFICIENTE, recarga y sincroniza comparador a Agotado
    const rondaAntes = rondaProductos;
    fireEvent.click(screen.getAllByRole('button', { name: 'Agregar al carrito' })[0]);
    await waitFor(() => expect(rondaProductos).toBeGreaterThan(rondaAntes));
    await waitFor(() =>
      expect(container.querySelector('.comparador-acciones button')?.disabled).toBe(true)
    );
  });
});
