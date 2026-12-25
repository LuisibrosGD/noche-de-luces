# Noche de Luces

Simulador de pirotecnia en 3D: sales a una calle de barrio, de noche, y enciendes todo lo que quieras sin gastar en la real.

**[Jugar en el navegador](https://luisibrosgd.github.io/noche-de-luces/)** (en computadora, con teclado y mouse)

También puedes descargar [`Noche de Luces.html`](Noche%20de%20Luces.html) y abrirlo con doble clic, sin internet.

## Controles

| Tecla | Acción |
|---|---|
| W A S D, Shift | Caminar, correr |
| Espacio | Saltar |
| 1 a 0 y C, o la rueda | Elegir pirotecnia |
| Clic | Colocar en el suelo |
| E (mantener) | Encender la mecha |
| F (mantener y soltar) | Encender en la mano y aventar |
| Clic derecho | Unir mechas para armar un show |
| X, R | Quitar uno, limpiar la calle |

## Pirotecnia

Petardo, bengala, volcán, cohete, candela romana, torta, buscapiés, trompo, paloma, cascada y castillo de feria.

## Desarrollo

Hecho con TypeScript, Three.js y Vite. Necesita Node 22.

```
npm install
npm run dev
npm test
npm run build
```

Cada cambio en `main` se prueba y se publica solo en github.io. El diseño está en [docs/diseno.md](docs/diseno.md).
