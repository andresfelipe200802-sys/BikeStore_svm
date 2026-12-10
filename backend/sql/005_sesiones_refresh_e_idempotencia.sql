-- ============================================================================
-- BikeStore_svm — Migración 005: Sesiones Refresh (A1) e Idempotencia Persistente (B1)
-- Completa el esquema de 16 tablas exactas en MySQL 8+/9+ con comentarios en español
-- explicando cada término técnico o en inglés para aprendizaje.
-- ============================================================================

-- Tabla #15: sesion_refresh ("refresh" = renovación silenciosa de sesión mediante cookie segura HttpOnly)
CREATE TABLE IF NOT EXISTS sesion_refresh (
  id_sesion INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador interno de cada pase de renovación de sesión',
  -- rotacion_uid ("UID" = identificador único universal UUID; cambia en cada renovación de sesión para sincronizar pestañas)
  rotacion_uid CHAR(36) NOT NULL DEFAULT (UUID()) COMMENT 'Identificador único (UUID) que identifica esta rotación de sesión entre pestañas',
  id_usuario INT NOT NULL COMMENT 'Usuario dueño de esta sesión',
  -- token_hash (huella SHA-256 del token de la cookie; nunca se almacena el valor real de la cookie)
  token_hash VARCHAR(64) NOT NULL COMMENT 'Huella SHA-256 del token guardado en la cookie segura bikestore_rt',
  -- familia_id (agrupa toda la cadena de renovaciones de un mismo inicio de sesión; si alguien roba un token viejo se revoca toda la familia)
  familia_id CHAR(36) NOT NULL COMMENT 'Identificador UUID de la cadena de sesión para detectar robos o reúsos de cookies',
  -- Columna generada técnica: asegura que en una misma familia solo haya 1 sesión activa (sin revocar) a la vez
  familia_activa_unica CHAR(36) GENERATED ALWAYS AS (CASE WHEN fecha_revocacion IS NULL THEN familia_id ELSE NULL END) VIRTUAL COMMENT 'Columna técnica: garantiza un único token activo sin revocar por familia de sesión',
  reemplazado_por_hash VARCHAR(64) NULL COMMENT 'Huella SHA-256 del nuevo token hijo que reemplazó a este al rotar',
  -- rotacion_idem_hash ("idem" = idempotencia; huella de la clave enviada al renovar para tolerar reintentos por pérdida de red)
  rotacion_idem_hash VARCHAR(64) NULL COMMENT 'Huella SHA-256 de la clave de idempotencia usada durante la rotación',
  -- reemplazo_cifrado (copia temporal cifrada con AES-256-GCM del token hijo durante 30s por si se cortó la red al responder)
  reemplazo_cifrado TEXT NULL COMMENT 'Token hijo cifrado temporalmente (AES-256-GCM) por 30 segundos para reintentos seguros',
  reemplazo_expira_en DATETIME(6) NULL COMMENT 'Fecha límite UTC (30s) tras la cual se borra el respaldo cifrado',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha y hora UTC de creación de la sesión',
  fecha_expiracion DATETIME(6) NOT NULL COMMENT 'Fecha límite UTC de vida máxima de la sesión (7 días)',
  -- ultimo_uso_at ("at" = en qué momento; registra cuándo se utilizó el token)
  ultimo_uso_at DATETIME(6) NULL COMMENT 'Última fecha y hora UTC en que se usó este token de sesión',
  fecha_revocacion DATETIME(6) NULL COMMENT 'Fecha UTC en que la sesión fue cerrada o revocada (NULL si está activa)',
  motivo_revocacion VARCHAR(40) NULL COMMENT 'Motivo del cierre: ROTACION, REUSO_DETECTADO, LOGOUT_GLOBAL, CAMBIO_PASSWORD, RESET_PASSWORD, EXPIRACION o ADMIN_INACTIVACION',
  ip_origen VARCHAR(64) NULL COMMENT 'Dirección IP desde donde se inició o renovó la sesión',
  -- user_agent ("agente de usuario" = identificador del navegador y sistema operativo del visitante, ej. Chrome en Windows)
  user_agent VARCHAR(255) NULL COMMENT 'Nombre del navegador y sistema operativo desde donde se conectó el usuario (user agent)',
  CONSTRAINT uq_sesion_refresh_rotacion_uid UNIQUE (rotacion_uid),
  CONSTRAINT uq_sesion_refresh_token_hash UNIQUE (token_hash),
  UNIQUE KEY uq_sesion_refresh_familia_activa (familia_activa_unica),
  CONSTRAINT chk_sesion_refresh_fechas CHECK (fecha_expiracion > fecha_creacion),
  CONSTRAINT chk_sesion_refresh_revocacion_consistente CHECK (
    (fecha_revocacion IS NULL AND motivo_revocacion IS NULL)
    OR (fecha_revocacion IS NOT NULL AND motivo_revocacion IS NOT NULL)
  ),
  CONSTRAINT chk_sesion_refresh_motivo CHECK (
    motivo_revocacion IS NULL OR motivo_revocacion IN (
      'ROTACION',
      'REUSO_DETECTADO',
      'LOGOUT_GLOBAL',
      'CAMBIO_PASSWORD',
      'RESET_PASSWORD',
      'EXPIRACION',
      'ADMIN_INACTIVACION'
    )
  ),
  CONSTRAINT chk_sesion_refresh_rotacion_consistente CHECK (
    motivo_revocacion IS NULL
    OR motivo_revocacion <> 'ROTACION'
    OR (reemplazado_por_hash IS NOT NULL AND rotacion_idem_hash IS NOT NULL)
  ),
  CONSTRAINT chk_sesion_refresh_reemplazo_cifrado CHECK (
    (reemplazo_cifrado IS NULL AND reemplazo_expira_en IS NULL)
    OR (
      reemplazo_cifrado IS NOT NULL
      AND reemplazo_expira_en IS NOT NULL
      AND motivo_revocacion = 'ROTACION'
      AND reemplazado_por_hash IS NOT NULL
      AND rotacion_idem_hash IS NOT NULL
      AND reemplazo_expira_en > fecha_revocacion
    )
  ),
  CONSTRAINT fk_sesion_refresh_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Sesiones persistentes de renovación (refresh tokens) con rotación segura y detección de robos';

CREATE INDEX idx_sesion_refresh_usuario_activas
  ON sesion_refresh (id_usuario, fecha_revocacion);

CREATE INDEX idx_sesion_refresh_familia
  ON sesion_refresh (familia_id);

CREATE INDEX idx_sesion_refresh_reemplazo_expira
  ON sesion_refresh (reemplazo_expira_en);

CREATE INDEX idx_sesion_refresh_purga
  ON sesion_refresh (fecha_expiracion, fecha_revocacion);

-- Tabla #16: carrito_fusion_idempotencia (recuerda fusiones del carrito visitante al iniciar sesión para no duplicar cantidades)
CREATE TABLE IF NOT EXISTS carrito_fusion_idempotencia (
  id_fusion INT AUTO_INCREMENT PRIMARY KEY COMMENT 'Identificador del registro de fusión de carrito',
  id_usuario INT NOT NULL COMMENT 'Cliente que fusionó su carrito de visitante con su cuenta',
  id_carrito INT NULL COMMENT 'Carrito resultante (puede quedar en NULL si el carrito luego se elimina)',
  clave_idempotencia CHAR(36) NOT NULL COMMENT 'Clave UUID enviada por el frontend para evitar fusionar dos veces el mismo carrito',
  -- payload_hash ("payload" = carga útil o lista de productos enviados; "hash" = huella SHA-256 para validar integridad)
  payload_hash VARCHAR(64) NOT NULL COMMENT 'Huella SHA-256 de la carga útil (payload) fusionada para detectar conflictos',
  -- resultado_json ("JSON" = formato de objeto estructurado con el resumen devuelto al frontend)
  resultado_json JSON NOT NULL COMMENT 'Respuesta guardada en formato objeto JSON para devolverla idéntica en reintentos',
  fecha_creacion DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)) COMMENT 'Fecha UTC de registro (se purga automáticamente tras 30 días)',
  CONSTRAINT uq_carrito_fusion_usuario_clave UNIQUE (id_usuario, clave_idempotencia),
  CONSTRAINT chk_carrito_fusion_resultado_objeto CHECK (JSON_TYPE(resultado_json) = 'OBJECT'),
  CONSTRAINT fk_carrito_fusion_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_carrito_fusion_carrito FOREIGN KEY (id_carrito) REFERENCES carrito(id_carrito) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Registro de idempotencia para fusiones de carrito visitante al iniciar sesión';

CREATE INDEX idx_carrito_fusion_idem_purga
  ON carrito_fusion_idempotencia (fecha_creacion);

-- Extensión de Tabla #9: pedido (columnas para devolver los productos de un pedido cancelado al carrito sin duplicarlos)
ALTER TABLE pedido
  ADD COLUMN clave_idempotencia_carrito CHAR(36) NULL COMMENT 'Clave UUID de idempotencia usada al devolver este pedido cancelado al carrito';

ALTER TABLE pedido
  ADD COLUMN fecha_devolucion_carrito DATETIME(6) NULL COMMENT 'Fecha UTC en que los productos del pedido cancelado se devolvieron al carrito';

ALTER TABLE pedido
  ADD COLUMN resultado_devolucion_carrito JSON NULL COMMENT 'Respuesta JSON guardada para responder igual si el cliente reintenta la devolución al carrito';

ALTER TABLE pedido
  ADD CONSTRAINT chk_pedido_devolucion_carrito_consistente CHECK (
    (
      clave_idempotencia_carrito IS NULL
      AND fecha_devolucion_carrito IS NULL
      AND resultado_devolucion_carrito IS NULL
    )
    OR (
      clave_idempotencia_carrito IS NOT NULL
      AND fecha_devolucion_carrito IS NOT NULL
      AND resultado_devolucion_carrito IS NOT NULL
      AND estado_pedido = 'CANCELADO'
      AND fecha_cancelacion IS NOT NULL
      AND JSON_TYPE(resultado_devolucion_carrito) = 'OBJECT'
    )
  );

CREATE UNIQUE INDEX uq_pedido_usuario_idem_carrito
  ON pedido (id_usuario, clave_idempotencia_carrito);
