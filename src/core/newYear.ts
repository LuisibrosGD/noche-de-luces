/** Segundos que faltan, en hora local, para el próximo 1 de enero. */
export function secondsToNewYear(now: Date) {
  return (new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 1000;
}

/** Año que acaba de empezar, durante sus primeros diez minutos; si no, null. */
export function justArrived(now: Date): number | null {
  return now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() < 10 ? now.getFullYear() : null;
}

/** Tiempo restante para leerse de un vistazo: "6 días y 3 h", "3 h 05 min" o "09:58". */
export function remaining(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  if (d > 0) return `${d} ${d === 1 ? 'día' : 'días'} y ${h} h`;
  if (h > 0) return `${h} h ${two(m)} min`;
  return `${two(m)}:${two(s % 60)}`;
}
