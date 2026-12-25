import { CUISINES, FOOD_GROUPS } from "@home-cms/shared";

export interface ParsedRecipeIngredient {
  raw: string;
  name: string;
  quantity: string | null;
}

export interface ParsedRecipeJsonLd {
  name: string;
  description: string | null;
  instructions: string | null;
  servings: number;
  prepMinutes: number | null;
  cookMinutes: number | null;
  cuisine: string | null;
  foodGroups: string[];
  tags: string[];
  imageUrl: string | null;
  ingredients: ParsedRecipeIngredient[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  frac12: "1/2",
  frac14: "1/4",
  frac34: "3/4",
  frac13: "1/3",
  frac23: "2/3",
  deg: "°",
  ndash: "–",
  mdash: "—",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  times: "×",
};

const KNOWN_UNITS = new Set([
  "cup", "cups", "c",
  "tablespoon", "tablespoons", "tbsp", "tbs", "tb",
  "teaspoon", "teaspoons", "tsp", "ts",
  "ounce", "ounces", "oz",
  "pound", "pounds", "lb", "lbs",
  "gram", "grams", "g",
  "kilogram", "kilograms", "kg",
  "milliliter", "milliliters", "ml",
  "liter", "liters", "l",
  "pinch", "pinches",
  "dash", "dashes",
  "clove", "cloves",
  "can", "cans",
  "jar", "jars",
  "package", "packages", "pkg", "pkgs",
  "slice", "slices",
  "piece", "pieces",
  "bunch", "bunches",
  "sprig", "sprigs",
  "stick", "sticks",
  "pint", "pints", "pt",
  "quart", "quarts", "qt",
  "gallon", "gallons", "gal",
  "head", "heads",
  "stalk", "stalks",
  "large", "medium", "small",
]);

const CUISINE_SET = new Set<string>(CUISINES);
const FOOD_GROUP_SET = new Set<string>(FOOD_GROUPS);
const MAX_JSON_LD_BLOCKS = 50;
const MAX_PARSED_INGREDIENTS = 100;

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = parseInt(dec, 10);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z0-9]+);/g, (match, name: string) => {
      const key = name.toLowerCase();
      return Object.hasOwn(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key]! : match;
    });
}

function stripHtmlTags(value: string, preserveNewlines: boolean): string {
  const parts: string[] = [];
  let pos = 0;
  const len = value.length;

  while (pos < len) {
    const lt = value.indexOf("<", pos);
    if (lt === -1) {
      parts.push(value.slice(pos));
      break;
    }
    if (lt > pos) {
      parts.push(value.slice(pos, lt));
    }
    const gt = value.indexOf(">", lt + 1);
    if (gt === -1) {
      // Unclosed `<` — keep literal remainder rather than backtracking.
      parts.push(value.slice(lt));
      break;
    }
    const tagRaw = value.slice(lt + 1, gt).trim().toLowerCase();
    const isBreak =
      tagRaw === "br" ||
      tagRaw === "br/" ||
      tagRaw.startsWith("br ") ||
      tagRaw === "/p" ||
      tagRaw === "/div" ||
      tagRaw === "/li";
    if (isBreak) {
      parts.push(preserveNewlines ? "\n" : " ");
    }
    pos = gt + 1;
  }

  return parts.join("");
}

function cleanText(value: string, preserveNewlines = false): string {
  const withoutTags = stripHtmlTags(value, preserveNewlines);
  const decoded = decodeHtmlEntities(withoutTags);
  if (preserveNewlines) {
    return decoded
      .split("\n")
      .map((line) => line.replace(/[ \t\r]+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  }
  return decoded.replace(/\s+/g, " ").trim();
}

export function parseIsoDurationMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!match) return null;

  const days = match[1] ? Number(match[1]) : 0;
  const hours = match[2] ? Number(match[2]) : 0;
  const minutes = match[3] ? Number(match[3]) : 0;
  const seconds = match[4] ? Number(match[4]) : 0;

  if (!match[1] && !match[2] && !match[3] && !match[4]) return null;
  const total = days * 1440 + hours * 60 + minutes + Math.round(seconds / 60);
  if (!Number.isFinite(total) || total <= 0) return null;
  return total;
}

export function parseServings(value: unknown): number {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 1) {
      return Math.min(Math.round(candidate), 100);
    }
    if (typeof candidate === "string") {
      const cleaned = cleanText(candidate);
      const match = cleaned.match(/\b(\d{1,3})\b/);
      if (match) {
        const n = Number(match[1]);
        if (n >= 1 && n <= 100) return n;
      }
    }
  }
  return 4;
}

function isRecipeType(node: Record<string, unknown>): boolean {
  const rawType = node["@type"];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  return types.some((t) => {
    if (typeof t !== "string") return false;
    const normalized = t.trim().toLowerCase();
    return (
      normalized === "recipe" ||
      normalized === "http://schema.org/recipe" ||
      normalized === "https://schema.org/recipe"
    );
  });
}

function findRecipeNode(value: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 10 || value === null || typeof value !== "object") return null;

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipeNode(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const record = value as Record<string, unknown>;
  if (isRecipeType(record)) return record;

  if (Array.isArray(record["@graph"])) {
    const found = findRecipeNode(record["@graph"], depth + 1);
    if (found) return found;
  }

  if (record.mainEntity && typeof record.mainEntity === "object") {
    const found = findRecipeNode(record.mainEntity, depth + 1);
    if (found) return found;
  }

  return null;
}

function extractInstructionLines(value: unknown, depth = 0): string[] {
  if (depth > 8 || value === null || value === undefined) return [];

  if (typeof value === "string") {
    return cleanText(value, true)
      .split("\n")
      .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, "").trim())
      .filter(Boolean);
  }

  if (Array.isArray(value)) {
    const lines: string[] = [];
    for (const item of value) {
      // Not push(...lines): a very long list would exceed the argument limit and throw.
      for (const line of extractInstructionLines(item, depth + 1)) lines.push(line);
    }
    return lines;
  }

  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const rawType = typeof obj["@type"] === "string" ? obj["@type"].toLowerCase() : "";

    if (rawType.endsWith("howtosection") || Array.isArray(obj.itemListElement)) {
      const sectionLines: string[] = [];
      if (typeof obj.name === "string") {
        const heading = cleanText(obj.name);
        if (heading) sectionLines.push(`## ${heading}`);
      }
      if (obj.itemListElement) {
        for (const line of extractInstructionLines(obj.itemListElement, depth + 1)) sectionLines.push(line);
      }
      return sectionLines;
    }

    if (typeof obj.text === "string") {
      return extractInstructionLines(obj.text, depth + 1);
    }
    if (typeof obj.description === "string") {
      return extractInstructionLines(obj.description, depth + 1);
    }
    if (typeof obj.name === "string") {
      return extractInstructionLines(obj.name, depth + 1);
    }
  }

  return [];
}

function formatInstructions(value: unknown): string | null {
  const lines = extractInstructionLines(value);
  if (lines.length === 0) return null;

  let stepNumber = 1;
  const formatted = lines.map((line) => {
    if (line.startsWith("## ")) {
      stepNumber = 1;
      return line;
    }
    const numbered = `${stepNumber}. ${line}`;
    stepNumber += 1;
    return numbered;
  });

  return formatted.join("\n");
}

const MAX_INGREDIENT_LINE_LENGTH = 500;

export function parseIngredientLine(rawLine: string): ParsedRecipeIngredient {
  const raw = cleanText(rawLine).slice(0, MAX_INGREDIENT_LINE_LENGTH);
  if (!raw) return { raw: "", name: "", quantity: null };

  // Match a leading numeric/fraction/range quantity, e.g. "1 1/2", "2-3", "2 to 3", "½", "0.5"
  const qtyMatch = raw.match(
    /^([¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+(?:[./]\d+)?(?:\s+\d+\/\d+)?(?:\s*(?:[-–]|\bto\b)\s*\d+(?:[./]\d+)?)?)\s+(.*)$/i,
  );
  if (!qtyMatch) {
    return { raw, name: raw, quantity: null };
  }

  let quantity = qtyMatch[1]!.trim();
  let rest = qtyMatch[2]!.trim();

  // Attach an immediately following unit word (e.g. "cups", "tbsp", "cloves")
  const unitMatch = rest.match(/^([a-zA-Z]+\.?)\s+(.*)$/);
  if (unitMatch) {
    const unitToken = unitMatch[1]!.replace(/\.$/, "").toLowerCase();
    if (KNOWN_UNITS.has(unitToken)) {
      quantity = `${quantity} ${unitMatch[1]!}`;
      rest = unitMatch[2]!.trim();
    }
  }

  if (!rest) {
    return { raw, name: raw, quantity: null };
  }

  return { raw, name: rest, quantity };
}

function parseImageUrl(value: unknown): string | null {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    let rawUrl: string | null = null;
    if (typeof candidate === "string") {
      rawUrl = candidate.trim();
    } else if (candidate && typeof candidate === "object") {
      const obj = candidate as Record<string, unknown>;
      if (typeof obj.url === "string") rawUrl = obj.url.trim();
    }
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      // Ignore relative or invalid image URLs
    }
  }
  return null;
}

function parseCuisine(value: unknown): string | null {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const normalized = cleanText(candidate).toLowerCase().replace(/\s+/g, "-");
    if (CUISINE_SET.has(normalized)) return normalized;
  }
  return null;
}

function parseStringList(value: unknown): string[] {
  const items: string[] = [];
  const rawList = Array.isArray(value) ? value : [value];
  for (const entry of rawList) {
    if (typeof entry !== "string") continue;
    for (const part of entry.split(",")) {
      const cleaned = cleanText(part);
      if (cleaned) items.push(cleaned);
    }
  }
  return Array.from(new Set(items)).slice(0, 20);
}

function extractFoodGroups(categoryValue: unknown): string[] {
  const categories = parseStringList(categoryValue).map((c) => c.toLowerCase());
  return categories.filter((c) => FOOD_GROUP_SET.has(c));
}

function isJsonLdScriptAttrs(attrs: string): boolean {
  return /\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json)(?=[\s/>]|$)/i.test(
    attrs,
  );
}

function stripJsonLdWrappers(raw: string): string {
  let body = raw.trim();
  if (body.startsWith("<!--")) {
    body = body.slice(4).trimStart();
  }
  if (body.endsWith("-->")) {
    body = body.slice(0, -3).trimEnd();
  }
  if (body.startsWith("<![CDATA[")) {
    body = body.slice(9).trimStart();
  }
  if (body.endsWith("]]>")) {
    body = body.slice(0, -3).trimEnd();
  }
  return body.trim();
}

function isWhitespaceChar(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function extractJsonLdPayloads(html: string): unknown[] {
  const payloads: unknown[] = [];
  // ASCII only, so positions match `html`: toLowerCase() turns "İ" into two characters.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  const len = lower.length;
  let pos = 0;

  while (pos < len && payloads.length < MAX_JSON_LD_BLOCKS) {
    const openStart = lower.indexOf("<script", pos);
    if (openStart === -1) break;

    const afterTag = openStart + 7;
    if (afterTag >= len) break;
    const boundary = lower.charCodeAt(afterTag);
    // Require whitespace, `/`, or `>` after `<script` so tags like `<scripting>` are ignored.
    if (!isWhitespaceChar(boundary) && boundary !== 62 /* > */ && boundary !== 47 /* / */) {
      pos = afterTag;
      continue;
    }

    const openEnd = lower.indexOf(">", afterTag);
    if (openEnd === -1) break;

    const attrs = html.slice(afterTag, openEnd);
    const bodyStart = openEnd + 1;
    if (!isJsonLdScriptAttrs(attrs)) {
      pos = bodyStart;
      continue;
    }

    // Find matching closing `</script ...>` linearly.
    let searchFrom = bodyStart;
    let closeStart = -1;
    let closeEnd = -1;
    while (searchFrom < len) {
      const candidate = lower.indexOf("</script", searchFrom);
      if (candidate === -1) break;
      // Stop at the first other character. Looking ahead for ">" from every candidate takes quadratic time.
      let end = candidate + 8;
      while (end < len && isWhitespaceChar(lower.charCodeAt(end))) end++;
      if (lower.charCodeAt(end) === 62 /* > */) {
        closeStart = candidate;
        closeEnd = end;
        break;
      }
      searchFrom = end;
    }

    if (closeStart === -1 || closeEnd === -1) break;

    const body = stripJsonLdWrappers(html.slice(bodyStart, closeStart));
    pos = closeEnd + 1;
    if (!body) continue;

    try {
      payloads.push(JSON.parse(body));
    } catch {
      // Skip malformed JSON-LD blocks and continue scanning
    }
  }

  return payloads;
}

/**
 * Extracts and normalizes the first schema.org Recipe found in an HTML page's
 * `<script type="application/ld+json">` blocks. Returns null when none exists.
 */
export function parseRecipeFromHtml(html: string): ParsedRecipeJsonLd | null {
  if (!html) return null;

  const payloads = extractJsonLdPayloads(html);
  let recipeNode: Record<string, unknown> | null = null;
  for (const payload of payloads) {
    recipeNode = findRecipeNode(payload);
    if (recipeNode) break;
  }

  if (!recipeNode) return null;

  const rawName = typeof recipeNode.name === "string" ? cleanText(recipeNode.name) : "";
  if (!rawName) return null;

  const description =
    typeof recipeNode.description === "string" ? cleanText(recipeNode.description) || null : null;

  const prepMinutes = parseIsoDurationMinutes(recipeNode.prepTime);
  const rawCookMinutes = parseIsoDurationMinutes(recipeNode.cookTime);
  const totalMinutes = parseIsoDurationMinutes(recipeNode.totalTime);
  const cookMinutes =
    rawCookMinutes ?? (prepMinutes === null && totalMinutes !== null ? totalMinutes : null);

  const rawIngredients = Array.isArray(recipeNode.recipeIngredient)
    ? recipeNode.recipeIngredient
    : Array.isArray(recipeNode.ingredients)
      ? recipeNode.ingredients
      : [];

  const ingredients = rawIngredients
    .slice(0, MAX_PARSED_INGREDIENTS)
    .filter((item): item is string => typeof item === "string")
    .map(parseIngredientLine)
    .filter((item) => item.raw.length > 0);

  return {
    name: rawName,
    description,
    instructions: formatInstructions(recipeNode.recipeInstructions),
    servings: parseServings(recipeNode.recipeYield),
    prepMinutes,
    cookMinutes,
    cuisine: parseCuisine(recipeNode.recipeCuisine),
    foodGroups: extractFoodGroups(recipeNode.recipeCategory),
    tags: parseStringList(recipeNode.keywords),
    imageUrl: parseImageUrl(recipeNode.image),
    ingredients,
  };
}
