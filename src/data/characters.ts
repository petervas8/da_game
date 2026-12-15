import type { CharacterDef, CharacterId } from '@/core/contracts';

/**
 * The 23 heroes (CHARACTERS.md). Cosmetic in games 1-5; Action Arena reads `arenaKitId`.
 * Accent colours come from the Resurrect 64 master palette.
 */
function hero(id: string, name: string, title: string, accent: number, bio: string): CharacterDef {
  return {
    id,
    name,
    title,
    bio,
    atlasKey: id,
    portraitKey: `portrait_${id}`,
    iconKey: `icon_${id}`,
    accent,
    arenaKitId: id,
  };
}

export const CHARACTERS: readonly CharacterDef[] = [
  hero('mcpain', 'John McPain', 'Worn-Out Super Cop', 0xe6904e,
    'Has saved the city nine times, all of them on his day off.'),
  hero('governator', 'Jungle Governator', 'Commander-in-Chief of Mud', 0xa2a947,
    'Vetoes enemies, bills and anyone who mispronounces his name.'),
  hero('bride', 'Runaway Bride', 'Not Today, Darling', 0xea4f36,
    'Left the altar, the castle and three monsters in one very long night.'),
  hero('deadfool', 'DeadFool', 'Mercenary. Jester. Idiot.', 0x905ea9,
    'Knows he is in a video game and wants a better contract.'),
  hero('tuxinator', 'Tuxinator', 'Open-Source Muscle', 0xfb6b1d,
    'Free as in freedom. Strong as in please stop hitting me.'),
  hero('wolfgang', 'Lone Wolfgang', 'One-Man Orchestra', 0xae2334,
    'Composes symphonies in four explosions and a very loud crescendo.'),
  hero('wuhoo', 'Master Wu-Hoo', 'Tiny Kung-Fu Party Animal', 0xf79617,
    'Six hundred years of training, mostly for the after-party.'),
  hero('germinator', 'The Germinator', 'Kills 99.9% of Heroes', 0xd5e04b,
    'Came from the future to wipe down every surface. Including you.'),
  hero('riley', 'Ripsaw Riley', 'Zero-G Mechanic', 0xf57d4a,
    'Fixed the reactor, the airlock and the alien, with one wrench.'),
  hero('bones', 'Montana Bones', 'Professor of Getting Out Alive', 0xab947a,
    'Gave the "it belongs in a museum" lecture so often he became an exhibit.'),
  hero('ohno', 'Agent Double-Oh-No', 'Licence to Spill', 0x547e64,
    'Shaken, stirred, and somehow all over his jacket again.'),
  hero('maxine', 'Mad Maxine', 'Queen of the Scrapyard', 0xb33831,
    'Builds a war rig out of anything. Last week it was a shopping trolley.'),
  hero('juan', 'The Chosen Juan', 'Probably the One', 0x1ebc73,
    'Sees the code of reality, but still cannot find his sunglasses.'),
  hero('yeti', 'Baba Yeti', 'The Abominable Hitman', 0x8fd3ff,
    'Once took out three men in a bar with a pencil. It was a very big pencil.'),
  hero('robochop', 'RoboChop', 'Part Man, Part Machine, All Karate', 0x4d65b4,
    'Serves the public trust, protects the innocent, breaks the boards.'),
  hero('ian', 'Ian the Barber-ian', 'Cuts Hair. Cuts Everything.', 0xcd683d,
    'Offers a free trim with every battle. You will not like the trim.'),
  hero('shhnobi', 'Shhnobi', 'The Silent Librarian', 0x484a77,
    'Overdue books are returned. Overdue enemies are not.'),
  hero('gran', 'Gran Hellsing', 'Sweet Old Monster Hunter', 0xa884f3,
    'Bakes cookies, knits scarves and staked her first vampire at nine.'),
  hero('creditor', 'The Creditor', 'Collects Across the Galaxy', 0x0eaf9b,
    'Your planet missed a payment. He is here about your planet.'),
  hero('major', 'Major Malfunction', 'Some Assembly Required', 0xfbb954,
    'Gives orders, gives speeches, and sometimes gives off sparks.'),
  // Update 3 heroes: the film-set trio. Our own parodies; no real people, no film costumes.
  hero('smirk', 'Smirk Lazarus', 'Never Drops Character', 0xf4b41b,
    'Has not broken character since the last film wrapped. Nobody has told him it wrapped.'),
  hero('bossman', 'Les Bossman', 'Head of Studio. Does Not Negotiate.', 0xc28569,
    'Fires people mid-sentence and rehires them before the end of it.'),
  hero('slayclaus', 'Slay Claus', 'Naughty List Enforcer', 0xe83b3b,
    'Tired of the sleigh, the elves and the chimneys. Not tired of the list.'),
];

export const CHARACTER_IDS: readonly CharacterId[] = CHARACTERS.map((c) => c.id);

const BY_ID = new Map<string, CharacterDef>(CHARACTERS.map((c) => [c.id, c]));

/** Unknown ids fall back to the first hero so a stale save never crashes a screen. */
export function getCharacter(id: CharacterId): CharacterDef {
  return BY_ID.get(id) ?? CHARACTERS[0];
}

export function isCharacterId(id: string): boolean {
  return BY_ID.has(id);
}

/** Number of colour variants per hero including the default palette (0 = default, 1..3 alt). */
export const CHARACTER_VARIANTS = 4;

/** Texture key of a hero atlas for a palette variant. */
export function atlasKeyFor(id: CharacterId, variant = 0): string {
  const base = getCharacter(id).atlasKey;
  return variant > 0 ? `${base}_v${variant}` : base;
}
