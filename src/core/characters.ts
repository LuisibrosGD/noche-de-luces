/** Cómo es cada vecino por dentro. Los que no tienen carácter propio son `comun`. */
export type Temper = 'reganona' | 'presumido' | 'pegado' | 'sordo' | 'graba' | 'miedo' | 'comun';
/** Momentos en los que alguien habla. */
export type Moment = 'saludo' | 'elogio' | 'susto' | 'enciende' | 'caracter' | 'caida' | 'vuelo';

export interface Character {
  name: string;
  temper: Temper;
  kid: boolean;
  /** Frases propias; en los momentos que falten usa las de todos. */
  lines: Partial<Record<Moment, string[]>>;
}

const COMMON: Record<'adulto' | 'nino', Record<Moment, string[]>> = {
  adulto: {
    saludo: ['¡Buenas noches!', '¡Qué bonito te está quedando!', '¿Ya cenaste?', '¡Pásale por ponche!', '¡Con cuidado, eh!', '¿Qué sigue?', '¡Felices fiestas!'],
    elogio: ['¡Wow!', '¡Qué bonito!', '¡Otra, otra!', '¡Bravo!', '¡Uuuh!', '¡Ese estuvo bueno!'],
    susto: ['¡Cuidado!', '¡Ay!', '¡Qué susto!', '¡Avisa!', '¡Mis oídos!'],
    enciende: ['¡Ahí les va!', '¡Ahora nosotros!', '¡Va la nuestra!', '¡Háganse para atrás!'],
    caracter: [],
    caida: ['¡Ay, mis pompas!', '¡Me fui de sentón!', '¡Estoy bien, estoy bien!', '¡Hasta me tiró!', '¡Nadie vio nada!'],
    vuelo: ['¡Estoy volandooo!', '¡Bájenmeee!', '¡Ahí les voooy!', '¡Aaay, mamááá!'],
  },
  nino: {
    saludo: ['¡Hola!', '¿Tienes más?', '¡Prende otro!', '¡Ya vi el torito!', '¿Va a haber piñata?'],
    elogio: ['¡Mira, mira!', '¡Otra, otra!', '¡Órale!', '¡Uuuh!', '¡Yo quiero uno!'],
    susto: ['¡Mamá!', '¡Ay!', '¡Qué fuerte!', '¡Otra vez!'],
    enciende: ['¡Ahí les va!'],
    caracter: [],
    caida: ['¡Jajaja, me caí!', '¡Me tiró, me tiró!', '¡Otra vez, otra vez!'],
    vuelo: ['¡Soy un coheteee!', '¡Estoy volandooo!', '¡Mamá, mírameee!'],
  },
};

/** Los que siempre van a la fiesta, sea en la calle, la plaza, la playa o la azotea. */
export const CAST: readonly Character[] = [
  { name: 'Doña Chelo', temper: 'reganona', kid: false, lines: {
    saludo: ['¡A buena hora se les ocurre!', '¿Tu mamá sabe que andas aquí?', 'Bueno… están bonitos.', '¡Pero barren todo eso!', '¿Quieres un tamal?'],
    elogio: ['Ese sí me gustó.', 'Bonito… ¡pero ruidoso!', '¡Ay, qué chulo!'],
    susto: ['¡Muchacho del demonio!', '¡Mi corazón!', '¡Los vidrios!'],
    caida: ['¡Ayúdenme a pararme!', '¡Mi cadera!', '¡Esto lo va a saber tu mamá!'],
    vuelo: ['¡Muchacho del demoniooo!', '¡Bájame de aquííí!'],
    caracter: ['¡Ya déjenme dormir!', '¡Voy a hablar con tu mamá!', '¡Me asustas a las gallinas!', '¡Con ese ruido no oigo la novela!', '¡Ya van a dar las doce!', '¡Luego quién barre!'],
  } },
  { name: 'Tío Beto', temper: 'presumido', kid: false, lines: {
    saludo: ['¡Espérate a que saque los míos!', 'Yo hacía castillos en Tultepec.', '¿Eso es todo lo que traes?', '¡Hoy traje bombas de las buenas!'],
    elogio: ['El mío sube más.', 'Mmm… le faltó.', 'Ese yo se lo vendí.', '¡Eso no es nada!'],
    susto: ['¡Ni me asusté!', '¡Yo lo tenía controlado!'],
    caida: ['¡Me senté a propósito!', '¡Desde aquí se ve mejor!'],
    vuelo: ['¡Así lo planeééé!', '¡Aprendan, muchachooos!'],
    enciende: ['¡Ahora sí, uno de verdad!', '¡Aprendan, muchachos!', '¡Este no lo venden!', '¡Agárrense!'],
    caracter: ['¿Qué les dije?', '¡Ese sí es cohete!', '¡Aplausos, por favor!', '¡Y traigo más!'],
  } },
  { name: 'Toñito', temper: 'pegado', kid: true, lines: {
    saludo: ['¿Me prestas uno?', '¿Y ese qué hace?', '¡Yo te ayudo!', '¿Por qué no lo prendes?', '¡Eres mi ídolo!'],
    elogio: ['¡Otro igual!', '¡Yo le ayudé!', '¡Más grande, más grande!', '¡Le voy a contar a todos!'],
    susto: ['¡Jajaja, otra vez!', '¡No me asusté!'],
    vuelo: ['¡Más altooo!', '¡Soy un coheteee!'],
    caracter: ['¡Espérame!', '¿A dónde vamos?', '¿Ya lo vas a prender?', '¡Pon la bomba!', '¿Me cargas?', '¡Préndelo, préndelo!'],
  } },
  { name: 'Don Rafa', temper: 'sordo', kid: false, lines: {
    saludo: ['¿Eh? ¡Habla más fuerte!', '¿Que si quiero pan? ¡Bueno!', 'Sí, sí, ya cené.', '¡Buenos días!'],
    elogio: ['¿Ya empezó?', 'Bonita la luna.', '¡Qué callado está todo!'],
    vuelo: ['¿Quién llamó al elevador?', '¡Qué fresco está!'],
    caracter: ['¿Quién toca la puerta?', '¿Dijeron algo?', '¡Salud!', '¿Ya llegó el gas?'],
  } },
  { name: 'Lupita', temper: 'miedo', kid: false, lines: {
    saludo: ['¡No vayas a prender ninguno!', '¿Ya terminaron?', '¡Avísame antes, porfa!', 'Las luces sí, el ruido no.'],
    elogio: ['¡Bonito, pero lejos!', '¡Con los ojos cerrados se ve bien!', '¡Qué bonito… creo!'],
    susto: ['¡Ay, ay, ay!', '¡Ya me voy!', '¡Se los dije!', '¡Mamááá!'],
    caida: ['¡Ya sabía, ya sabía!', '¡De aquí no me levanto!'],
    vuelo: ['¡Se los dijeee!', '¡Lo sabíaaa!'],
    caracter: ['¡Ahí viene, ahí viene!', '¡Tápense los oídos!', '¡Yo aquí me quedo!'],
  } },
  { name: 'Memo', temper: 'graba', kid: false, lines: {
    saludo: ['¡Saluda a la cámara!', '¡Ya llevamos mil vistas!', '¿Lo puedes repetir? No grabé.', '¡Hazme uno de corazón!'],
    elogio: ['¡Lo grabé, lo grabé!', '¡Se va a hacer viral!', '¡No se atraviesen!', '¡Estamos en vivo!'],
    susto: ['¡Casi tiro el celular!', '¡Eso va para el video!'],
    caida: ['¡El celular está bien!', '¡Eso no lo suban!'],
    vuelo: ['¡Toma aéreaaa!', '¡Suscríbanseee!'],
  } },
];

const NAMES = {
  adulto: ['Paty', 'Don Chuy', 'Meche', 'Toño', 'Rosa', 'Lalo', 'Doña Mari', 'Pancho', 'Carmen', 'Nacho', 'Silvia', 'Quique', 'Lety', 'Don Pepe'],
  nino: ['Sofi', 'Beto chico', 'Ximena', 'Leo', 'Vale', 'Santi', 'Reni', 'Emi'],
};

/**
 * Reparte a los personajes: los de siempre ocupan las casas más cercanas a donde empieza el jugador,
 * para encontrárselos pronto, y los demás reciben un nombre sin repetirse.
 */
export function cast(homes: readonly (readonly [number, number, boolean])[], spawn: { x: number; z: number }): Character[] {
  const out: Character[] = [];
  const near = homes.map((h, i) => ({ i, kid: h[2], d: Math.hypot(h[0] - spawn.x, h[1] - spawn.z) })).sort((a, b) => a.d - b.d);
  for (const kid of [false, true]) {
    const stars = CAST.filter((c) => c.kid === kid);
    const names = NAMES[kid ? 'nino' : 'adulto'];
    near.filter((h) => h.kid === kid).forEach((h, n) => {
      const k = n - stars.length;
      out[h.i] = stars[n] ?? { name: names[k % names.length], temper: 'comun', kid, lines: {} };
    });
  }
  return out;
}

/** Lo que puede decir alguien en ese momento. */
export const linesOf = (c: Character, m: Moment) => c.lines[m] ?? COMMON[c.kid ? 'nino' : 'adulto'][m];

const LIMIT = 4;
/** La paciencia de quien regaña: cada tronido la gasta y con el silencio regresa. */
export class Patience {
  private used = 0;
  private last = 0;

  /** Avisa de un tronido; devuelve true cuando ya no aguanta más, y vuelve a empezar. */
  spend(power: number, distance: number, now: number) {
    this.used = Math.max(0, this.used - (now - this.last) * 0.07);
    this.last = now;
    if (power < 0.8 || distance > 45) return false;
    this.used += power > 2 ? 1.6 : 1;
    if (this.used < LIMIT) return false;
    this.used = 0;
    return true;
  }
}
