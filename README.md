# Portfolio · Martina Cardetti

Sitio estático (HTML + CSS + JS, sin dependencias) pensado para **GitHub Pages**.

```
index.html          página
css/styles.css      estilos y animaciones
js/main.js          animaciones, colecciones y lightbox
data/content.json   fotos y colecciones (lo edita el panel)
img/                fotos (las del panel van a img/uploads/)
admin/              panel para cambiar fotos y colecciones
```

## Publicar
Settings → Pages → Deploy from a branch → `main` / root.
El sitio queda en `https://<usuario>.github.io/portfolioMartinaCardetti/`.

## Panel de fotos
Acceso oculto: tocar el **©** del pie de página, o **Ctrl + Shift + E**. (También `…/portfolioMartinaCardetti/admin/`.)

**Configuración inicial (una vez, la hace el administrador):**
1. Crear un token: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained** →
   sólo este repositorio → permiso **Contents: Read and write**.
2. En el panel, abrir *Configurar o cambiar la contraseña*: repositorio, token y una contraseña (12+ caracteres).
3. El token se guarda **cifrado** (PBKDF2 + AES-GCM) en `admin/key.json`. Pasarle sólo la contraseña a la clienta.

**Uso diario:** contraseña → editar → **Guardar y publicar**. Cada guardado es un commit; GitHub Pages actualiza en 1–2 minutos.

Desde el panel se edita **todo** (`data/content.json`), con vista previa en vivo (compu / celular):
- **Datos generales:** nombre, título de la pestaña, descripción para Google, frase del pie.
- **Colores y tipografías:** 7 colores y 4 fuentes de Google Fonts.
- **Secciones:** mostrar/ocultar, subir/bajar, eliminar, agregar nuevas, nombre en el menú y fondo
  (claro / alterno / acento / oscuro). Tipos: Portada, Franja animada, Texto con foto, Dos listas,
  Colecciones (con galería), Experiencia, Contacto. En los títulos, `*palabra*` = cursiva.

Cambiar contraseña o token vencido: repetir la configuración. Como `key.json` es público, usar una contraseña larga.

## Probar en local
`content.json` se carga con `fetch`, así que hace falta un servidor (no abrir el archivo con doble clic):

```
python -m http.server 8000
```
