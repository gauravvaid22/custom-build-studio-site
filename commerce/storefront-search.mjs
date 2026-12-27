const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function buildTokenRegex(rawToken, prefixFallback = false) {
  const token = rawToken.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  if (!token) return /.*/;
  if (prefixFallback) {
    return new RegExp(`\\b${escapeRegExp(token)}`);
  }
  if (token.length > 4 && token.endsWith("ies")) {
    const stem = escapeRegExp(token.slice(0, -3));
    return new RegExp(`\\b${stem}(?:y|ies)\\b`);
  }
  if (token.length >= 4 && token.endsWith("y")) {
    const stem = escapeRegExp(token.slice(0, -1));
    return new RegExp(`\\b${stem}(?:y|ys|ies)\\b`);
  }
  if (token.length >= 4 && /(?:ches|shes|xes|zes|sses)$/.test(token)) {
    const stem = escapeRegExp(token.slice(0, -2));
    return new RegExp(`\\b${stem}(?:es)?\\b`);
  }
  if (token.length >= 4 && token.endsWith("s") && !token.endsWith("ss")) {
    const base = token.slice(0, -1);
    const stem = escapeRegExp(base);
    return base.length <= 3
      ? new RegExp(`\\b${stem}s?\\b`)
      : new RegExp(`\\b${stem}(?:s|es|ed|ing)?\\b`);
  }
  if (token.length <= 3) {
    return new RegExp(`\\b${escapeRegExp(token)}s?\\b`);
  }
  return new RegExp(`\\b${escapeRegExp(token)}(?:s|es|ed|ing)?\\b`);
}

export function getSearchFields(product, displayName = product.name, activeCollections = []) {
  const groupId = product?.listingGroup || "";
  const family = activeCollections
    .filter(collection => collection.products.includes(product.id) || Boolean(groupId && collection.products.includes(groupId)))
    .map(collection => `${collection.name} ${collection.shortName || ""}`)
    .join(" ");
  const variantText = Array.isArray(product.variants) ? product.variants.map(v => v.label).join(" ") : "";
  const groupedText = Array.isArray(product.groupedDesigns) ? product.groupedDesigns.map(d => d.label).join(" ") : "";
  const colorText = Array.isArray(product.colorOptions) ? product.colorOptions.map(c => c.label).join(" ") : "";
  const keywordsText = Array.isArray(product.searchKeywords) ? product.searchKeywords.join(" ") : "";
  const normName = normalize(`${displayName} ${product.name}`);
  const normSeo = normalize(`${product.seoTitle || ""} ${product.seoDescription || ""}`);
  const normKeywords = normalize(`${keywordsText} ${colorText}`);
  const normCategoryFamily = normalize(`${product.category || ""} ${family} ${variantText} ${groupedText} ${colorText}`);
  const normDescription = normalize(`${product.description || ""} ${product.notes || ""} ${product.included || ""} ${product.dimensions || ""}`);
  const searchable = `${normName} ${normSeo} ${normKeywords} ${normCategoryFamily} ${normDescription}`;
  return { normName, normDisplay: normalize(displayName), normSeo, normKeywords, normCategoryFamily, normDescription, searchable };
}

const SYNONYM_MAP = {
  pot: ["planter", "vase"],
  pots: ["planter", "vase"],
  plant: ["planter", "succulent", "herb", "vase"],
  planter: ["pot", "succulent", "vase", "herb"],
  planters: ["pot", "succulent", "vase", "herb"],
  succulent: ["planter", "pot", "vase"],
  cactus: ["planter", "succulent"],
  houseplant: ["planter", "succulent", "pot"],
  fern: ["planter", "self", "watering", "hikari"],
  herb: ["planter", "minimal", "personalized", "basil", "kitchen"],
  basil: ["herb", "planter", "kitchen", "personalized"],
  vase: ["star", "dried", "pampas", "flowers", "planter"],
  pampas: ["vase", "dried", "star", "flowers"],
  dried: ["vase", "pampas", "star", "flowers", "hearts"],
  ceramic: ["matte", "fuzzy", "airy", "scalloped", "stoneware", "planter"],
  stoneware: ["matte", "ceramic", "fuzzy", "airy", "planter"],
  scalloped: ["cloud", "airy", "pumpkin", "table", "planter"],
  cloud: ["scalloped", "airy", "table", "planter"],
  fluted: ["ribbed", "hikari", "minimal", "planter"],
  ribbed: ["fluted", "hikari", "minimal", "planter"],
  japandi: ["hikari", "minimal", "airy", "scandinavian", "modern"],
  scandinavian: ["japandi", "hikari", "airy", "minimal", "star"],
  bookend: ["book", "bookshelf", "library", "booktok", "planter"],
  bookshelf: ["book", "bookend", "library", "planter"],
  booktok: ["book", "bookend", "bookshelf", "planter"],
  library: ["book", "bookend", "bookshelf", "planter"],
  frog: ["amphibian", "cottagecore", "smiling", "desk", "planter"],
  bunny: ["rabbit", "easter", "nursery", "pastel", "planter"],
  rabbit: ["bunny", "easter", "nursery", "pastel", "planter"],
  sage: ["green", "light", "eucalyptus", "botanical", "matte", "planter"],
  olive: ["moss", "green", "hikari", "bookend", "planter"],
  moss: ["olive", "green", "hikari", "bookend", "planter"],
  cream: ["white", "ivory", "beige", "matte", "cat"],
  ivory: ["white", "cream", "warm", "matte"],
  sand: ["brown", "beige", "taupe", "oat", "star", "bookend"],
  blush: ["pink", "peach", "pastel", "bunny", "cat", "planter"],
  lilac: ["purple", "lavender", "pastel", "minimal", "planter"],
  peach: ["blush", "pastel", "bunny", "planter"],
  wickless: ["self", "watering", "hikari", "no", "wick", "planter"],
  spillproof: ["reservoir", "bookend", "waterproof", "planter"],
  booklover: ["book", "bookend", "bookshelf", "library", "planter"],
  personalized: ["custom", "name", "photo", "label", "gift"],
  custom: ["personalized", "name", "photo", "label"],
  teacher: ["personalized", "name", "desk", "gift", "planter"],
  coworker: ["desk", "personalized", "name", "frog", "cat", "planter"],
  nursery: ["bunny", "pastel", "baby", "cute", "planter"],
  reservoir: ["watering", "spill", "bookend", "hikari"],
  hider: ["stash", "hidden", "safe", "holder"],
  safe: ["stash", "hidden", "hider"],
  stash: ["hidden", "hider", "safe"],
  collector: ["holder", "cage", "box"],
  rack: ["holder", "stand"],
  valentines: ["rose", "heart", "love", "romantic", "couple", "valentine"],
  valentine: ["rose", "heart", "love", "romantic", "couple", "valentines"],
  anniversary: ["rose", "heart", "love", "couple", "lithophane", "sunae"],
  girlfriend: ["rose", "heart", "love", "photo", "romantic", "instax", "amoline"],
  boyfriend: ["horizon", "edc", "valet", "gaming", "ps5", "wine", "photo", "couple"],
  wife: ["rose", "heart", "love", "photo", "planter", "sunae", "mailys"],
  husband: ["horizon", "edc", "valet", "wine", "ps5", "photo", "key"],
  him: ["horizon", "edc", "valet", "boyfriend", "husband", "ps5", "wine"],
  her: ["rose", "heart", "photo", "instax", "amoline", "tulip", "sunae"],
  mens: ["horizon", "edc", "valet", "boyfriend", "husband", "nightstand"],
  proposal: ["ring", "engagement", "sweet", "ripple", "sunae", "lovebirds"],
  engagement: ["ring", "proposal", "sweet", "ripple", "lovebirds"],
  ring: ["proposal", "engagement", "ripple", "sweet", "amoline", "sunae"],
  galentine: ["blush", "heart", "amoline", "amare", "tulip", "bookend", "instax"],
  galentines: ["blush", "heart", "amoline", "amare", "tulip", "bookend", "instax"],
  bestie: ["galentines", "heart", "photo", "amoline", "blush"],
  instax: ["photo", "polaroid", "magnetic", "heart", "bloom"],
  polaroid: ["photo", "instax", "magnetic", "amoline", "bloom"],
  fridge: ["magnetic", "magnet", "bloom", "photo"],
  magnet: ["magnetic", "fridge", "couple", "nobody", "bloom"],
  edc: ["horizon", "valet", "charging", "mens", "nightstand"],
  valet: ["horizon", "edc", "tray", "catchall", "nightstand"],
  magsafe: ["wireless", "charging", "horizon", "phone", "amare"],
  couple: ["magnetic", "nobody", "photo", "heart", "love", "anniversary"],
  romantasy: ["booktok", "bookend", "book", "heart"],
  wedding: ["rose", "heart", "wine", "photo", "couple"],
  weatherproof: ["asa", "outdoor", "uv"],
  waterproof: ["petg", "liner", "scalloped", "airy", "planter", "asa", "weatherproof", "outdoor", "uv"],
  rainproof: ["asa", "weatherproof", "outdoor"],
  sunproof: ["asa", "uv", "outdoor"],
  exterior: ["outdoor", "asa", "porch"],
  outdoor: ["asa", "weatherproof", "porch"],
  eyes: ["eye", "face", "swap"],
  eye: ["eyes", "face", "swap"],
  puppy: ["dog"],
  dog: ["puppy"],
  kitty: ["cat"],
  cat: ["kitty"],
  candle: ["tealight", "led"],
  picture: ["photo", "frame"],
  photo: ["picture", "frame"],
  middle: ["sassy", "finger", "cheeky"],
  finger: ["sassy", "middle", "arm"],
  koozie: ["can", "holder", "cooler"],
  coozie: ["can", "holder", "cooler"],
  cozy: ["can", "holder", "cooler"],
  cooler: ["can", "holder"],
  sleeve: ["can", "holder"],
  beer: ["can", "holder"],
  soda: ["can", "holder"],
  stanley: ["tumbler", "straw", "topper"],
  yeti: ["tumbler", "straw", "topper"],
  owala: ["tumbler", "straw", "topper"],
  hydrojug: ["tumbler", "straw", "topper"],
  mug: ["tumbler", "straw", "can"],
  diabetic: ["vial", "insulin", "kitty"],
  diabetes: ["vial", "insulin", "kitty"],
  insulin: ["vial", "kitty"],
  peptide: ["vial", "kitty"],
  ozempic: ["vial", "kitty"],
  mounjaro: ["vial", "kitty"],
  zepbound: ["vial", "kitty"],
  glp1: ["vial", "kitty"],
  medication: ["vial", "organizer", "kitty"],
  playstation: ["ps5", "console"],
  gaming: ["ps5", "controller", "console"],
  lithophane: ["photo", "lamp"],
  nightlight: ["lamp", "light"],
  bedside: ["lamp", "light"],
};

function isEditDistanceAtMostOne(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      if (++edits > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        // Check adjacent transposition as 1 typo (e.g., "planetr" -> "planter")
        if (i + 1 < la && j + 1 < lb && a[i] === b[j + 1] && a[i + 1] === b[j]) {
          i += 2;
          j += 2;
        } else {
          i++;
          j++;
        }
      }
    }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

function matchesTokenOrSynonym(word, searchable, usePrefix) {
  if (buildTokenRegex(word, usePrefix).test(searchable)) return true;
  const clean = word.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  const alts = SYNONYM_MAP[clean];
  if (alts && alts.some(alt => buildTokenRegex(alt, false).test(searchable))) return true;
  if (clean.length >= 5) {
    // Typo tolerance (1 edit / transposition) against words in product text or synonym keys
    for (const [key, mapped] of Object.entries(SYNONYM_MAP)) {
      if (key.length >= 5 && isEditDistanceAtMostOne(clean, key)) {
        if (buildTokenRegex(key, false).test(searchable) || mapped.some(alt => buildTokenRegex(alt, false).test(searchable))) {
          return true;
        }
      }
    }
    const words = searchable.split(/[^a-z0-9]+/);
    for (let i = 0; i < words.length; i++) {
      const candidate = words[i];
      if (candidate.length >= 5 && isEditDistanceAtMostOne(clean, candidate)) return true;
    }
  }
  return false;
}

export function matchesSearchQuery(product, query, displayName = product.name, activeCollections = [], allowTrailingPrefix = false) {
  const q = normalize(query).trim();
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const { searchable } = getSearchFields(product, displayName, activeCollections);
  return tokens.every((word, idx) => {
    const usePrefix = allowTrailingPrefix && idx === tokens.length - 1 && word.length >= 3;
    return matchesTokenOrSynonym(word, searchable, usePrefix);
  });
}

export function scoreSearchQuery(product, query, displayName = product.name, activeCollections = []) {
  const q = normalize(query).trim();
  if (!q) return 0;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.length) return 0;
  const { normDisplay, normName, normSeo, normKeywords, normCategoryFamily, normDescription } = getSearchFields(
    product,
    displayName,
    activeCollections,
  );
  const isDesignOption = Boolean(product?.listingGroup);
  const phraseRe = new RegExp(`\\b${escapeRegExp(q)}(?:s|es)?\\b`);
  const tokenRegexes = tokens.map(token => buildTokenRegex(token, false));

  let score = 0;
  if (normDisplay === q) score += 220;
  else if (normDisplay.startsWith(q)) score += 150;
  else if (phraseRe.test(normName)) score += 115;

  if (phraseRe.test(normKeywords)) score += 90;
  if (phraseRe.test(normSeo)) score += 70;
  if (phraseRe.test(normCategoryFamily)) score += 45;

  let nameTokenHits = 0;
  let nameOrKeywordHits = 0;
  for (const re of tokenRegexes) {
    const inName = re.test(normName);
    const inKeywords = re.test(normKeywords);
    if (inName) {
      score += 40;
      nameTokenHits++;
    }
    if (inKeywords) score += 25;
    if (inName || inKeywords) nameOrKeywordHits++;
    if (re.test(normSeo)) score += 16;
    if (re.test(normCategoryFamily)) score += 10;
    if (re.test(normDescription)) score += 4;
  }

  if (nameTokenHits === tokenRegexes.length) score += 50;
  else if (nameOrKeywordHits === tokenRegexes.length) score += 28;

  if (!isDesignOption) score += 18;
  return score;
}
