-- Configurar autenticación para todos los hosts
-- Modificar pg_hba.conf directamente no es posible en init, pero podemos confiar en las variables de entorno

-- Crear extensiones si es necesario
CREATE EXTENSION IF NOT EXISTS uuid-ossp;

-- Aquí puedes agregar esquemas iniciales, etc.
