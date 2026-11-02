# Compromisos

Tablero compartido para coordinar compromisos del equipo, colaborador líder, entregables, estados, avances y adjuntos. El sitio se publica como una página estática y Supabase guarda los datos.

## Actualización de la base de datos

Antes de publicar la nueva interfaz en un proyecto existente, ejecutar `migration_compromisos.sql` en Supabase SQL Editor. La migración agrega el colaborador líder y los entregables, y convierte las fechas antiguas del compromiso en un primer entregable, conservando inicio y fin.

## Publicación con GitHub Pages

1. Crear un repositorio llamado `seguimiento-pedidos`.
2. Subir al nivel principal `index.html`, `app.js`, `config.js` y `.nojekyll`.
3. En GitHub, abrir **Settings → Pages** y elegir la rama principal y la carpeta raíz como fuente de publicación.
4. Esperar a que GitHub Pages publique el sitio. La URL será `https://<usuario>.github.io/seguimiento-pedidos/`.
5. En Supabase, configurar esa dirección como URL del sitio y como URL permitida para los enlaces de acceso/invitación.
6. Invitar desde Supabase Authentication a las personas que podrán usarlo.
7. Ejecutar `password_setup_notifications.sql` en SQL Editor para habilitar la creación/recuperación de contraseñas y sus avisos.
8. Ejecutar `login_notifications.sql` para registrar cada ingreso del equipo y mostrar avisos en la consola de Brando.

## Acceso y seguridad

- El código del sitio y `config.js` quedan visibles públicamente en GitHub Pages. La clave `sb_publishable` es una clave pública diseñada para el navegador.
- Los compromisos y adjuntos permanecen en Supabase. Las políticas RLS del esquema `schema.sql` limitan su uso a cuentas autenticadas.
- Invitar solo a las cuentas del equipo y desactivar el registro abierto antes de compartir la URL.
- Cada persona define su propia contraseña desde el enlace de invitación o desde «Crear o recuperar mi contraseña»; el administrador ve en el tablero cuando la configura por primera vez.
- Los avisos de creación de contraseña e inicio de sesión aparecen en la consola si el administrador está conectado y quedan guardados para la próxima visita. Los avisos de inicio de sesión se muestran solo en la consola.
- No agregar claves `service_role`, contraseñas de base de datos ni tokens al repositorio.

## Archivos

- `index.html`, `app.js`: interfaz y comportamiento del tablero.
- `config.js`: URL del proyecto y clave publicable de Supabase.
- `schema.sql`: configuración de tablas, permisos, adjuntos privados y actualizaciones en vivo.
- `migration_compromisos.sql`: actualización de una instalación existente para guardar colaborador líder y entregables.
- `config.example.js`: plantilla de configuración.

## Respaldos

El botón **Respaldar datos** descarga compromisos e historial de avances en JSON. Los adjuntos privados no se incluyen en ese archivo y deben respaldarse aparte. GitHub conserva el historial del código; no respalda los datos guardados en Supabase.

El botón **Importar respaldo** acepta JSON con una propiedad `items`. Los archivos adjuntos almacenados en el tablero anterior deben cargarse nuevamente.
