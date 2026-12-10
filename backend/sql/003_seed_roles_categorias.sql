-- ============================================================================
-- BikeStore_svm — Migración 003: Semilla idempotente de roles y categorías base
-- INSERT IGNORE evita errores o duplicados si la migración se ejecuta varias veces.
-- ============================================================================

INSERT IGNORE INTO rol (nombre, descripcion) VALUES
  ('ADMIN', 'Administrador general con acceso completo a catálogo, usuarios, pedidos, posventa y reportes'),
  ('CLIENTE', 'Cliente comprador con acceso a carrito, pedidos, pagos simulados y retracto legal');

INSERT IGNORE INTO categoria (nombre, descripcion, estado) VALUES
  ('Bicicletas de Ruta', 'Bicicletas ligeras diseñadas para velocidad y recorridos en carretera', 1),
  ('Bicicletas de Montaña', 'Bicicletas todo terreno con suspensión y geometría para senderos', 1),
  ('Bicicletas Urbanas', 'Bicicletas cómodas para movilidad diaria en ciudad', 1),
  ('Cascos y Protección', 'Cascos certificados, guantes y equipamiento de seguridad vial', 1),
  ('Accesorios y Repuestos', 'Luces, infladores, cadenas, portabotellas y componentes de reemplazo', 1);
