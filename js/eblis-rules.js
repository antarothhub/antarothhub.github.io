// Catálogo de regras gerais e da classe Mártir. Nenhuma escolha de campanha.
import { inventoryLoad, mayIncreaseLoad } from './sheet-inventory.js';

export const attributes = ['FOR', 'AGI', 'VIG', 'INT', 'SEN', 'CAR'];
export const skills = [
  ['acuidade', 'Acuidade', 'SEN'], ['adestramento', 'Adestramento', 'SEN'],
  ['artes', 'Artes e ofícios', 'CAR', 'INT'], ['atletismo', 'Atletismo', 'FOR', 'AGI'],
  ['ciencias', 'Ciências', 'INT'], ['crime', 'Crime', 'AGI', 'INT'],
  ['enganacao', 'Enganação', 'CAR'], ['engenharia', 'Engenharia e tecnologias', 'INT'],
  ['furtividade', 'Furtividade', 'AGI'], ['historia', 'História', 'INT'],
  ['intimidacao', 'Intimidação', 'CAR'], ['intuicao', 'Intuição', 'SEN'],
  ['investigacao', 'Investigação', 'INT'], ['linguagens', 'Linguagens', 'INT'],
  ['luta', 'Luta', 'FOR'], ['medicina', 'Medicina', 'INT'],
  ['misticismo', 'Misticismo', 'INT'], ['percepcao', 'Percepção', 'SEN'],
  ['persuasao', 'Persuasão', 'CAR'], ['poder', 'Poder', 'CAR'],
  ['reflexos', 'Reflexos', 'AGI'], ['religiao', 'Religião', 'INT'],
  ['sobrevivencia', 'Sobrevivência', 'SEN'], ['tenacidade', 'Tenacidade', 'VIG'],
];
export const mandatorySkills = ['poder', 'misticismo', 'persuasao'];

// Classes Torres, abas Mártir e Lista de dogmas, edição de 12/12/2026.
export const progression = [
  [2, 3, [
    ['Liturgia', "Esta habilidade te permite utilizar a dor do pacto forçado como aprimoramento, escolha 3 dogmas, da sua lista de dogmas os quais você atenda os pré-requisitos. Para utilizar a habilidade de um dogma, é necessário cumprir suas regras. O número de dogmas aumenta conforme o nível de mártir, apresentado na tabela de progressão de nível."],
    ['Resistir ao Profano I', "Você possui vantagem em testes de poder para conjurar magias."],
  ]],
  [2, 4, [
    ['Pacto da Morte', "Ao chegar a 0 pontos de vida, o seu personagem ainda consegue tomar ações. Mesmo à beira da morte, o desejo e a fome são mais fortes e te mantém de pé. Cada falha em um teste de perícia nesse estado, promove 1 rodada a menos para ser salvo, as rodadas de morte ainda são contadas, mesmo com esta habilidade. Ao retornar para 1 ponto de vida, aumente em 1 a sua corrupção atual."],
  ]],
  [2, 4, [
    ['Transmitir a Palavra', "Uma vez durante uma cena de interlúdio a cada descanso longo, caso o alvo permita esta ação, o usuário pode doutriná-lo, ensinando um de seus dogmas. Deste modo, o ser afetado poderá realizar a vontade da entidade em seu lugar, por uma única vez, até que se utilize esta habilidade novamente. Aumente em 1 ponto a sua corrupção."],
    ['Força de Vontade I', "Adicione o Bônus de CAR a rolagens de dano com magias."],
    ['Mais Runas I', "Você ganha uma bolsa de runas que te permite carregar 2 runas dentro dela a mais do que o seu inventário normal."],
  ]],
  [3, 5, [
    ['Aumento de Atributo I', "Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar."],
    ['Rituais Poderosos I', "Aumente em +2 a sua DT para resistirem às suas magias."],
  ]],
  [3, 5, [
    ['Heterodoxo I', "Você se interessa por doutrinas fora da sua liturgia, mas sem abandonar a fé original. Esta habilidade te permite utilizar uma vez a cada descanso longo, um dogma o qual ainda não possua em sua lista de dogmas, contanto que cumpra seus pré-requisitos. Ao fazer isso, aumente em 1 seus pontos de corrupção."],
    ['Resistir ao Profano II', "Você possui resistência de 1 ponto a corrupção infligida por conjurar magias."],
    ['Mais Runas II', "A sua bolsa de runas aumenta de tamanho, o que te permite carregar 4 runas dentro dela a mais do que o seu inventário normal."],
  ]],
  [3, 6, [
    ['Consumir Arcano I', "Você pode escolher uma magia, a qual possua em mãos para consumi-la, tornando-a parte de seu corpo, dessa forma, ela não ocupará espaços do seu inventário, e aumentará seu número de usos em 1, permanentemente."],
    ['Invólucro da Dor', "Ao entrar em “morrendo” durante um combate, recupere 2 usos de qualquer runa que tenha consumido. Esta habilidade só pode ser utilizada uma vez a cada descanso."],
  ]],
  [4, 6, [
    ['Força de Vontade II', "Agora, ao invés de adicionar seu bônus de CAR ao seu dano, você pode adicionar o seu Bônus de Poder ao valor destas rolagens."],
  ]],
  [4, 7, [
    ['Aumento de Atributo II', "Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar."],
    ['Consumir Arcano II', "Você pode escolher uma segunda magia, a qual possua em mãos para consumi-la, tornando-a parte de seu corpo, dessa forma, ela não ocupará espaços do seu inventário, e aumentará seu número de usos em 1, permanentemente."],
  ]],
  [4, 7, [
    ['Heterodoxo II', "Você se interessa por doutrinas fora da sua liturgia, mas sem abandonar a fé original. Esta habilidade agora te permite utilizar duas vezes a cada descanso longo, um dogma o qual ainda não possua em sua lista de dogmas, contanto que cumpra seus pré-requisitos. Ao fazer isso, aumente em 1 seus pontos de corrupção."],
    ['Rituais Poderosos II', "Aumente em +2 a sua DT para resistir a magias."],
  ]],
  [5, 8, []],
  [5, 8, [
    ['Consumir Arcano III', "Você pode escolher uma terceira magia, a qual possua em mãos para consumi-la, tornando-a parte de seu corpo, dessa forma, ela não ocupará espaços do seu inventário, e aumentará seu número de usos em 1, permanentemente."],
  ]],
  [5, 9, [
    ['Aumento de Atributo III', "Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar."],
  ]],
  [6, 9, []],
  [6, 10, []],
  [6, 12, [
    ['Contato Extraplanar', "A sua entidade está satisfeita com seu esforço, a conexão foi feita, e você receberá sua recompensa. Te permite conjurar a entidade que te consome."],
  ]],
].map(([bp, dogmas, abilities], index) => ({ level: index + 1, bp, dogmas, abilities }));

export const dogmas = Object.fromEntries([
  ['sangue', 'Sangue', 1, 'bp', true, "Dogma do sangue", [
    "Pré-requisito: Nv 1",
    "Regra: Consuma algumas gotas de sangue.",
    "Efeito: Adicione +1d8 pontos de dano sombrio aos ataques físicos ou mágicos de um aliado a 9 metros de você até o fim da cena. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de proficiência a cada descanso longo.",
    "Duração: Ação para consumir o sangue.",
  ]],
  ['dor', 'Dor', 1, 'car', true, "Dogma da dor", [
    "Pré-requisito: Nv 1",
    "Regra: Se flagele causando 1d4 de dano toda rodada que o dogma estiver ativo.",
    "Efeito: Todos os aliados em uma área circular de 18m de raio a partir do usuário ganham +1d4 na rolagem de testes de perícia. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de CAR a cada descanso longo.",
    "O valor do dado aumenta para 1d6  a partir do nível 4 e aumenta para 1d8 a partir do nível 6.",
    "Duração: Ação para ativar o dogma, ação bônus para manter.",
  ]],
  ['fome', 'Fome', 1, 'bp', false, "Dogma da fome", [
    "Pré-requisito: Nv 1",
    "Regra: Complete mais de 12 horas sem comer, em um jejum intermitente ou vomite tudo o que comeu, até sentir a dor da fome, ao fazer isso, terá desvantagens em testes que utilizam do atributo FOR, AGI e VIG até que coma novamente além de  não conseguir realizar a reação “esquiva”.",
    "Efeito: Purificado pela libertação da carne, o faminto é capaz de curar pontos de dano na área de um círculo de 9m de raio, com foco no usuário, ele poderá decidir como dividir sua cura de 6d6 entre os alvos em seu alcance. EX: 1d6 em seis pessoas, 2d6 em uma e 4d6 em outra, etc. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de proficiência a cada descanso longo. O usuário não poderá recuperar seus próprios pontos de vida dessa forma.",
    "Duração: ação completa para vomitar, ação bônus para curar.",
  ]],
  ['sermao', 'Sermão', 1, 'long', false, "Dogma do sermão", [
    "Pré-requisito: Nv 1",
    "Regra: Passe a palavra de vol-kareth",
    "Efeito: Reduza 1 ponto de corrupção de cada ouvinte de sua pregação. Esta habilidade só pode ser usada uma vez a cada descanso longo. Reduza em um ponto a sua corrupção. Ao invés de afetar a um grupo, você pode optar por reduzir a corrupção de apenas um ouvinte em 1d4.",
  ]],
  ['martir', 'Mártir', 1, 'bp', false, "Dogma do mártir", [
    "Pré-requisito: Nv 1",
    "Regra: Aceite, passivamente, sofrer dano de um ataque.",
    "Efeito: Para cada ataque sofrido, ganhe 1d6 para adicionar ao valor final de um teste de perícia seu ou de algum aliado da sua escolha. O número máximo de dados que podem ser obtidos desta forma, a cada descanso longo, é igual ao valor do seu bônus de proficiência.",
    "Duração: ação bônus para oferecer um dado.",
  ]],
  ['confissao', 'Confissão', 1, 'car', false, "Dogma da confissão", [
    "Pré-requisito: Nv 1",
    "Regra: Confesse um pecado que se arrependa, mesmo que goste de tê-lo cometido, para alguém durante um diálogo.",
    "Efeito: Ganhe vantagem em testes de carisma realizados contra o seu confessor, sem considerar testes de ataque. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de CAR a cada descanso longo.",
  ]],
  ['desejo', 'Desejo', 3, 'long', false, "Dogma do desejo", [
    "Pré-requisito: Nv 3",
    "Regra: Tenha sua intenção verdadeiramente voltada para encontrar o que deseja.",
    "Efeito: Consegue sentir a direção em que se encontra um objeto que já tenha visto, realize um teste de intuição com CAR para determinar a precisão de sua busca. Você pode utilizar esta habilidade uma vez a cada descanso longo.",
  ]],
  ['odio', 'Ódio', 3, null, true, "Dogma do ódio", [
    "Pré-requisito: Nv 3",
    "Regra: Seu ódio é incontrolável, te traz a fúria, suas decisões são impensadas e seu objetivo é matar seus inimigos. A entidade tem influência com mais facilidade.",
    "Efeito: Aumente em 1 dado do mesmo tipo o valor do dano de seus ataques físicos ou mágicos.",
    "Duração: Ação para ativar, nenhuma ação para manter, ação para realizar um teste de poder para desativar.",
  ]],
  ['flagelo', 'Flagelo', 3, 'bp', false, "Dogma do flagelo", [
    "Pré-requisito: Nv 3",
    "Regra: Inflija ferimentos em si mesmo, através de agressão intencional.",
    "Efeito: A partir do sacrifício, você transmuta a dor em vida. Cause a si mesmo [VIG]*d6 pontos de dano, o dano sofrido é convertido em pontos de vida para um aliado de sua escolha. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de proficiência.",
    "Duração: Ação",
  ]],
  ['cansaco', 'Cansaço', 5, 'long', false, "Dogma do cansaço", [
    "Pré-requisito: Nv 5",
    "Regra: Se prive de dormir, não realizando nenhum descanso enquanto seus parceiros repousam, permanecendo acordado por pelo menos 40 horas. Seu deslocamento é cortado pela metade até que descanse novamente, também possui desvantagem em testes de INT e SEN até que descanse novamente. Esta habilidade só pode ser usada uma vez a cada descanso longo.",
    "Efeito: Recupera 2 pontos de usos, que podem ser distribuídos entre suas magias.",
  ]],
  ['culpa', 'Culpa', 5, 'long', false, "Dogma da culpa", [
    "Pré-requisito: Nv 5",
    "Regra: A culpa dos seus pecados atinge sua alma e corrompe por dentro (esteja com o seu valor de corrupção igual ou maior que a metade do seu máximo),",
    "Efeito: Reduz 1 ponto de corrupção seu após rezar para a entidade. Esta habilidade pode ser utilizada uma vez a cada descanso longo.",
  ]],
  ['gula', 'Gula', 5, 'long', false, "Dogma da gula", [
    "Pré-requisito: Nv 5",
    "Regra: Consuma comida, drogas ou álcool em excesso, causando mal-estar. Caso tenha abusado da comida, ganhe desvantagem em testes de FOR, AGI e VIG, caso tenha abusado de álcool ou drogas, ganhe desvantagem em testes de INT, SEN e AGI, por 1 hora.",
    "Efeito: Recupere 6d6 pontos de vida ou 1 ponto de uso de uma magia. Esta habilidade só pode ser usada 1 vez a cada descanso longo.",
  ]],
  ['ansiedade', 'Ansiedade', 7, 'bp', true, "Dogma da ansiedade", [
    "Pré-requisito: Nv 7",
    "Regra: A pressa e a ansiedade te corroem por dentro, você necessita uma resolução rápida.",
    "Efeito: Ao ativar essa habilidade, você poderá realizar uma segunda ação por turno. Cada turno que esta habilidade estiver ativa, o usuário aumenta em 1 ponto a sua corrupção. Esta habilidade pode ser usada um número de vezes igual ao seu bônus de proficiência a cada descanso longo.",
    "Duração: Ação para ativar, não gasta ação para manter e nem para cancelar.",
  ]],
  ['sacrificio', 'Sacrifício', 7, 'long', false, "Dogma do sacrifício", [
    "Pré-requisito: Nv 7",
    "Regra: Realize um sacrifício de carne de um ser para a entidade.",
    "Efeito: Compartilhe os pontos de vida do sacrifício entre você e seus aliados como cura ou pontos extras de vida. Esta habilidade pode ser utilizada uma vez a cada descanso longo. O máximo de pontos de vida absorvíveis desta forma é igual a 10*CAR.",
    "Duração: Reação.",
  ]],
  ['punicao', 'Punição Divina', 7, 'long', false, "Dogma da punição divina", [
    "Pré-requisito: Nv 7",
    "Regra: Reze para a entidade, implorando por seu flagelo purificador, sofrendo 6d8 pontos de dano psíquico. Esta habilidade pode ser usada uma vez a cada descanso longo.",
    "Efeito: Reduz 1d4 de pontos de corrupção de um alvo, ou de si mesmo.",
  ]],
].map(([id, name, level, limit, persistent, title, officialText]) =>
  [id, { name, level, limit, persistent, title, officialText }]));

export function dogmaEffectAt(id, level) {
  if (id === 'dor') return 'Aliados a até 18 m recebem +1d' + (level >= 6 ? 8 : level >= 4 ? 6 : 4) + ' em testes de perícia.';
  return dogmas[id].officialText.find(line => line.startsWith('Efeito:'));
}

export const categories = {
  weapon: 'Armas', rune: 'Runas', magic: 'Magias', item: 'Inventário',
  ability: 'Habilidades adquiridas', affinity: 'Afinidades divinas',
  obelisk: 'Obelisco metálico', monolith: 'Monólito de pedra',
  tower: 'Torre de vidro', pillar: 'Pilar branco',
};
export const metricLabels = {
  lifeMax: 'PV máximos', corruptionMax: 'Corrupção máxima', defense: 'Defesa',
  dodge: 'Esquiva', block: 'Bloqueio', bp: 'BP', speed: 'Deslocamento',
  inventory: 'Espaços de inventário', additionalSkills: 'Perícias adicionais', resistance: 'Bônus à DT das magias',
};

export const sheetVersion = 1;

export function newSheet() {
  return {
    eblisVersion: sheetVersion,
    identification: { name: 'Eblis' },
    resources: { level: 1, life: null, corruption: 0 },
    attributes: Object.fromEntries(attributes.map(key => [key, 0])),
    vigorByLevel: {},
    skills: {},
    overrides: {},
    dogmas: {},
    death: { rounds: null, painShellUsed: false, occurrence: 0 },
    rites: { heterodox: 0, transmit: false },
    entries: [],
    conditions: '',
    notes: '',
    dodgeRule: 'class',
  };
}

export function progressionAt(level) {
  return progression[level - 1] ?? progression[0];
}

function standardLife(sheet, level) {
  if (level === 1) return 24 + sheet.attributes.VIG;
  const history = Array.from({ length: level }, (_, index) => sheet.vigorByLevel[index + 1]);
  if (history.some(value => !Number.isInteger(value))) return null;
  return history.reduce((life, vigor, index) => life + vigor + (index ? 5 : 0), 24);
}

export function derived(sheet) {
  const { level } = sheet.resources;
  const { AGI, CAR, FOR, INT } = sheet.attributes;
  const row = progressionAt(level);
  const bp = sheet.overrides.bp ?? row.bp;
  const skillsById = Object.fromEntries(skills.map(([id, name, ...choices]) => {
    const state = sheet.skills[id] ?? {};
    const attribute = attributes.includes(state.attribute) ? state.attribute : choices[0];
    const trained = mandatorySkills.includes(id) || Boolean(state.trained);
    const base = sheet.attributes[attribute] + (trained ? bp : 0) + (state.modifier ?? 0);
    return [id, { name, attribute, trained, base, total: state.override ?? base }];
  }));
  const defense = 10 + AGI;
  const standard = {
    lifeMax: standardLife(sheet, level),
    corruptionMax: 12 + CAR,
    defense,
    dodge: 10 + skillsById.reflexos.total,
    block: skillsById.tenacidade.total,
    bp: row.bp,
    speed: 9,
    inventory: 6 + FOR,
    additionalSkills: 6 + INT,
    resistance: 0,
  };
  const value = key => sheet.overrides[key] ?? standard[key];
  const hunger = Boolean(sheet.dogmas.fome?.active);
  const canDodge = skillsById.reflexos.trained && !hunger;
  const generalDodge = canDodge ? value('defense') + bp : null;
  const corruptionMax = value('corruptionMax');
  return {
    standard, skills: skillsById, bp, corruptionMax, lifeMax: value('lifeMax'),
    defense: value('defense'), speed: value('speed'),
    classDodge: canDodge ? value('dodge') : null, generalDodge, canDodge, hunger,
    dodge: canDodge ? (sheet.overrides.dodge ?? (sheet.dodgeRule === 'general' ? generalDodge : standard.dodge)) : null,
    block: skillsById.tenacidade.trained ? value('block') : null,
    additionalSkills: value('additionalSkills'), inventory: value('inventory'),
    bag: level >= 5 ? 4 : level >= 3 ? 2 : 0,
    consumed: level >= 11 ? 3 : level >= 8 ? 2 : level >= 6 ? 1 : 0,
    corruptionPeak: corruptionMax > 0 && sheet.resources.corruption >= corruptionMax,
    dying: sheet.resources.life === 0,
  };
}

export function maximumUses(sheet, id) {
  switch (dogmas[id]?.limit) {
    case 'bp': return Math.max(0, sheet.overrides.bp ?? progressionAt(sheet.resources.level).bp);
    case 'car': return Math.max(0, sheet.attributes.CAR);
    case 'long': return 1;
    default: return null;
  }
}

export function remaining(sheet, id) {
  const maximum = maximumUses(sheet, id);
  const spent = sheet.dogmas[id]?.spent;
  return maximum === null || spent == null ? null : Math.max(0, maximum - spent);
}

export function setDogmaKnown(sheet, id, known) {
  const rule = dogmas[id];
  const { level } = sheet.resources;
  if (!Object.hasOwn(dogmas, id) || (known && (level < rule.level ||
      (!sheet.dogmas[id]?.known && Object.keys(dogmas).filter(key => sheet.dogmas[key]?.known).length >= progressionAt(level).dogmas)))) return false;
  const entry = sheet.dogmas[id] ??= {};
  entry.known = known;
  if (!known) entry.active = false;
  return true;
}

function meetsCorruptionRequirement(sheet, id) {
  return id !== 'culpa' || sheet.resources.corruption >= derived(sheet).corruptionMax / 2;
}

export function canUseDogma(sheet, id) {
  const rule = dogmas[id];
  const entry = sheet.dogmas[id];
  const uses = remaining(sheet, id);
  if (!Object.hasOwn(dogmas, id) || !entry?.known || sheet.resources.level < rule.level ||
      (rule.limit && (uses == null || uses === 0)) || (rule.persistent && entry.active) ||
      (id === 'fome' && !entry.active)) return false;
  return meetsCorruptionRequirement(sheet, id);
}

export function recordDogmaUse(sheet, id) {
  if (!canUseDogma(sheet, id)) return false;
  const rule = dogmas[id];
  const entry = sheet.dogmas[id];
  if (rule.limit) entry.spent += 1;
  if (rule.persistent) entry.active = true;
  if (id === 'culpa' || id === 'sermao') {
    sheet.resources.corruption = Math.max(0, sheet.resources.corruption - 1);
  }
  return true;
}

export function recordRest(sheet) {
  sheet.death.painShellUsed = false;
  sheet.death.painShellWindow = false;
}

export function recordLongRest(sheet) {
  for (const [id, entry] of Object.entries(sheet.dogmas)) {
    if (id !== 'flagelo' && entry?.known && maximumUses(sheet, id) !== null) entry.spent = 0;
  }
  sheet.rites.heterodox = 0;
  sheet.rites.transmit = false;
  recordRest(sheet);
}

export function recordHeterodoxUse(sheet, id) {
  if (!Object.hasOwn(dogmas, id)) return false;
  const { level } = sheet.resources;
  const limit = level >= 9 ? 2 : 1;
  const used = sheet.rites.heterodox ?? 0;
  if (level < 5 || level < dogmas[id].level || sheet.dogmas[id]?.known ||
      used >= limit || !meetsCorruptionRequirement(sheet, id)) return false;
  sheet.rites.heterodox = used + 1;
  sheet.rites.lastHeterodox = id;
  sheet.resources.corruption += 1;
  return true;
}

export function castOutcome(sheet, cost, total, customDC = null) {
  const { level } = sheet.resources;
  const power = derived(sheet).skills.poder.total;
  const checkDC = customDC ?? [null, 16, 18, 20][cost] ?? null;
  const failed = total == null || checkDC == null ? null : total < checkDC;
  return {
    power, checkDC, failed, advantage: level >= 1,
    resistanceDC: 8 + power + (level >= 4 ? 2 : 0) + (sheet.overrides.resistance ?? 0),
    corruption: failed ? Math.max(0, cost - (level >= 5 ? 1 : 0)) : 0,
    damageBonus: level >= 7 ? power : level >= 3 ? sheet.attributes.CAR : 0,
  };
}

export function updateLife(sheet, value) {
  const prior = sheet.resources.life;
  if (value === 0 && prior !== 0) {
    sheet.death.rounds = null;
    sheet.death.occurrence = (sheet.death.occurrence ?? 0) + 1;
    sheet.death.painShellWindow = sheet.resources.level >= 6;
  }
  if (value !== 0) sheet.death.painShellWindow = false;
  if (prior === 0 && value === 1 && sheet.resources.level >= 2) sheet.resources.corruption += 1;
  sheet.resources.life = value;
}

export function advanceDeath(sheet) {
  if (sheet.resources.life !== 0 || sheet.resources.level < 2 ||
      !Number.isInteger(sheet.death.rounds) || sheet.death.rounds <= 0) return false;
  sheet.death.rounds -= 1;
  return true;
}

export const isMagicalItem = item => item.category === 'rune' || item.category === 'magic';
export const isEquipment = item => isMagicalItem(item) || item.category === 'weapon' || item.category === 'item';

function units(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 1;
}

function occupancy(capacity, used, requested = used) {
  return { capacity, used, free: Math.max(0, capacity - used), excess: Math.max(0, requested - capacity) };
}

export function inventoryState(sheet, current = derived(sheet)) {
  let carried = 0;
  let bagged = 0;
  let requestedBag = 0;
  let consumed = 0;
  let requestedArcana = 0;

  // As marcações armazenadas são intenções. Uma redução de nível ou uma
  // importação pode invalidá-las, mas só a alocação efetiva é recalculada.
  const items = sheet.entries.map(entry => {
    if (!isEquipment(entry)) return null;

    const quantity = units(entry.quantity);
    const spaces = units(entry.spaces);
    const wantsArcana = isMagicalItem(entry) && Boolean(entry.consumed) && quantity > 0;
    if (wantsArcana) requestedArcana += 1;
    const arcana = wantsArcana && consumed < current.consumed ? 1 : 0;
    consumed += arcana;

    const wantsBag = entry.category === 'rune' && entry.inBag ? quantity - arcana : 0;
    requestedBag += wantsBag;
    const bag = Math.min(wantsBag, current.bag - bagged);
    bagged += bag;
    const mainUnits = quantity - bag - arcana;
    const mainSpaces = mainUnits * spaces;
    carried += mainSpaces;

    return { quantity, spaces, bag, mainUnits, mainSpaces, arcana,
      maxUses: Number.isSafeInteger(entry.maxUses) ? entry.maxUses + arcana : null };
  });

  return { items, main: inventoryLoad(Math.max(0, current.inventory), carried, current.speed),
    bag: occupancy(current.bag, bagged, requestedBag),
    arcana: occupancy(current.consumed, consumed, requestedArcana) };
}

export function inventoryExpansion(before, after) {
  const special = ['bag', 'arcana'].find(group => after[group].excess > before[group].excess);
  if (special) return special;
  return mayIncreaseLoad(before.main.used, after.main) ? null : 'main';
}
