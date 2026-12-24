// La carrera por los fragmentos, en la historia: si una facción rival llegó primero (`rival_<frag>_<facción>`, lo
// pone src/world/rivals.ts), el capítulo arranca con su gente acampada en el lugar. No se llevaron el fragmento
// —sigue adentro, con su dios—, pero sí lo que pudieron arrancar alrededor: eso es lo que la compañía recupera
// si los echa. Hay otra salida por facción (una prueba) para no pelear, y nunca se recupera nada sin pelear.
import type { Node, Opt } from './types';
import type { Effect } from '../state';
import { RIVAL_FRAG_ENC, SQUAD, rivalEncId } from '../data/rivalEnc';

type R = 'conclave' | 'culto' | 'thay';
const N = (text: string): Node => ({ t: 'narr', text });
const S = (who: string, text: string, tone?: string): Node => ({ t: 'say', who, text, tone });
const FX = (e: Effect, note?: string): Node => ({ t: 'fx', e, note });

/** Capítulo donde se disputa cada fragmento. */
export const RIVAL_QUEST: Record<string, string> = { dahhak: 'm_cap7', marid: 'm_cap9', mazhar: 'm_cap10', gusano: 'm_cap11', razul: 'm_cap12' };

/** Cómo se ve el lugar cuando ya llegó alguien. Va justo después del título del capítulo. */
const LUGAR: Record<string, string> = {
  dahhak: 'Antes de bajar con las Si\'lats, pasan por el templo viejo que da a la Iglesia del Simurg. Hay fogatas en la escalinata, carpas entre las columnas y gente que no reza. Alguien les ganó de mano.',
  marid: 'La noche anterior a la fiesta, Zyr\'thar se asomó al Jardín por la puerta de servicio y volvió con malas noticias: el estanque ya tiene visitas. Lonas tendidas entre los cipreses, sogas que bajan al agua y un ir y venir de gente que no vino a bailar.',
  mazhar: 'El camino a la cripta de las Trece Caras cruza el cementerio del Bajo. Esta vez las tumbas están abiertas, y no por los muertos: hay picos clavados entre las losas, lámparas de aceite y una guardia armada.',
  gusano: 'Desde la última duna antes de la Mina de Alabastro se ve el campamento: alguien llegó antes y levantó una empalizada frente a la boca. Sacan canastos de piedra gris del túnel, y los canastos vuelven vacíos.',
  razul: 'La subida a la Ciudadela empieza en la Plaza de los Nobles. Hoy la plaza no es del Vizir: hay barricadas nuevas, colores que no son los suyos y gente armada esperando a que la Ciudadela se abra sola.',
};
/** Quién está y qué sacó. */
const QUIEN: Record<R, (frag: string) => string> = {
  conclave: () => 'Son los ibis negros del Conclave. Sellaron la entrada con lacre y cuelgan el decreto en cada puerta: el lugar es «propiedad del Vizir hasta nuevo aviso». Raspan el polvo del meteorito de las paredes y lo guardan en frascos numerados.',
  culto: f => `Es el Culto de Dahhak. Pintaron las paredes con sangre${f === 'razul' ? ' frente a la casa del hombre que más odian' : ''} y le cantan al fragmento como si fuera un cuello nuevo. Los seguidores de la compañía lo sienten desde lejos: el cristal les arde.`,
  thay: () => 'Es gente de Thay: mercenarios del Zoco y dos guardias del Consulado con tatuajes rojos. Pagaron a medio barrio para llegar primero y ahora venden a quien pase la información que les compraron a ustedes.',
};
const DICEN: Record<R, Node[]> = {
  conclave: [
    S('Joren Hell', 'Ibis negros. Marcan el lugar y esperan órdenes. Si el decreto dice «hasta nuevo aviso», el aviso somos nosotros.', 'mirando el sello de lacre sin tocarlo'),
    S('Panchi', 'Frascos numerados. Raspan a un dios con cucharita y le ponen etiqueta. Esto es lo más Conclave que vi en mi vida.', 'en voz baja, con asco y algo de admiración'),
  ],
  culto: [
    S('Pact Risen', 'Están rezándole a un pedazo de cielo roto como si fuera su amo. No sé si me dan más rabia o más pena.', 'apretando la empuñadura'),
    S('Romain', 'No están locos: están desesperados. Es peor. Un loco se cansa.', 'con la balanza quieta en la mano'),
  ],
  thay: [
    S('Zyr\'thar', 'Thay no pelea por los dioses. Los compra, los pesa y los revende. Si están acá, alguien les vendió el mapa.', 'buscando caras conocidas entre los mercenarios'),
    S('Rabb Locke', 'Mi espada conoce ese olor. Magia comprada al por mayor. Nunca sale barata, y nunca la paga el que la usa.', 'con la mano en la empuñadura, que zumba'),
  ],
};
/** Lo que se recupera si los echan: lo que la facción les cobró al llegar primero, y una victoria menos en la carrera. */
const RECUPERA: Record<R, { e: Effect; note: string }> = {
  conclave: { e: { alert: -2, rival: { id: 'conclave', power: -1 } }, note: 'Rompen los sellos y queman el decreto. Sin el lugar, la Guardia afloja el cerco: −2 Alerta, y el Conclave pierde la ventaja que había ganado en la carrera.' },
  culto: { e: { pf: 4, rival: { id: 'culto', power: -1 } }, note: 'El canto se corta y el cristal deja de arder. Los seguidores respiran: +4 PF, y el Culto pierde la ventaja que había ganado en la carrera.' },
  thay: { e: { rumors: 2, gold: 20, rival: { id: 'thay', power: -1 } }, note: 'En el cofre de plomo están las cartas de sus informantes y la paga del soborno: +2 rumores y +20 PO, y Thay pierde la ventaja que había ganado en la carrera.' },
};
/** Salida sin pelea: se van, pero se llevan lo que sacaron. */
const SALIDA: Record<R, Opt> = {
  conclave: { label: 'Hacerse pasar por enviados del Vizir', hint: 'Engaño CD 16. Se van sin pelear, pero el Conclave se queda con lo que sacó.', check: { skill: 'engano', dc: 16 },
    result: ['Doblan un papel cualquiera con la autoridad de quien firmó muchos. El Inquisidor lo lee dos veces, no entiende nada y entiende lo suficiente: nadie discute una orden que no entiende. Levantan las carpas antes del mediodía.'] },
  culto: { label: 'Decirles la verdad sobre Dahhak', hint: 'Religión CD 16. Si los convencen, algunos se quedan con ustedes.', check: { skill: 'religion', dc: 16 }, e: { recruits: 2 },
    result: ['Les cuentan cómo es Dahhak de cerca: los cuellos, el hambre, lo poco que le importan. El canto se apaga de a uno. La mayoría se va sin mirar atrás. Dos se quedan, y piden un lugar en el santuario.'] },
  thay: { label: 'Comprarles el lugar', hint: 'Persuasión CD 15 y 30 PO. Thay se va con la plata; ustedes, con el paso libre.', check: { skill: 'persuasion', dc: 15 }, e: { gold: -30 },
    result: ['El capataz de Thay cuenta las monedas dos veces y sonríe con todos los dientes. «Es un placer hacer negocios con gente que entiende el valor de las cosas.» Se van silbando.'] },
};
const PELEA_TXT: Record<R, string> = {
  conclave: 'El Inquisidor cierra el decreto. «Resistencia a la autoridad», dice, y no lo dice con enojo: lo anota.',
  culto: 'El canto se vuelve grito. Los Nasnas saltan sobre una sola pierna, todos al mismo tiempo.',
  thay: '«Lástima», dice el capataz, y chasquea los dedos. «Cobro lo mismo por los vivos que por los muertos.»',
};

function escena(frag: string, r: R): Node[] {
  const enc = rivalEncId(frag, r); const map = RIVAL_FRAG_ENC[frag].map;
  const pelea = (): Node[] => [{ t: 'battle', enc }, FX({ ...RECUPERA[r].e, flags: [`rival_${frag}_echado`] }, RECUPERA[r].note)];
  return [
    { t: 'stage', map, foes: SQUAD[r] },
    N(LUGAR[frag]), N(QUIEN[r](frag)), ...DICEN[r],
    { t: 'choice', prompt: 'El fragmento sigue adentro: ellos no pudieron sacarlo. Pero el lugar es suyo.', options: [
      { label: 'Echarlos y recuperar lo que se llevaron', hint: 'Combate. Si ganan, recuperan lo que les costó que llegaran primero.', e: {}, result: [PELEA_TXT[r]], then: pelea() },
      { ...SALIDA[r], fail: { e: {}, result: ['No funciona. Ahora los están mirando todos.', PELEA_TXT[r]], then: pelea() } },
      { label: 'Rodearlos sin que los vean', hint: 'Sigilo CD 15. No se recupera nada.', check: { skill: 'sigilo', dc: 15 }, e: {},
        result: ['Esperan a que cambie la guardia y entran por donde nadie mira. Atrás quedan las carpas, el ruido y todo lo que les sacaron.'],
        fail: { e: {}, result: ['Una piedra rueda donde no debía.', PELEA_TXT[r]], then: pelea() } },
    ] },
  ];
}

/** Bloque que va al principio de cada capítulo en disputa. */
export function rivalOpening(frag: string): Node[] {
  const d = RIVAL_FRAG_ENC[frag]; if (!d) return [];
  return d.rivals.map(r => ({ t: 'if', flag: `rival_${frag}_${r}`, then: escena(frag, r) }) as Node);
}
