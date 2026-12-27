# Noche de Luces

Simulador de pirotecnia en 3D: sales a la calle, la plaza, la playa, la azotea, un rancho, un estadio lleno, un pueblo andino con su banda, un muelle entre lanchas o un mirador frente a la ciudad, y enciendes todo lo que quieras sin gastar en la real.

**[Jugar en el navegador](https://luisibrosgd.github.io/noche-de-luces/)** (en computadora, con teclado y mouse)

También puedes descargar [`Noche de Luces.html`](Noche%20de%20Luces.html) y abrirlo con doble clic, sin internet.

## Controles

| Tecla | Acción |
|---|---|
| W A S D, Shift | Caminar, correr |
| Espacio | Saltar |
| Tab, 1 a 9 o rueda | Cambiar de categoría, elegir pirotecnia |
| Clic | Colocar en el suelo; la varita y la bazuca se sujetan, se encienden y disparan a donde miras |
| H | Guardar la pirotecnia y dejar la vista libre; otra vez, sacarla |
| E (mantener) | Encender la mecha; frente a un vecino, saludarlo |
| F (mantener y soltar) | Encender en la mano y aventar |
| Clic derecho | Unir mechas para armar un show |
| X, R | Quitar uno o soltar la varita o la bazuca, limpiar todo |
| P | Volar el dron: W hacia donde miras, Espacio sube, Q baja, Shift acelera; con clic sueltas lo que se puede aventar |
| V | Ver la repetición de tu show; clic cambia de cámara y G la guarda en video |
| G | Sacar el celular: clic graba y al parar guarda el video, la rueda acerca, clic derecho lo gira |
| C | Cambiar los tiros de la torta o la varita, las pulgadas de la bomba o los tubos de la batería |
| Z | Modo relajado: te sientas y el show sigue solo |
| B | Armar tus tortas |
| M | Show con música |
| T | Ver los retos |

## Pirotecnia

- **Suelo:** volcán, trompo, cascada, cascada de puente de 30 metros, tapete de cuetes, humo de colores y bote volador.
- **Aire:** cohete, cohete con paracaídas, cometas silbadores, candela romana, torta de 16, 25, 100 o 200 tiros y globo de Cantoya.
- **Mano:** petardo, bengala, paloma, buscapiés, varita de 10, 25, 50 o 100 tiros y bazuca de bombas de 3 pulgadas.
- **Especiales:** castillo de feria, piñata con cohetes, torito, barril de cien cohetes, bomba de feria de 3 a 12 pulgadas, bomba matrioska, batería de 5 o 10 morteros y show de cien drones.
- **Perú:** la llorona, avellanas, abejitas, rata blanca, mamá rata, chapana, salva de 21 camaretazos, castillo andino y pavo real.
- **Tuyas:** seis tortas que armas tú: tiros, efectos, colores, dirección, ritmo, crackers y nombre.

## Además

- Modo relajado: un show sin fin en pantalla completa, para dejarlo de fondo en la tele.
- Show con música: eliges una canción tuya y en qué segundo luce cada cosa, o dejas que se acomode sola.
- Guarda tu show o mándalo por enlace para que otra persona lo vea.
- Video de tu show, vertical u horizontal, para mandarlo por WhatsApp o subirlo a TikTok.
- Un celular para grabar tú mismo el show mientras juegas, con zoom, pulso de mano y sonido de celular.
- Atardecer, noche o madrugada con neblina.
- Clima despejado, con viento, con llovizna o con nieve que cuaja en techos y calles y guarda las huellas.
- Repetición de tu show desde cinco cámaras.
- Vecinos con nombre y carácter: Doña Chelo regaña, el Tío Beto presume, Toñito te sigue a todos lados.
- Un dron para volar entre los estallidos y ver tu show y el pueblo desde arriba.
- Cuenta regresiva de Año Nuevo con el reloj real, o adelantada desde el menú.
- 12 retos opcionales.
- Si algo fuerte truena junto a un vecino, o junto a ti, sale volando y cae sentado, sin lastimarse. En Ajustes puedes apagar tus vuelos.

## Desarrollo

Hecho con TypeScript, Three.js y Vite. Necesita Node 22.

```
npm install
npm run dev
npm test
npm run build
```

La pirotecnia y las alarmas de los autos suenan con grabaciones reales de dominio público (CC0): [de dónde salen](docs/sonidos.md).

Cada cambio en `main` se prueba y se publica solo en github.io. Más en [diseño](docs/diseno.md), [arquitectura](docs/arquitectura.md) y [cómo ampliarlo](docs/ampliar.md).
