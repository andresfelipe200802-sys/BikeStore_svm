import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RegistroPage } from '../src/pages/public/RegistroPage.jsx';
import { construirDireccionEnvio } from '../src/utils/colombiaGeografia.js';

const mockRegistrarCliente = vi.fn().mockResolvedValue({
  usuario: { nombre: 'Andrés' },
  ajustesFusion: [],
});

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    estaAutenticado: false,
    esAdmin: false,
    registrarCliente: mockRegistrarCliente,
  }),
}));

describe('Asistente de dirección colombiana y Términos en Registro', () => {
  afterEach(() => {
    cleanup();
    mockRegistrarCliente.mockClear();
  });

  it('construye la dirección colombiana formateada y acotada a 255 caracteres', () => {
    const dir = construirDireccionEnvio({
      tipoVia: 'Calle',
      numeroPrincipal: '86',
      numeroCruce: '866',
      numeroPlaca: '323',
      complemento: 'Apto 402',
      departamento: 'Cundinamarca',
      ciudad: 'Chía',
      notas: 'Portería norte',
    });
    expect(dir).toBe('Calle 86 # 866 - 323, Apto 402, Chía, Cundinamarca (Ref: Portería norte)');

    const dirBogota = construirDireccionEnvio({
      tipoVia: 'Carrera',
      numeroPrincipal: '15',
      numeroCruce: '80',
      numeroPlaca: '20',
      departamento: 'Bogotá D.C.',
      ciudad: 'Bogotá D.C.',
    });
    expect(dirBogota).toBe('Carrera 15 # 80 - 20, Bogotá D.C.');
  });

  it('exige aceptar Términos y Política de Datos en RegistroPage y permite aceptarlos desde el modal', async () => {
    render(
      <MemoryRouter>
        <RegistroPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Número de documento/i), { target: { value: '1012345678' } });
    fireEvent.change(screen.getByLabelText(/^Nombre/i), { target: { value: 'Andrés' } });
    fireEvent.change(screen.getByLabelText(/Primer apellido/i), { target: { value: 'Gómez' } });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), { target: { value: '3001234567' } });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), { target: { value: 'andres@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), { target: { value: 'ClaveSegura2026*' } });

    // Sin marcar el checkbox debe bloquear el envío
    fireEvent.click(screen.getByRole('button', { name: /Crear mi cuenta e ingresar/i }));
    expect(await screen.findByText(/Debes aceptar los Términos y condiciones/i)).toBeTruthy();
    expect(mockRegistrarCliente).not.toHaveBeenCalled();

    // Abrir modal de Términos y condiciones y confirmar aceptación
    fireEvent.click(screen.getByRole('button', { name: /Términos y condiciones/i }));
    expect(await screen.findByText(/Términos y condiciones de BikeStore/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Aceptar y cerrar/i }));

    const check = screen.getByRole('checkbox');
    expect(check.checked).toBe(true);

    // Ahora sí permite enviar
    fireEvent.click(screen.getByRole('button', { name: /Crear mi cuenta e ingresar/i }));
    await vi.waitFor(() => {
      expect(mockRegistrarCliente).toHaveBeenCalledTimes(1);
    });
  });
});
