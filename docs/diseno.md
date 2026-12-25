# Noche de Luces: diseño

**Para qué:** vivir la experiencia de encender pirotecnia sin gastar en la real.

**Qué es:** un juego 3D en primera persona, de noche, en una calle de barrio con luces navideñas.
Se elige un artículo, se coloca, se acerca el encendedor y hay unos segundos para alejarse.

**Artículos:** petardo, luz de bengala (en la mano), volcán, cohete, candela romana, torta de varios tiros,
buscapiés, trompo, paloma, cascada y castillo de feria.

**Reglas**
- Todo es gratis e ilimitado: sin monedas, niveles ni derrota.
- Se pueden unir mechas entre artículos; la distancia decide el retraso entre uno y otro.
- El trueno llega después de la luz, a 343 m/s.
- El petardo, el buscapiés y la paloma también se encienden en la mano y se avientan.
- Las chispas rebotan en paredes, autos y árboles; un cohete que choca estalla ahí mismo.
- Los vecinos miran, aplauden, se asustan y se apartan de lo encendido. Nunca salen lastimados.
- Los estallidos fuertes hacen ladrar a los perros y disparan las alarmas de los autos cercanos.
- Muy cerca de un estallido tiembla la pantalla y zumban los oídos, sin daño.

**Fuera de esta versión:** celular, multijugador, puntaje.

**Enfoques considerados**
- Three.js (elegido): se abre con doble clic y se comparte fácil; menos realista que un motor grande.
- Godot: motor completo y exporta a .exe; hay que instalarlo y ajustar en su editor.
- Unreal / Unity: máximo realismo; demasiado pesados para este juego.

**Cómo está hecho**
- `src/core`: reglas puras, sin gráficos, con pruebas en `tests`.
- `src/engine`: chispas y humo en la GPU, luces, sonido generado por código.
- `src/world`: la calle, las casas y el cielo.
- `src/items`: los artículos, sus mechas y los estallidos.
- `src/crowd.ts`: vecinos, perros y alarmas; reaccionan a lo que avisa `src/items/show.ts`.
