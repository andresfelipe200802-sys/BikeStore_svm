-- ============================================================================
-- BikeStore_svm — Esquema inicial para MySQL 8+/9+ (14 tablas principales)
-- Motor: InnoDB (soporta transacciones ACID, llaves foráneas y bloqueos por fila)
-- Codificación: utf8mb4 (soporta tildes, eñes y caracteres especiales completos)
-- Fechas: DATETIME(6) almacenadas siempre en horario universal UTC
-- ============================================================================

-- Tabla #1: rol (perfiles de acceso del sistema: ADMIN o CLIENTE)
CREATE TABLE IF NOT EXISTS rol (
  id_rol INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único autoincremental del rol (AUTO_INCREMENT = se genera solo)',
  nombre VARCHAR(20) NOT NULL UNIQUE COMMENT 'Nombre del rol permitido (ADMIN o CLIENTE)',
  descripcion VARCHAR(150) NULL COMMENT 'Explicación de los permisos de este rol',
  CONSTRAINT chk_rol_nombre CHECK (nombre IN ('ADMIN', 'CLIENTE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Catálogo de roles del sistema (administrador y cliente)';

-- Tabla #2: usuario (cuentas registradas de administradores y clientes)
CREATE TABLE IF NOT EXISTS usuario (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único del usuario',
  tipo_documento VARCHAR(20) NOT NULL COMMENT 'Tipo de identificación legal (CC, TI, CE, PASAPORTE, PPT)',
  numero_documento VARCHAR(30) NOT NULL COMMENT 'Número del documento de identidad normalizado',
  nombre VARCHAR(100) NOT NULL COMMENT 'Nombre(s) del usuario',
  primer_apellido VARCHAR(100) NOT NULL COMMENT 'Primer apellido del usuario',
  segundo_apellido VARCHAR(100) NULL COMMENT 'Segundo apellido (opcional)',
  telefono VARCHAR(20) NOT NULL COMMENT 'Teléfono de contacto',
  correo VARCHAR(150) NOT NULL COMMENT 'Correo electrónico de acceso',
  -- Columna generada (GENERATED ALWAYS AS): calcula automáticamente el correo en minúsculas para impedir duplicados
  correo_normalizado VARCHAR(150) GENERATED ALWAYS AS (LOWER(correo)) VIRTUAL COMMENT 'Correo en minúsculas generado automáticamente para evitar duplicados sin importar mayúsculas',
  -- contrasena_hash ("hash" = huella criptográfica irreversible generada con bcrypt; nunca se guarda la clave en texto plano)
  contrasena_hash VARCHAR(255) NOT NULL COMMENT 'Contraseña cifrada de forma irreversible con bcrypt (hash = resumen criptográfico)',
  estado_usuario VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' COMMENT 'Estado de la cuenta: ACTIVO o INACTIVO',
  -- token_version ("token" = pase digital de sesión; "version" = número de versión que se incrementa al cerrar sesión o cambiar clave para invalidar pases viejos)
  token_version INT NOT NULL DEFAULT 1 COMMENT 'Versión de los pases de acceso JWT; al incrementarse invalida sesiones anteriores',
  fecha_registro DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC en que se registró la cuenta',
  CONSTRAINT chk_usuario_tipo_doc CHECK (tipo_documento IN ('CC', 'TI', 'CE', 'PASAPORTE', 'PPT')),
  CONSTRAINT chk_usuario_estado CHECK (estado_usuario IN ('ACTIVO', 'INACTIVO')),
  CONSTRAINT chk_usuario_token_version CHECK (token_version >= 1),
  CONSTRAINT uq_usuario_documento UNIQUE (tipo_documento, numero_documento),
  UNIQUE KEY ux_usuario_correo_lower (correo_normalizado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Usuarios registrados en la tienda (clientes y administradores)';

-- Tabla #3: usuario_rol (relación 1 a 1 que asigna un único rol a cada usuario)
CREATE TABLE IF NOT EXISTS usuario_rol (
  id_usuario_rol INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador de la asignación de rol',
  id_usuario INT NOT NULL COMMENT 'Usuario al que se le asigna el rol',
  id_rol INT NOT NULL COMMENT 'Rol asignado (referencia a tabla rol)',
  asignado_por INT NULL COMMENT 'Administrador que cambió el rol (NULL si fue registro inicial)',
  fecha_asignacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de la asignación',
  CONSTRAINT uq_usuario_rol_unico UNIQUE (id_usuario),
  CONSTRAINT uq_usuario_rol_par UNIQUE (id_usuario, id_rol),
  CONSTRAINT fk_usuario_rol_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_usuario_rol_rol FOREIGN KEY (id_rol) REFERENCES rol(id_rol) ON DELETE RESTRICT,
  CONSTRAINT fk_usuario_rol_asignado FOREIGN KEY (asignado_por) REFERENCES usuario(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Asignación de rol único por usuario';

-- Tabla #4: token_recuperacion (enlaces temporales de un solo uso para recuperar contraseña olvidada)
CREATE TABLE IF NOT EXISTS token_recuperacion (
  id_token INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador del registro de recuperación',
  id_usuario INT NOT NULL COMMENT 'Usuario que solicitó restablecer su contraseña',
  -- token_hash ("token" = código secreto del enlace; "hash" = huella SHA-256 para no guardar el código real)
  token_hash VARCHAR(64) NOT NULL UNIQUE COMMENT 'Huella criptográfica SHA-256 del código de recuperación enviado al correo',
  fecha_expiracion DATETIME(6) NOT NULL COMMENT 'Fecha límite UTC de vigencia del enlace (60 minutos)',
  fecha_uso DATETIME(6) NULL COMMENT 'Momento UTC en que se usó o invalidó el enlace (NULL si sigue vigente)',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de emisión del código',
  CONSTRAINT fk_token_rec_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Códigos temporales de un solo uso para restablecer contraseñas';

-- Tabla #5: categoria (agrupación del catálogo: bicicletas de ruta, montaña, cascos, accesorios, etc.)
CREATE TABLE IF NOT EXISTS categoria (
  id_categoria INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único de la categoría',
  nombre VARCHAR(100) NOT NULL UNIQUE COMMENT 'Nombre único de la categoría visible en tienda',
  descripcion VARCHAR(255) NULL COMMENT 'Descripción breve de los productos de esta categoría',
  estado TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = activa/visible al público, 0 = inactiva/oculta',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de creación'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Categorías del catálogo de bicicletas y equipamiento';

-- Tabla #6: producto (bicicletas, cascos, accesorios, repuestos e indumentaria en venta)
CREATE TABLE IF NOT EXISTS producto (
  id_producto INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único del producto',
  id_categoria INT NOT NULL COMMENT 'Categoría a la que pertenece el producto',
  nombre VARCHAR(150) NOT NULL COMMENT 'Nombre comercial del producto',
  descripcion TEXT NOT NULL COMMENT 'Ficha descriptiva y características técnicas',
  precio DECIMAL(12,2) NOT NULL COMMENT 'Precio unitario en pesos colombianos (COP), mayor a 0',
  existencias INT NOT NULL COMMENT 'Unidades disponibles en inventario (stock >= 0)',
  -- imagen_url ("URL" = dirección web http/https de la fotografía del producto)
  imagen_url VARCHAR(500) NOT NULL COMMENT 'Dirección web (URL https) de la fotografía del producto',
  estado TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = producto activo en catálogo, 0 = inactivo',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de registro del producto',
  CONSTRAINT chk_producto_precio CHECK (precio > 0),
  CONSTRAINT chk_producto_existencias CHECK (existencias >= 0),
  CONSTRAINT fk_producto_categoria FOREIGN KEY (id_categoria) REFERENCES categoria(id_categoria) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Catálogo de productos con precio en COP e inventario en tiempo real';

-- Tabla #7: carrito (canasta de compras por usuario; cada cliente solo puede tener 1 carrito ACTIVO a la vez)
CREATE TABLE IF NOT EXISTS carrito (
  id_carrito INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único del carrito',
  id_usuario INT NOT NULL COMMENT 'Cliente dueño del carrito',
  estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' COMMENT 'ACTIVO (en curso) o CONVERTIDO (ya se volvió pedido)',
  -- Columna generada técnica: en MySQL permite emular índices únicos parciales (solo 1 carrito ACTIVO por usuario)
  usuario_activo_unico INT GENERATED ALWAYS AS (CASE WHEN estado = 'ACTIVO' THEN id_usuario ELSE NULL END) VIRTUAL COMMENT 'Columna técnica: impide tener más de un carrito ACTIVO simultáneo por usuario',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha UTC de creación del carrito',
  fecha_actualizacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Última actualización UTC del carrito',
  CONSTRAINT chk_carrito_estado CHECK (estado IN ('ACTIVO', 'CONVERTIDO')),
  UNIQUE KEY ux_carrito_usuario_activo (usuario_activo_unico),
  CONSTRAINT fk_carrito_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Carritos de compra de clientes autenticados';

-- Tabla #8: detalle_carrito (líneas de productos agregados dentro de un carrito)
CREATE TABLE IF NOT EXISTS detalle_carrito (
  id_detalle_carrito INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador de la línea del carrito',
  id_carrito INT NOT NULL COMMENT 'Carrito al que pertenece esta línea',
  id_producto INT NOT NULL COMMENT 'Producto agregado al carrito',
  cantidad INT NOT NULL COMMENT 'Cantidad de unidades seleccionadas (> 0)',
  precio_unidad DECIMAL(12,2) NOT NULL COMMENT 'Precio unitario capturado al agregar el producto',
  CONSTRAINT chk_detalle_carrito_cantidad CHECK (cantidad > 0),
  CONSTRAINT chk_detalle_carrito_precio CHECK (precio_unidad > 0),
  CONSTRAINT uq_detalle_carrito_producto UNIQUE (id_carrito, id_producto),
  CONSTRAINT fk_detalle_carrito_carrito FOREIGN KEY (id_carrito) REFERENCES carrito(id_carrito) ON DELETE CASCADE,
  CONSTRAINT fk_detalle_carrito_producto FOREIGN KEY (id_producto) REFERENCES producto(id_producto) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Artículos y cantidades dentro de cada carrito';

-- Tabla #9: pedido (órdenes de compra con reserva atómica de 15 minutos y trazabilidad de envío/cancelación)
CREATE TABLE IF NOT EXISTS pedido (
  id_pedido INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Número único de pedido',
  id_usuario INT NOT NULL COMMENT 'Cliente que realizó el pedido',
  direccion_envio VARCHAR(255) NOT NULL COMMENT 'Dirección física de entrega',
  total DECIMAL(12,2) NOT NULL COMMENT 'Valor total del pedido en COP (> 0)',
  estado_pedido VARCHAR(20) NOT NULL COMMENT 'Ciclo de vida: PENDIENTE, PAGADO, ENVIADO, ENTREGADO o CANCELADO',
  -- Columna generada técnica: garantiza máximo un pedido PENDIENTE por cliente al mismo tiempo
  usuario_pendiente_unico INT GENERATED ALWAYS AS (CASE WHEN estado_pedido = 'PENDIENTE' THEN id_usuario ELSE NULL END) VIRTUAL COMMENT 'Columna técnica: evita que un cliente tenga dos pedidos PENDIENTE simultáneos',
  fecha_pedido DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de creación del pedido',
  fecha_expiracion DATETIME(6) NOT NULL COMMENT 'Fecha límite UTC de reserva de stock (15 minutos tras crear pedido)',
  fecha_envio DATETIME(6) NULL COMMENT 'Fecha UTC en que el administrador despachó el pedido',
  fecha_entrega DATETIME(6) NULL COMMENT 'Fecha UTC de entrega (desde aquí corren 5 días hábiles para retracto legal)',
  fecha_cancelacion DATETIME(6) NULL COMMENT 'Fecha UTC de cancelación del pedido',
  motivo_cancelacion TEXT NULL COMMENT 'Razón por la cual se canceló el pedido',
  cancelado_por INT NULL COMMENT 'Usuario (cliente o admin) que canceló el pedido',
  estado_reembolso_cancelacion VARCHAR(30) NOT NULL DEFAULT 'NO_APLICA' COMMENT 'Reembolso pre-envío: NO_APLICA, PENDIENTE_REEMBOLSO o REEMBOLSADO',
  datos_reembolso_cancelacion VARCHAR(500) NULL COMMENT 'Cuenta o instrucciones de devolución del dinero (sin datos de tarjeta)',
  fecha_limite_reembolso_cancelacion DATETIME(6) NULL COMMENT 'Plazo límite UTC para realizar el reembolso (15 días)',
  fecha_reembolso_cancelacion DATETIME(6) NULL COMMENT 'Fecha UTC en que se confirmó el reembolso al cliente',
  CONSTRAINT chk_pedido_total CHECK (total > 0),
  CONSTRAINT chk_pedido_estado CHECK (estado_pedido IN ('PENDIENTE', 'PAGADO', 'ENVIADO', 'ENTREGADO', 'CANCELADO')),
  CONSTRAINT chk_pedido_estado_reemb CHECK (estado_reembolso_cancelacion IN ('NO_APLICA', 'PENDIENTE_REEMBOLSO', 'REEMBOLSADO')),
  CONSTRAINT chk_pedido_fecha_envio CHECK (estado_pedido <> 'ENVIADO' OR fecha_envio IS NOT NULL),
  CONSTRAINT chk_pedido_fecha_entrega CHECK (estado_pedido <> 'ENTREGADO' OR fecha_entrega IS NOT NULL),
  CONSTRAINT chk_pedido_fecha_cancelacion CHECK (estado_pedido <> 'CANCELADO' OR fecha_cancelacion IS NOT NULL),
  UNIQUE KEY ux_pedido_usuario_pendiente (usuario_pendiente_unico),
  CONSTRAINT fk_pedido_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  CONSTRAINT fk_pedido_cancelado_por FOREIGN KEY (cancelado_por) REFERENCES usuario(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Órdenes de compra, reservas de inventario y control de envíos y cancelaciones';

-- Tabla #10: detalle_pedido (productos congelados al precio exacto en el momento de la compra)
CREATE TABLE IF NOT EXISTS detalle_pedido (
  id_detalle_pedido INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador de la línea del pedido',
  id_pedido INT NOT NULL COMMENT 'Pedido al que pertenece esta línea',
  id_producto INT NOT NULL COMMENT 'Producto comprado',
  cantidad INT NOT NULL COMMENT 'Cantidad comprada (> 0)',
  precio_unitario DECIMAL(12,2) NOT NULL COMMENT 'Precio unitario histórico en el instante de compra',
  CONSTRAINT chk_detalle_pedido_cantidad CHECK (cantidad > 0),
  CONSTRAINT chk_detalle_pedido_precio CHECK (precio_unitario > 0),
  CONSTRAINT uq_detalle_pedido_producto UNIQUE (id_pedido, id_producto),
  CONSTRAINT fk_detalle_pedido_pedido FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE RESTRICT,
  CONSTRAINT fk_detalle_pedido_producto FOREIGN KEY (id_producto) REFERENCES producto(id_producto) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Detalle de productos, cantidades y precios históricos de cada pedido';

-- Tabla #11: pago (intentos de pago simulado 1:N por pedido con protección contra cobro duplicado)
CREATE TABLE IF NOT EXISTS pago (
  id_pago INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador único del intento de pago',
  id_pedido INT NOT NULL COMMENT 'Pedido asociado a este intento de pago',
  metodo_pago VARCHAR(20) NOT NULL COMMENT 'Medio de pago simulado: TARJETA, PSE o TRANSFERENCIA',
  referencia_simulada VARCHAR(40) NOT NULL COMMENT 'Referencia de prueba (terminada en 00 simula rechazo)',
  numero_intento INT NOT NULL COMMENT 'Número consecutivo del intento sobre este pedido (1, 2, 3...)',
  monto DECIMAL(12,2) NOT NULL COMMENT 'Monto del pago en COP (> 0)',
  estado_pago VARCHAR(20) NOT NULL COMMENT 'Resultado del intento: APROBADO, RECHAZADO o REEMBOLSADO',
  -- Columna generada técnica: garantiza máximo un pago APROBADO o REEMBOLSADO por pedido
  pedido_aprobado_unico INT GENERATED ALWAYS AS (CASE WHEN estado_pago IN ('APROBADO', 'REEMBOLSADO') THEN id_pedido ELSE NULL END) VIRTUAL COMMENT 'Columna técnica: evita aprobar dos pagos para un mismo pedido',
  -- clave_idempotencia ("idempotencia" = propiedad que evita cobrar doble si el cliente reintenta la misma petición por fallo de red)
  clave_idempotencia VARCHAR(100) NULL COMMENT 'Llave única de idempotencia enviada por el cliente para evitar cobros duplicados',
  -- payload_hash ("payload" = carga útil o datos enviados; "hash" = huella SHA-256 para validar que un reintento trae exactamente los mismos datos)
  payload_hash VARCHAR(64) NULL COMMENT 'Huella SHA-256 de la carga útil (payload) del pago para detectar conflictos de idempotencia',
  motivo_resultado VARCHAR(255) NULL COMMENT 'Descripción del resultado de la transacción simulada',
  fecha_pago DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC en que se procesó el intento de pago',
  CONSTRAINT chk_pago_metodo CHECK (metodo_pago IN ('TARJETA', 'PSE', 'TRANSFERENCIA')),
  CONSTRAINT chk_pago_intento CHECK (numero_intento > 0),
  CONSTRAINT chk_pago_monto CHECK (monto > 0),
  CONSTRAINT chk_pago_estado CHECK (estado_pago IN ('APROBADO', 'RECHAZADO', 'REEMBOLSADO')),
  CONSTRAINT uq_pago_pedido_intento UNIQUE (id_pedido, numero_intento),
  UNIQUE KEY ux_pago_pedido_aprobado (pedido_aprobado_unico),
  UNIQUE KEY ux_pago_pedido_idempotencia (id_pedido, clave_idempotencia),
  CONSTRAINT fk_pago_pedido FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Intentos de pago por pedido con soporte de idempotencia y control de reembolsos';

-- Tabla #12: retracto (solicitudes de derecho de retracto legal en Colombia — 5 días hábiles tras entrega)
CREATE TABLE IF NOT EXISTS retracto (
  id_retracto INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador de la solicitud de retracto',
  id_pedido INT NOT NULL COMMENT 'Pedido entregado sobre el que se solicita retracto',
  id_usuario INT NOT NULL COMMENT 'Cliente solicitante',
  tipo_retracto VARCHAR(20) NOT NULL COMMENT 'TOTAL (todo el pedido) o PARCIAL (algunos ítems/unidades)',
  motivo VARCHAR(500) NOT NULL COMMENT 'Motivo indicado por el cliente',
  datos_reembolso VARCHAR(500) NOT NULL COMMENT 'Datos bancarios/Nequi para recibir el reembolso',
  estado_retracto VARCHAR(30) NOT NULL COMMENT 'Flujo: SOLICITADO, APROBADO_RECEPCION, COMPLETADO o RECHAZADO',
  estado_reembolso VARCHAR(30) NOT NULL COMMENT 'PENDIENTE_REEMBOLSO, REEMBOLSADO o NO_APLICA',
  monto_reembolso DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Monto calculado a devolver según unidades en buen estado',
  fecha_solicitud DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha UTC de radicación del retracto',
  fecha_limite_reembolso DATETIME(6) NULL COMMENT 'Fecha límite legal UTC para reembolsar',
  fecha_recepcion_fisica DATETIME(6) NULL COMMENT 'Fecha UTC en que bodega inspeccionó los productos devueltos',
  fecha_reembolso DATETIME(6) NULL COMMENT 'Fecha UTC en que se confirmó el pago del reembolso',
  revisado_por INT NULL COMMENT 'Administrador que revisó/aprobó el retracto',
  observacion_admin VARCHAR(500) NULL COMMENT 'Notas del administrador sobre la revisión',
  CONSTRAINT chk_retracto_tipo CHECK (tipo_retracto IN ('TOTAL', 'PARCIAL')),
  CONSTRAINT chk_retracto_estado CHECK (estado_retracto IN ('SOLICITADO', 'APROBADO_RECEPCION', 'COMPLETADO', 'RECHAZADO')),
  CONSTRAINT chk_retracto_estado_reemb CHECK (estado_reembolso IN ('PENDIENTE_REEMBOLSO', 'REEMBOLSADO', 'NO_APLICA')),
  CONSTRAINT chk_retracto_monto CHECK (monto_reembolso >= 0),
  CONSTRAINT chk_retracto_fecha_limite CHECK (estado_reembolso = 'NO_APLICA' OR fecha_limite_reembolso IS NOT NULL),
  CONSTRAINT fk_retracto_pedido FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE RESTRICT,
  CONSTRAINT fk_retracto_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  CONSTRAINT fk_retracto_revisado_por FOREIGN KEY (revisado_por) REFERENCES usuario(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Solicitudes posventa de derecho de retracto legal (Ley 1480 de Colombia)';

-- Tabla #13: detalle_retracto (inspección física unidad por unidad: cuántas llegaron en buen estado vs dañadas)
CREATE TABLE IF NOT EXISTS detalle_retracto (
  id_detalle_retracto INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador de la línea devuelta',
  id_retracto INT NOT NULL COMMENT 'Solicitud de retracto padre',
  id_detalle_pedido INT NOT NULL COMMENT 'Línea original del pedido que se devuelve',
  cantidad_devuelta INT NOT NULL COMMENT 'Unidades devueltas por el cliente (> 0)',
  cantidad_buen_estado INT NOT NULL DEFAULT 0 COMMENT 'Unidades verificadas en buen estado (reingresan a stock y se reembolsan)',
  cantidad_danada INT NOT NULL DEFAULT 0 COMMENT 'Unidades recibidas dañadas (no reingresan a stock ni se reembolsan)',
  subtotal_reembolso DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Valor a reembolsar por esta línea',
  estado_inspeccion VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' COMMENT 'PENDIENTE, BUEN_ESTADO, PARCIAL o DANADO',
  observacion_inspeccion VARCHAR(300) NULL COMMENT 'Observaciones de la inspección física en bodega',
  CONSTRAINT chk_det_ret_cant_dev CHECK (cantidad_devuelta > 0),
  CONSTRAINT chk_det_ret_cant_buen CHECK (cantidad_buen_estado >= 0),
  CONSTRAINT chk_det_ret_cant_dan CHECK (cantidad_danada >= 0),
  CONSTRAINT chk_det_ret_subtotal CHECK (subtotal_reembolso >= 0),
  CONSTRAINT chk_det_ret_estado CHECK (estado_inspeccion IN ('PENDIENTE', 'BUEN_ESTADO', 'PARCIAL', 'DANADO')),
  CONSTRAINT chk_detalle_retracto_cantidades CHECK (
    estado_inspeccion = 'PENDIENTE' OR (cantidad_buen_estado + cantidad_danada = cantidad_devuelta)
  ),
  CONSTRAINT uq_detalle_retracto_linea UNIQUE (id_retracto, id_detalle_pedido),
  CONSTRAINT fk_det_ret_retracto FOREIGN KEY (id_retracto) REFERENCES retracto(id_retracto) ON DELETE CASCADE,
  CONSTRAINT fk_det_ret_det_pedido FOREIGN KEY (id_detalle_pedido) REFERENCES detalle_pedido(id_detalle_pedido) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Inspección física detallada por producto devuelto en un retracto';

-- Tabla #14: festivo_colombia (calendario oficial de festivos para calcular exactamente los 5 días hábiles)
CREATE TABLE IF NOT EXISTS festivo_colombia (
  fecha DATE PRIMARY KEY COMMENT 'Fecha del día festivo en formato AAAA-MM-DD',
  anio INT NOT NULL COMMENT 'Año calendario del festivo (debe coincidir con el año de fecha)',
  nombre VARCHAR(120) NOT NULL COMMENT 'Nombre oficial de la festividad en Colombia',
  CONSTRAINT chk_festivo_anio CHECK (anio = YEAR(fecha))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Calendario de días festivos en Colombia (Ley 51 de 1983) para conteo de días hábiles';
