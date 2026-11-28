import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { toHaveNoViolations } from 'vitest-axe/matchers';
import { ConfirmDialog } from '../src/components/ConfirmDialog.jsx';
import { Footer } from '../src/components/Footer.jsx';
import { Navbar } from '../src/components/Navbar.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { AdminPedidosPage } from '../src/pages/admin/AdminPedidosPage.jsx';
import { AdminResumenPage } from '../src/pages/admin/AdminResumenPage.jsx';
import { AdminRetractosPage } from '../src/pages/admin/AdminRetractosPage.jsx';
import { CheckoutPage } from '../src/pages/client/CheckoutPage.jsx';
import { MisPedidosPage } from '../src/pages/client/MisPedidosPage.jsx';
import { PagoPedidoPage } from '../src/pages/client/PagoPedidoPage.jsx';
import { SolicitarRetractoPage } from '../src/pages/client/SolicitarRetractoPage.jsx';
import { CarritoPage } from '../src/pages/public/CarritoPage.jsx';
import { CatalogoPage } from '../src/pages/public/CatalogoPage.jsx';
import { InicioPage } from '../src/pages/public/InicioPage.jsx';
import { LoginPage } from '../src/pages/public/LoginPage.jsx';
import { PerfilPage } from '../src/pages/shared/PerfilPage.jsx';
import { REFRESH_UID_KEY, reiniciarEstadoSyncParaTests } from '../src/utils/refreshSync.js';
import { agregarItemVisitante } from '../src/utils/visitorCart.js';

expect.extend({ toHaveNoViolations });

describe('Accesibilidad automatizada (vitest-axe / axe-core)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    reiniciarEstadoSyncParaTests();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    reiniciarEstadoSyncParaTests();
  });

  it('Navbar no presenta violaciones de accesibilidad (anónimo y autenticado con carrito)', async () => {
    agregarItemVisitante(5, 3);
    vi.stubGlobal('fetch', vi.fn());

    const { container, unmount } = render(
      <MemoryRouter>
        <AuthProvider>
          <Navbar />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('3')).toBeTruthy();
    const resAnon = await axe(container);
    expect(resAnon).toHaveNoViolations();
    unmount();

    // Autenticado como CLIENTE con insignia en carrito
    localStorage.setItem(REFRESH_UID_KEY, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/auth/refresh')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                token: 'jwt-client',
                expires_in: 900,
                rotacion_uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
                usuario: { id_usuario: 1, nombre: 'Mateo', rol: 'CLIENTE' },
              },
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ ok: true, datos: { items: [{ id_producto: 2, cantidad: 2 }] } }),
          { status: 200 }
        );
      })
    );

    const vistaAuth = render(
      <MemoryRouter>
        <AuthProvider>
          <Navbar />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Cuenta (Mateo)')).toBeTruthy());
    const resAuth = await axe(vistaAuth.container);
    expect(resAuth).toHaveNoViolations();
  });

  it('Footer no presenta violaciones de accesibilidad', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <Footer />
        </AuthProvider>
      </MemoryRouter>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('InicioPage no presenta violaciones de accesibilidad con categorías y productos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/categorias')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [
                { id_categoria: 1, nombre: 'Bicicletas de Ruta', descripcion: 'Aerodinámica en asfalto.' },
                { id_categoria: 2, nombre: 'Cascos', descripcion: 'Protección certificada.' },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            datos: [
              {
                id_producto: 10,
                categoria_nombre: 'Bicicletas de Ruta',
                nombre: 'BikeStore Carbono Pro',
                precio: '6400000.00',
                existencias: 3,
                agotado: false,
                imagen_url: 'https://cdn.example.com/bici.jpg',
              },
              {
                id_producto: 11,
                categoria_nombre: 'Cascos',
                nombre: 'Casco Urbano Lite',
                precio: '280000.00',
                existencias: 0,
                agotado: true,
                imagen_url: '',
              },
            ],
          }),
          { status: 200 }
        );
      })
    );

    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <main>
            <InicioPage />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(screen.getAllByText('BikeStore Carbono Pro').length).toBeGreaterThanOrEqual(1)
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('LoginPage no presenta violaciones de accesibilidad', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <main>
            <LoginPage />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('CarritoPage no presenta violaciones de accesibilidad en modo visitante hidratado', async () => {
    agregarItemVisitante(7, 2);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            ok: true,
            datos: {
              id_producto: 7,
              nombre: 'Guantes Ciclismo Gel',
              precio: '95000.00',
              existencias: 8,
              agotado: false,
              imagen_url: 'https://cdn.example.com/guantes.jpg',
            },
          }),
          { status: 200 }
        )
      )
    );

    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <main>
            <CarritoPage />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Guantes Ciclismo Gel')).toBeTruthy());
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('ConfirmDialog abierto no presenta violaciones de accesibilidad', async () => {
    const { container } = render(
      <ConfirmDialog
        abierto
        titulo="¿Confirmar cancelación del pedido #15?"
        mensaje="Se restituirá el inventario de los artículos reservados."
        etiquetaConfirmar="Confirmar cancelación"
        etiquetaCancelar="Conservar pedido"
        varianteDestructiva
        onConfirmar={() => {}}
        onCancelar={() => {}}
      >
        <div className="campo">
          <label htmlFor="axe-motivo">Motivo opcional</label>
          <input id="axe-motivo" type="text" className="campo-control" />
        </div>
      </ConfirmDialog>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('CatalogoPage cumple jerarquía de encabezados (h1 -> h2 -> h3) y 0 violaciones axe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/categorias')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [{ id_categoria: 1, nombre: 'Ruta', descripcion: 'Bicicletas de ruta.' }],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            datos: [
              {
                id_producto: 22,
                categoria_nombre: 'Ruta',
                nombre: 'Ruta Aluminio Sora',
                precio: '3200000.00',
                existencias: 5,
                agotado: false,
                imagen_url: 'https://cdn.example.com/sora.jpg',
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

    await waitFor(() => expect(screen.getAllByText('Ruta Aluminio Sora').length).toBeGreaterThanOrEqual(1));
    const results = await axe(container, {
      rules: {
        'heading-order': { enabled: true },
      },
    });
    expect(results).toHaveNoViolations();
  });

  it('vistas ADMIN (AdminResumenPage, AdminPedidosPage, AdminRetractosPage) y CLIENTE (Perfil, Checkout, Pago, MisPedidos, SolicitarRetracto) pasan axe', async () => {
    const mockFetchPorRol = (rol) =>
      vi.fn(async (url) => {
        if (url.endsWith('/auth/refresh')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                token: `jwt-${rol.toLowerCase()}`,
                expires_in: 900,
                rotacion_uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
                usuario: {
                  id_usuario: 1,
                  nombre: 'Mateo',
                  primer_apellido: 'Ríos',
                  correo: 'mateo@bike.co',
                  rol,
                  tipo_documento: 'CC',
                  numero_documento: '10203040',
                  telefono: '3001234567',
                },
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/carrito')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                items: [
                  {
                    id_producto: 1,
                    nombre: 'Ruta Carbono',
                    cantidad: 1,
                    precio_unidad: '4500000.00',
                    subtotal: '4500000.00',
                  },
                ],
                total: '4500000.00',
              },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/admin/reportes/resumen')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                cantidad_pedidos: 4,
                ventas_brutas_aprobadas: '14000000.00',
                reembolsos_efectivos: '1500000.00',
                ventas_netas: '12500000.00',
                pendiente_por_reembolsar: '0.00',
                productos_mas_vendidos: [
                  { id_producto: 1, nombre: 'Ruta Carbono', unidades_netas: 3 },
                ],
              },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/admin/pedidos')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [
                {
                  id_pedido: 50,
                  cliente_nombre: 'Laura Gómez',
                  cliente_correo: 'laura@bike.co',
                  direccion_envio: 'Cra 15 # 80-10, Bogotá',
                  estado_pedido: 'PAGADO',
                  estado_reembolso_cancelacion: 'NO_APLICA',
                  fecha_pedido: '2026-11-20T14:00:00Z',
                  total: '4500000.00',
                },
              ],
              meta: { page: 1, limit: 10, total: 1, total_paginas: 1 },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/admin/retractos')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [
                {
                  id_retracto: 12,
                  id_pedido: 50,
                  cliente_nombre: 'Laura Gómez',
                  cliente_correo: 'laura@bike.co',
                  tipo_retracto: 'PARCIAL',
                  estado_retracto: 'PENDIENTE',
                  estado_reembolso: 'PENDIENTE',
                  monto_reembolso: '300000.00',
                  fecha_solicitud: '2026-11-22T10:00:00Z',
                },
              ],
              meta: { page: 1, limit: 10, total: 1, total_paginas: 1 },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/pedidos/15')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                id_pedido: 15,
                estado_pedido: 'PENDIENTE',
                fecha_expiracion: new Date(Date.now() + 600000).toISOString(),
                total: '4500000.00',
                detalles: [{ id_detalle_pedido: 1, nombre: 'Ruta Carbono', cantidad: 1, precio_unitario: '4500000.00' }],
                pagos: [
                  {
                    id_pago: 9,
                    numero_intento: 1,
                    metodo_pago: 'TARJETA',
                    referencia_simulada: 'REF00',
                    monto: '4500000.00',
                    estado_pago: 'RECHAZADO',
                    fecha_pago: '2026-11-22T10:00:00Z',
                  },
                ],
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/pedidos/25')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: {
                id_pedido: 25,
                estado_pedido: 'ENTREGADO',
                total: '4500000.00',
                detalles: [{ id_detalle_pedido: 7, nombre: 'Ruta Carbono', cantidad: 1, precio_unitario: '4500000.00' }],
                retractos: [],
              },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/pedidos')) {
          return new Response(
            JSON.stringify({
              ok: true,
              datos: [
                {
                  id_pedido: 15,
                  estado_pedido: 'PENDIENTE',
                  estado_reembolso_cancelacion: 'NO_APLICA',
                  fecha_pedido: '2026-11-22T10:00:00Z',
                  total: '4500000.00',
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ ok: true, datos: [] }), { status: 200 });
      });

    // Vistas ADMIN
    localStorage.setItem(REFRESH_UID_KEY, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    vi.stubGlobal('fetch', mockFetchPorRol('ADMIN'));
    for (const Componente of [AdminResumenPage, AdminPedidosPage, AdminRetractosPage]) {
      const { container, unmount } = render(
        <MemoryRouter>
          <AuthProvider>
            <main>
              <Componente />
            </main>
          </AuthProvider>
        </MemoryRouter>
      );
      await waitFor(() => expect(container.querySelector('.tabla-datos tbody tr')).toBeTruthy());
      const res = await axe(container);
      expect(res).toHaveNoViolations();
      unmount();
    }

    // Vistas CLIENTE
    reiniciarEstadoSyncParaTests();
    localStorage.setItem(REFRESH_UID_KEY, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    vi.stubGlobal('fetch', mockFetchPorRol('CLIENTE'));
    const vistasCliente = [
      { ruta: '/perfil', el: <PerfilPage /> },
      { ruta: '/checkout', el: <CheckoutPage /> },
      { ruta: '/pedidos', el: <MisPedidosPage /> },
      { ruta: '/pedidos/15/pago', el: <PagoPedidoPage /> },
      { ruta: '/pedidos/25/retracto', el: <SolicitarRetractoPage /> },
    ];
    for (const v of vistasCliente) {
      const { container, unmount } = render(
        <MemoryRouter initialEntries={[v.ruta]}>
          <AuthProvider>
            <main>
              <Routes>
                <Route path="/perfil" element={v.el} />
                <Route path="/checkout" element={v.el} />
                <Route path="/pedidos" element={v.el} />
                <Route path="/pedidos/:id/pago" element={v.el} />
                <Route path="/pedidos/:id/retracto" element={v.el} />
              </Routes>
            </main>
          </AuthProvider>
        </MemoryRouter>
      );
      await waitFor(() => expect(container.querySelector('h1')).toBeTruthy());
      const res = await axe(container);
      expect(res).toHaveNoViolations();
      unmount();
    }
  });
});
