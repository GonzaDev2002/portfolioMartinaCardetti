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
Entrar a `https://<usuario>.github.io/portfolioMartinaCardetti/admin/`.

1. Crear un token: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained** →
   sólo este repositorio → permiso **Contents: Read and write**.
2. Pegar repositorio (`usuario/portfolioMartinaCardetti`) y token en el panel.
3. Cambiar fotos, crear/editar/ordenar colecciones → **Guardar y publicar**.
   Cada guardado es un commit; GitHub Pages actualiza en 1–2 minutos.

El token queda sólo en ese navegador. Botón **Salir** lo borra.

## Probar en local
`content.json` se carga con `fetch`, así que hace falta un servidor (no abrir el archivo con doble clic):

```
python -m http.server 8000
```

Textos (sobre mí, formación, experiencia, contacto) se editan directo en `index.html`.
