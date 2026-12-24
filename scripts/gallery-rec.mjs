// Graba los clips de la galería de cutscenes desde el juego en marcha (servidor de desarrollo en :5173).
// Cada clip es un tramo de guion ubicado por su ruta (como la lista scripts/... de cues): «raíz» y camino de índices,
// con `T`/`E` para las ramas de un `if` y `oN.`/`fN.` para la rama de la opción N de una elección.
// Los combates se graban con ?battle=<id>: presentación del jefe, un combate acelerado y el cierre.
// Uso: node scripts/gallery-rec.mjs <carpeta> [id,id,...]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
// la grabación de video necesita el ffmpeg de Playwright de la misma versión que el navegador instalado: se usa el Playwright global si hay
const req = createRequire(import.meta.url); let pw; try { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); } catch { pw = req('playwright-core'); }
const { chromium } = pw;
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';

const out = process.argv[2] || 'gallery'; const only = process.argv[3]?.split(',');
mkdirSync(out, { recursive: true }); const tmp = `${out}/_raw`; mkdirSync(tmp, { recursive: true });
const W = 1280, H = 720;

/** id, raíz, ruta del cue, nodos antes, nodos después, marcas de campaña */
const CLIPS = [
  ['c0', 'cap1', '20', 4, 3], ['c1', 'q:m_cap5', '8', 3, 2], ['c27', 'q:m_cap5', '17', 3, 2],
  ['c18', 'q:m_cap9', '49', 2, 3], ['c19', 'q:m_cap9', '55', 2, 2], ['c20', 'q:m_cap9', '62o0.0', 0, 2], ['c21', 'q:m_cap9', '62o1.0', 0, 2],
  ['c2', 'q:m_cap10', '20', 1, 4], ['c3', 'q:m_cap10', '38', 2, 2], ['c28', 'q:m_cap10', '55', 2, 2],
  ['c4', 'q:m_cap12', '33', 1, 4], ['c17', 'q:m_cap13', '45', 3, 2], ['c6', 'q:m_cap13', '19T3o1.0', 0, 2],
  ['c11', 'q:m_cap13', '24o0.0', 0, 2], ['c16', 'q:m_cap13', '24o5.0', 0, 2], ['c15', 'q:m_cap13', '24o4.0', 0, 2],
  ['c14', 'q:m_cap13', '24o3.0', 0, 2], ['c12', 'q:m_cap13', '24o1.0', 0, 2], ['c13', 'q:m_cap13', '24o2.0', 0, 2],
  // carrera por los fragmentos: el Culto llegó primero al Jardín
  ['r1', 'q:m_cap9', '2T0', 0, 6, ['rival_marid_culto', 'rival_marid', 'cap5_done']],
];
const BATTLES = [['b1', 'dahhak_final'], ['b2', 'al_mazhar'], ['b3', 'razul_final']];

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];

async function record(id, run) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } } });
  const page = await ctx.newPage(); const t0 = Date.now();
  await page.addInitScript(() => { try { localStorage.setItem('zaryab.coach.v1', '1'); localStorage.setItem('zaryab.hubguide.v1', '1'); } catch {} });
  page.on('pageerror', e => errs.push(`${id} PAGEERR ${e.message}`)); page.on('console', m => { if (m.type() === 'error') errs.push(`${id} CONSOLE ${m.text()}`); });
  const mark = await run(page); const t1 = Date.now();
  const vpath = await page.video().path(); await ctx.close();
  const ss = Math.max(0, (mark - t0) / 1000), dur = (t1 - mark) / 1000;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ss.toFixed(2), '-i', vpath, '-t', dur.toFixed(2), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/${id}.mp4`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (dur * 0.62).toFixed(2), '-i', `${out}/${id}.mp4`, '-frames:v', '1', '-q:v', '4', `${out}/${id}.jpg`]);
  rmSync(vpath); console.log(`${id}: ${dur.toFixed(1)} s`);
}

async function scene(page, root, path, before, after, flags = []) {
  await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(900);
  const ok = await page.evaluate(async ({ root, path, before, after, flags }) => {
    const { QUEST_BY_ID, CHAPTER_SCRIPTS } = await import('/src/world/quests.ts'); const st = await import('/src/state.ts');
    let arr = root.startsWith('q:') ? QUEST_BY_ID[root.slice(2)].script : CHAPTER_SCRIPTS[root];
    const toks = path.match(/\d+|[TE]|[of]\d+\./g); const chain = []; const pre = []; let last = null;
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k]; if (/^\d+$/.test(t)) { chain.push([arr, +t]); continue; }
      const [a, i] = chain[chain.length - 1]; const n = a[i];
      if (t === 'T') arr = n.then; else if (t === 'E') arr = n.else;
      else { const o = n.options[+t.slice(1, -1)]; last = { n, o, k }; if (t[0] === 'o') { for (const r of o.result ?? []) pre.push({ t: 'narr', text: r }); arr = o.then; } else { for (const r of o.fail.result ?? []) pre.push({ t: 'narr', text: r }); arr = o.fail.then; } }
    }
    const [a, i] = chain[chain.length - 1];
    // escenario: el último 'stage'/'bg' antes del tramo, del nivel más interno al más externo
    let stage = null, bg = null;
    for (let c = chain.length - 1; c >= 0 && !stage; c--) { const [aa, ii] = chain[c]; for (let j = (c === chain.length - 1 ? i - before : ii) - 1; j >= 0; j--) { if (!stage && aa[j]?.t === 'stage') stage = aa[j]; if (!bg && aa[j]?.t === 'bg') bg = aa[j]; if (stage) break; } }
    const body = []; for (let j = Math.max(0, i - before); j < a.length && j <= i + after; j++) { const n = a[j]; if (n.t === 'battle') continue; if (n.t === 'choice' && j > i) break; if (n.t === 'choice') continue; body.push(n); }
    // si el tramo es la rama de una opción, se muestra la decisión: la pregunta con esa sola opción, su resultado y lo que sigue
    const optClip = last && last.k === toks.length - 2 && !before;
    const nodes = [...(bg && !stage ? [bg] : []), ...(stage ? [stage] : []), ...(optClip ? [{ t: 'choice', prompt: last.n.prompt, options: [{ ...last.o, if: undefined, alive: undefined, disabled: undefined, check: undefined }] }] : body)];
    const app = window.__app; app.camp = st.newCampaign(); app.camp.flags.push(...flags); app.renderHud();
    window.__done = false; app.runScript('galeria', 0, nodes).then(() => { window.__done = true; });
    return nodes.length;
  }, { root, path, before, after, flags });
  const mark = Date.now() + 200; if (!ok) throw new Error('sin nodos');
  for (let k = 0; k < 80; k++) {
    if (await page.evaluate(() => window.__done)) break;
    const ch = await page.$('.choice:not([disabled])'); if (ch) { await page.waitForTimeout(1600); await ch.click().catch(() => {}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(2600); await page.keyboard.press(' ');
  }
  await page.waitForTimeout(2600); return mark;
}

async function battle(page, enc) {
  await page.goto(`http://127.0.0.1:5173/?battle=${enc}`);
  for (let k = 0; k < 40; k++) { await page.waitForTimeout(250); if (await page.evaluate(() => window.__ui?.mode?.k === 'deploy' && !!window.__ui.deployDone)) break; }
  await page.waitForTimeout(600); const mark = Date.now() - 400;
  // la compañía en piloto automático (y casi invulnerable) contra enemigos con poca vida: se ve la presentación, un par de golpes y el cierre
  await page.evaluate(() => { const b = window.__b, ui = window.__ui;
    for (const u of b.units) { if (u.pcId) { u.maxHp = u.hp = 400; u.ac = 25; u.ai = true; u.actions = u.weapons.filter(w => !w.bonusAction).map(w => ({ id: w.id, name: w.name, kind: w.ranged ? 'ranged' : 'melee', toHit: w.toHit + 8, reach: w.range, dmg: w.dmg })); } else if (u.side === 'foe') u.hp = Math.min(u.hp, u.traits.includes('boss') ? 14 : 3); }
    ui.deployDone(); });
  for (let k = 0; k < 160; k++) { await page.waitForTimeout(500); if (await page.evaluate(() => !!window.__b?.over)) break; }
  await page.waitForTimeout(6500); return mark;
}

for (const [id, root, path, before, after, flags] of CLIPS) if (!only || only.includes(id)) await record(id, p => scene(p, root, path, before, after, flags)).catch(e => errs.push(`${id} ${e.message}`));
for (const [id, enc] of BATTLES) if (!only || only.includes(id)) await record(id, p => battle(p, enc)).catch(e => errs.push(`${id} ${e.message}`));
await browser.close(); rmSync(tmp, { recursive: true, force: true });
console.log(errs.join('\n') || 'sin errores');
