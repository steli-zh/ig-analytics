// Everything about text: the encoding fix, words and emoji.

/* ---------- encoding fix (from IG Export Studio) ---------- */
// Instagram saves each UTF-8 byte as its own character, so "да" arrives as "Ð´Ð°". Undo it.
const UTF8 = new TextDecoder('utf-8', { fatal: true });

export function fixText(s) {
  if (typeof s !== 'string' || !/[\u0080-\u00ff]/.test(s)) return s;
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code > 255) return s; // already normal text
    bytes[i] = code;
  }
  try { return UTF8.decode(bytes); } catch { return s; }
}

/* ---------- words ---------- */
const URL_RX = /https?:\/\/\S+/gi;
const WORD_RX = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;

// All words in lower case, without links.
export function wordsIn(text) {
  const clean = text.normalize('NFC').replace(URL_RX, ' ').toLowerCase().replaceAll('’', "'");
  return (clean.match(WORD_RX) || []).map(w => w.replace(/'+$/, ''));
}

/* ---------- common words, too boring to ask about ---------- */
const ENGLISH = `
  a about after again all already also always am an and any are aren't around as at away back be because been before
  being but by can can't cause come could couldn't cuz did didn't do does doesn't doing don't done dont down even ever
  every for from get gets getting go goes going gonna good got gotta had has have haven't having he he'd he'll he's
  hello her here here's hers hey hi him his how how's i i'd i'll i'm i've idk if im in into is isn't it it'll it's its
  just kinda know let let's like lol made make many maybe me mean mine more most much must my need never no nope not
  nothing now of off oh ok okay omg on one only or other our out over own please pls quite really right said same say
  see she she'd she'll she's should shouldn't since so some something still such sure take than thanks thank that
  that's thats the their them then there there's these they they'll they're thing things think this those though too
  tho to u until up ur us very wanna want was wasn't way we we'll we're we've well went were weren't what what's when
  where where's which while who who's whole why will with won't would wouldn't ya yea yeah yep yes yet you you'd
  you'll you're you've your yours`;

const BULGARIAN = `
  а аз ако ала ами аха без беше би бил била били било бих бъде бъда в вас ваш ваша ваше ваши ве вече ви вие вижте все
  всеки всички всичко всъщност във върху във г ги главно го горе д да дали два две де добре добър добра докато докога
  дори досега доста друг друга други другия дълго до е ей един една едни едно екстра ето ей за зад заедно заради засега
  затова зато защо защото и из или им има имам имаш имаме имат имаше иначе искам искаш иска исках й ѝ каза казах казва
  казвам как каква какво както какъв като кога когато кое коего което кои които кой който колко коя която към къде ли
  ма май малко ме мен мене между ми мисля мислиш мн много мога може можеш можем могат мое моето мои моите мой моя му
  място на над нали намерих нас наш наша наше наши не него нещо нея ни ние никога никой никъде нито нищо но нова
  няма нямам нямаш няколко някак някога някой някъде о обаче обратно ок окей около от още оф ох па пак по повече под
  пред преди при просто пък път разбира с са само се сега си сигурно сме смисъл със след сте страна също съм също т та
  така такава такива такова такъв там тази те теб тебе тези ти тия то това тогава този той толкова точно трябва тук тук
  тука тъй тя тях у уж ха хайде хора хубаво че често чак чрез ще щото щях щеше я явно як яко`;

// Bulgarian is also typed with Latin letters, in several styles ("що" = "shto", "6to", "sto").
// Make all styles from the Cyrillic list, so there is only one list to keep up to date.
const LATIN = {
  а: ['a'], б: ['b'], в: ['v', 'w'], г: ['g'], д: ['d'], е: ['e'], ж: ['j', 'zh'], з: ['z'], и: ['i'], й: ['i', 'j', 'y'],
  к: ['k'], л: ['l'], м: ['m'], н: ['n'], о: ['o'], п: ['p'], р: ['r'], с: ['s'], т: ['t'], у: ['u', 'y'], ф: ['f'],
  х: ['h', 'x'], ц: ['c', 'ts'], ч: ['ch', '4'], ш: ['sh', '6'], щ: ['sht', '6t', 'st'], ъ: ['a', 'u', 'y'],
  ь: ['', 'i', 'y'], ю: ['yu', 'iu', 'ju', 'u'], я: ['ya', 'ia', 'ja', 'q'], ѝ: ['i'],
};
function latinSpellings(word) {
  let out = [''];
  for (const letter of word) out = out.flatMap(start => (LATIN[letter] || [letter]).map(l => start + l));
  return out;
}

const split = list => list.trim().split(/\s+/);
const COMMON = new Set([...split(ENGLISH), ...split(BULGARIAN), ...split(BULGARIAN).flatMap(latinSpellings)]);
const LAUGHTER = /^(?:[ах]{3,}|[ahx]{3,}|(?:хи){2,}х?|(?:hi){2,}h?|(?:хе){2,}х?|(?:he){2,}h?|(?:lo)+l+|(?:ло)+л+)$/;

export function isCommonWord(word) {
  return word.length < 3 || /^\d+$/.test(word) || COMMON.has(word) || LAUGHTER.test(word);
}

/* ---------- emoji ---------- */
// One emoji can be several characters: flags, skin tones, families joined with U+200D.
const PICTURE = '(?![©®™])\\p{Extended_Pictographic}[\\uFE0E\\uFE0F\\u{1F3FB}-\\u{1F3FF}]*[\\u{E0020}-\\u{E007F}]*';
const EMOJI_RX = new RegExp(`\\p{RI}\\p{RI}|[0-9#*]\\uFE0F?\\u20E3|${PICTURE}(?:\\u200D${PICTURE})*`, 'gu');

// ❤ and ❤️ differ only by an invisible character (U+FE0F). Remove it, so they count as one.
export function emojiIn(text) {
  return (text.match(EMOJI_RX) || []).map(e => e.replace(/[\uFE0E\uFE0F]/g, ''));
}

// Put the invisible character back for showing, or some phones draw ❤ as a small black heart.
export function showEmoji(emoji) {
  if (/^\p{Extended_Pictographic}$/u.test(emoji) && !/\p{Emoji_Presentation}/u.test(emoji)) return `${emoji}\uFE0F`;
  return emoji.replace('\u20E3', '\uFE0F\u20E3');
}
