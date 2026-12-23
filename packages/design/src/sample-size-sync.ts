/**
 * Model, tasarım özetini (content) yazarken örneklem büyüklüğünü kendi tahminiyle yazabilir
 * (ör. "toplam yaklaşık 310 katılımcı"). Oysa kesin değer, yanıt geldikten sonra kodda
 * deterministik güç analiziyle hesaplanır. Bu fonksiyon, özet metindeki çalışmanın kendisine
 * ait toplam ve grup başına örneklem sayılarını hesaplanan değerlerle eşitler.
 *
 * Literatürdeki çalışmalara ait sayılara (atıf içeren cümleler) dokunulmaz.
 */
const PERSON = "(katılımcı|hasta|kişi|birey|öğrenci|çocuk|kadın|erkek|ebeveyn|hemşire|çalışan|denek)";
const LITERATURE = /\bark\.|\bvd\.|et al|\[\d|\(\s*(?:19|20)\d{2}|meta-analiz|derleme|literatür|çalışmalar(?:da|ında)|kaynak/i;

export function syncSampleSizeText(text: string, total: number, perGroup?: number | null): string {
  if (!text || !Number.isFinite(total) || total <= 0) return text;
  return text.replace(/[^.!?\n]+[.!?]*/g, (seg) => {
    if (LITERATURE.test(seg)) return seg;
    let out = seg.replace(
      new RegExp(`(toplam(?:da)?\\s+)(?:yaklaşık\\s+|ortalama\\s+|~\\s*)?(en az\\s+)?(\\d{2,6})(\\s+${PERSON})`, "gi"),
      (_m, pre: string, atLeast: string | undefined, _n: string, rest: string) => `${pre}${atLeast ?? ""}${total}${rest}`
    );
    if (perGroup && perGroup > 0) {
      out = out.replace(
        new RegExp(`((?:grup|kol) başına\\s+|her (?:bir )?(?:grup|kol)(?:ta|da|tan|dan)?\\s+(?:için\\s+)?)(?:yaklaşık\\s+)?(\\d{2,6})(?=\\s*(?:${PERSON}|[,;).]|$))`, "gi"),
        (_m, pre: string) => `${pre}${perGroup}`
      );
    }
    return out;
  });
}
