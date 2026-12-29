# Mi diario

Diario personal diseñado para teléfonos, con ilustraciones originales de auroras
boreales y montañas nevadas, además de un vídeo MP4 sin sonido con copos de nieve
en bucle en el acceso. Debajo del formulario hay un panel visible con el vídeo
de YouTube elegido, en silencio y en bucle; solo se carga después de desbloquear
el diario y requiere conexión a internet. Al abrirlo por primera vez, el dueño
crea una contraseña de al menos 8 caracteres. Las entradas se cifran con
AES-GCM en el navegador y se guardan en el almacenamiento local de ese teléfono.

## Uso

Sirve esta carpeta desde un origen seguro (HTTPS o `localhost`) y abre la página
en el navegador del teléfono. Web Crypto requiere un origen seguro. En el primer
uso, crea una contraseña y guárdala en un lugar seguro: no existe recuperación
de contraseña y los datos solo están disponibles en ese navegador y dispositivo.

El diario se bloquea al cambiar de pestaña o cerrar el acceso. Si borras los
datos del navegador, también se borrará el diario.