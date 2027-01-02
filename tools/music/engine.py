"""게임 음악을 만드는 도구: 악보 적는 법, 악기, 이펙트, 섞기, 마무리.
GM 악기는 fluidsynth 와 FluidR3 음원(MIT)으로, 나머지 신시사이저와 타악기는 여기서 바로 계산해서 낸다."""
import math, multiprocessing, os, re, struct, subprocess, tempfile
import numpy as np
from scipy import signal

SR = 44100
SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
TAIL = 5.0  # 마디가 끝난 뒤의 여운을 담는 시간(초)
db = lambda v: 10 ** (v / 20)

# ---------- 악보 ----------
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
KIND = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'dim': (0, 3, 6), 'sus': (0, 5, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14)}


def pitch(s):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', s)
    return 12 * (int(m[3]) + 1) + NOTE[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]


def chord(s):  # 'Bbm' -> (뿌리음 0~11, 구성음)
    m = re.fullmatch(r'([A-G])([#b]?)(.*)', s)
    return (NOTE[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]) % 12, KIND[m[3]]


def near(pc, center):  # 음이름 pc 를 center 에 가장 가까운 높이로
    return pc + 12 * round((center - pc) / 12)


def voice(name, center, n=3):  # 화음을 center 둘레에 모아 쌓는다
    r, k = chord(name)
    return sorted({near((r + i) % 12, center) for i in k})[:max(n, len(k))]


def mel(text, at=0, vel=96, up=0, legato=0.96):
    """'D4:1 F4:.5 R:1 | ...' : 음이름:박. 마디(|)마다 네 박인지 확인한다. 세게 치는 첫 박은 조금 더 크게"""
    out, t = [], at
    for i, bar in enumerate(text.split('|')):
        t0 = t
        for tok in bar.split():
            n, d = tok.split(':'); d = float(d)
            if n != 'R':
                b = (t - t0) % 4
                out.append((t, d * legato, pitch(n) + up, vel + (6 if b == 0 else 2 if b == 2 else -3 if b % 1 else 0)))
            t += d
        assert abs(t - t0 - 4) < 1e-6, (i + 1, bar, t - t0)
    return out


shift = lambda notes, beats=0, up=0, v=0: [(t + beats, d, p + up, q + v) for t, d, p, q in notes]


def drums(at, rows, bars=1, step=0.25):
    """{타악기: 'x..o'} : x 세게, X 아주 세게, o 보통, - 여리게. 마디만큼 되풀이한다"""
    out = []
    for p, row in rows.items():
        row = row.replace(' ', '').replace('|', ''); long = len(row) * step
        for i in range(math.ceil(bars * 4 / long)):
            for j, c in enumerate(row):
                t = i * long + j * step
                if c != '.' and t < bars * 4 - 1e-6: out.append((at + t, 0.2, p, {'X': 124, 'x': 108, 'o': 84, '-': 56}[c]))
    return out


# ---------- GM 악기 ----------
def vlq(n):
    b = [n & 127]
    while n := n >> 7: b.append((n & 127) | 128)
    return bytes(reversed(b))


def smf(notes, prog, bpm, drum, cc):
    ev, ch, T = [], 9 if drum else 0, 960
    for c, v in cc.items(): ev.append((0, 1, bytes([0xB0 | ch, c, v])))
    ev.append((0, 0, bytes([0xC0 | ch, prog])))
    for t, d, p, v in notes:
        a = max(0, round(t * T)) + 4; v = int(min(127, max(1, v)))
        ev += [(a, 3, bytes([0x90 | ch, p, v])), (a + max(20, round(d * T)), 2, bytes([0x80 | ch, p, 0]))]
    ev.sort(key=lambda e: e[:2]); body, last = b'\0\xff\x51\x03' + round(6e7 / bpm).to_bytes(3, 'big'), 0
    for t, _, b in ev: body += vlq(t - last) + b; last = t
    body += b'\0\xff\x2f\0'
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, T) + b'MTrk' + struct.pack('>I', len(body)) + body


def gm(notes, prog, bpm, n, drum=False, cc=None):
    with tempfile.TemporaryDirectory() as d:
        mid, raw = d + '/a.mid', d + '/a.raw'
        open(mid, 'wb').write(smf(notes, prog, bpm, drum, {7: 110, 11: 127, 91: 0, 93: 0, **(cc or {})}))
        subprocess.run(['fluidsynth', '-niq', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', raw, SF2, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = np.fromfile(raw, '<f4').reshape(-1, 2).T.astype(np.float64)
    return fit(x, n)


def fit(x, n):
    return x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1])))


# ---------- 계산해서 내는 악기 ----------
rng = np.random.default_rng(7)
hz = lambda p: 440 * 2 ** ((p - 69) / 12)


def saw(f, n, phase=0.0):  # 접힘 잡음을 줄인 톱니파(polyBLEP)
    dt = f / SR; p = (phase + dt * np.arange(n)) % 1; y = 2 * p - 1
    a = p < dt; q = p[a] / dt; y[a] -= q + q - q * q - 1
    a = p > 1 - dt; q = (p[a] - 1) / dt; y[a] -= q * q + q + q + 1
    return y


def adsr(n, a, d, s, r):  # n: 누르고 있는 길이. 뒤에 r 초가 더 붙는다
    t = np.arange(n + int(r * SR)) / SR; hold = n / SR
    e = np.minimum(t / max(a, 1e-4), 1) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4)))
    return e * np.where(t > hold, np.exp(-(t - hold) / max(r / 5, 1e-4)), 1)


def render(notes, bpm, n, one):  # one(높이, 길이 초, 세기 0~1) -> 2xN
    out, memo = np.zeros((2, n + SR * 4)), {}
    for t, d, p, v in notes:
        key = (p, round(d, 4))
        if key not in memo: memo[key] = one(p, d * 60 / bpm)
        x, i = memo[key], round(t * 60 / bpm * SR); m = min(x.shape[1], out.shape[1] - i)
        if m > 0: out[:, i:i + m] += x[:, :m] * (v / 110) ** 1.4
    return out[:, :n]


def supersaw(wide=0.011, a=0.008, d=0.5, s=0.75, r=0.16, voices=7):
    def one(p, sec):
        n = int(sec * SR); e = adsr(n, a, d, s, r); f = hz(p); out = np.zeros((2, len(e)))
        for i, u in enumerate(np.linspace(-1, 1, voices)):
            y = saw(f * (1 + u * wide), len(e), rng.random()); pan = u * 0.8 * (1 if i % 2 else -1)
            out += y * np.array([[math.sqrt((1 - pan) / 2)], [math.sqrt((1 + pan) / 2)]])
        return out * e / voices ** 0.5
    return one


def pluck(bright=9.0, decay=3.2, body=1.0):  # 높은 배음일수록 빨리 사라지는 뜯는 소리
    def one(p, sec):
        n = int(SR * 0.9); t = np.arange(n) / SR; f = hz(p); y = np.zeros(n)
        for k in range(1, int(min(40, 15000 / f)) + 1): y += np.sin(TAU * f * k * t + k * 0.7) / k ** body * np.exp(-t * (decay + bright * (k - 1) ** 0.9))
        y *= np.minimum(1, t / 0.002) * np.where(t > sec + 0.1, np.exp(-(t - sec - 0.1) * 14), 1); return np.vstack([y, y])
    return one


def bass(drive=2.2, cut=900, s=0.8, sub=0.9):  # 톱니 둘과 낮은 사인
    def one(p, sec):
        n = int(sec * SR); e = adsr(n, 0.004, 0.18, s, 0.05); f = hz(p); m = len(e); t = np.arange(m) / SR
        y = saw(f, m) + saw(f * 1.006, m, 0.3); y = lp(y, cut, 2); y = np.tanh(y * drive) * 0.7 + np.sin(TAU * f * t) * sub
        return np.vstack([y * e, y * e])
    return one


def lead(vib=0.0045, cut=6500, a=0.01):  # 네모와 톱니를 섞은 앞소리. 길게 끌면 떤다
    def one(p, sec):
        n = int(sec * SR); e = adsr(n, a, 0.4, 0.8, 0.09); m = len(e); t = np.arange(m) / SR; f = hz(p)
        w = np.cumsum(f * (1 + vib * np.sin(TAU * 5.6 * t) * np.clip((t - 0.22) / 0.25, 0, 1))) / SR; y = np.zeros(m)
        for k in range(1, int(min(30, 16000 / f)) + 1): y += np.sin(TAU * w * k) / k * (1 if k % 2 else 0.55)
        z = np.zeros(m)
        for k in range(1, int(min(20, 12000 / f)) + 1): z += np.sin(TAU * w * k * 1.0035 + 1) / k
        y = lp(y, cut, 2); z = lp(z, cut * 0.8, 2); return np.vstack([y + z * 0.5, y * 0.8 + z * 0.7]) * e
    return one


TAU = 2 * np.pi


def boom(f0=150, f1=42, fall=0.05, dur=0.5, click=0.25, noise=0.0, hold=0.0):  # 킥, 큰북
    def one(p, sec):
        n = int(SR * dur * 2.2); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / fall)
        y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-np.maximum(0, t - hold) * 4.6 / dur); y += click * hp(rng.standard_normal(n), 2500) * np.exp(-t * 320)
        if noise: y += noise * lp(rng.standard_normal(n), 900, 2) * np.exp(-t * 26)
        y = np.tanh(y * 1.6) * np.minimum(1, (n - np.arange(n)) / 400); return np.vstack([y, y])
    return one


def clap(tone=190, dur=0.16):
    def one(p, sec):
        n = int(SR * 0.5); t = np.arange(n) / SR; e = np.exp(-t / dur * 2.6)
        for k in (0.011, 0.022): e = np.maximum(e, np.where(t >= k, np.exp(-(t - k) / dur * 2.6), 0) * 1.0) * np.where(t < k, np.exp(-(t % 0.011) * 130), 1)
        a, b = (bp(rng.standard_normal(n), 900, 7500) for _ in 'ab'); body = np.sin(TAU * (tone + 90 * np.exp(-t * 60)) * t) * np.exp(-t * 30) * 0.8
        return np.vstack([(a * 0.8 + b * 0.3) * e + body, (b * 0.8 + a * 0.3) * e + body])
    return one


def hat(dur=0.05, low=7500):
    def one(p, sec):
        d = dur * (4 if p > 60 else 1); n = int(SR * d * 5); t = np.arange(n) / SR; return np.vstack([hp(rng.standard_normal(n), low, 4) for _ in 'ab']) * np.exp(-t / d)
    return one


def rise(notes, bpm, n, f0=300, f1=9000):  # 점점 높아지며 커지는 바람 소리. 세기를 음수로 적으면 내려간다
    out = np.zeros((2, n + SR))
    for t, d, p, v in notes:
        m = int(d * 60 / bpm * SR); i = round(t * 60 / bpm * SR); u = np.linspace(0, 1, m); u = u if v > 0 else 1 - u; x = rng.standard_normal((2, m)); y = np.zeros((2, m)); B = 1024
        zi = None
        for k in range(0, m, B):
            f = f0 * (f1 / f0) ** u[k]; sos = signal.butter(2, [f * 0.6, min(f * 1.6, 20000)], 'bandpass', fs=SR, output='sos')
            zi = np.zeros((sos.shape[0], 2, 2)) if zi is None else zi; y[:, k:k + B], zi = signal.sosfilt(sos, x[:, k:k + B], axis=1, zi=zi)
        y *= u ** 2.2 * np.minimum(1, (m - np.arange(m)) / 300) * abs(v) / 110; out[:, i:i + m] += y[:, :out.shape[1] - i]
    return out[:, :n]


# ---------- 이펙트 ----------
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=-1)
lp = lambda x, f, o=2: filt(x, 'lowpass', f, o)
hp = lambda x, f, o=2: filt(x, 'highpass', f, o)
bp = lambda x, a, b, o=2: filt(x, 'bandpass', [a, b], o)


def eq(x, f, gain, q=1.0, kind='peak'):  # kind: peak, low, high
    A = 10 ** (gain / 40); w = TAU * f / SR; c, s = math.cos(w), math.sin(w); al = s / (2 * q)
    if kind == 'peak': b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:
        g, r = (1 if kind == 'low' else -1), 2 * math.sqrt(A) * al
        b = [A * ((A + 1) - g * (A - 1) * c + r), g * 2 * A * ((A - 1) - g * (A + 1) * c), A * ((A + 1) - g * (A - 1) * c - r)]
        a = [(A + 1) + g * (A - 1) * c + r, -g * 2 * ((A - 1) + g * (A + 1) * c), (A + 1) + g * (A - 1) * c - r]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def ensemble(x, voices=3, depth=0.0022, base=0.013):  # 여럿이 함께 켜는 것처럼 조금씩 어긋나게 겹친다
    n = x.shape[1]; t = np.arange(n); out = x * 0.7
    for i in range(voices):
        for c in (0, 1):
            d = (base * (0.6 + 0.5 * i) + depth * np.sin(TAU * (0.31 + 0.17 * i) * t / SR + i * 2.1 + c * 1.6)) * SR
            out[c] += np.interp(t - d, t, x[(c + i) % 2], left=0) * 0.55
    return out


def amp(x, gain=30, low=110, top=5200, mid=5, tone=3):  # 기타 앰프와 스피커 통: 앞에서 저음을 조이고, 찌그러뜨리고, 뒤에서 높은 쪽을 깎는다
    m = x.mean(0); m = m / (np.abs(m).max() + 1e-9); m = eq(hp(m, low, 2), 820, mid, 0.7)
    u = signal.resample_poly(m, 4, 1); u = np.tanh(u * gain + 0.18) - math.tanh(0.18); u = np.tanh(lp4(u, 7000) * 2.2); y = signal.resample_poly(u, 1, 4)[:len(m)]
    y = lp(hp(y, 75, 2), top, 4); return eq(eq(eq(y, 420, -4, 0.9), 2600, tone, 0.9), 110, 3, 1.0)
def lp4(x, f): return signal.sosfilt(signal.butter(2, f, 'lowpass', fs=SR * 4, output='sos'), x)


def delay(x, sec, back=0.35, mix=0.28, n=5):  # 좌우로 오가는 메아리
    out, y, d = x.copy(), lp(hp(x, 350), 4200), int(sec * SR)
    for i in range(1, n + 1):
        k = d * i
        if k < x.shape[1]: out[:, k:] += (y if i % 2 else y[::-1])[:, :-k] * mix * back ** (i - 1) * np.array([[1.0], [0.55]] if i % 2 else [[0.55], [1.0]])
    return out


def room(t60=2.2, pre=0.022, bright=0.45):  # 울림: 높은 소리일수록 빨리 잦아드는 잡음
    r = np.random.default_rng(11); n = int(SR * t60 * 1.1); t = np.arange(n) / SR; ir = np.zeros((2, n + int(pre * SR)))
    for c in (0, 1):
        for a, b, k in ((120, 500, 1.0), (500, 2000, 0.92), (2000, 5000, 0.62), (5000, 11000, bright * 0.75)):
            ir[c, int(pre * SR):] += bp(r.standard_normal(n), a, b) * 10 ** (-3 * t / (t60 * k)) * (1.0 if b < 3000 else 0.7)
        for _ in range(9): ir[c, int(r.uniform(0.006, 0.07) * SR)] += r.choice([-1, 1]) * r.uniform(1.5, 3.5)
    return ir / np.sqrt((ir ** 2).sum(1, keepdims=True))
def wet(x, ir): return np.vstack([signal.fftconvolve(x[c], ir[c])[:x.shape[1]] for c in (0, 1)])


# ---------- 크기 재기와 마무리 ----------
def kweight(x): return signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.98916967, 0.98919159], signal.lfilter([1.53090959, -2.65116903, 1.16916686], [1.0, -1.66363794, 0.71238065], x, axis=-1), axis=-1)


def lufs(x):  # BS.1770: 조용한 곳을 뺀 평균 크기
    p = (kweight(x) ** 2).sum(0); w, h = int(0.4 * SR), int(0.1 * SR); c = np.concatenate([[0], np.cumsum(p)]); i = np.arange(0, max(1, len(p) - w), h); e = (c[np.minimum(i + w, len(p))] - c[i]) / w
    L = lambda e: -0.691 + 10 * np.log10(e.mean() + 1e-12); g = e[e > 10 ** ((-70 + 0.691) / 10)]
    if not len(g): return -99
    return L(g[g > 10 ** ((L(g) - 10 + 0.691) / 10)])


BANDS = np.array([25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 15000])
# 잘 섞인 음악의 평균 모양(대역마다의 에너지, dB). 낮은 쪽이 크고 위로 갈수록 천천히 줄어든다
CURVE = np.array([-24, -7, 0, 0, -1.5, -3, -4, -5, -6, -7.5, -9.5, -12, -15, -19, -26], float)


def bands(x):
    f, p = signal.welch(x.mean(0), SR, nperseg=16384); p2 = signal.welch(x[0] - x[1], SR, nperseg=16384)[1] / 4; p = p + p2
    e = np.array([p[(f >= b / 1.26) & (f < b * 1.26)].sum() for b in BANDS]); return 10 * np.log10(e + 1e-15)


def balance(x, most=5.0, amount=0.7):  # 전체 음색을 CURVE 쪽으로 조금 당긴다
    got = bands(x); d = CURVE - got; d -= np.average(d[3:12]); d = np.clip(d * amount, -most, most * 0.7); d = np.convolve(np.pad(d, 1, 'edge'), [0.25, 0.5, 0.25], 'valid')
    n = 4095; f = np.linspace(0, SR / 2, 1025); g = np.interp(np.log2(np.maximum(f, 10)), np.log2(BANDS), d); h = signal.firwin2(n, f, 10 ** (g / 20), fs=SR)
    return np.vstack([signal.fftconvolve(c, h)[n // 2:n // 2 + x.shape[1]] for c in x]), d


def squeeze(x, thr=-18, ratio=2.0, att=0.02, rel=0.18):  # 좌우를 함께 누르는 컴프레서
    B = 64; m = x.shape[1] // B; p = (kweight(x[:, :m * B]) ** 2).sum(0).reshape(m, B).mean(1); L = 10 * np.log10(p + 1e-12); over = np.maximum(0, L - thr) * (1 - 1 / ratio); g = np.zeros(m); s = 0.0; ka, kr = (1 - math.exp(-B / SR / v) for v in (att, rel))
    for i, o in enumerate(over): s += (o - s) * (ka if o > s else kr); g[i] = s
    return x * 10 ** (-np.interp(np.arange(x.shape[1]), np.arange(m) * B + B / 2, g) / 20)


def limit(x, top=0.84, ahead=0.004, rel=0.12):  # 봉우리를 미리 보고 누른다. top: 가장 큰 값
    pk = np.abs(signal.resample_poly(x, 2, 1, axis=1)); pk = np.maximum(pk[:, ::2], pk[:, 1::2]).max(0)[:x.shape[1]]; need = np.minimum(1, top / np.maximum(pk, 1e-9)); w = int(ahead * SR)
    from scipy.ndimage import minimum_filter1d
    m = minimum_filter1d(need, 2 * w + 1); B = 32; k = len(m) // B; q = m[:k * B].reshape(k, B).min(1); g, s, kr = np.ones(k), 1.0, 1 - math.exp(-B / SR / rel)
    for i, v in enumerate(q): s = v if v < s else s + (v - s) * kr; g[i] = s
    g = np.minimum(np.interp(np.arange(len(m)), np.arange(k) * B + B / 2, g), m); g = np.convolve(np.pad(g, w // 2, 'edge'), np.ones(w // 2 * 2 + 1) / (w // 2 * 2 + 1), 'valid')
    return np.clip(x * g, -top * 1.02, top * 1.02)


def duck(n, beats, bpm, depth=0.75, back=0.26):  # 킥이 칠 때마다 물러섰다 돌아온다
    g = np.ones(n); t = np.arange(int(back * 1.6 * SR)) / SR; dip = 1 - depth * np.exp(-((t / back) ** 2) * 3.2) * np.minimum(1, t / 0.003)
    for b in beats:
        i = round(b * 60 / bpm * SR); m = min(len(dip), n - i)
        if m > 0: g[i:i + m] = np.minimum(g[i:i + m], dip[:m])
    return g


# ---------- 곡 ----------
class Song:
    """intro 는 한 번만, body 는 되풀이한다. 둘을 따로 내서 body 를 정확히 겹쳐 이으므로 되풀이되는 자리가 끊기지 않는다"""
    def __init__(self, bpm, intro, body, t60=2.0, loud=-15.0, bright=0.45):
        self.bpm, self.intro, self.body, self.loud = bpm, intro * 4, body * 4, loud; self.parts = []; self.once = False; self.ir = room(t60, bright=bright); self.kick = []
        self.n0, self.n1 = (round(b * 4 * 60 / bpm * SR) for b in (intro, body))

    def part(self, name, notes, play, level, pan=0.0, send=0.2, fx=None, pump=0.0, human=0.008):
        """play: GM 번호, ('drum', 번호) 또는 render 에 넘길 소리. level: 곡 전체와 견준 크기(LUFS). pump: 킥에 물러서는 정도"""
        self.parts.append(dict(name=name, notes=notes, play=play, level=level, pan=pan, send=send, fx=fx, pump=pump, human=human))

    def sound(self, q, notes, n):
        r = np.random.default_rng(sum(map(ord, q['name']))); h = q['human'] * self.bpm / 60
        notes = [(max(0, t + r.uniform(-h, h)), d, p, v + r.uniform(-4, 4)) for t, d, p, v in notes]; play = q['play']
        if not notes: return np.zeros((2, n))
        if play == 'rise': return rise(notes, self.bpm, n)
        if callable(play): return render(notes, self.bpm, n, play)
        if isinstance(play, tuple): return gm(notes, play[1], self.bpm, n, drum=True)
        return gm(notes, play, self.bpm, n)

    def stem(self, i):
        global rng
        q, out, rng = self.parts[i], [], np.random.default_rng(i)  # 어느 순서로 내도 같은 소리가 나게 악기마다 씨앗을 준다
        for lo, hi, n in ((0, self.intro, self.n0), (self.intro, self.intro + self.body, self.n1)):
            m = n + int(TAIL * SR); notes = [(t - lo, d, p, v) for t, d, p, v in q['notes'] if lo <= t < hi]; x = self.sound(q, notes, m)
            if q['fx'] and notes: y = q['fx'](x); x = np.vstack([y, y]) if y.ndim == 1 else y
            if q['pump']: x = x * duck(m, [b - lo for b in self.kick if lo <= b < hi], self.bpm, q['pump'])
            x *= np.minimum(1, (m - np.arange(m)) / (0.5 * SR)); out.append(x)
        g = db(q['level'] - lufs(out[1] if out[1].any() else out[0])); a = q['pan']; lr = np.array([[min(1, 1 - a)], [min(1, 1 + a)]]); return [x * g * lr for x in out]

    def mix(self):
        global NOW
        NOW = self
        with multiprocessing.get_context('fork').Pool() as pool: stems = pool.map(one_stem, range(len(self.parts)), 1)
        long = self.n0 + self.n1 + int(6 * SR); dry, send = (np.zeros((2, long + SR * 6)) for _ in 'ab')
        for q, (a, b) in zip(self.parts, stems):
            for x, at in ((a, 0), (b, self.n0), (b, self.n0 + self.n1))[:2 if self.once else 3]:
                m = min(x.shape[1], dry.shape[1] - at); dry[:, at:at + m] += x[:, :m]; send[:, at:at + m] += x[:, :m] * q['send']
        x = dry + wet(hp(send, 180), self.ir) * 1.0; x = hp(x, 28, 2); self.stems = stems
        x, self.moved = balance(x); x *= db(-16 - lufs(x)); x = squeeze(x); x *= db(self.loud + 0.6 - lufs(x)); x = limit(x); x = x[:, :long]
        if self.once: m = self.n1 + int(2.6 * SR); x = x[:, :m] * np.minimum(1, (m - np.arange(m)) / (2.4 * SR)) ** 1.5
        elif self.n1: # 이음매 바로 앞을 되풀이가 시작되는 자리의 앞과 겹쳐서, 넘어갈 때 소리가 정확히 이어지게 한다
            i, j = (round(v * SR) for v in self.loop); m = SR; u = np.linspace(0, 1, m); k = x.shape[1] - j
            x[:, j - m:j] = x[:, j - m:j] * (1 - u) + x[:, i - m:i] * u; x[:, j:] = x[:, i:i + k]
        return x

    # 되풀이할 구간: body 가 시작되고 3초 지난 곳부터 한 바퀴. 앞 바퀴의 여운까지 같아서 이음매가 들리지 않는다
    @property
    def loop(self): a = self.n0 / SR + 3; return (0, 0) if self.once else (a, a + self.n1 / SR)


NOW = None  # 지금 섞는 곡. 악기마다 나누어 계산하는 일꾼들이 이 이름으로 찾는다
def one_stem(i): return NOW.stem(i)
