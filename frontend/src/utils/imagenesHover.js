/**
 * Pares de imagen principal -> imagen de segundo ángulo (perspectiva 3/4)
 * para activar la transición estilo estudio al pasar el puntero.
 */
const IMAGENES_HOVER_POR_URL = Object.freeze({
  'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBBLANCAGENERAL.jpg?v=1787070836&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBBLANCA.jpg?v=1787070836&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBNEGRAGENERAL_fc7e5289-b6e8-4387-9be5-74029ca13b4f.jpg?v=1787696945&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBNEGRA_77256bae-a725-4c30-9a86-b44de735a914.jpg?v=1787696945&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/TRITONLATERAL_587d9868-8b03-466d-8610-ff67fa90f34a.jpg?v=1789491886&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/TRITONTRASERO_9bc1427c-4826-45bd-b28a-cb37b61201c1.jpg?v=1789491886&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/ARION10VLATERAL.jpg?v=1789491693&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/ARION10Vtrasero.jpg?v=1789491694&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/optimus_cetus_10v_gris_plano_general.jpg?v=1776979034&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/optimus_cetus_10v_gris_diagonal_trasero.jpg?v=1776978866&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/PEARLWHITElateral.jpg?v=1785453212&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/PEARL_WHITE_diagonal.jpg?v=1785535439&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/Jadepurplelateral.jpg?v=1785364323&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/Jade_purple_diagonal_desde_adelante.jpg?v=1785536482&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/Antara_9v_blanca-verde_Lateral.jpg?v=1776982702&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/Antara_9v_blanca-verde_diagonal_trasero.jpg?v=1776982703&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/NEREOLATERAL.jpg?v=1789491631&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/NEREOtrasero.jpg?v=1789491631&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/BloodWinegeneralprofija.jpg?v=1795647929&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/BloodWinediagonaldesdeatras.jpg?v=1795647928&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/ontrailcrudofijolateral.jpg?v=1777068721&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/ontrailcrudofijodiagonaltrasero.jpg?v=1777068722&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/portada.jpg?v=1778195583&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/Astra_negro_cenital.jpg?v=1778195584&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/cenital_kaslo_blanco_1.jpg?v=1782944927&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/cenital_kaslo_blanco.jpg?v=1782944927&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/portada_rush.jpg?v=1778196943&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/cenital_rush.jpg?v=1778196943&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/1_3bc2db1e-5921-4805-b2c6-60a57783d347.jpg?v=1774048157&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/2_b8dac603-5226-46b4-a7c1-c6df42cad9ac.jpg?v=1774048157&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/1_4b7460c4-e520-49ed-964a-d11669c033d1.jpg?v=1774025142&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/2_09e933c2-50f4-406c-a1cf-80fbfbe3e515.jpg?v=1774025142&width=1280',
  'https://poseidonbogota.com/cdn/shop/files/sillin-gw-lapize-ergonomico-ruta-mtb_1.jpg?v=1775844342&width=1280':
    'https://poseidonbogota.com/cdn/shop/files/sillin-gw-lapize-ergonomico-ruta-mtb_2.jpg?v=1775844452&width=1280',
  'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/2883920d-31b7-40ab-a62d-0c23649eade6.jpg?v=1782136155':
    'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/1962d4d2-946f-4280-b77a-cc851f5c0fd0.jpg?v=1782136155',
});

/**
 * Retorna la URL del segundo ángulo si existe para la imagen dada, o null en caso contrario.
 */
export function obtenerImagenHover(imagenUrl) {
  if (typeof imagenUrl !== 'string') return null;
  const key = imagenUrl.trim();
  if (!key) return null;
  return IMAGENES_HOVER_POR_URL[key] || null;
}

const ARCHIVOS_POSEIDON_COVER_SEGURO = new Set([
  // 11 bicicletas laterales
  'PEARLWHITElateral.jpg',
  'POSEIDONMTBBLANCAGENERAL.jpg',
  'Antara_9v_blanca-verde_Lateral.jpg',
  'Jadepurplelateral.jpg',
  'optimus_cetus_10v_gris_plano_general.jpg',
  'ARION10VLATERAL.jpg',
  'TRITONLATERAL_587d9868-8b03-466d-8610-ff67fa90f34a.jpg',
  'POSEIDONMTBNEGRAGENERAL_fc7e5289-b6e8-4387-9be5-74029ca13b4f.jpg',
  'NEREOLATERAL.jpg',
  'ontrailcrudofijolateral.jpg',
  'BloodWinegeneralprofija.jpg',
  // 7 diagonales seguras de bicicleta
  'PEARL_WHITE_diagonal.jpg',
  'POSEIDONMTBBLANCA.jpg',
  'Antara_9v_blanca-verde_diagonal_trasero.jpg',
  'POSEIDONMTBNEGRA_77256bae-a725-4c30-9a86-b44de735a914.jpg',
  'TRITONTRASERO_9bc1427c-4826-45bd-b28a-cb37b61201c1.jpg',
  'Jade_purple_diagonal_desde_adelante.jpg',
  'NEREOtrasero.jpg',
  // 3 cascos principales
  'portada.jpg',
  'cenital_kaslo_blanco_1.jpg',
  'portada_rush.jpg',
]);

/**
 * Determina si la imagen corresponde a fotografía de estudio vertical (2:3, poseidonbogota.com).
 */
export function esFotoEstudioVertical(imagenUrl) {
  if (typeof imagenUrl !== 'string') return false;
  const trimmed = imagenUrl.trim();
  if (!trimmed) return false;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host === 'poseidonbogota.com' || host.endsWith('.poseidonbogota.com');
  } catch {
    return false;
  }
}

/**
 * Retorna la clase de encuadre según la proporción y límites verificados de la foto:
 * - 'img-estudio-vertical-cover': foto vertical 2:3 de Poseidon que cabe íntegra en 4:3 (center 47%)
 * - 'img-estudio-vertical-contain': foto vertical 2:3 de Poseidon cuyo sujeto excede el recorte 4:3 (contain sin recorte sobre #EFEFEF)
 * - 'img-estudio-estandar': fotos cuadradas/horizontales (GW, CaliBike) con contain + multiply sobre #EFEFEF
 */
export function claseEncuadreImagen(imagenUrl) {
  if (!esFotoEstudioVertical(imagenUrl)) {
    return 'img-estudio-estandar';
  }
  try {
    const parsed = new URL(imagenUrl.trim());
    const nombreArchivo = parsed.pathname.split('/').pop() || '';
    if (ARCHIVOS_POSEIDON_COVER_SEGURO.has(nombreArchivo)) {
      return 'img-estudio-vertical-cover';
    }
    return 'img-estudio-vertical-contain';
  } catch {
    return 'img-estudio-estandar';
  }
}
