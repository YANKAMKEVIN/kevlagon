export interface Letter {
  readonly title: string;
  readonly body: string;
  /** Indice de la prochaine étape, affiché dans le journal. */
  readonly hint: string;
  /** La bouteille n'apparaît que la nuit, sous une lanterne. */
  readonly night: boolean;
}

export const KEEPER = 'Élio';

export const INTRO = [
  'Le phare de l’île Brume s’est éteint il y a sept nuits.',
  `Son gardien, ${KEEPER}, n’a laissé derrière lui qu’une barque vide… et des bouteilles à la mer.`,
  'Toi, tu viens d’hériter du vieux ponton du port de Lagon-Clair.',
  'Pêche, explore, et suis la piste des bouteilles.',
];

export const LETTERS: readonly Letter[] = [
  {
    title: 'Première bouteille',
    body: `Si tu lis ceci, c’est que le lagon t’a choisi. Je m’appelle ${KEEPER}, je garde le phare de Brume depuis vingt ans. Il se passe quelque chose sous l’eau. Chaque nuit, une lueur nage vers mon phare et repart.`,
    hint: 'Une autre bouteille dérive au-dessus du récif.',
    night: false,
  },
  {
    title: 'Deuxième bouteille',
    body: 'La lueur a une forme. De grandes ailes pâles, comme une raie faite de clair de lune. Les poissons du récif s’écartent sur son passage, sans peur. Ils lui font de la place.',
    hint: 'La suivante ne brille que la nuit. Il te faudra une vraie lanterne.',
    night: false,
  },
  {
    title: 'Troisième bouteille',
    body: 'J’ai compris : elle se nourrit de lumière. Mon phare la nourrit depuis toujours. Les anciens l’appelaient la Veilleuse. Mais la lentille s’est fêlée, et la lumière faiblit.',
    hint: 'Une bouteille flotte au grand large. Ta barque ne tiendra pas les vagues.',
    night: true,
  },
  {
    title: 'Quatrième bouteille',
    body: 'Sans lumière, la Veilleuse a faim. Elle descend chercher la lueur des créatures des abysses, de plus en plus profond. Je vais la suivre. Je dois lui rendre sa lumière.',
    hint: 'La cinquième s’est échouée près du phare éteint, à l’ouest.',
    night: false,
  },
  {
    title: 'Cinquième bouteille',
    body: 'J’ai réparé la lentille avec un éclat de nacre. Il ne manque que la Veilleuse elle-même : c’est elle qui rallume le phare, pas l’inverse. Je l’ai perdue de vue vers la fosse.',
    hint: 'La dernière dort dans les abysses, la nuit. Il faut une coque de haute mer.',
    night: false,
  },
  {
    title: 'Sixième bouteille',
    body: 'Je suis à l’abri sur un rocher de la fosse, au nord-est. Je vais bien. Mais seule une lumière de cristal attirera la Veilleuse jusqu’à toi. Pêche-la, ramène-la vers la surface, puis laisse-la filer. Elle saura où aller.',
    hint: 'La nuit, à la fosse du nord-est : lanterne de cristal et canne de nacre.',
    night: true,
  },
];

export const ENDING = [
  'La Veilleuse jaillit de l’eau, immense et lumineuse.',
  'Tu ouvres les mains. Elle file droit vers l’île Brume…',
  'Et le phare se rallume, plus fort que jamais.',
  `Au matin, une petite voile accoste au port : ${KEEPER} est rentré.`,
  '« Le lagon avait besoin d’un nouveau veilleur. Merci. »',
];

export function journalHint(found: readonly boolean[], legendReady: boolean, ended: boolean): string {
  if (ended) return 'Le phare brille à nouveau. Le bestiaire attend encore ses records.';
  const nextIndex = found.findIndex((f) => !f);
  if (nextIndex === -1) return legendReady ? 'Elle est là. Lance ta ligne.' : (LETTERS[5]?.hint ?? '');
  if (nextIndex === 0) return 'Une bouteille flotte dans le lagon, pas loin du port.';
  return LETTERS[nextIndex - 1]?.hint ?? '';
}
