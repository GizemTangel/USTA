/**
 * Üretim sonrası deterministik dil düzeltmeleri. Tüm konular ve iki üretim modu (bölüm bazlı / tek çağrı)
 * için aynı biçimde uygulanır; içerik eklemez, yalnızca dergi diline uymayan kalıpları düzeltir.
 */
export function polishManuscript(text: string): string {
  if (!text) return text;
  let out = text;

  // 1) "Şeytanın Avukatı" gayriresmî ifadesi dergi diline çevrilir
  out = out.replace(
    /^(#{2,4})\s*(?:\*\*)?Şeytanın Avukatı(?:\s*\(Devil['’]s Advocate\))?(?:\*\*)?\s*(?:[:—–-]\s*(.*?))?\s*$/gim,
    (_m, hashes: string, rest?: string) =>
      `${hashes} Alternatif Açıklamalar ve Yanlılık Kaynakları${rest && !/alternatif açıklama/i.test(rest) ? `: ${rest}` : ""}`
  );
  out = out.replace(/\*\*Şeytanın Avukatı(?:\s*\(Devil['’]s Advocate\))?\s*:?\s*\*\*:?/g, "**Alternatif açıklamalar:**");
  out = out.replace(/\s*\(?Devil['’]s Advocate\)?/g, "");
  out = out.replace(/Şeytanın Avukatı/g, "Alternatif açıklamalar");

  // 2) Keşif aşamasından kalan "tasarım aşamasında belirlenecektir" ifadesi, tasarım bittikten sonra anlamsızdır
  out = out.replace(
    /(?:çalışmanın\s+)?tasarım\s+aşamasında\s+(belirlenecek|netleştirilecek|kararlaştırılacak|kesinleştirilecek)/gi,
    (_m, verb: string) => `araştırmacı tarafından ${verb.toLocaleLowerCase("tr-TR")}`
  );
  return out;
}

/**
 * Metinde adı geçen ama başlık satırı ("Tablo N." / "Şekil N.") verilmemiş tablo ve şekil numaralarını döndürür.
 */
export function findMissingTableTemplates(text: string): { tables: number[]; figures: number[] } {
  const collect = (kind: string) => {
    const refs = new Set<number>();
    for (const m of text.matchAll(new RegExp(`${kind}\\s+(\\d+)`, "g"))) refs.add(Number(m[1]));
    const captions = new Set<number>();
    for (const m of text.matchAll(new RegExp(`^\\s*(?:\\*\\*|_|\\*)?${kind}\\s+(\\d+)\\s*[.:]`, "gm"))) captions.add(Number(m[1]));
    return [...refs].filter((n) => !captions.has(n)).sort((a, b) => a - b);
  };
  return { tables: collect("Tablo"), figures: collect("Şekil") };
}

/** Özet gövdesinin kelime sayısı (başlık ve anahtar kelimeler satırı hariç). */
export function abstractWordCount(abstractText: string): number {
  return abstractText
    .split("\n")
    .filter((l) => !/^\s*#/.test(l) && !/Anahtar Kelimeler/i.test(l))
    .join(" ")
    .replace(/\*\*[^*]+:\*\*/g, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
