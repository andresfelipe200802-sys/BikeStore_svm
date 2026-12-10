-- ============================================================================
-- BikeStore_svm — Migración 002: Índices de rendimiento para consultas frecuentes
-- Nota: los índices únicos parciales (correo, carrito activo, pedido pendiente,
-- pago aprobado e idempotencia) ya están definidos en 001_schema_inicial.sql
-- mediante columnas generadas + UNIQUE KEY nativos de MySQL InnoDB.
-- ============================================================================

-- Índice para acelerar la búsqueda de códigos de recuperación vigentes por usuario
CREATE INDEX idx_token_recuperacion_activo
  ON token_recuperacion (id_usuario, fecha_uso);

-- Índice para acelerar filtros del catálogo público por estado, categoría y orden de precio
CREATE INDEX idx_producto_catalogo
  ON producto (estado, id_categoria, precio);

-- Índice para acelerar el listado de "Mis pedidos" ordenado del más reciente al más antiguo
CREATE INDEX idx_pedido_usuario_fecha
  ON pedido (id_usuario, fecha_pedido DESC);

-- Índice para que el proceso automático de expiración encuentre pedidos PENDIENTE vencidos rápidamente
CREATE INDEX idx_pedido_pendiente_expiracion
  ON pedido (estado_pedido, fecha_expiracion);

-- Índice para los reportes de ventas netas filtrados por rango de fechas de pago
CREATE INDEX idx_pago_fecha
  ON pago (fecha_pago);

-- Índice para el panel administrativo de retractos filtrado por estado y fecha
CREATE INDEX idx_retracto_estado
  ON retracto (estado_retracto, fecha_solicitud DESC);

-- Índice para consultar festivos de Colombia por año al calcular días hábiles
CREATE INDEX idx_festivo_colombia_anio
  ON festivo_colombia (anio);
