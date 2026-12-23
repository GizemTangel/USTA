function cleanJSONStructure(jsonStr: string): string {
  let result = "";
  let inString = false;
  
  for (let i = 0; i < jsonStr.length; i++) {
    const char = jsonStr[i];
    
    if (char === '"') {
      inString = !inString;
      result += char;
      continue;
    }
    
    if (inString) {
      if (char === '\\') {
        const nextChar = jsonStr[i + 1];
        if (nextChar === undefined) {
          result += '\\\\';
          continue;
        }
        
        let isValidEscape = false;
        // Exclude 'b' and 'f' from valid JSON escapes since they are rarely used as actual control chars
        // and are much more likely to be parts of LaTeX math symbols like \beta, \frac.
        if (['"', '\\', '/', 'n', 'r', 't'].includes(nextChar)) {
          isValidEscape = true;
        } else if (nextChar === 'u') {
          const hexPart = jsonStr.substring(i + 2, i + 6);
          if (hexPart.length === 4 && /^[0-9a-fA-F]{4}$/.test(hexPart)) {
            isValidEscape = true;
          }
        }
        
        if (isValidEscape) {
          result += '\\' + nextChar;
          i++;
        } else {
          result += '\\\\';
        }
      } else {
        const code = char.charCodeAt(0);
        if (code <= 0x1f) {
          if (char === "\n") result += "\\n";
          else if (char === "\r") result += "\\r";
          else if (char === "\t") result += "\\t";
          else {
            const hex = code.toString(16).padStart(4, "0");
            result += "\\u" + hex;
          }
        } else {
          result += char;
        }
      }
    } else {
      if (char === ',') {
        let trailing = false;
        let j = i + 1;
        while (j < jsonStr.length) {
          const next = jsonStr[j];
          if (next === ' ' || next === '\t' || next === '\n' || next === '\r') {
            j++;
            continue;
          }
          if (next === '}' || next === ']') {
            trailing = true;
          }
          break;
        }
        if (trailing) {
          continue;
        }
      }
      result += char;
    }
  }
  return result;
}

/**
 * Model çıktısında kaçış biçiminde kalan HTML karakter kodlarını ("Pilates&#39;in", "&amp;") düz metne çevirir.
 * Yalnızca metin değerlerine uygulanır; JSON yapısını bozmaz.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text || text.indexOf("&") === -1) return text;
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/** Ayrıştırılmış JSON içindeki tüm metin değerlerinde decodeHtmlEntities uygular */
export function decodeEntitiesDeep<T>(value: T): T {
  if (typeof value === "string") return decodeHtmlEntities(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => decodeEntitiesDeep(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: any = {};
    for (const [k, v] of Object.entries(value as any)) out[k] = decodeEntitiesDeep(v);
    return out;
  }
  return value;
}

export function repairAndParseJSON(raw: string): any {
  let cleaned = raw.trim();

  // 1. Remove Markdown code block fences (```json ... ``` or ``` ... ```)
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
  cleaned = cleaned.replace(/\s*```$/i, "");
  cleaned = cleaned.trim();

  // 2. Find the JSON object boundary by locating the first '{' and the last '}'
  const startIdx = cleaned.indexOf("{");
  const endIdx = cleaned.lastIndexOf("}");

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.substring(startIdx, endIdx + 1);
  }

  // 3. Try parsing the clean JSON
  try {
    return decodeEntitiesDeep(JSON.parse(cleaned));
  } catch (err) {
    // 4. If it fails, apply minimal safe repairs:
    const repaired = cleanJSONStructure(cleaned);

    try {
      return decodeEntitiesDeep(JSON.parse(repaired));
    } catch (innerErr) {
      console.error("JSON repair failed. Cleaned string:", cleaned);
      console.error("Repaired string was:", repaired);
      throw innerErr;
    }
  }
}

