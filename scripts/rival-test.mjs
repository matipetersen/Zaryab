// Prueba en el navegador las piezas de la carrera que no salen solas en una campaña de prueba:
// 1) el Cap. IX con Thay llegado primero (escena, combate y recuperación) y 2) una misión para frenar al Culto.
// Uso: node scripts/rival-test.mjs <carpeta>  (servidor de desarrollo en :5173)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const req = createRequire(import.meta.url); let pw; try { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); } catch { pw = req('playwright-core'); }
const dir = process.argv[2] || '/tmp';
const browser = await pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = []; page.on('pageerror', e => errs.push('PAGEERR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.addInitScript(() => { window.__fast = true; localStorage.setItem('zaryab.coach.v1', '1'); localStorage.setItem('zaryab.hubguide.v1', '1'); });
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(800);

/** Avanza la escena: elige la opción `pick` (texto) o la primera, gana los combates solo. Devuelve los textos vistos. */
async function drive(pick, until) {
  const seen = [];
  for (let i = 0; i < 900; i++) {
    const st = await page.evaluate(() => ({ battle: !document.querySelector('#battle')?.classList.contains('hidden') && !!document.querySelector('#battle canvas'), overlay: !!document.querySelector('.overlay .btn'), txt: document.querySelector('.dlg .txt, .dlg, #dlg')?.textContent ?? '', choices: [...document.querySelectorAll('.choice:not([disabled])')].map(b => b.textContent), done: window.__done }));
    if (st.done) break;
    if (i % 60 === 0) console.log('  paso', i, st.battle ? 'combate ' + JSON.stringify(await page.evaluate(() => { const b = window.__b, ui = window.__ui; return b && { r: b.round, over: b.over, cur: b.cur?.name, ai: b.cur?.ai, mode: ui?.mode?.k, foes: b.units.filter(u => u.side === 'foe' && !u.dead).map(u => u.hp) }; })) : '', st.choices.length ? 'elección' : '', st.txt.slice(0, 60));
    if (await page.$('.puzzle .box > .btn')) { await page.click('.puzzle .box > .btn'); await page.waitForTimeout(200); continue; }
    if (st.overlay) { await page.click('.overlay .btn'); await page.waitForTimeout(200); continue; }
    if (st.battle) { await page.evaluate(() => { const b = window.__b, ui = window.__ui; if (!b || b.__auto) return; b.__auto = true; for (const u of b.units) { if (u.pcId) { u.maxHp = u.hp = 400; u.ac = 25; u.ai = true; u.actions = u.weapons.filter(w => !w.bonusAction).map(w => ({ id: w.id, name: w.name, kind: w.ranged ? 'ranged' : 'melee', toHit: w.toHit + 8, reach: w.range, dmg: w.dmg })); } else if (u.side === 'foe') u.hp = Math.min(u.hp, 4); } ui.endTurn(); }); await page.waitForTimeout(500); continue; }
    if (st.choices.length) { const k = Math.max(0, st.choices.findIndex(t => pick && t.includes(pick))); seen.push('» ' + st.choices[k].slice(0, 60)); await (await page.$$('.choice:not([disabled])'))[k].click(); await page.waitForTimeout(150); continue; }
    if (st.txt && seen[seen.length - 1] !== st.txt) seen.push(st.txt.slice(0, 110));
    if (until && st.txt.includes(until)) break;
    await page.keyboard.press(' '); await page.waitForTimeout(40);
  }
  return seen;
}

// 1) Cap. IX con Thay primero
const before = await page.evaluate(async () => {
  const st = await import('/src/state.ts'); const rv = await import('/src/world/rivals.ts'); const app = window.__app;
  const c = st.newCampaign(); for (let i = 0; i <= 8; i++) c.flags.push(`cap${i}_done`); c.flags.push('rival_marid', 'rival_marid_thay'); c.lvl = 9; c.gold = 50; c.rumors = 1;
  rv.ensureRivals(c); c.rivals.thay.power = 1; c.rivals.thay.wins = ['marid']; app.camp = c; app.renderHud();
  window.__done = false; app.runScript('q:m_cap9').then(() => { window.__done = true; });
  return { gold: c.gold, rumors: c.rumors, power: c.rivals.thay.power };
});
const seen1 = await drive('Echarlos', 'Las invitaciones llegaron');
const after = await page.evaluate(() => { const c = window.__app.camp; return { gold: c.gold, rumors: c.rumors, power: c.rivals.thay.power, echado: c.flags.includes('rival_marid_echado') }; });
console.log('— Cap. IX, Thay llegó primero —'); console.log(seen1.join('\n')); console.log('antes', JSON.stringify(before), '→ después', JSON.stringify(after));
await page.screenshot({ path: `${dir}/rival_cap9.png` });

// 2) misión para frenar al Culto en el Jardín
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(800);
const q = await page.evaluate(async () => {
  const st = await import('/src/state.ts'); const rv = await import('/src/world/rivals.ts'); const { QUEST_BY_ID } = await import('/src/world/quests.ts'); const app = window.__app;
  const c = st.newCampaign(); for (let i = 0; i <= 8; i++) c.flags.push(`cap${i}_done`); c.lvl = 9; rv.ensureRivals(c); c.rivalFrag = 'marid';
  c.rivals.culto.at = 'jardin'; c.rivals.culto.prog = 55; app.camp = c; app.renderHud();
  const q = QUEST_BY_ID.g_marid_culto; const avail = q.when(c);
  window.__done = false; app.runScript('q:g_marid_culto').then(() => { window.__done = true; });
  return { avail, title: q.title, prog: c.rivals.culto.prog };
});
const seen2 = await drive('Atacar');
const q2 = await page.evaluate(() => { const c = window.__app.camp; return { prog: c.rivals.culto.prog, golpe: c.flags.includes('golpe_marid_culto') }; });
console.log('— Misión —', JSON.stringify(q)); console.log(seen2.join('\n')); console.log('después', JSON.stringify(q2));
await page.screenshot({ path: `${dir}/rival_golpe.png` });

// 3) el panel de la carrera con la misión disponible
await page.evaluate(async () => { const rv = await import('/src/world/rivals.ts'); const app = window.__app; const c = app.camp; c.flags = c.flags.filter(f => f !== 'golpe_marid_culto'); c.rivals.culto.prog = 40; app.show('hub'); app.hub.choose(c); });
await page.waitForTimeout(1200); await page.evaluate(() => window.__app.hub.openRace());
await page.waitForTimeout(500); await page.screenshot({ path: `${dir}/rival_panel.png` });
console.log(errs.join('\n') || 'sin errores de consola');
await browser.close();
