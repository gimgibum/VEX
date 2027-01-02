// index.html 이 부르는 js 와 css 에 내용에서 만든 표시(?v=)를 붙인다. 게임을 고친 뒤 올리기 전에 돌린다: node tools/stamp.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url)), sum = (...list) => { const h = createHash('sha1'); for (const b of list) h.update(b); return h.digest('hex').slice(0, 8); };
const text = (p) => readFileSync(at(p), 'utf8').replace(/\r/g, ''); // 줄바꿈 방식이 달라도 같은 표시가 나온다
const marks = [], stamp = (_, head, path) => { const v = sum(text(path)); marks.push(path + v); return `${head}${path}?v=${v}"`; };
let page = text('index.html').replace(/((?:src|href)=")((?:js|css)\/[\w./-]+?)(?:\?v=\w+)?"/g, stamp);
const walk = (dir) => readdirSync(at(dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(dir + '/' + e.name) : /\.(png|webp)$/.test(e.name) ? [dir + '/' + e.name] : []));
const art = sum(...walk('assets').flatMap((p) => [p, readFileSync(at(p))])), build = sum(page.replace(/<meta name="build"[^>]*>/, ''), ...marks) + '-' + art; // 앞은 글과 코드, 뒤는 그림
if (!/<meta name="build" content="[^"]*">/.test(page)) throw new Error('index.html 에 build 표시가 없습니다');
page = page.replace(/<meta name="build" content="[^"]*">/, `<meta name="build" content="${build}">`); writeFileSync(at('index.html'), page); console.log('build', build, marks.length + '개');
