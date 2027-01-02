"""VEX 의 음악. 곡마다 악보와 악기를 적고 assets/music 에 MP3 로 낸다.
   python3 tools/music/build.py [곡 이름 …] [--wav 폴더]    곡 이름: title epic rock electro win lose
필요한 것: numpy, scipy, fluidsynth, FluidR3_GM.sf2(우분투의 fluid-soundfont-gm), ffmpeg"""
import json, subprocess, sys, time
from pathlib import Path
from engine import *

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'music'
DRUM, POWER, ORCH = ('drum', 0), ('drum', 16), ('drum', 48)
KICK, SNARE, SIDE, HATC, HATO, CRASH, CRASH2, RIDE, CHINA, TOM = 36, 38, 37, 42, 46, 49, 57, 51, 52, (50, 48, 47, 45, 43, 41)

# 이 게임의 주제. 시작 화면에서 처음 나오고 전투 곡들도 이 가락을 빌려 쓴다 (라단조)
THEME = 'D4:1 F4:1 A4:2 | Bb4:1.5 A4:.5 F4:2 | C5:1.5 Bb4:.5 A4:1 F4:1 | G4:3 E4:1 | D4:1 F4:1 A4:1 D5:1 | F5:1.5 E5:.5 D5:2 | D5:1 Bb4:1 G4:1 Bb4:1 | A4:2 C#5:2'
THEME_CH = 'Dm Bb F C Dm Bb Gm A'


def chords(text, at, fn):  # 마디마다 화음 하나('/' 로 나누면 반 마디씩)를 fn(시작 박, 박 수, 화음) 으로 편다
    out = []
    for i, bar in enumerate(text.split()):
        cs = bar.split('/'); d = 4 / len(cs)
        for j, c in enumerate(cs): out += fn(at + i * 4 + j * d, d, c)
    return out


def hold(center, vel=80, n=3, legato=0.99): return lambda t, d, c: [(t, d * legato, p, vel) for p in voice(c, center, n)]


def roots(low, vel=100, rhythm='x', step=None):  # 뿌리음을 리듬대로. x 세게 o 보통 8 한 옥타브 위 5 다섯째 음
    def fn(t, d, c):
        r, k = chord(c); p = low + (r - low) % 12; s = step or d / len(rhythm); out = []
        for i in range(round(d / s)):
            q = rhythm[i % len(rhythm)]; j = i + 1
            if q in '.-': continue
            while j < round(d / s) and rhythm[j % len(rhythm)] == '-': j += 1
            out.append((t + i * s, (j - i) * s * 0.92, p + {'8': 12, '5': 7}.get(q, 0), vel + {'x': 8, 'o': -12}.get(q, 0)))
        return out
    return fn


def figure(center, shape, step=0.25, vel=88, accent='x', short=0.8):  # 화음의 음을 번호대로 되풀이하는 반주. 0 뿌리, 1 셋째, 2 다섯째, 3 한 옥타브 위 뿌리 …, 9 둘째 음
    def fn(t, d, c):
        r, k = chord(c); b = near(r, center); out = []
        for i in range(round(d / step)):
            s = shape[i % len(shape)]
            if s == '.': continue
            s = int(s); p = b + (2 if s == 9 else k[s % len(k)] + 12 * (s // len(k))); out.append((t + i * step, step * short, p, vel + (14 if accent[i % len(accent)] == 'x' else -6)))
        return out
    return fn


def stabs(center, rhythm, step=0.5, vel=104, n=3, short=0.7):  # 리듬에 맞춰 화음을 짧게 친다
    return lambda t, d, c: [(t + i * step, step * short, p, vel + (8 if q == 'x' else -10)) for i, q in enumerate(rhythm[:round(d / step)]) if q != '.' for p in voice(c, center, n)]


# ---------- 시작 화면과 메뉴: 웅장한 주제곡 ----------
def title():
    s = Song(92, 2, 32, t60=2.6, loud=-16); I, A, B, C, D = 0, 8, 40, 72, 104
    b_ch, c_ch = 'Dm F C Gm Bb F Gm A', 'Bb C Dm Dm Bb C Gm A'
    high = mel('D5:1.5 E5:.5 F5:2 | C5:1.5 D5:.5 A4:2 | G5:1.5 F5:.5 E5:1 C5:1 | D5:3 Bb4:1 | F5:1.5 G5:.5 F5:1 D5:1 | C5:1 F5:1 A5:2 | Bb5:1 A5:1 G5:1 D5:1 | E5:2 C#5:1 A4:1', B, 104)
    calm = mel('D5:2 F5:1 D5:1 | E5:1.5 D5:.5 C5:2 | D5:1.5 E5:.5 F5:1 A5:1 | A5:3 G5:1 | F5:2 D5:1 F5:1 | G5:1.5 F5:.5 E5:1 C5:1 | D5:1 Bb4:1 G4:1 D5:1 | C#5:2 E5:2', C, 78)
    theme, last = mel(THEME, A, 92), mel(THEME, D, 112); full = f'{THEME_CH} {b_ch}'
    over = mel('A5:2 F5:2 | D5:2 F5:2 | A5:2 C6:2 | G5:2 E5:1 G5:1 | F5:2 A5:2 | Bb5:2 F5:2 | G5:2 D5:1 G5:1 | E5:2 A5:2', D, 96)
    low = lambda t, d, c: roots(36, 96, 'x-o-8-o-')(t, d, c)
    drive = figure(50, '0020302003201020', vel=82, accent='x..x..x.x..x..x.')
    s.part('horns', shift(theme) + shift(last) + shift(high, up=-12), 60, -20, -0.25, 0.45, lambda x: eq(ensemble(x, 2), 900, 2))
    s.part('trumpets', high + shift(last, up=12, v=-4), 56, -22.5, 0.2, 0.4, lambda x: lp(ensemble(x, 2, 0.0016), 8500))
    s.part('bones', shift(last, up=0) + chords(b_ch, B, hold(50, 96)) + chords(THEME_CH, D, hold(50, 100)), 57, -25, 0.3, 0.35, lambda x: ensemble(x, 2))
    s.part('violins', shift(high, up=0, v=-8) + shift(over) + shift(calm, v=-18) + chords(THEME_CH, A, hold(69, 62)), 48, -23.5, -0.3, 0.4, lambda x: eq(ensemble(x, 3), 3200, 2))
    s.part('strings', chords(full, A, hold(57, 74)) + chords(c_ch, C, hold(57, 60)) + chords(THEME_CH, D, hold(57, 88)) + chords('Dm Dm', I, hold(50, 70)), 48, -26, 0.25, 0.4, lambda x: ensemble(x, 3))
    s.part('spicc', chords(full, A, drive) + chords('Gm A', C + 24, drive) + chords(THEME_CH, D, drive), 41, -26, -0.15, 0.3, lambda x: eq(ensemble(x, 3, 0.0015), 2400, 3))
    s.part('spicc2', chords(full, A, drive) + chords(THEME_CH, D, drive), 45, -31, 0.2, 0.3)
    s.part('celli', chords(full, A, low) + chords(THEME_CH, D, low) + chords('Dm Dm', I, roots(38, 92, 'x-o-o-o-')) + chords(c_ch, C, roots(38, 76, 'x')), 42, -24.5, 0.2, 0.25, lambda x: ensemble(x, 2))
    s.part('basses', chords(full, A, roots(26, 96, 'x-------')) + chords(c_ch, C, roots(26, 80, 'x-------')) + chords(THEME_CH, D, roots(26, 104, 'x---x---')) + chords('Dm Dm', I, roots(26, 96, 'x')), 43, -24, 0, 0.15, lambda x: lp(x, 1400))
    s.part('choir', chords(b_ch, B, hold(62, 92)) + chords(c_ch, C, hold(62, 64)) + chords(THEME_CH, D, hold(64, 104)) + chords('Dm Dm', I, hold(62, 84)), 52, -25, 0, 0.55, lambda x: eq(ensemble(x, 3), 2500, 3))
    s.part('piano', calm + chords(c_ch, C, figure(50, '02325232', 0.5, 62, 'x...', 1.6)), 0, -24, 0.1, 0.45)
    s.part('harp', chords(c_ch, C, figure(62, '0123543201235432', 0.25, 60, 'x...', 2.0)), 46, -29, -0.35, 0.5)
    s.part('bells', chords(THEME_CH, D, lambda t, d, c: [(t, 4, near(chord(c)[0], 62), 84)]), 14, -33, 0.35, 0.5)
    roll = lambda at, n, a, b: [(at + i / 6, 0.2, SNARE, a + (b - a) * i / (n * 6)) for i in range(n * 6)]
    big = lambda at, n: drums(at, {50: 'X..o..x. x..o..xo', 45: '........ x...o.x.', 57: '..o.o... ..o.oo..'}, n)
    s.part('taiko', drums(I, {45: 'X...........x.xx X.......x.x.xxXX'}, 2) + drums(A, {45: 'X.....o.x.......', 52: '....-..-....o.oo'}, 8) + big(B, 8) + big(D, 8) + drums(C + 28, {45: 'x.o.x.o.xoxoxxXX'}), 116, -21, 0, 0.35)
    s.part('deep', drums(I, {36: 'X...............'}, 2) + drums(A, {36: 'X.......x.......'}, 8) + drums(B, {36: 'X.....x.x.......'}, 8) + drums(C, {36: 'x...............'}, 8) + drums(D, {36: 'X.....x.X.....x.'}, 8), boom(95, 40, 0.07, 0.75, 0.1, 0.9), -23, 0, 0.25)
    s.part('timpani', [(t, 0.9, p, v) for t, p, v in [(I, 38, 110), (I + 7, 45, 96), (I + 7.5, 45, 108)]] + chords(b_ch, B, roots(38, 92, 'x...x.xx', 0.5)) + chords(THEME_CH, D, roots(38, 100, 'x..xx.xx', 0.5)), 47, -25, -0.1, 0.35)
    s.part('snare', roll(C + 28, 4, 30, 110) + drums(B, {SNARE: '....x..o....x.oo'}, 8) + drums(D, {SNARE: '....x..o..o.x.oo'}, 8), ORCH, -29, 0.1, 0.35)
    s.part('cymbals', [(t, 3, CRASH, v) for t, v in [(I, 100), (A, 96), (B, 112), (B + 16, 96), (D, 118), (D + 16, 104)]] + [(D + 24, 3, CRASH2, 100), (B + 24, 3, CRASH2, 92)], DRUM, -29, 0.15, 0.3)
    s.part('swell', [(I + 4, 4, 0, 90), (B - 4, 4, 0, 80), (D - 4, 4, 0, 105), (D + 28, 4, 0, 80)], 'rise', -31, 0, 0.3)
    return s


# ---------- 전투 1: 웅장한 오케스트라 (다단조) ----------
def epic():
    s = Song(150, 4, 56, t60=1.9, loud=-15); I, A, B, C, D = 0, 16, 80, 144, 176
    a_ch, b_ch, c_ch = 'Cm Fm Ab Bb Cm Gm Ab G', 'Ab Bb Cm Cm Ab Bb Eb G Ab Bb Cm Fm Ab Fm G G', 'Cm Db Cm G Cm Db Fm G'
    one = mel('C4:1.5 Eb4:.5 G4:2 | Ab4:1 G4:1 F4:.5 Eb4:.5 D4:1 | C5:1.5 Bb4:.5 Ab4:2 | Bb4:1 F4:1 D4:2 | C4:1.5 Eb4:.5 G4:1 C5:1 | D5:1 Eb5:1 D5:.5 C5:.5 G4:1 | Ab4:1 C5:1 Eb5:1.5 D5:.5 | D5:2 B4:1 G4:1', 0, 102)
    two = mel('C5:1 Eb5:1 Ab5:2 | G5:.5 F5:.5 D5:1 Bb4:1 F5:1 | Eb5:1.5 D5:.5 C5:2 | G4:1 C5:1 Eb5:1 G5:1 | Ab5:1.5 G5:.5 Eb5:2 | F5:1 D5:1 Bb4:1 F5:1 | G5:2 Bb5:1 G5:1 | D5:1 G5:1 B5:2 '
              '| C6:1.5 Bb5:.5 Ab5:1 Eb5:1 | D5:1 F5:1 Bb5:1 Ab5:1 | G5:3 Eb5:1 | F5:1 Ab5:1 C6:2 | C6:1 Bb5:1 Ab5:1 G5:1 | Ab5:1.5 G5:.5 F5:1 C5:1 | D5:1 F5:1 G5:1 B5:1 | D6:1 B5:1 G5:2', B, 106)
    third = mel('G5:1.5 G5:.5 C6:2 | C6:1 Bb5:1 Ab5:.5 G5:.5 F5:1 | Eb5:1.5 D5:.5 C5:2 | D5:1 Bb4:1 F5:2 | G5:1.5 G5:.5 C6:1 Eb6:1 | F5:1 G5:1 F5:.5 Eb5:.5 D5:1 | C5:1 Eb5:1 Ab5:1.5 F5:.5 | F5:2 D5:1 B4:1', D, 88)
    run16, run8 = figure(60, '0020302010203020', 0.25, 92, 'x..x..x.x..x..x.'), figure(48, '00200203', 0.5, 96, 'x..x..x.')
    brass = 'x..x..x.'; alla, allb, alld = f'{a_ch} {a_ch}', b_ch, f'{a_ch} {a_ch}'
    s.part('horns', shift(one, A) + shift(one, A + 32, v=6) + shift(two, up=-12) + shift(one, D, v=10) + shift(one, D + 32, v=12), 60, -18.5, -0.2, 0.35, lambda x: eq(ensemble(x, 3), 1000, 3))
    s.part('tutti', shift(one, A) + shift(one, A, 12, -8) + shift(one, A + 32, 0, -6), 48, -22.5, -0.1, 0.3, lambda x: eq(ensemble(x, 3), 1500, 3))
    s.part('trumpets', shift(one, A + 32, 12) + shift(two) + shift(one, D, 12) + shift(one, D + 32, 12, 6), 56, -21, 0.2, 0.3, lambda x: lp(ensemble(x, 2, 0.0015), 9000))
    s.part('brass', chords('Cm Cm', I + 8, stabs(51, 'x..x..xx')) + chords(alla, A, stabs(51, 'x.......')) + chords(allb, B, stabs(53, brass)) + chords(c_ch, C, stabs(51, 'x.x..x..')) + chords(alld, D, stabs(53, brass)), 61, -23, 0.1, 0.3, lambda x: eq(x, 1800, 2))
    s.part('low brass', chords(alla, A, roots(36, 100, 'x-----x-')) + chords(allb, B, roots(36, 104, 'x--x--x-')) + chords(c_ch, C, roots(36, 112, 'x-x--x-x')) + chords(alld, D, roots(36, 108, 'x--x--x-')) + chords('Cm Cm', I + 8, roots(36, 110, 'x--x--xx')), 57, -22, -0.1, 0.25, lambda x: ensemble(x, 2))
    s.part('vln16', chords('Cm Cm Cm G', I, run16) + chords(alla, A, run16) + chords(allb, B, run16) + chords('Cm Db Fm G', C + 16, run16) + chords(alld, D, run16), 40, -23.5, -0.35, 0.25, lambda x: eq(ensemble(x, 3, 0.0014, 0.009), 3000, 3))
    s.part('pizz', chords('Cm Cm Cm G', I, run16) + chords(alla, A, run16) + chords(allb, B, run16) + chords(alld, D, run16), 45, -29, -0.1, 0.25)
    s.part('vla8', chords('Cm Cm Cm G', I, run8) + chords(alla, A, run8) + chords(allb, B, run8) + chords(c_ch, C, run8) + chords(alld, D, run8), 42, -22.5, 0.3, 0.22, lambda x: eq(ensemble(x, 2, 0.0015, 0.01), 1800, 3))
    s.part('violins', shift(two, v=-6) + shift(third) + shift(third, 32, v=6) + chords(a_ch, A + 32, hold(72, 70)), 48, -23.5, -0.25, 0.35, lambda x: eq(ensemble(x, 3), 3500, 2))
    s.part('strings', chords(alla, A, hold(58, 76)) + chords(allb, B, hold(60, 88)) + chords(c_ch, C, hold(56, 78)) + chords(alld, D, hold(60, 90)), 48, -26.5, 0.25, 0.35, lambda x: ensemble(x, 3))
    s.part('choir', chords(a_ch, A + 32, hold(63, 86)) + chords(allb, B, hold(65, 100)) + chords(c_ch, C, stabs(62, 'x.x..x..', vel=116, short=1.1)) + chords(alld, D, hold(65, 108)), 52, -24.5, 0, 0.5, lambda x: eq(ensemble(x, 3), 2500, 4))
    s.part('basses', chords('Cm Cm Cm G', I, roots(24, 100, 'x.o.x.o.')) + chords(alla, A, roots(24, 100, 'x.o.x.oo')) + chords(allb, B, roots(24, 104, 'x.ox.ox.')) + chords(c_ch, C, roots(24, 110, 'x-x--x-x')) + chords(alld, D, roots(24, 106, 'x.ox.ox.')), 43, -22.5, 0, 0.1, lambda x: lp(x, 1600))
    base, big = {45: 'X..o..x.x..o..x.', 52: '..-.-..-..-.-.oo'}, {45: 'X..x..x.X..x..xo', 50: '..o.oo.o..o.oo.o', 57: '....x.......x.oo'}
    fill = {45: 'x...x...x.x.x.x.', 50: '..x...x...xx..xx', 57: '............xxXX'}
    s.part('taiko', drums(I, {45: 'X.......x.......'}, 2) + drums(I + 8, base) + drums(I + 12, fill) + drums(A, base, 15) + drums(A + 60, fill) + drums(B, big, 15) + drums(B + 60, fill) + drums(C, {45: 'X...X.....X...xx', 50: '..oo..oo.o..oo..'}, 7) + drums(C + 28, fill) + drums(D, big, 15) + drums(D + 60, fill), 116, -19.5, 0, 0.28, lambda x: eq(x, 2500, 3))
    s.part('deep', drums(I, {36: 'X...............'}, 4) + drums(A, {36: 'X.....x.x.......'}, 16) + drums(B, {36: 'X..x..x.X..x..x.'}, 16) + drums(C, {36: 'X...X.....X.....'}, 8) + drums(D, {36: 'X..x..x.X..x..x.'}, 16), boom(110, 43, 0.05, 0.42, 0.3, 0.9), -21.5, 0, 0.16)
    s.part('snare', drums(A + 32, {SNARE: '....x..-..-.x.--'}, 8) + drums(B, {SNARE: '....x..o..o.x.oo'}, 16) + [(C + 24 + i / 4, 0.2, SNARE, 40 + i * 2.2) for i in range(32)] + drums(D, {SNARE: 'o.o.X..o..o.X.oo'}, 16), ORCH, -26, 0.1, 0.3, lambda x: eq(x, 4000, 3))
    s.part('hit', drums(B, {38: '....x.......x...'}, 16) + drums(D, {38: '....x.......x...'}, 16), clap(150, 0.2), -28, 0, 0.35)
    s.part('timpani', chords('Cm Cm Cm G', I, roots(36, 96, 'x...x.xx', 0.5)) + chords(allb, B, roots(36, 96, 'x..x..xx', 0.5)) + chords(c_ch, C, roots(36, 108, 'x.x..x..', 0.5)) + chords(alld, D, roots(36, 100, 'x..x..xx', 0.5)), 47, -25, -0.1, 0.3)
    s.part('cymbals', [(t, 3, CRASH, v) for t, v in [(I, 108), (A, 112), (A + 32, 104), (B, 120), (B + 32, 112), (C, 112), (D, 124), (D + 32, 116)]] + [(t, 3, CRASH2, 98) for t in (B + 16, B + 48, D + 16, D + 48)] + drums(B, {RIDE: 'o...o...o...o...'}, 16) + drums(D, {RIDE: 'o...o...o...o...'}, 16), DRUM, -28, 0.15, 0.2)
    s.part('swell', [(A - 4, 4, 0, 90), (B - 4, 4, 0, 100), (D - 8, 8, 0, 110), (D + 60, 4, 0, 90)], 'rise', -29, 0, 0.25)
    return s


# ---------- 전투 2: 신나는 록 (마단조) ----------
def rock():
    s = Song(172, 4, 64, t60=1.3, loud=-15, bright=0.55); I, A, B, C, D, E = 0, 16, 80, 112, 176, 208
    a_ch, b_ch, c_ch, d_ch = 'Em Em C D Em Em C B', 'Am C D B Am C D B', 'C D Bm Em C D G B C D Bm Em Am B Em Em/D', 'Em Am D G C Am B B'
    verse = mel('E5:.5 R:.5 E5:.5 D5:.5 E5:1 B4:1 | G5:.5 F#5:.5 E5:.5 D5:.5 E5:2 | E5:.5 R:.5 E5:.5 D5:.5 E5:1 G5:1 | F#5:1 D5:1 A4:2 | E5:.5 R:.5 E5:.5 D5:.5 E5:1 B4:1 | G5:.5 A5:.5 B5:1 A5:.5 G5:.5 E5:1 | C6:1 B5:.5 A5:.5 G5:1 E5:1 | F#5:1 D#5:1 B4:2', 0, 104)
    pre = mel('E5:3 C5:1 | E5:3 G5:1 | F#5:3 A5:1 | B5:2 A5:1 F#5:1 | E5:3 A5:1 | G5:3 C6:1 | A5:2 D6:2 | D#6:2 B5:2', B, 108)
    hook = mel('G5:1.5 F#5:.5 E5:1 D5:1 | F#5:1.5 E5:.5 D5:1 A4:1 | D5:1.5 E5:.5 F#5:1 D5:1 | E5:2.5 B4:.5 E5:.5 F#5:.5 | G5:1.5 F#5:.5 G5:1 A5:1 | A5:1 F#5:1 D5:1 F#5:1 | G5:1.5 A5:.5 B5:2 | B5:1 A5:1 F#5:1 D#5:1 '
               '| E5:.5 G5:1 G5:1 G5:.5 A5:.5 G5:.5 | F#5:.5 A5:1 A5:1 A5:.5 B5:.5 A5:.5 | B5:1.5 A5:.5 F#5:1 D5:1 | E5:1 G5:1 B5:2 | C6:1.5 B5:.5 A5:1 E5:1 | B5:1.5 A5:.5 F#5:1 D#5:1 | E5:3 B4:.5 D5:.5 | E5:2 D5:.5 E5:.5 F#5:1', 0, 110)
    power = lambda low, rhythm, step=0.25, short=0.95: (lambda t, d, c: [(t + i * step, (next((j for j in range(i + 1, round(d / step)) if rhythm[j] != '-'), round(d / step)) - i) * step * short, p, 112) for i, q in enumerate(rhythm[:round(d / step)]) if q in 'xo' for r in [low + (chord(c)[0] - low) % 12] for p in ((r, r + 7, r + 12) if q == 'x' else (r, r + 7))])
    chug = lambda low, rhythm: (lambda t, d, c: [(t + i * 0.25, 0.16, low + (chord(c)[0] - low) % 12 + k, 108 if q == 'x' else 92) for i, q in enumerate(rhythm) if q != '.' for k in (0, 7)])
    ring, palm = 'x-----x---x-----', 'x.xxx.xxx.xxx.xx'; open8 = 'x-x-x-x-x-x-x-x-'
    def guitar(seed):
        r = np.random.default_rng(seed); return [(t, d, p, v + r.uniform(-6, 6)) for t, d, p, v in chords('Em Em Em Em/D', I, power(40, 'x...............')) + chords(f'{a_ch} {a_ch}', A, power(40, 'x-............x-')) + chords(b_ch, B, power(40, 'x---------------')) + chords(c_ch, C, power(40, ring)) + chords(d_ch, D, power(40, 'x-....x-....x-..')) + chords(c_ch, E, power(40, open8))]
    def mute(seed):
        r = np.random.default_rng(seed); return [(t, d, p, v + r.uniform(-6, 6)) for t, d, p, v in chords('Em Em Em Em/D', I, chug(40, '..xxx.xxx.xxx.xx')) + chords(f'{a_ch} {a_ch}', A, chug(40, '..xxx.xxx.xxx...')) + chords(d_ch, D, chug(40, '..xx....xx....xx'))]
    for side, seed in ((-0.85, 1), (0.85, 2)): # 왼쪽과 오른쪽을 따로 쳐서 넓게 벌린다
        s.part(f'guitar{seed}', guitar(seed), 27 if seed == 1 else 26, -19, side, 0.06, lambda x, k=seed: amp(x, 34 if k == 1 else 28, tone=3 if k == 1 else 4.5), human=0.006)
        s.part(f'palm{seed}', mute(seed), 28, -20.5, side, 0.04, lambda x, k=seed: eq(amp(x, 40 if k == 1 else 34, low=90, top=4600), 120, 4), human=0.004)
    solo = chords(d_ch, D, figure(64, '0123454321234543', 0.25, 100, 'x...', 0.9))
    s.part('lead gtr', shift(pre, v=-4) + shift(hook, C) + shift(hook, E) + solo, 27, -20, -0.12, 0.25, lambda x: delay(np.vstack([eq(amp(x, 60, low=200, top=6000, mid=8), 1500, 3)] * 2), 60 / 172 * 0.75), human=0.005)
    s.part('lead', shift(verse, A) + shift(verse, A + 32) + shift(pre, 0) + shift(hook, C) + shift(hook, E), lead(), -20, 0.1, 0.25, lambda x: delay(x, 60 / 172 * 0.75), human=0.004)
    s.part('harmony', chords(c_ch, E, hold(76, 92, legato=0.9)) + shift(hook, E, -12), 61, -26, 0.25, 0.3, lambda x: eq(x, 2200, 2))
    s.part('strings', chords(a_ch, A + 32, hold(64, 80)) + chords(b_ch, B, hold(67, 88)) + chords(c_ch, C, hold(69, 92)) + chords(d_ch, D, hold(67, 86)) + chords(c_ch, E, hold(71, 98)), 48, -26, -0.2, 0.35, lambda x: eq(ensemble(x, 3), 3000, 3))
    s.part('arp', chords(b_ch, B, figure(64, '02320232', 0.25, 84, 'x...')) + chords(c_ch, E, figure(64, '0232', 0.25, 84, 'x...')), pluck(7, 4), -28, 0.4, 0.3, lambda x: delay(x, 60 / 172 * 0.5))
    s.part('bass', chords('Em Em Em Em/D', I, roots(28, 110, 'x', 0.5)) + chords(f'{a_ch} {a_ch}', A, roots(28, 112, 'xxxxxxxx', 0.5)) + chords(b_ch, B, roots(28, 104, 'x---x---', 0.5)) + chords(c_ch, C, roots(28, 112, 'xxx8xxx5', 0.5)) + chords(d_ch, D, roots(28, 112, 'xx8xx8xx', 0.5)) + chords(c_ch, E, roots(28, 114, 'xxx8xxx5', 0.5)), 34, -20, 0, 0.02, lambda x: eq(np.tanh(hp(x, 35) / (np.abs(x).max() + 1e-9) * 5), 1200, 3), human=0.005)
    beat = {KICK: 'X.....x.X.x.....', SNARE: '....X.......X...', HATC: 'x.o.x.o.x.o.x.o.'}; fast = {KICK: 'X..xX..xX..xX.xx', SNARE: '....X.......X...', RIDE: 'x.o.x.o.x.o.x.o.'}
    half = {KICK: 'X.........x.x...', SNARE: '........X.......', RIDE: 'x...o...x...o...'}; fill = {SNARE: 'X.xxX.xx........', 48: '........xx......', 45: '..........xx....', 41: '............xxXX', KICK: 'X...X...X...X...'}
    double = {KICK: 'XxxxXxxxXxxxXxxx', SNARE: '....X.......X...', CHINA: 'x...x...x...x...'}
    kit = drums(I, {KICK: 'X...X...X...X...', HATO: 'x...x...x...x...'}, 3) + drums(I + 12, fill) + drums(A, beat, 15) + drums(A + 60, fill) + drums(B, half, 7) + drums(B + 28, {SNARE: 'ooooxxxxxxxxXXXX', KICK: 'X...X...X...X...'}) + drums(C, fast, 15) + drums(C + 60, fill) + drums(D, double, 7) + drums(D + 28, {SNARE: 'xxxxxxxxXXXXXXXX', KICK: 'X.x.X.x.X.x.X.x.'}) + drums(E, fast, 15) + drums(E + 60, fill)
    kit += [(t, 3, CRASH, 118) for t in (I, A, A + 32, B, C, C + 32, D, E, E + 32)] + [(t, 3, CRASH2, 104) for t in (B + 16, C + 16, C + 48, D + 16, E + 16, E + 48)]
    s.part('drums', kit, POWER, -18.5, 0, 0.08, lambda x: eq(eq(squeeze(x * db(-14 - lufs(x)), -22, 3, 0.012, 0.1), 5000, 3), 320, -3), human=0.0015)
    s.part('kick', [n for n in kit if n[2] == KICK], boom(170, 52, 0.022, 0.17, 0.9), -23, 0, 0.0, human=0)
    s.part('snap', [n for n in kit if n[2] == SNARE], clap(205, 0.13), -25, 0, 0.14, human=0)
    s.part('swell', [(A - 4, 4, 0, 90), (C - 8, 8, 0, 110), (E - 8, 8, 0, 110)], 'rise', -28, 0, 0.15)
    return s


# ---------- 전투 3: 신나는 전자음 (사단조) ----------
def electro():
    s = Song(144, 4, 48, t60=1.5, loud=-15, bright=0.6); I, A, B, C, D = 0, 16, 80, 112, 176; sp = 60 / 144
    a_ch, b_ch, c_ch = 'Gm Gm Eb F Gm Gm Eb D', 'Gm Eb Bb F Gm Eb Cm D', 'Eb F Gm Bb Eb F D Gm Eb F Gm Bb Cm D Gm Gm'
    verse = mel('D5:.5 R:.25 D5:.25 C5:.5 D5:.5 F5:.5 D5:.5 C5:.5 Bb4:.5 | G4:.75 Bb4:.75 D5:.5 C5:1 Bb4:1 | Bb4:.5 R:.25 Bb4:.25 C5:.5 D5:.5 Eb5:.5 D5:.5 C5:.5 Bb4:.5 | C5:.75 A4:.75 F4:.5 C5:1 A4:1 '
                '| D5:.5 R:.25 D5:.25 C5:.5 D5:.5 G5:.5 F5:.5 D5:.5 C5:.5 | Bb4:.75 D5:.75 G5:.5 F5:1 D5:1 | Eb5:.75 D5:.75 Bb4:.5 G4:.75 Bb4:.75 Eb5:.5 | D5:1 F#5:1 A5:2', 0, 100)
    hook = mel('G5:.75 G5:.75 F5:.5 G5:.75 Bb5:.75 G5:.5 | A5:.75 A5:.75 G5:.5 F5:.75 C5:.75 F5:.5 | D5:.75 G5:.75 Bb5:.5 A5:.75 G5:.75 D5:.5 | F5:.75 D5:.75 F5:.5 G5:1 F5:1 | G5:.75 G5:.75 F5:.5 G5:.75 Bb5:.75 C6:.5 | C6:.75 A5:.75 F5:.5 A5:.75 C6:.75 A5:.5 | D6:.75 C6:.75 A5:.5 F#5:.75 A5:.75 D5:.5 | G5:1.5 D5:.5 G5:1 R:1 '
               '| G5:.75 G5:.75 F5:.5 G5:.75 Bb5:.75 G5:.5 | A5:.75 A5:.75 G5:.5 F5:.75 C5:.75 F5:.5 | D5:.75 G5:.75 Bb5:.5 D6:.75 Bb5:.75 G5:.5 | F5:.75 Bb5:.75 D6:.5 C6:1 Bb5:1 | C6:.75 C6:.75 Bb5:.5 G5:.75 Eb5:.75 G5:.5 | A5:.75 A5:.75 G5:.5 F#5:1 D5:1 | G5:3 D5:.5 F5:.5 | G5:2 R:2', C, 108)
    theme = mel(THEME, B, 92, up=5)  # 시작 화면의 주제를 사단조로 옮긴 것
    riff = figure(67, '0231023102310243', 0.25, 92, 'x..x..x.x..x..x.')
    broken = [D + i * 4 + b for i in range(8) for b in (0, 1.5, 2.5)]  # 마지막 여덟 마디는 박자를 쪼갠다
    s.kick = [I + i for i in range(12)] + [A + i for i in range(62)] + [B + i * 4 for i in range(8)] + [C + i for i in range(64)] + broken
    s.part('kick', [(b, 0.2, KICK, 118) for b in s.kick], boom(210, 47, 0.03, 0.26, 0.55, 0.0, 0.03), -18.5, 0, 0.0, human=0)
    s.part('clap', drums(A, {39: '....x.......x...'}, 15) + drums(C, {39: '....X.......X...'}, 16) + drums(D, {39: '....X..-.-..X..-'}, 7) + drums(D + 28, {39: 'x.x.x.x.xxxxXXXX'}) + [(B + 16 + i * 0.5, 0.2, 39, 40 + i * 2) for i in range(16)] + [(B + 24 + i * 0.25, 0.2, 39, 56 + i * 2) for i in range(32)], clap(210, 0.15), -22.5, 0, 0.2, human=0)
    s.part('hats', drums(I, {42: '..x...x...x...x.'}, 4) + drums(A, {42: 'o.oxo.oxo.oxo.ox', 70: '..x...x...x...x.'}, 16) + drums(C, {42: 'oxoxoxoxoxoxoxox', 70: '..X...X...X...X.'}, 16) + drums(D, {42: 'xoxoxoxoxoxoxoxo', 70: '......x.......x.'}, 8), hat(0.03), -27, 0.1, 0.06, human=0.002)
    s.part('crash', [(t, 3, CRASH, 112) for t in (I, A, A + 32, B, C, C + 32, D)], DRUM, -28, 0, 0.25)
    wob = 'x..x..x.x..x..x8'
    s.part('bass', chords('Gm Gm Gm F', I, roots(31, 100, '..x...x...x...x.', 0.25)) + chords(f'{a_ch} {a_ch}', A, roots(31, 108, '..x8..x8..x8..xx', 0.25)) + chords(b_ch, B, roots(31, 92, 'x---------------', 0.25)) + chords(c_ch, C, roots(31, 112, wob, 0.25)) + chords(a_ch, D, roots(31, 114, 'x.xx.x8.x.xx.x85', 0.25)), bass(2.6, 1300), -19.5, 0, 0.03, None, 0.8, human=0)
    s.part('riff', chords('Gm Gm Gm F', I, riff) + chords(f'{a_ch} {a_ch}', A, riff) + chords(c_ch, C, riff) + chords(a_ch, D, riff), pluck(6, 5), -24, -0.35, 0.25, lambda x: delay(x, sp * 0.75), 0.5, human=0)
    s.part('chords', chords(a_ch, A + 32, stabs(62, 'x..x..x.x..x..x.', 0.25, 100, 3, 0.9)) + chords(c_ch, C, stabs(64, 'x..x..x.x..x..x.', 0.25, 108, 3, 0.95)) + chords(a_ch, D, stabs(62, 'x.....x...x.....', 0.25, 104, 3, 1.2)), supersaw(0.012), -20.5, 0, 0.22, lambda x: eq(hp(x, 180), 6000, 2), 0.7, human=0)
    s.part('pad', chords(a_ch, A, hold(60, 84)) + chords(b_ch, B, hold(62, 96)) + chords(c_ch, C, hold(60, 90)), supersaw(0.009, 0.12, 2.0, 0.9, 0.5), -26, 0, 0.4, lambda x: lp(hp(x, 160), 3200), 0.75, human=0)
    s.part('lead', shift(verse, A) + shift(verse, A + 32) + hook + shift(verse, D), lead(0.004, 7500, 0.004), -19, 0, 0.22, lambda x: delay(x, sp * 0.75), 0.25, human=0)
    s.part('lead up', hook + shift(theme, 0, 12) + shift(verse, D, 12, -10), supersaw(0.008, 0.005, 0.5, 0.75, 0.12, 5), -22.5, 0, 0.3, lambda x: delay(hp(x, 300), sp * 0.75, mix=0.2), 0.35, human=0)
    s.part('theme', theme, 0, -22, 0, 0.45, lambda x: eq(x, 3000, 3))
    s.part('strings', chords(b_ch, B, hold(67, 90)) + chords(c_ch, C, hold(67, 86)), 48, -27, 0, 0.4, lambda x: ensemble(x, 3), 0.4)
    s.part('choir', chords(b_ch, B, hold(62, 92)) + chords('Eb F Gm Bb Cm D Gm Gm', C + 32, hold(67, 98)), 52, -27, 0, 0.5, lambda x: eq(ensemble(x, 3), 2500, 3), 0.4)
    s.part('swell', [(A - 8, 8, 0, 100), (B - 4, 4, 0, 80), (C - 16, 16, 0, 118), (D - 4, 4, 0, 90), (D + 28, 4, 0, 90)], 'rise', -25, 0, 0.2, human=0)
    s.part('down', [(t, 6, 0, -100) for t in (A, B, C, D)], 'rise', -28, 0, 0.3, human=0)
    return s


# ---------- 결과: 한 번만 나온다 ----------
def win():
    s = Song(138, 0, 4, t60=2.2, loud=-15.5); s.once = True; ch = 'Bb C D D'  # 단조로 싸우다가 라장조로 끝난다
    tune = mel('F5:1.5 F5:.5 F5:1 D5:1 | G5:1.5 G5:.5 G5:1 E5:1 | F#5:1 A5:1 D6:2 | D6:3 R:1', 0, 112)
    s.part('trumpets', tune, 56, -20, 0.2, 0.35, lambda x: ensemble(x, 2, 0.0015)); s.part('horns', shift(tune, up=-12), 60, -20.5, -0.2, 0.35, lambda x: ensemble(x, 2))
    s.part('brass', chords('Bb C', 0, stabs(55, 'x..xx.x.', vel=108, short=0.9)) + chords('D', 8, hold(57, 110, legato=1.9)), 61, -22.5, 0.1, 0.3); s.part('violins', shift(tune, v=-10) + chords('D', 12, hold(74, 90)), 48, -23.5, -0.3, 0.4, lambda x: ensemble(x, 3))
    s.part('choir', chords('Bb C', 0, hold(62, 100)) + chords('D', 8, hold(62, 112, legato=1.9)), 52, -24, 0, 0.5, lambda x: eq(ensemble(x, 3), 2500, 3)); s.part('basses', chords('Bb C D', 0, roots(28, 110, 'x-----x-', 0.5)) + [(12, 3, 38, 110), (12, 3, 26, 110)], 43, -22, 0, 0.1)
    s.part('timpani', chords('Bb C D', 0, roots(36, 108, 'x..xx.x.', 0.5)) + [(11 + i / 6, 0.3, 38, 60 + i * 8) for i in range(7)], 47, -22, 0, 0.3); s.part('deep', [(t, 1, 36, v) for t, v in ((0, 110), (4, 110), (8, 124), (12, 124))], boom(110, 43, 0.06, 0.6, 0.2, 0.8), -21, 0, 0.2)
    s.part('snare', drums(0, {SNARE: 'x..xx.x.x.xxx.xx'}, 2) + [(10 + i / 6, 0.2, SNARE, 40 + i * 6) for i in range(12)], ORCH, -26, 0.1, 0.3); s.part('cymbals', [(0, 3, CRASH, 100), (8, 4, CRASH, 118), (12, 4, CRASH2, 118)], DRUM, -26, 0.1, 0.3); return s


def lose():
    s = Song(88, 0, 3, t60=2.8, loud=-17.5); s.once = True; ch = 'Gm A Dm'
    tune = mel('D5:1.5 C5:.5 Bb4:1 G4:1 | A4:1.5 G4:.5 E4:1 C#4:1 | D4:4', 0, 92)
    s.part('horns', shift(tune, up=0), 60, -20.5, -0.2, 0.5, lambda x: ensemble(x, 2)); s.part('celli', shift(tune, up=-12), 42, -21.5, 0.2, 0.4, lambda x: ensemble(x, 3)); s.part('strings', chords(ch, 0, hold(57, 78)), 48, -24, 0, 0.5, lambda x: ensemble(x, 3))
    s.part('choir', chords(ch, 0, hold(58, 78)), 52, -26, 0, 0.6, lambda x: ensemble(x, 3)); s.part('basses', chords(ch, 0, roots(26, 96, 'x')), 43, -23, 0, 0.15); s.part('piano', chords(ch, 0, lambda t, d, c: [(t, 4, 24 + chord(c)[0], 96), (t, 4, 36 + chord(c)[0], 90)]), 0, -26, 0, 0.4)
    s.part('deep', [(0, 1, 36, 100), (4, 1, 36, 100), (8, 1, 36, 120)], boom(90, 40, 0.07, 0.8, 0.1, 0.7), -23, 0, 0.3); s.part('bell', [(8, 4, 50, 90), (8, 4, 62, 70)], 14, -29, 0.2, 0.5); return s


SONGS = {'title': title, 'epic': epic, 'rock': rock, 'electro': electro, 'win': win, 'lose': lose}


def main():
    args = sys.argv[1:]; wav = Path(args[args.index('--wav') + 1]) if '--wav' in args else None; names = [a for a in args if a in SONGS] or list(SONGS); OUT.mkdir(parents=True, exist_ok=True); table = {}
    for name in names:
        t0 = time.time(); s = SONGS[name](); x = s.mix(); a, b = s.loop
        raw = np.clip(x.T, -1, 1).astype('<f4').tobytes(); cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']
        subprocess.run(cmd + ['-c:a', 'libmp3lame', '-b:a', '128k', str(OUT / f'{name}.mp3')], input=raw, check=True)
        if wav: wav.mkdir(parents=True, exist_ok=True); subprocess.run(cmd + [str(wav / f'{name}.wav')], input=raw, check=True)
        table[name] = [round(a, 6), round(b, 6)]; print(f'{name}: 되풀이 {a:.3f}~{b:.3f}초, 크기 {lufs(x):.1f} LUFS, 음색을 당긴 정도 {np.round(s.moved, 1)}, {time.time() - t0:.0f}초 걸림', flush=True)
    print(json.dumps(table))


if __name__ == '__main__': main()
