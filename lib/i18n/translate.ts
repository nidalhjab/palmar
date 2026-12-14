export type Dictionary = { [key: string]: string | Dictionary };
export type TranslateVars = Record<string, string | number>;
export type T = (key: string, vars?: TranslateVars) => string;

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: string | Dictionary | undefined = dict;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

/** Creates a translator. Supports {var} interpolation and simple plurals: key_one / key_other selected by vars.count. */
export function createTranslator(dict: Dictionary, fallback?: Dictionary): T {
  return (key, vars) => {
    let resolvedKey = key;
    if (vars && typeof vars.count === "number") {
      const plural = `${key}_${vars.count === 1 ? "one" : "other"}`;
      if (lookup(dict, plural) ?? (fallback && lookup(fallback, plural))) resolvedKey = plural;
    }
    let text = lookup(dict, resolvedKey) ?? (fallback ? lookup(fallback, resolvedKey) : undefined) ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
    return text;
  };
}
