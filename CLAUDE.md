# Noche de Luces

Simulador de pirotecnia en primera persona, en el navegador. TypeScript estricto, Three.js, Vite, Vitest. Sin archivos de imagen: todo se dibuja por código. La pirotecnia y las alarmas de los autos suenan con grabaciones CC0 de `src/sounds`; los demás sonidos se generan por código.

- Juego publicado: https://luisibrosgd.github.io/noche-de-luces/
- Qué es y qué reglas sigue: [docs/diseno.md](docs/diseno.md)
- Cómo funciona por dentro: [docs/arquitectura.md](docs/arquitectura.md)
- De dónde salen los sonidos y con qué licencia: [docs/sonidos.md](docs/sonidos.md)
- Cómo agregar un artículo, una opción de torta, lugar, vecino, reto, clima, hora, cámara o sonido: [docs/ampliar.md](docs/ampliar.md)

## Comandos

```
npm run dev      # juego en http://localhost:5173 (con window.dev para probar)
npm test         # pruebas de las reglas
npm run check    # tipos
npm run build    # tipos, dist/ y "Noche de Luces.html"
```

Antes de dar algo por terminado: `npm test`, `npm run build` y verlo en el navegador, con la consola sin errores.

## Reglas del juego

- Todo es gratis e ilimitado. Sin dinero, niveles ni derrota; los retos son opcionales.
- Nadie sale lastimado: los vecinos y perros se asustan o se apartan.
- Textos en español de México, cortos y claros.

## Reglas del código

- Nombres de código en inglés; comentarios, textos y nombres de artículos en español.
- `src/core` no importa Three.js ni toca el DOM. Toda regla que se pueda probar sin gráficos va ahí, con su prueba en `tests/`.
- Los comentarios dicen por qué, no qué.
- Un archivo por lugar en `src/world`; un efecto por función en `src/items`.

## Lo que se rompe fácil

- **Cada lugar tiene exactamente 5 luces fijas** (`PLACE_LIGHTS`). Con otro número Three.js recompila todos los materiales y el juego se congela al cambiar de lugar. `Kit.finish` lanza un error si no se cumple.
- **Nunca se crean luces durante el juego.** Se piden a `show.lights` (`glow`, `flash`, `burst`), que reparte 6 fijas.
- **La fórmula de la trayectoria está dos veces**: `src/core/ballistics.ts` y el GLSL de `src/engine/trajectory.ts`. Si cambia una, cambia la otra.
- **`WIND` cambia a cada cuadro.** Lo que use el viento después de nacer debe guardar su copia: `{ ...WIND }`.
- **Las chispas no se actualizan**: todo su recorrido, con rebotes, queda decidido en `sparks.emit`.
- **El tiempo del juego es `show.now`**, no el reloj: se detiene en pausa. Lo que ocurre después va en `show.timeline.at(...)`, nunca en `setTimeout`.
- **`show.eye` no es el jugador**: con el dron en el aire es la cámara. Para saber dónde está parado se usa `show.body`.
- **Lo que arde en las manos está a un metro de los ojos**: con las luces, chispas o humo de siempre tapa toda la vista. `comet` y `weep` llevan `near` para eso.
- **Lo que un artículo saque de su grupo** va en `it.extras`, y lo que suene en bucle se apaga en `it.stopEffect`; si no, se queda al limpiar con R.
- **La repetición mueve los objetos originales** y los regresa con `stash`. Lo que cambie la escena fuera de `game.world`, `crowd.group`, chispas, humo, luces y audio no se graba. Las ayudas que solo ve el jugador van en `game.tools`.
- **El show con música va con `audio.songTime`**, no con `show.now`. Un artículo nuevo que tarde en lucir necesita su `LEAD` en `core/conductor.ts`.
- **Los nombres internos de tortas, artículos y lugares viajan en los enlaces y en lo guardado**: cambiarlos rompe los shows ya compartidos. Si cambia el formato de `pack`, sube su número de versión y sigue leyendo el anterior.
- **La escena se dibuja con dos lentes cuando el celular está en la mano**: un uniform que dependa de la cámara o del tamaño en puntos se pone en `focus` (`main.ts`), no una sola vez por cuadro.
- **El MP4 que graba el navegador no se entrega tal cual**: viene en trozos y su cabecera solo dice lo que dura el primero, así que celulares y TikTok muestran 3 segundos. Pasa por `wholeMp4`.
- **Todo lo que llega por enlace pasa por `unpack` o `readCake`** y se muestra con `textContent`.
- **El agua no siempre está en `y = 0`**: en la bahía está en `obstacles.waterline`, y el piso cambia de altura. Para saber dónde cae algo se usa `place.height(x, z)`.
- **En los shaders, `pow` nunca recibe un número negativo**: da puntos negros que el resplandor riega por toda la pantalla. Va con `max(..., 0.0)`.
- **La niebla nunca se quita**, solo baja a densidad cero; los materiales aditivos llevan `fog: false`.
- **Solo grabaciones CC0**, anotadas en `docs/sonidos.md`; una prueba lo revisa. Los MP3 de `src/sounds` los hace `tools/sonidos.py`, no se editan a mano.
- El sonido de fondo del lugar se pide en `beds`; el del clima, en `weather.ts`. No se mezclan.

## Publicar

Cada push a `main` corre las pruebas y publica solo (`.github/workflows/publicar.yml`). `Noche de Luces.html` se guarda en el repositorio: hay que correr `npm run build` antes del commit.

El repositorio es público: los commits van con el correo `noreply` de GitHub que ya está en la configuración local de git, no con uno personal.
