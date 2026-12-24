// Combates de la carrera por los fragmentos: si una facción llegó primero, el capítulo arranca con su gente
// acampada en el lugar. Uno por fragmento y facción que compite por él (el Culto no saquea a su dios ni el
// Conclave al suyo). El mapa es el de la entrada al lugar, no el del jefe: no se pelea dos veces en la misma sala.
import type { Encounter } from './maps';

type R = 'conclave' | 'culto' | 'thay';
/** Fragmento → [nivel de diseño, mapa de la entrada, facciones que compiten]. */
export const RIVAL_FRAG_ENC: Record<string, { lvl: number; map: string; rivals: R[] }> = {
  dahhak: { lvl: 7, map: 'templo', rivals: ['conclave', 'thay'] },
  marid: { lvl: 9, map: 'jardin', rivals: ['conclave', 'culto', 'thay'] },
  mazhar: { lvl: 10, map: 'cementerio', rivals: ['conclave', 'culto', 'thay'] },
  gusano: { lvl: 11, map: 'dunas', rivals: ['conclave', 'culto', 'thay'] },
  razul: { lvl: 13, map: 'plaza', rivals: ['culto', 'thay'] },
};
export const SQUAD: Record<R, string[]> = {
  conclave: ['inquisidor', 'qilaat', 'guardia_arena', 'guardia_arena', 'perro_arena'],
  culto: ['mercenario_zoco', 'nasnas', 'mercenario_zoco', 'ifrit_menor', 'nasnas', 'serpiente_cristal'],
  thay: ['guardia_consulado', 'drow_espia', 'mercenario_zoco', 'guardia_consulado', 'mercenario_zoco'],
};
const INTRO: Record<R, string> = {
  conclave: 'Los ibis negros del Conclave cerraron el paso con sellos de lacre y escudos de obsidiana. Un Inquisidor lee en voz alta un decreto que los declara intrusos en su propia ciudad.',
  culto: 'Los Nasnas del Culto custodian el lugar con medio cuerpo cada uno y una sola idea. Cantan bajo, todos a la vez, y el canto se corta cuando los ven.',
  thay: 'Mercenarios a sueldo de Thay y dos guardias del Consulado, con tatuajes rojos en la cara. Uno lleva un cofre de plomo vacío: vinieron a llevarse algo y todavía no pudieron.',
};
export const rivalEncId = (frag: string, r: R) => `rv_${frag}_${r}`;
export const RIVAL_ENCOUNTERS: Record<string, Encounter> = {};
export const RIVAL_DESIGN_LVL: Record<string, number> = {};
for (const [frag, d] of Object.entries(RIVAL_FRAG_ENC)) for (const r of d.rivals) {
  const id = rivalEncId(frag, r);
  RIVAL_ENCOUNTERS[id] = { scale: { hp: 1, atk: 0 }, map: d.map, intro: INTRO[r], foes: SQUAD[r].map((m, slot) => ({ id: m, slot })) };
  RIVAL_DESIGN_LVL[id] = d.lvl;
}
