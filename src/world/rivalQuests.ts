// Misiones para frenar a los rivales de la carrera por los fragmentos. Aparecen en el barrio del fragmento en
// disputa mientras una facción está excavando ahí, una por facción y fragmento, y cuestan un día. Pelear frena
// más que la salida por habilidad; el Culto, que casi no deja otras formas de frenarlo, pierde más con cada golpe.
import type { QuestDef } from './quests';
import type { Node } from '../story/types';
import type { Effect } from '../state';
import { has } from '../state';
import { FRAGS, RIVALS, currentFrag, fragOpen, claimedBy, inRace, raceActive, ensureRivals, HIT_MIN_PROG, type RivalId } from './rivals';
import { RIVAL_FRAG_ENC, rivalEncId } from '../data/rivalEnc';
import { DISTRICT_BY_ID } from './districts';

const N = (text: string): Node => ({ t: 'narr', text });
const S = (who: string, text: string, tone?: string): Node => ({ t: 'say', who, text, tone });
const FX = (e: Effect, note?: string): Node => ({ t: 'fx', e, note });
const T = (title: string, sub: string, bg: string): Node => ({ t: 'chapter', title, sub, bg });

/** Cuánto avance de excavación les quita cada golpe (sobre 100). */
export const HIT = { fight: { conclave: 30, culto: 38, thay: 30 }, skill: { conclave: 20, culto: 25, thay: 20 } } as const;

const BG: Record<string, string> = { iglesia: 'limbo', jardin: 'espejos', bajo: 'bajo', mina: 'prison', ciudadela: 'coliseo' };
interface Txt { title: string; giver: string; blurb: string; intro: string[]; say: [string, string, string]; fight: string; skill: { label: string; hint: string; check: { skill: 'sigilo' | 'intimidar' | 'engano'; dc: number }; ok: string; fail: string }; win: string }
const TXT: Record<RivalId, Txt> = {
  conclave: {
    title: 'Quemar los permisos del Conclave', giver: 'Un escriba arrepentido',
    blurb: 'Los ibis negros cavan con permiso firmado y sellado. Sin papeles, la Guardia misma los tiene que desalojar.',
    intro: ['Un escriba del Conclave los espera en una taberna con la capucha puesta. Dice que copió los permisos de la excavación con su propia mano y que no puede dormir desde entonces. Sabe dónde los guardan: en una carpa con dos centinelas, junto a los picos.'],
    say: ['Joren Hell', 'El Conclave no se mueve sin papel. Le sacás el papel y se queda quieto, mirando el sello que no tiene.', 'atándose los guantes'],
    fight: 'Entran por el frente. Los centinelas gritan antes de caer, y el campamento entero se despierta.',
    skill: { label: 'Robar los permisos de noche y quemarlos', hint: 'Sigilo CD 15. Menos daño que un asalto, sin pelear.', check: { skill: 'sigilo', dc: 15 },
      ok: 'El escriba abre la carpa con una llave que no debería tener. Los permisos arden en un brasero del barrio, entre las ollas. A la mañana, la Guardia llega a preguntar con qué derecho cavan los ibis negros. Nadie sabe contestar.',
      fail: 'Un perro de arena ladra en la oscuridad. Se encienden las antorchas.' },
    win: 'Sin permisos y con la mitad de la gente herida, el Conclave tiene que pedir papeles nuevos a la Ciudadela. Eso lleva días.',
  },
  culto: {
    title: 'Cortar la procesión del Culto', giver: 'Una madre del barrio',
    blurb: 'Cada noche el Culto baja cargadores por los acueductos: gente del barrio que no volvió a su casa. Sin manos, no hay excavación.',
    intro: ['Una mujer del barrio se planta frente a la biblioteca y no se va hasta que la escuchan. Su hijo baja todas las noches con la procesión del Culto a cavar para Dahhak. Vuelve al amanecer con las uñas negras y sin acordarse de nada.'],
    say: ['Pact Risen', 'Se llevan a los que nadie va a buscar. Esta vez alguien los busca.', 'ya de pie, con el mandoble al hombro'],
    fight: 'Cortan la procesión en la boca del acueducto. Los Nasnas sueltan las sogas de los cargadores y saltan sobre ustedes.',
    skill: { label: 'Espantar a los guardias y llevarse a los cargadores', hint: 'Intimidación CD 15. Menos daño que una emboscada, sin pelear.', check: { skill: 'intimidar', dc: 15 },
      ok: 'Bastan un grito y un arma a la vista. Los guardias del Culto cantan más fuerte, después más bajo, después nada. Los cargadores se sueltan solos las sogas. Entre ellos está el hijo de la mujer, que no la reconoce hasta el tercer abrazo.',
      fail: 'Los Nasnas no se asustan: no tienen con qué. Se ríen con media boca.' },
    win: 'Los cargadores vuelven a sus casas. Sin manos, el Culto tiene que cavar con las suyas, y las suyas son pocas.',
  },
  thay: {
    title: 'Venderle humo a Thay', giver: 'Un informante doble',
    blurb: 'Kethras paga por cada dato sobre el fragmento. Un informante que trabaja para los dos lados ofrece llevarle uno falso, o llevarlos a ustedes hasta la caravana que le trae los picos.',
    intro: ['El informante cobra por adelantado y habla rápido. Thay excava con herramientas que llegan del Consulado en una caravana, y con datos que compra en el Zoco. Las dos cosas se pueden cortar. Una con espadas, la otra con mentiras.'],
    say: ['Zyr\'thar', 'A Thay se le gana como a cualquier comerciante: le vendés algo que no vale nada, bien caro.', 'contando las monedas del informante, por las dudas'],
    fight: 'Asaltan la caravana en un recodo del camino. Los guardias del Consulado sueltan las mulas y desenvainan.',
    skill: { label: 'Venderle a Kethras un mapa falso', hint: 'Engaño CD 15. Menos daño que un asalto, sin pelear. Y encima pagan.', check: { skill: 'engano', dc: 15 },
      ok: 'El mapa es precioso: tinta de Thay, sellos viejos, una cruz en el lugar equivocado. Kethras lo paga sin regatear. Su gente cava dos días en la pared que no es.',
      fail: 'El capataz de Thay mira el mapa al trasluz y sonríe. «Esta tinta es del Zoco, no del Consulado.» Silba.' },
    win: 'Sin picos ni mulas, Thay tiene que pedir otro envío al Consulado. El Consulado cobra hasta los favores.',
  },
};

function script(fragId: string, r: RivalId): Node[] {
  const f = FRAGS.find(x => x.id === fragId)!; const t = TXT[r]; const enc = rivalEncId(fragId, r); const flag = `golpe_${fragId}_${r}`;
  const fx = (n: number, extra: Effect = {}): Node => FX({ ...extra, rival: { id: r, prog: -n }, flags: [flag] }, `${RIVALS[r].short} pierde terreno en la carrera por ${f.name} (−${n}).`);
  const pelea: Node[] = [{ t: 'battle', enc }, N(t.win), fx(HIT.fight[r])];
  return [
    T(t.title, `${DISTRICT_BY_ID[f.district]?.name ?? f.district} · ${f.name}`, BG[f.district] ?? 'bajo'),
    ...t.intro.map(N), S(...t.say),
    { t: 'choice', prompt: `${RIVALS[r].name} cava por ${f.name}. Hay dos maneras de frenarlo.`, options: [
      { label: 'Atacar', hint: `Combate. Frena más: −${HIT.fight[r]} a su avance.`, e: {}, result: [t.fight], then: pelea },
      { label: t.skill.label, hint: `${t.skill.hint} −${HIT.skill[r]} a su avance.`, check: t.skill.check, e: r === 'thay' ? { gold: 15 } : {}, result: [t.skill.ok], then: [fx(HIT.skill[r])],
        fail: { e: {}, result: [t.skill.fail, t.fight], then: pelea } },
    ] },
  ];
}

/** El golpe está disponible: el fragmento es el que se disputa, el rival está cavando ahí y nadie llegó todavía. */
export function canHit(c: import('../state').Campaign, fragId: string, r: RivalId): boolean {
  if (!raceActive(c)) return false; const f = currentFrag(c); if (!f || f.id !== fragId || !fragOpen(c, f) || claimedBy(c, f) || !inRace(c, r, f)) return false;
  ensureRivals(c); const s = c.rivals[r]; return s.at === f.district && s.prog >= HIT_MIN_PROG && !has(c, `golpe_${fragId}_${r}`);
}

export const RIVAL_QUESTS: QuestDef[] = [];
for (const f of FRAGS) for (const r of RIVAL_FRAG_ENC[f.id]?.rivals ?? []) {
  const t = TXT[r];
  RIVAL_QUESTS.push({ id: `g_${f.id}_${r}`, title: t.title, kind: 'faction', district: f.district, giver: t.giver, blurb: t.blurb, when: c => canHit(c, f.id, r), days: 1, script: script(f.id, r), reward: `Frena a ${RIVALS[r].short} en la carrera (−${HIT.fight[r]} peleando, −${HIT.skill[r]} sin pelear)` });
}
