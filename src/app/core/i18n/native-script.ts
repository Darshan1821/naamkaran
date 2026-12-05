/**
 * Names in Devanagari / Gujarati script, from the English spelling families type ("Aarav", "Krishna").
 * Romanised Indian names are ambiguous (Kavya is काव्या, not कव्या), so this is a best guess that
 * parents can correct per name (`deva` / `gujr` on the name). Gujarati is derived from Devanagari:
 * the two Unicode blocks line up, 0x180 apart.
 */
export type Script = 'deva' | 'gujr';
export type NameGender = 'boy' | 'girl' | 'unisex';
/** The parents' own spelling, if they saved one. */
export interface OwnSpelling {
  deva?: string | null;
  gujr?: string | null;
}

// Longest first. Clusters that read better as one conjunct come before their parts.
const CONSONANTS: readonly [string, string][] = [
  ['ksh', 'क्ष'], ['chh', 'छ'], ['shn', 'ष्ण'],
  ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'],
  ['sh', 'श'], ['gy', 'ज्ञ'],
  ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'], ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'], ['f', 'फ़'],
  ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'],
  ['z', 'ज़'], ['q', 'क'], ['x', 'क्स'],
];
// [latin, independent letter, vowel sign]
const VOWELS: readonly [string, string, string][] = [
  ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ou', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'],
  ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो'],
];
const VIRAMA = '्';
/** Before these, n and m become the nasal mark (मयंक, अंबिका). */
const NASAL_BEFORE = new Set(['k', 'kh', 'g', 'gh', 'ch', 'chh', 'j', 'jh', 't', 'th', 'd', 'dh', 'p', 'ph', 'b', 'bh', 's', 'sh']);
/** k/h/d + "ri" is the vowel ऋ in names (कृष्ण, हृदय, दृष्टि); elsewhere "ri" is रि (प्रिया). */
const RI_AFTER = new Set(['k', 'h', 'd']);

/** Popular names whose English spelling hides a long vowel or a special letter (Kavya → काव्या). */
const KNOWN: Readonly<Record<string, string>> = {
  aditya: 'आदित्य', sai: 'साई', pranav: 'प्रणव', kabir: 'कबीर', aarush: 'आरुष', darsh: 'दर्श', arnav: 'अर्णव', shivansh: 'शिवांश', kian: 'कियान', vedant: 'वेदांत', aryan: 'आर्यन', parth: 'पार्थ', viaan: 'वियान', aayansh: 'आयांश', kartik: 'कार्तिक', siddharth: 'सिद्धार्थ', rahul: 'राहुल', raj: 'राज', karan: 'करण', ritvik: 'ऋत्विक', ekansh: 'एकांश', sahil: 'साहिल', zayan: 'ज़ायन', rayaan: 'रायान', reyansh: 'रेयांश', ishaan: 'ईशान', gyan: 'ज्ञान', hrithik: 'ऋतिक', kayaan: 'कायान', myra: 'मायरा', kiara: 'कियारा', sara: 'सारा', avni: 'अवनी', kavya: 'काव्या', prisha: 'प्रीशा', shanaya: 'शनाया', tara: 'तारा', mahi: 'माही', kyra: 'कायरा', aaradhya: 'आराध्या', ahana: 'अहाना', inaya: 'इनाया', amaira: 'अमायरा', riddhi: 'रिद्धि', siddhi: 'सिद्धि', charvi: 'चार्वी', radha: 'राधा', sita: 'सीता', janvi: 'जान्वी', mansi: 'मानसी', sakshi: 'साक्षी', chhavi: 'छवि', damini: 'दामिनी', ishani: 'ईशानी', jhanvi: 'जाह्नवी', krupa: 'कृपा', lavanya: 'लावण्या', mitali: 'मिताली', prachi: 'प्राची', vidhi: 'विधि', isha: 'ईशा', aadhya: 'आध्या', aanya: 'आन्या',
};

type Tok = { kind: 'c'; latin: string; deva: string } | { kind: 'v'; latin: string; ind: string; sign: string };

function tokenize(word: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  outer: while (i < word.length) {
    for (const [l, ind, sign] of VOWELS) {
      if (word.startsWith(l, i)) {
        out.push({ kind: 'v', latin: l, ind, sign });
        i += l.length;
        continue outer;
      }
    }
    for (const [l, d] of CONSONANTS) {
      if (word.startsWith(l, i)) {
        out.push({ kind: 'c', latin: l, deva: d });
        i += l.length;
        continue outer;
      }
    }
    i++; // anything else (digits, apostrophes) is dropped
  }
  return out;
}

function word(w: string, gender: NameGender): string {
  const known = KNOWN[w.toLowerCase()];
  if (known) return known;
  const t = tokenize(w.toLowerCase());
  let out = '';
  for (let i = 0; i < t.length; i++) {
    const cur = t[i];
    const prev = t[i - 1];
    const next = t[i + 1];
    const last = i === t.length - 1;
    if (cur.kind === 'v') {
      if (prev?.kind === 'c') {
        // Word-final a / i: long for girls (अनन्या, तन्वी), short for boys (रुद्र, रवि).
        if (last && cur.latin === 'a') out += gender === 'boy' ? '' : 'ा';
        // Sanskrit -ti endings stay short for everyone (कृति, दृष्टि, प्रीति).
        else if (last && cur.latin === 'i') out += gender === 'boy' || prev.latin === 't' || prev.latin === 'th' ? 'ि' : 'ी';
        else out += cur.sign;
      } else {
        out += cur.ind;
      }
      continue;
    }
    // k/h/d + r + i → कृ / हृ / दृ
    if (cur.latin === 'r' && next?.kind === 'v' && next.latin === 'i' && prev?.kind === 'c' && RI_AFTER.has(prev.latin) && t[i + 2]?.kind === 'c') {
      out = out.slice(0, -VIRAMA.length) + 'ृ';
      i++; // the i is part of ृ
      // ष after ृ (कृष्ण, दृष्टि)
      if (t[i + 1]?.kind === 'c' && t[i + 1].latin === 'sh') {
        out += 'ष' + (t[i + 2]?.kind === 'c' ? VIRAMA : '');
        i++;
      }
      continue;
    }
    // Nasal before a stop: n/m → ं (not at the start, and only after a vowel).
    if ((cur.latin === 'n' || cur.latin === 'm') && prev?.kind === 'v' && next?.kind === 'c' && NASAL_BEFORE.has(next.latin) && (cur.latin === 'n' || next.latin === 'p' || next.latin.startsWith('b'))) {
      out += 'ं';
      continue;
    }
    // sh after r is ष (हर्ष, वर्षा); t / th after ष are retroflex (दृष्टि, षष्ठी).
    let deva = cur.latin === 'sh' && prev?.kind === 'c' && prev.latin === 'r' ? 'ष' : cur.deva;
    if (out.endsWith('ष' + VIRAMA) && (cur.latin === 't' || cur.latin === 'th')) deva = cur.latin === 't' ? 'ट' : 'ठ';
    out += deva;
    // Consonant followed by consonant: join them (virama). Word-final consonants keep the schwa off (आरव).
    if (next?.kind === 'c') out += VIRAMA;
  }
  return out;
}

/** "Krishna" → कृष्ण (boy). Spaces and hyphens are kept. */
export function toDevanagari(latin: string, gender: NameGender = 'unisex'): string {
  return latin
    .trim()
    .split(/([\s-]+)/)
    .map((part) => (/^[\s-]+$/.test(part) ? part : word(part, gender)))
    .join('');
}

/** Devanagari → Gujarati letter by letter (the blocks are 0x180 apart; Gujarati names skip the nukta). */
export function devaToGujarati(deva: string): string {
  let out = '';
  for (const ch of deva) {
    const c = ch.codePointAt(0)!;
    if (c === 0x093c) continue;
    out += c >= 0x0900 && c <= 0x097f ? String.fromCodePoint(c + 0x180) : ch;
  }
  return out;
}

/** The name in `script`: the parents' own spelling if saved, else a transliteration. */
export function nativeSpelling(latin: string, script: Script, gender: NameGender = 'unisex', own?: OwnSpelling | null): string {
  const saved = own?.[script]?.trim();
  if (saved) return saved;
  const deva = own?.deva?.trim() || toDevanagari(latin, gender);
  return script === 'deva' ? deva : devaToGujarati(deva);
}
