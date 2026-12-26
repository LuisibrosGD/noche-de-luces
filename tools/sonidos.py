"""Recorta las grabaciones originales y deja en src/sounds las tomas que usa el juego.

    python tools/sonidos.py CARPETA

CARPETA tiene los originales (140712.mp3, bang_01.ogg...); de dónde salen está en docs/sonidos.md.
Necesita ffmpeg, numpy y scipy.
"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, istft, medfilt, sosfilt, stft

R = 44100
SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'src' / 'sounds'

# (original, desde, hasta, opciones). `rate` lo toca más lento y grave; `moan`, para la llorona, son los tonos donde empieza y acaba el gemido.
TAKES = {
    'boom': [('552699', 0.03, 4.2), ('325667', 1.45, 5.2), ('422079', 0, 2.85), ('613673', 12.4, 15.2), ('cannon_02', 0, 1.75)],
    'bang': [('bang_01', 0, 1), ('bang_02', 0, 0.85), ('bang_06', 0, 1.2), ('bang_07', 0, 0.85), ('bang_09', 0, 1.1), ('cannon_03', 0, 0.86), ('cannon_05', 0, 0.88), ('fw_01', 0.05, 1.15)],
    'snap': [('651332', 0, 0.5), ('140721', 1.0, 1.6), ('140723', 1.4, 2.0), ('140725', 1.46, 2.0), ('bang_05', 0, 0.8), ('675776', 11.75, 12.8)],
    'pop': [('140727', 1.82, 2.7), ('336008', 1.12, 1.9), ('fw_05', 0, 0.29)],
    'thump': [('bang_03', 0.04, 0.8), ('140727', 0, 0.45), ('bang_10', 0, 0.8)],
    'shot': [('675778', 1.46, 1.88), ('675778', 5.34, 5.96), ('675778', 6.52, 7.2)],
    'whistle': [('455547', 0.02, 2.2), ('675779', 13.4, 15.6), ('336008', 0.02, 1.13, {'rate': 0.51})],
    'launch': [('140716', 0.6, 2.1), ('140713', 0.35, 1.8), ('455547', 0.28, 1.8)],
    'crackle': [('750682', 0.08, 1.5), ('140717', 0.05, 0.95), ('fw_02', 0.12, 1.05), ('140712', 9.3, 11)],
    'squeal': [('140726', 0.02, 1.15, {'rate': 0.52}), ('140725', 0.08, 1.05, {'rate': 0.46}), ('140723', 0.1, 1.0, {'rate': 0.43})],
    'wail': [('140725', 0.1, 1.05, {'moan': (1140, 800)}), ('140723', 0.12, 1.05, {'moan': (1105, 780)}), ('140726', 0.12, 1.15, {'moan': (1170, 825)})],
    'hiss': [('316682', 4, 8.2)],
    'fountain': [('140716', 1.15, 3.7)],
    'whizz': [('140713', 0.55, 2.0)],
    'buzz': [('140713', 1.9, 3.3, {'rate': 0.62})],
    # Una por auto. Cada corte dura ciclos enteros más 0.1 s, que es lo que el juego usa para coser la vuelta.
    'alarm': [('392881', 1.05, 6.8), ('645484', 0.4, 3.43), ('392881', 11.18, 17.87)],
}
LOOPS = {'hiss', 'fountain', 'whizz', 'buzz', 'alarm'}
# Cuánto se empareja el volumen a lo largo de la toma: los silbidos se apagan a la mitad y los bucles no deben crecer.
EVEN = {'boom': 0.22, 'squeal': 0.6, 'wail': 0.95, 'hiss': 0.6, 'fountain': 0.9, 'whizz': 0.9, 'buzz': 0.9, 'alarm': 0.85}
# Cuánto se puede apretar un golpe antes de que deje de sonar a golpe.
DRIVE = {'boom': 6, 'bang': 6, 'snap': 4, 'pop': 6, 'thump': 6, 'shot': 6}
# Fuerza del tramo más intenso de 0.12 s, y si se mide como oye el oído (A) o tal cual (Z).
LEVEL = {
    'boom': (0.5, 'Z'), 'bang': (0.46, 'Z'), 'snap': (0.3, 'Z'), 'pop': (0.28, 'Z'), 'thump': (0.42, 'Z'), 'shot': (0.3, 'Z'),
    'whistle': (0.24, 'A'), 'launch': (0.28, 'A'), 'crackle': (0.13, 'A'), 'squeal': (0.21, 'A'), 'wail': (0.21, 'A'),
    'hiss': (0.095, 'A'), 'fountain': (0.13, 'A'), 'whizz': (0.16, 'A'), 'buzz': (0.15, 'A'), 'alarm': (0.3, 'A'),
}


def read(name):
    file = next(SRC.glob(f'{name}.*'))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').astype(float)


def weigh(x):
    f2 = np.fft.rfftfreq(len(x), 1 / R) ** 2
    a = 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2)) * 1.2589
    return np.fft.irfft(np.fft.rfft(x) * a, len(x))


def loudest(x, kind):
    x, n = weigh(x) if kind == 'A' else x, int(0.12 * R)
    c = np.cumsum(np.r_[0, np.pad(x, (0, max(0, n - len(x) + 1))) ** 2])
    return np.sqrt(((c[n:] - c[:-n]) / n).max())


def slow(x, rate):
    return np.interp(np.linspace(0, len(x) - 1, int(len(x) / rate)), np.arange(len(x)), x)


def moan(x, high, low, seconds=2.9):
    """El gemido de la llorona: un silbido de cohete tocado unas tres veces más lento, que cae de `high` a `low` Hz.
    La curva se midió en una llorona real: baja rápido al salir y luego se va aplanando."""
    f, t, z = stft(x, R, nperseg=2048, noverlap=1792, nfft=8192)
    ok = (f > 2300) & (f < 4300)
    heard = medfilt(f[ok][np.abs(z[ok]).argmax(0)], 9)
    heard = np.convolve(np.pad(heard, 6, mode='edge'), np.hanning(15)[1:-1] / np.hanning(15).sum(), 'valid')
    want = low + (high - low) * np.exp(-np.arange(int(seconds * R)) / R / 0.85)
    # Avanza por la grabación a la velocidad justa para que en cada instante suene el tono que toca.
    at, spot = np.zeros(len(want)), 0.0
    for i in range(0, len(want), 64):
        step = want[i] / np.interp(spot / R, t, heard)
        at[i:i + 64] = spot + step * np.arange(len(at[i:i + 64]))
        spot += 64 * step
    if spot > len(x):
        raise ValueError(f'la grabación no alcanza: pide {spot / R:.2f} s y dura {len(x) / R:.2f} s')
    k = np.arange(len(want)) / len(want)
    y = np.interp(at, np.arange(len(x)), x) * (1 - 0.45 * k)
    # Al bajarlo tanto se queda sin brillo: lo que era agudo no lo captó el micrófono.
    return y + 2.6 * sosfilt(butter(2, 3300, 'high', fs=R, output='sos'), y)


def even(x, amount, window=0.16):
    n = int(window * R)
    e = np.sqrt(np.convolve(np.pad(x**2, n, mode='reflect'), np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n])
    return x / np.maximum(e, 0.08 * e.max()) ** amount


def clean(x):
    """Quita el ruido de la calle: lo que suena todo el tiempo en cada franja se toma como fondo y se baja.
    También los golpes al micrófono, que en un bucle se oirían como un tic."""
    f, _, z = stft(x, R, nperseg=2048, noverlap=1536)
    high = np.abs(z[f > 7000]).sum(0)
    tap = np.convolve(high > 1.8 * medfilt(high, 41), np.ones(3), 'same') > 0
    k = 0
    while k < len(tap):
        end = k
        while end < len(tap) and tap[end]:
            end += 1
        if 0 < k < end < len(tap):
            m = np.abs(z[:, k:end])
            z[:, k:end] *= np.minimum(1, np.maximum(np.abs(z[:, k - 1]), np.abs(z[:, end]))[:, None] / (m + 1e-12))
        k = end + 1
    m = np.abs(z)
    floor = np.percentile(m, 25, axis=1, keepdims=True)
    return istft(z * np.clip((m - 2.5 * floor) / (m + 1e-12), 0.06, 1), R, nperseg=2048, noverlap=1536)[1][:len(x)]


def soft(x):
    """Tope suave: los golpes reales tienen un pico finísimo que, sin esto, obligaría a dejar todo lo demás muy bajo."""
    return x / (1 + np.abs(x) ** 3) ** (1 / 3) * 0.97


def chest(x):
    """El grave que se siente en el pecho. Los micrófonos no lo captan: es un golpe que cae de tono y
    un retumbo hecho con la misma grabación, tocada mucho más lento."""
    n, t = len(x), np.arange(len(x)) / R
    hit = np.sin(2 * np.pi * np.cumsum(40 + 62 * np.exp(-t * 8)) / R) * np.exp(-t * 2.5) * np.minimum(1, t / 0.004)
    roll = sosfilt(butter(3, [34, 130], 'band', fs=R, output='sos'), slow(x[:int(n * 0.3)], 0.3))[:n]
    roll = np.pad(roll, (0, n - len(roll))) / np.abs(roll).max() * np.minimum(1, t / 0.05)
    fade = np.cos(np.clip((t / t[-1] - 0.6) / 0.4, 0, 1) * np.pi / 2) ** 2
    return (0.9 * hit + 0.6 * roll) * fade


def wings(n):
    """Zumbido de alas: la grabación real solo trae el siseo de la pólvora. Todos sus ritmos caben enteros en
    2 s, que es lo que dura el bucle ya cosido, para que no se note la vuelta."""
    t = np.arange(n) / R
    phase = 205 * t + 1.1 * np.sin(6 * np.pi * t) + 0.5 * np.sin(14 * np.pi * t)
    saw = 1 - 2 * (phase % 1)
    voice = sum(k * sosfilt(butter(1, [hz - w / 2, hz + w / 2], 'band', fs=R, output='sos'), saw) for hz, w, k in ((420, 160, 1.5), (1350, 320, 1.2), (2600, 700, 0.6)))
    voice = (voice + 0.12 * saw) * (0.72 + 0.28 * np.sin(2 * np.pi * 27 * t))
    return voice / np.sqrt((voice**2).mean())


def make(name, take):
    src, a, b, *rest = take
    o = rest[0] if rest else {}
    x = read(src)
    if name == 'alarm':
        x = clean(x)
    x = x[int(a * R):int(b * R)]
    loop, hit = name in LOOPS, name in ('boom', 'bang', 'snap', 'pop', 'thump', 'shot')
    # Bajo un silbido solo hay viento en el micrófono.
    x = sosfilt(butter(2, 28 if hit else 700 if rest and not loop else 120, 'high', fs=R, output='sos'), x)
    if 'rate' in o:
        x = slow(x, o['rate'])
    if name in EVEN:
        # Los pitidos cortos de una alarma llevan silencios: emparejar tan de cerca los llenaría de ruido.
        x = even(x, EVEN[name], 0.7 if name == 'alarm' else 0.16)
    if 'moan' in o:
        x = moan(x, *o['moan'])
    if hit:
        # Todas empiezan justo antes del golpe, para que suene cuando se ve.
        x = x[max(0, int(np.argmax(np.abs(x) > 0.2 * np.abs(x).max())) - int(0.004 * R)):]
    if name == 'buzz':
        x = x[:int(2.1 * R)]
        # El oído resalta los agudos: con más siseo que esto, el zumbido se pierde.
        x = wings(len(x)) + 0.25 * x / np.sqrt((x**2).mean())
    if loop:
        # Recorta los chasquidos sueltos, que en un bucle se notarían como un ritmo.
        top = 5 * np.sqrt((x**2).mean())
        x = top * np.tanh(x / top)
    else:
        i, f = int(0.002 * R if hit else 0.02 * R), int(len(x) * (0.35 if hit else 0.18))
        x[:i] *= np.linspace(0, 1, i)
        x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    want, kind = LEVEL[name]
    x /= np.abs(x).max()
    lo, hi = 0.05, DRIVE.get(name, 14.0)
    for _ in range(24):
        g = (lo + hi) / 2
        lo, hi = (g, hi) if loudest(soft(g * x), kind) < want else (lo, g)
    y = soft(g * x)
    if name == 'boom':
        y = soft(y + chest(x))
        y *= 0.97 / np.abs(y).max()
    return y, g, loudest(y, kind)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)

    def save(job):
        name, i, take = job
        y, g, l = make(name, take)
        file = OUT / f'{name}-{i}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '96k', str(file)],
                       input=y.astype('f4').tobytes(), check=True)
        return f'{file.stem:12} {take[0]:10} {len(y) / R:5.2f} s  x{g:5.2f}  nivel {l:.3f}', file

    with ThreadPoolExecutor(6) as pool:
        done = list(pool.map(save, [(n, i, t) for n, takes in TAKES.items() for i, t in enumerate(takes, 1)]))
    print(*(line for line, _ in done), f'{sum(f.stat().st_size for _, f in done) / 1024:.0f} KB', sep='\n')
    extra = sorted(set(OUT.glob('*.mp3')) - {f for _, f in done})
    if extra:
        print('Sobran:', *(f.name for f in extra))
