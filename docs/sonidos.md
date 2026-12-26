# De dónde salen los sonidos

La pirotecnia y las alarmas de los autos suenan con grabaciones reales. Lo demás (gente, animales, mar, clima, pasos, campanas) se genera por código en `src/engine/audio.ts`.

Todas las grabaciones son **CC0**, dominio público: se pueden usar y modificar sin pagar ni dar crédito. Se anotan de todos modos, por gratitud y para poder comprobarlo.

| Original | Autor | Se usa en |
|---|---|---|
| [25-CC0-bang-sfx.zip](https://opengameart.org/node/92774): `bang_01, 02, 03, 05, 06, 07, 09, 10`, `cannon_02, 03, 05`, `fw_01, 02, 05` | rubberduck | tronidos, estallidos, disparos y chisporroteo |
| [552699](https://freesound.org/s/552699/) | jakubp.jp | estallido en el cielo |
| [325667](https://freesound.org/s/325667/) | sloppyjoe24 | estallido en el cielo |
| [422079](https://freesound.org/s/422079/) | johnnyguitar01 | estallido en el cielo |
| [613673](https://freesound.org/s/613673/) | unfa | estallido en el cielo |
| [455547](https://freesound.org/s/455547/) | Kinoton | cohete que sube |
| [336008](https://freesound.org/s/336008/) | Rudmer_Rotteveel | silbido y tronido de cohete |
| [675776](https://freesound.org/s/675776/), [675778](https://freesound.org/s/675778/), [675779](https://freesound.org/s/675779/) | craigsmith | petardo, candela romana y silbido de cohete |
| [140712](https://freesound.org/s/140712/), [140713](https://freesound.org/s/140713/), [140716](https://freesound.org/s/140716/), [140717](https://freesound.org/s/140717/), [140721](https://freesound.org/s/140721/), [140723](https://freesound.org/s/140723/), [140725](https://freesound.org/s/140725/), [140726](https://freesound.org/s/140726/), [140727](https://freesound.org/s/140727/) | j1987 | chisporroteo, abejitas, volcán, silbadores, llorona, petardos y disparos |
| [750682](https://freesound.org/s/750682/) | LukaCafuka | chisporroteo |
| [316682](https://freesound.org/s/316682/) | Alex_hears_things | mecha y bengala |
| [651332](https://freesound.org/s/651332/) | iliyabylich04 | petardo |
| [392881](https://freesound.org/s/392881/) | sebbas414 | alarma de auto (dos de las tres) |
| [645484](https://freesound.org/s/645484/) | tessrct | alarma de auto |

De Freesound se usó la versión MP3 de alta calidad que se escucha en cada página.

El gemido de la llorona es el silbido real de un cohete, tocado unas tres veces más lento (`moan`). Cae de unos 1140 a 820 Hz, la curva que se midió en el video de una llorona real; de ese video no se tomó ningún sonido.

A los estallidos del cielo se les agrega el grave que un micrófono no capta: un golpe hecho por código y un retumbo sacado de la misma grabación (`chest`, en `tools/sonidos.py`).

A las abejitas se les mezcla un zumbido de alas hecho por código (`wings`), porque la grabación real solo trae el siseo.

A las alarmas se les quita el ruido de la calle y los golpes al micrófono (`clean`). Hay una toma por auto: la primera es del primer auto del lugar, y así.

## Cambiar o agregar una toma

Los recortes están en `TAKES`, en `tools/sonidos.py`: de qué original, desde qué segundo y hasta cuál. Junta los originales en una carpeta y corre:

```
python tools/sonidos.py CARPETA
```

Recorta, empareja el volumen y deja los MP3 en `src/sounds`. Necesita Python con numpy y scipy, y ffmpeg.
Si un sonido tiene varias tomas, el juego elige una al azar y nunca repite la anterior.

Solo se aceptan grabaciones CC0, y cada una se anota aquí.
