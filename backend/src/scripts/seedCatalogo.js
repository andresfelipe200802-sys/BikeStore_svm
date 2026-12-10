import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closePool, withTransaction } from '../config/db.js';
import { validarImagenUrl } from '../utils/imagenUrl.js';

export const CATEGORIAS_CATALOGO = [
  {
    nombre: 'Bicicletas de Ruta',
    descripcion: 'Bicicletas ligeras diseñadas para velocidad, ascensos y recorridos en carretera',
  },
  {
    nombre: 'Bicicletas de Montaña',
    descripcion: 'Bicicletas todo terreno rin 29 con suspensión y geometría para senderos y trocha',
  },
  {
    nombre: 'Bicicletas Urbanas',
    descripcion: 'Bicicletas cómodas, híbridas y fixie para movilidad diaria en ciudad',
  },
  {
    nombre: 'Bicicletas Eléctricas, Gravel y BMX',
    descripcion: 'Bicicletas con asistencia eléctrica, gravel para terreno mixto, BMX de pista e infantil',
  },
  {
    nombre: 'Cascos y Protección',
    descripcion: 'Cascos certificados para ruta, montaña, enduro y movilidad urbana',
  },
  {
    nombre: 'Accesorios y Repuestos',
    descripcion: 'Luces inteligentes, ciclocomputadores, hidratación, gafas, bolsos, candados e infladores',
  },
  {
    nombre: 'Componentes y Llantas',
    descripcion: 'Frenos hidráulicos, suspensiones de aire, marcos, aros, llantas y sillines ergonómicos',
  },
  {
    nombre: 'Indumentaria y Calzado',
    descripcion: 'Zapatillas de ciclismo, jerseys con protección UV y guantes técnicos reflectivos',
  },
];

export const PRODUCTOS_CATALOGO = [
  // Primeros 4 productos protagonistas (variedad de categorías con imagen hover de doble ángulo)
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta de Ruta KOSSEA Pioneer SL Carbono Shimano 105 12v',
    descripcion:
      'Bicicleta de competición con marco y tenedor full carbono en acabado Pearl White y transmisión Shimano 105 de 12 velocidades.',
    precio: 6900000,
    existencias: 4,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/PEARLWHITElateral.jpg?v=1785453212&width=1280',
  },
  {
    categoria: 'Bicicletas de Montaña',
    nombre: 'Bicicleta MTB 29 Aluminio Poseidon Nereida 10v LTWOO',
    descripcion:
      'Bicicleta de montaña rin 29 en aluminio liviano con transmisión LTWOO de 10 velocidades, suspensión delantera y frenos de disco para senderos y trocha.',
    precio: 1700000,
    existencias: 7,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBBLANCAGENERAL.jpg?v=1787070836&width=1280',
  },
  {
    categoria: 'Bicicletas Eléctricas, Gravel y BMX',
    nombre: 'Bicicleta Gravel Optimus Antara 9v Marco Aluminio Frenos de Disco',
    descripcion:
      'Gravel polivalente con marco de aluminio, transmisión de 9 velocidades, llantas de balón ancho y frenos de disco para asfalto y destapado.',
    precio: 2538000,
    existencias: 5,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/Antara_9v_blanca-verde_Lateral.jpg?v=1776982702&width=1280',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Magnetta Astra',
    descripcion:
      'Casco aerodinámico de ruta y XC con ventilación canalizada, ajuste micrométrico trasero y construcción ligera de alto impacto.',
    precio: 265000,
    existencias: 14,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/portada.jpg?v=1778195583&width=1280',
  },

  // Resto de Bicicletas de Ruta (6 más = 7 total)
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta de Ruta KOSSEA Pioneer SLR Carbono Shimano 105 12v',
    descripcion:
      'Tope de gama en fibra de carbono acabado Jade Purple con integración aerodinámica y grupo Shimano 105 de 12 velocidades.',
    precio: 7500000,
    existencias: 3,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/Jadepurplelateral.jpg?v=1785364323&width=1280',
  },
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta GW Flamma Disco Ruta Azul (Shimano Tiagra 10v)',
    descripcion:
      'Ruta GW Flamma con tenedor de carbono, grupo Shimano Tiagra de 10 velocidades y frenos de disco para control total en descensos.',
    precio: 5235600,
    existencias: 5,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/azul-1_16eeaee4-e71e-4c65-9048-7c547416f4ec.jpg?v=1757000477',
  },
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta GW Flamma R2 Disco Ruta Tiagra 10v Gris Tornasol',
    descripcion:
      'Edición gris tornasol de la GW Flamma R2 con transmisión Shimano Tiagra 10v, cableado interno y frenos de disco.',
    precio: 5235600,
    existencias: 4,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/51c868d7-64e3-42ac-9338-4b17deb1281e.jpg?v=1783431694',
  },
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta Ruta Optimus Cetus Tiagra 2x10v Hidráulicos',
    descripcion:
      'Bicicleta de ruta en aluminio 700C equipada con grupo Shimano Tiagra 2x10 velocidades y frenos de disco hidráulicos de alta precisión.',
    precio: 4730000,
    existencias: 5,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/optimus_cetus_10v_gris_plano_general.jpg?v=1776979034&width=1280',
  },
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta Ruta 700 Aluminio Poseidon Arion 10v LTWOO',
    descripcion:
      'Ruta de geometría aerodinámica en aluminio 700C con transmisión LTWOO de 10 velocidades para mayor cadencia y velocidad en ascenso.',
    precio: 2460000,
    existencias: 6,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/ARION10VLATERAL.jpg?v=1789491693&width=1280',
  },
  {
    categoria: 'Bicicletas de Ruta',
    nombre: 'Bicicleta Ruta 700 Aluminio Poseidon Triton 9v LTWOO',
    descripcion:
      'Bicicleta de ruta ligera rin 700 en aluminio con transmisión LTWOO 9v, ideal para entrenamientos en carretera y fondos largos.',
    precio: 1980000,
    existencias: 8,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/TRITONLATERAL_587d9868-8b03-466d-8610-ff67fa90f34a.jpg?v=1789491886&width=1280',
  },

  // Resto de Bicicletas de Montaña (4 más = 5 total)
  {
    categoria: 'Bicicletas de Montaña',
    nombre: 'Bicicleta MTB 29 Aluminio Poseidon Keto 10v LTWOO',
    descripcion:
      'Bicicleta todoterreno rin 29 con marco en aluminio acabado negro mate, grupo LTWOO 10v y frenos de disco para ascensos y descensos técnicos.',
    precio: 1700000,
    existencias: 6,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/POSEIDONMTBNEGRAGENERAL_fc7e5289-b6e8-4387-9be5-74029ca13b4f.jpg?v=1787696945&width=1280',
  },
  {
    categoria: 'Bicicletas de Montaña',
    nombre: 'Bicicleta GW Jaguar MTB 29P 2x9 Vel Aluminio (Shimano CUES + Hidráulicos MT200)',
    descripcion:
      'MTB de alto rendimiento con marco de aluminio, transmisión Shimano CUES 2x9 velocidades y frenos hidráulicos Shimano MT200.',
    precio: 1557600,
    existencias: 8,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/79d9b0b3-acfd-4f3e-9d01-f2cd0e78e1e6_1.jpg?v=1782130506',
  },
  {
    categoria: 'Bicicletas de Montaña',
    nombre: 'Bicicleta GW Jaguar MTB 29P 3x7 Vel Frenos Hidráulicos',
    descripcion:
      'Bicicleta de montaña rin 29 con cuadro en aluminio, transmisión de 21 velocidades (3x7) y frenos de disco hidráulicos.',
    precio: 1041600,
    existencias: 10,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/rojo1.jpg?v=1782156138',
  },
  {
    categoria: 'Bicicletas de Montaña',
    nombre: 'Bicicleta GW Scorpion MTB 29 Aluminio 6061 21v',
    descripcion:
      'Bicicleta MTB de entrada en aluminio 6061 con grupo Shimano de 21 velocidades, suspensión delantera y frenos de disco mecánicos.',
    precio: 784600,
    existencias: 12,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/83576_83577_83578_1.jpg?v=1754079678',
  },

  // Bicicletas Urbanas (4 total)
  {
    categoria: 'Bicicletas Urbanas',
    nombre: 'Bicicleta GW Sacramento Urbana Híbrida 700C (Alivio 9v + Hidráulicos)',
    descripcion:
      'Bicicleta urbana híbrida rin 700C con transmisión Shimano Alivio de 9 velocidades y frenos hidráulicos MT200 para movilidad diaria rápida y cómoda.',
    precio: 1700600,
    existencias: 7,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/80958_1.jpg?v=1743606476',
  },
  {
    categoria: 'Bicicletas Urbanas',
    nombre: 'Bicicleta Urbana 700 Aluminio Poseidon Nereo 9v LTWOO',
    descripcion:
      'Híbrida urbana de manubrio plano en aluminio 700C con 9 velocidades LTWOO, ágil y ergonómica para recorridos en ciudad.',
    precio: 1470000,
    existencias: 8,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/NEREOLATERAL.jpg?v=1789491631&width=1280',
  },
  {
    categoria: 'Bicicletas Urbanas',
    nombre: 'Bicicleta Fixie Ontrail Crudo Aluminio',
    descripcion:
      'Bicicleta fixie de estilo raw con marco de aluminio cepillado ultraliviano y estética urbana limpia.',
    precio: 880000,
    existencias: 9,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/ontrailcrudofijolateral.jpg?v=1777068721&width=1280',
  },
  {
    categoria: 'Bicicletas Urbanas',
    nombre: 'Bicicleta Fixie Piñón Fijo Urbana Poseidon Legends V2',
    descripcion:
      'Clásica fixie urbana en acero acabado Blood Wine con manzana flip-flop (piñón fijo o libre) y diseño minimalista.',
    precio: 780000,
    existencias: 10,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/BloodWinegeneralprofija.jpg?v=1795647929&width=1280',
  },

  // Resto de Bicicletas Eléctricas, Gravel y BMX (4 más = 5 total)
  {
    categoria: 'Bicicletas Eléctricas, Gravel y BMX',
    nombre: 'Bicicleta Eléctrica GW Bremen 29P 7Vel 350W (Batería de Litio)',
    descripcion:
      'E-bike rin 29 en aluminio con motor trasero brushless de 350W, batería de litio extraíble 36V 10.4Ah, 5 niveles de asistencia y transmisión Shimano 7v.',
    precio: 2475600,
    existencias: 5,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/74a16451-7e37-4f1f-95a5-716d2803a3f9.jpg?v=1783520156',
  },
  {
    categoria: 'Bicicletas Eléctricas, Gravel y BMX',
    nombre: 'Bicicleta Eléctrica GW Essen 26P 7Vel 350W Urbana',
    descripcion:
      'Bicicleta eléctrica urbana comfort rin 26 con autonomía de hasta 60 km, motor 350W, canasta delantera, parrilla trasera y cambios Shimano 7v.',
    precio: 2235600,
    existencias: 6,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/7ec01267-e8dc-4266-9917-fd9c46a5ada3.jpg?v=1783524493',
  },
  {
    categoria: 'Bicicletas Eléctricas, Gravel y BMX',
    nombre: 'Bicicleta GW BMX Race 20x1/8P Junior Elite Aluminio 6061',
    descripcion:
      'Bicicleta BMX de pista categoría Junior Elite construida en aluminio 6061 para velocidad y saltos en competencia.',
    precio: 798600,
    existencias: 8,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/a676465f-d858-421a-a363-045519ee1f0d.jpg?v=1783442064',
  },
  {
    categoria: 'Bicicletas Eléctricas, Gravel y BMX',
    nombre: 'Bicicleta Pushbike Infantil GW 12P Comet Elastoshock Magnesio',
    descripcion:
      'Bicicleta de impulso infantil rin 12 con cuadro liviano en magnesio y sistema de absorción Elastoshock para aprender equilibrio con seguridad.',
    precio: 364600,
    existencias: 11,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/8a121f1d-7400-43b8-807f-68911e32103a_ca862b9e-79f5-4692-bca6-9d6b4992abf2.jpg?v=1775483325',
  },

  // Resto de Cascos y Protección (6 más = 7 total)
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Magnetta Kaslo',
    descripcion:
      'Casco de ciclismo color blanco con diseño ventilado, almohadillas lavables y excelente relación peso-protección.',
    precio: 202000,
    existencias: 12,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/cenital_kaslo_blanco_1.jpg?v=1782944927&width=1280',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Seguridad GW E3 Enduro MTB Stunt',
    descripcion:
      'Casco In-Mold para MTB Enduro y Stunt con 15 ventilaciones, certificación CE y ajuste seguro para descensos exigentes.',
    precio: 165000,
    existencias: 15,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/07/D_871518-MCO71282826561_082023-F.jpg',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Urbano GW U1 Negro con Luz Trasera',
    descripcion:
      'Casco urbano con certificación CE EN1078, 16 ventilaciones y luz trasera LED integrada para mayor visibilidad nocturna.',
    precio: 164600,
    existencias: 16,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/Casco_GW_U1_Negro_Urbano_Patineta_y_Certificaci_n_CE_EN1078.jpg?v=1790111074',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Magnetta Rush',
    descripcion:
      'Casco deportivo polivalente para ruta y MTB con múltiples canales de aire y ajuste ergonómico.',
    precio: 160000,
    existencias: 14,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/portada_rush.jpg?v=1778196943&width=1280',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco GW 029 Ruta Azul (26 Ventilaciones, 226g)',
    descripcion:
      'Casco ultraligero de ruta (226g) con 26 entradas de ventilación, ajuste micrométrico tipo Boa y certificación CE.',
    precio: 139900,
    existencias: 18,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/Casco_GW_029_Ruta_Azul_Ligero_Ventilado_y_Ajuste_Boa_CE.jpg?v=1774540127',
  },
  {
    categoria: 'Cascos y Protección',
    nombre: 'Casco Enduro MTB GW-015 Negro Mate Verde',
    descripcion:
      'Casco In-Mold para Enduro y Trail con visera protectora, 19 ventilaciones, cobertura extendida trasera y certificación CE.',
    precio: 101900,
    existencias: 20,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/Casco_Enduro_MTB_GW-015_Negro_Mate_Verde_Protecci_n_Enduro_y_Trail_CE.jpg?v=1769443953',
  },

  // Accesorios y Repuestos (10 total)
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Gafas Shimano S-Phyre II MTB Azul Metálico (Lente Magnética UV400)',
    descripcion:
      'Gafas de ciclismo de gama alta con lente magnética intercambiable RIDESCAPE, protección UV400 y montura ultraligera.',
    precio: 654600,
    existencias: 8,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/813179.jpg?v=1730489321',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Bolso de Hidratación GW Easy Rider 10L (Vejiga 2L)',
    descripcion:
      'Morral ergonómico de hidratación de 10 litros con vejiga de 2L incluida, ideal para rutas largas de MTB y Gravel.',
    precio: 169900,
    existencias: 14,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/68173-6.jpg?v=1681936281',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Ciclocomputador Inalámbrico Cateye Velo Wireless',
    descripcion:
      'Velocímetro inalámbrico analógico Cateye con 8 funciones (velocidad actual/media/máxima, distancia, odómetro, calorías) y auto start/stop.',
    precio: 135000,
    existencias: 15,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/07/D_849468-MCO50621020653_072022-F.jpg',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Gafas GW Calvert Negro (Marco TR90, UV400)',
    descripcion:
      'Gafas deportivas en polímero TR90 resistente a impactos con protección solar UV400 y puente nasal antideslizante.',
    precio: 89600,
    existencias: 22,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/negro-2_6.jpg?v=1681994966',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Luz Trasera ENLEE Inteligente LED con APP y Sensor de Frenado (IP66)',
    descripcion:
      'Luz trasera recargable USB resistente al agua IP66 con sensor inteligente de frenado y personalización de patrones vía app móvil.',
    precio: 84000,
    existencias: 24,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/1_3bc2db1e-5921-4805-b2c6-60a57783d347.jpg?v=1774048157&width=1280',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Parrilla Trasera para Bicicleta MTB / Ruta en Aluminio',
    descripcion:
      'Parrilla portaequipaje en aluminio resistente con montaje ajustable al poste del sillín y tirantes para bikepacking o uso urbano.',
    precio: 72000,
    existencias: 16,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/4.jpg?v=1774024794&width=1280',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Bolso para Marco MTB Impermeable Multipropósito ENLEE',
    descripcion:
      'Bolso triangular impermeable de sujeción rápida al marco para llevar herramientas, neumático de repuesto, celular y documentos.',
    precio: 56000,
    existencias: 25,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/1_4b7460c4-e520-49ed-964a-d11669c033d1.jpg?v=1774025142&width=1280',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Candado para Bicicleta GW en U Black',
    descripcion:
      'Candado U-Lock de alta seguridad en acero endurecido con recubrimiento protector contra rayones para estacionamiento urbano.',
    precio: 45900,
    existencias: 28,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/804135.jpg?v=1666291902',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Cintas de Manubrio Robert Garcia Camo',
    descripcion:
      'Cinta ergonómica antideslizante para manubrio de ruta o gravel con patrón camuflado y excelente absorción de vibraciones.',
    precio: 45000,
    existencias: 20,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/CINTAS_Camo_ROBERT_GARCIA_2.jpg?v=1775856867&width=1280',
  },
  {
    categoria: 'Accesorios y Repuestos',
    nombre: 'Inflador Mini PRO (Presta y Schrader con Soporte al Marco)',
    descripcion:
      'Mini bomba compacta compatible con válvulas Presta y Schrader, incluye soporte de fijación para llevar junto al portacaramañola.',
    precio: 35900,
    existencias: 30,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/infladorpro.jpg?v=1662046942',
  },

  // Componentes y Llantas (8 total)
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Tenedor Suspensión Rin 29 STL June 6500 Air 120mm Bloqueo Remoto',
    descripcion:
      'Horquilla de suspensión neumática de aire rin 29 con 120 mm de recorrido y bloqueo remoto al manubrio para MTB XC/Trail.',
    precio: 400000,
    existencias: 9,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/08/D_648719-MCO89197787492_082025-F.jpg',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Marco Rin 29 Ontrail Liner Aluminio MTB',
    descripcion:
      'Cuadro de bicicleta de montaña rin 29 en aluminio liviano con geometría moderna ideal para armar proyecto MTB a medida.',
    precio: 325000,
    existencias: 7,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/09/D_618059-MCO92514849203_092025-F.jpg',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Frenos Hidráulicos Shimano Altus BR-MT200 (Par Purgado)',
    descripcion:
      'Juego completo de frenos de disco hidráulicos Shimano MT200 listos para instalar (mangueras 1000/1700 mm) con frenado progresivo y fiable.',
    precio: 195000,
    existencias: 18,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/07/D_787693-MCO50225311458_062022-F.jpg',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Aro Rin 29 Blackjack SL30 Asy 32H Tubeless Ready Aluminio',
    descripcion:
      'Rin asimétrico de aluminio de 32 huecos Tubeless Ready, diseñado para mayor rigidez lateral y montaje de llantas anchas.',
    precio: 190000,
    existencias: 14,
    imagen_url: 'https://calibike.co/wp-content/uploads/2026/03/D_821166-MCO107697723778_032026-F.jpg',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Sillín GW Lapize Ergonómico Ruta / MTB',
    descripcion:
      'Sillín antiprostático de perfil anatómico con canal central de alivio de presión para salidas prolongadas en ruta o montaña.',
    precio: 91000,
    existencias: 16,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/sillin-gw-lapize-ergonomico-ruta-mtb_1.jpg?v=1775844342&width=1280',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Llanta Continental 29x2.30 Cross King Rígida MTB Enduro',
    descripcion:
      'Coraza MTB de alto agarre en curvas y baja resistencia a la rodadura, perfecta para terreno mixto, trocha y enduro ligero.',
    precio: 90000,
    existencias: 20,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/07/D_846329-MCO54439474032_032023-F.jpg',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Coraza Kenda Booster Elite 29x2.20 Plegable 60 TPI',
    descripcion:
      'Llanta plegable XC de competición 60 TPI con flancos Coffee Skin, rápida en terreno seco y compacto.',
    precio: 78000,
    existencias: 22,
    imagen_url: 'https://poseidonbogota.com/cdn/shop/files/coraza-kenda-29x2-20-plegable-coffee-skin-60-tpi.jpg?v=1775847122&width=1280',
  },
  {
    categoria: 'Componentes y Llantas',
    nombre: 'Llanta Gravel Innova 700x40C Reflectivo Rígida',
    descripcion:
      'Coraza 700x40C con banda lateral reflectiva y labrado versátil para bicicletas Gravel y urbanas híbridas.',
    precio: 48500,
    existencias: 25,
    imagen_url: 'https://calibike.co/wp-content/uploads/2025/07/D_655346-MCO88544383810_072025-F.jpg',
  },

  // Indumentaria y Calzado (4 total)
  {
    categoria: 'Indumentaria y Calzado',
    nombre: 'Zapatilla Ciclismo Cliff Rexton Tenis MTB',
    descripcion:
      'Zapatillas de MTB estilo tenis con suela rígida compatible con calas SPD y ajuste cómodo para caminar en tramos técnicos.',
    precio: 225000,
    existencias: 12,
    imagen_url: 'https://calibike.co/wp-content/uploads/2026/03/D_733595-MCO109457201891_032026-F.jpg',
  },
  {
    categoria: 'Indumentaria y Calzado',
    nombre: 'Camisa Manga Larga Ciclismo GW Dynamo Negro (Línea Sport)',
    descripcion:
      'Jersey manga larga transpirable con protección UV, cremallera completa y 3 bolsillos traseros para rodadas de clima fresco.',
    precio: 146600,
    existencias: 15,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/818852negro-02_543271fb-bccb-43c6-b384-95fa750c9c67.jpg?v=1777044848',
  },
  {
    categoria: 'Indumentaria y Calzado',
    nombre: 'Camisa Manga Corta Ciclismo GW Snap Azul (Protección UV)',
    descripcion:
      'Jersey manga corta en tela microperforada de secado rápido con protección solar y bolsillos posteriores ergonómicos.',
    precio: 127600,
    existencias: 18,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/files/818474Azul-01.jpg?v=1728418596',
  },
  {
    categoria: 'Indumentaria y Calzado',
    nombre: 'Guantes Cortos GW Full Reflective',
    descripcion:
      'Guantes de ciclismo con palma acolchada en gel y dorso completamente reflectivo para máxima visibilidad en rodadas nocturnas.',
    precio: 82600,
    existencias: 24,
    imagen_url: 'https://cdn.shopify.com/s/files/1/0263/8938/1197/products/Guantes-Cortos-Full-Reflective-GW-Bicycles_2e4d71bc-eaf5-4037-816e-1c31ed676524.jpg?v=1652191326',
  },
];

/**
 * Inserta de forma idempotente las 8 categorías y 50 productos reales del catálogo inicial.
 */
export async function seedCatalogo() {
  for (const prod of PRODUCTOS_CATALOGO) {
    const validacion = validarImagenUrl(prod.imagen_url);
    if (!validacion.valid) {
      throw new Error(`URL de imagen inválida para "${prod.nombre}": ${validacion.reason}`);
    }
  }

  return withTransaction(async (client) => {
    const categoriasPorNombre = new Map();

    for (const cat of CATEGORIAS_CATALOGO) {
      await client.query(
        `INSERT INTO categoria (nombre, descripcion, estado)
         VALUES (?, ?, 1) AS nueva
         ON DUPLICATE KEY UPDATE
           descripcion = nueva.descripcion,
           estado = 1`,
        [cat.nombre, cat.descripcion]
      );
      const res = await client.query(
        `SELECT id_categoria, nombre FROM categoria WHERE nombre = ? LIMIT 1`,
        [cat.nombre]
      );
      categoriasPorNombre.set(res.rows[0].nombre, res.rows[0].id_categoria);
    }

    let productosCreados = 0;
    let productosExistentes = 0;

    for (const prod of PRODUCTOS_CATALOGO) {
      const idCategoria = categoriasPorNombre.get(prod.categoria);
      if (!idCategoria) {
        throw new Error(`Categoría desconocida para "${prod.nombre}": ${prod.categoria}`);
      }

      const existing = await client.query(
        `SELECT id_producto FROM producto WHERE LOWER(nombre) = LOWER(?) LIMIT 1`,
        [prod.nombre]
      );

      if (existing.rows.length > 0) {
        productosExistentes += 1;
        continue;
      }

      await client.query(
        `INSERT INTO producto (id_categoria, nombre, descripcion, precio, existencias, imagen_url, estado)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [
          idCategoria,
          prod.nombre.trim(),
          prod.descripcion.trim(),
          prod.precio,
          prod.existencias,
          prod.imagen_url.trim(),
        ]
      );
      productosCreados += 1;
    }

    return {
      categoriasAseguradas: categoriasPorNombre.size,
      productosCreados,
      productosExistentes,
    };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedCatalogo()
    .then(async (res) => {
      console.log(
        `Catálogo listo: ${res.categoriasAseguradas} categorías aseguradas, ${res.productosCreados} productos creados, ${res.productosExistentes} ya existían.`
      );
      await closePool();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Error ejecutando seedCatalogo:', err);
      await closePool().catch(() => {});
      process.exit(1);
    });
}
