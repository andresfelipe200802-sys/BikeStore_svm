export const TIPOS_VIA_COLOMBIA = [
  'Calle',
  'Carrera',
  'Avenida',
  'Avenida Calle',
  'Avenida Carrera',
  'Diagonal',
  'Transversal',
  'Circular',
  'Autopista',
  'Kilómetro',
];

export const DEPARTAMENTOS_CIUDADES_COLOMBIA = {
  'Bogotá D.C.': ['Bogotá D.C.'],
  Antioquia: ['Medellín', 'Envigado', 'Itagüí', 'Bello', 'Sabaneta', 'Rionegro', 'La Estrella', 'Apartadó', 'Turbo'],
  'Valle del Cauca': ['Cali', 'Palmira', 'Jamundí', 'Yumbo', 'Tuluá', 'Buga', 'Cartago', 'Buenaventura'],
  Cundinamarca: ['Soacha', 'Chía', 'Zipaquirá', 'Cajicá', 'Mosquera', 'Funza', 'Madrid', 'Facatativá', 'Fusagasugá', 'Girardot'],
  Atlántico: ['Barranquilla', 'Soledad', 'Malambo', 'Puerto Colombia', 'Sabanalarga'],
  Santander: ['Bucaramanga', 'Floridablanca', 'Girón', 'Piedecuesta', 'Barrancabermeja', 'San Gil'],
  Bolívar: ['Cartagena', 'Turbaco', 'Arjona', 'Magangué'],
  'Norte de Santander': ['Cúcuta', 'Villa del Rosario', 'Los Patios', 'Ocaña', 'Pamplona'],
  Risaralda: ['Pereira', 'Dosquebradas', 'Santa Rosa de Cabal', 'La Virginia'],
  Caldas: ['Manizales', 'Villamaría', 'Chinchiná', 'La Dorada'],
  Quindío: ['Armenia', 'Calarcá', 'Montenegro', 'Circasia', 'Quimbaya'],
  Tolima: ['Ibagué', 'Espinal', 'Melgar', 'Honda'],
  Huila: ['Neiva', 'Pitalito', 'Garzón', 'La Plata'],
  Meta: ['Villavicencio', 'Acacías', 'Granada', 'Puerto López'],
  Boyacá: ['Tunja', 'Duitama', 'Sogamoso', 'Chiquinquirá', 'Paipa'],
  Nariño: ['Pasto', 'Ipiales', 'Tumaco'],
  Cauca: ['Popayán', 'Santander de Quilichao', 'Puerto Tejada'],
  Córdoba: ['Montería', 'Lorica', 'Cereté', 'Sahagún'],
  Magdalena: ['Santa Marta', 'Ciénaga', 'Fundación'],
  Cesar: ['Valledupar', 'Aguachica', 'Agustín Codazzi'],
  Sucre: ['Sincelejo', 'Corozal', 'Tolú'],
  'La Guajira': ['Riohacha', 'Maicao', 'Uribia'],
  Casanare: ['Yopal', 'Aguazul', 'Villanueva'],
  Caquetá: ['Florencia', 'San Vicente del Caguán'],
  Chocó: ['Quibdó', 'Istmina'],
  Arauca: ['Arauca', 'Saravena', 'Tame'],
  Putumayo: ['Mocoa', 'Puerto Asís'],
  'San Andrés y Providencia': ['San Andrés', 'Providencia'],
  Amazonas: ['Leticia'],
  Guaviare: ['San José del Guaviare'],
  Guainía: ['Inírida'],
  Vaupés: ['Mitú'],
  Vichada: ['Puerto Carreño'],
};

export const LISTA_DEPARTAMENTOS_COLOMBIA = Object.keys(DEPARTAMENTOS_CIUDADES_COLOMBIA);

/**
 * Construye una dirección legible y acotada a 255 caracteres para backend (`pedido.direccion_envio`).
 */
export function construirDireccionEnvio({
  modoManual = false,
  direccionManual = '',
  tipoVia = 'Calle',
  numeroPrincipal = '',
  numeroCruce = '',
  numeroPlaca = '',
  complemento = '',
  departamento = '',
  ciudad = '',
  ciudadPersonalizada = '',
  notas = '',
}) {
  if (modoManual) {
    return String(direccionManual || '').trim().slice(0, 255);
  }

  const via = String(tipoVia || '').trim();
  const n1 = String(numeroPrincipal || '').trim();
  const n2 = String(numeroCruce || '').trim();
  const n3 = String(numeroPlaca || '').trim();
  const comp = String(complemento || '').trim();
  const dep = String(departamento || '').trim();
  const ciu = String(ciudad === '__OTRA__' ? ciudadPersonalizada : ciudad || '').trim();
  const nota = String(notas || '').trim();

  if (!via || !n1 || !n2 || !n3) {
    return '';
  }

  let base = `${via} ${n1} # ${n2} - ${n3}`;
  if (comp) base += `, ${comp}`;
  if (ciu && dep) {
    base += ciu === dep ? `, ${ciu}` : `, ${ciu}, ${dep}`;
  } else if (dep) {
    base += `, ${dep}`;
  }
  if (nota) {
    base += ` (Ref: ${nota})`;
  }

  return base.slice(0, 255);
}
