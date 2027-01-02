'use strict';
// 어느 브라우저에서나 끝자리까지 똑같은 값이 나오는 수학과, 씨앗을 정해 두는 무작위
/* 온라인 대전에서는 모두의 기기가 같은 싸움을 저마다 계산한다(js/lockstep.js). 그런데 sin 같은 함수는 브라우저마다 마지막 자리가 달라서, 그대로 두면 화면이 서서히 갈라진다.
   더하기, 곱하기, 나누기, 제곱근은 어디서나 같으므로 그것만으로 다시 만든다. 식은 fdlibm(netlib)의 것이다.
   거듭제곱(**)은 싸움의 계산에 쓰지 않는다. 여기서 바꿀 수 없고 브라우저마다 다를 수 있다. */
{
  const PIO2 = 1.57079632673412561417, PIO2_T = 6.07710050630396597660e-11, PIO2_TT = 2.02226624879595063154e-21, TWO_PI = Math.PI * 2;
  const kSin = (x, y) => { const z = x * x, v = z * x, r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))); return x - (z * (0.5 * y - v * r) - y - v * -1.66666666666666324348e-01); };
  const kCos = (x, y) => { const z = x * x, r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))), h = 0.5 * z, w = 1 - h; return w + (1 - w - h + (z * r - x * y)); };
  let lo = 0, hi = 0; // 나머지를 둘로 나누어 담는다
  const turn = (x) => { // x 를 90도로 나눈 몫
    if (x < 0.7853981633974483 && x > -0.7853981633974483) { hi = x; lo = 0; return 0; }
    if (x > 1e6 || x < -1e6) x %= TWO_PI;
    const n = Math.floor(x * 6.36619772367581382433e-01 + 0.5), t = x - n * PIO2, w = n * PIO2_T, r = t - w, e = n * PIO2_TT - (t - r - w); hi = r - e; lo = r - hi - e; return n & 3;
  };
  const sin = (x) => { const n = turn(+x), v = n & 1 ? kCos(hi, lo) : kSin(hi, lo); return n & 2 ? -v : v; };
  const cos = (x) => { const n = turn(+x), v = n & 1 ? kSin(hi, lo) : kCos(hi, lo); return n === 1 || n === 2 ? -v : v; };
  const HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800], LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  const atan = (x) => {
    const neg = x < 0; if (neg) x = -x; if (x !== x) return x; if (x > 1e18) return neg ? -HI[3] : HI[3]; let id = -1;
    if (x >= 0.4375) { if (x < 0.6875) { id = 0; x = (2 * x - 1) / (2 + x); } else if (x < 1.1875) { id = 1; x = (x - 1) / (x + 1); } else if (x < 2.4375) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { id = 3; x = -1 / x; } }
    const z = x * x, w = z * z, a = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02))))), b = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
    const v = id < 0 ? x - x * (a + b) : HI[id] - (x * (a + b) - LO[id] - x); return neg ? -v : v;
  };
  const PI_LO = 1.2246467991473531772e-16;
  const atan2 = (y, x) => {
    if (x !== x || y !== y) return NaN; if (y === 0) return x < 0 || Object.is(x, -0) ? (Object.is(y, -0) ? -Math.PI : Math.PI) : y; if (x === 0) return y > 0 ? Math.PI / 2 : -Math.PI / 2;
    const z = atan(Math.abs(y / x)); return x > 0 ? (y > 0 ? z : -z) : y > 0 ? Math.PI - (z - PI_LO) : z - PI_LO - Math.PI;
  };
  const P2 = [1], N2 = [1]; for (let i = 1; i < 1100; i++) { P2[i] = P2[i - 1] * 2; N2[i] = N2[i - 1] / 2; }
  const exp = (x) => {
    if (x > 709) return Infinity; if (x < -700) return 0; if (x !== x) return x;
    const k = Math.floor(x * 1.44269504088896338700 + 0.5), h = x - k * 6.93147180369123816490e-01, l = k * 1.90821492927058770002e-10, r = h - l, t = r * r, c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05 + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
    const y = 1 - (l - (r * c) / (2 - c) - h); return k < 0 ? y * N2[-k] : y * P2[k];
  };
  const hypot = (...a) => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s); };
  Object.assign(Math, { sin, cos, tan: (x) => sin(x) / cos(x), atan, atan2, exp, hypot: (a = 0, b = 0, ...more) => (more.length ? hypot(a, b, ...more) : Math.sqrt(a * a + b * b)) });
}

/* 무작위. 온라인 대전에서 싸움을 한 순간씩 계산하는 동안(dice 가 있는 동안)에는 모두가 같은 씨앗에서 나온 수를 차례로 쓴다.
   화면에만 보이는 것은 사람마다 다르게 그려질 수 있으므로 loose 를 쓴다. 싸움의 계산에 loose 를 쓰면 안 된다 */
const Dice = { on: false, a: 1, b: 2, c: 3, n: 0, // sfc32
  seed(s) { this.a = s | 0; this.b = (s / 7) | 0; this.c = 0x9e3779b9 | 0; this.n = 1; for (let i = 0; i < 15; i++) this.next(); },
  next() { const t = (((this.a + this.b) | 0) + this.n) | 0; this.n = (this.n + 1) | 0; this.a = this.b ^ (this.b >>> 9); this.b = (this.c + (this.c << 3)) | 0; this.c = (this.c << 21) | (this.c >>> 11); this.c = (this.c + t) | 0; return (t >>> 0) / 4294967296; },
};
const roll = () => (Dice.on ? Dice.next() : Math.random());
