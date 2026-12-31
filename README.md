# Mi diario

Diario personal diseñado para teléfonos, con ilustraciones originales de auroras
boreales y montañas nevadas, además de un vídeo MP4 sin sonido con copos de nieve
en bucle en el acceso. El vídeo de YouTube elegido cubre como fondo toda la
página del diario, en silencio y en bucle; solo se carga después de desbloquear
el diario y requiere conexión a internet. Al abrirlo por primera vez, se crea
una contraseña de al menos 8 caracteres. En la pantalla de acceso se puede
elegir «Crear otro diario con contraseña» para guardar más diarios privados en
el mismo teléfono, cada uno cifrado por separado con AES-GCM. No hace falta un
nombre de usuario; las contraseñas deben ser distintas para identificar cada
diario. Los datos se guardan solo en ese navegador y teléfono: no hay
sincronización ni recuperación de contraseña entre dispositivos.

## Uso

Sirve esta carpeta desde un origen seguro (HTTPS o `localhost`) y abre la página
en el navegador del teléfono. Web Crypto requiere un origen seguro. En el primer
uso, crea una contraseña y guárdala en un lugar seguro: no existe recuperación
de contraseña y los datos solo están disponibles en ese navegador y dispositivo.

El diario se bloquea al cambiar de pestaña o cerrar el acceso. Si borras los
datos del navegador, también se borrará el diario.