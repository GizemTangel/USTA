import { useState, useEffect } from "react";
import type { Phase } from "../types";

interface Props {
  isOpen: boolean;
  phase: Phase;
  artifact: string | object | null | undefined;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}

export function HitlModal({ isOpen, phase, artifact, onClose, onSave }: Props) {
  const [formData, setFormData] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (phase === "DISCOVER") {
      let content = typeof artifact === "string" ? artifact : "";
      // PICO ve Soru ayrıştırma
      const questionMatch = content.match(/## Araştırma Sorusu\s*([\s\S]*?)(?=## PICO|$)/i);
      const pMatch = content.match(/-\s*P:\s*([^\n\r]*)/i);
      const iMatch = content.match(/-\s*I:\s*([^\n\r]*)/i);
      const cMatch = content.match(/-\s*C:\s*([^\n\r]*)/i);
      const oMatch = content.match(/-\s*O:\s*([^\n\r]*)/i);
      const gapMatch = content.match(/## Literatür Boşluğu\s*([\s\S]*?)$/i);

      setFormData({
        question: questionMatch ? questionMatch[1].trim() : content,
        pico: {
          P: pMatch ? pMatch[1].trim() : "",
          I: iMatch ? iMatch[1].trim() : "",
          C: cMatch ? cMatch[1].trim() : "",
          O: oMatch ? oMatch[1].trim() : "",
        },
        gap: gapMatch ? gapMatch[1].trim() : "",
      });
    } else if (phase === "DESIGN") {
      const artObj = typeof artifact === "object" ? artifact : {};
      setFormData({
        study_design: (artObj as any)?.study_design || "kesitsel",
        sample_size: (artObj as any)?.sample_size || 250,
        selected_scales: Array.isArray((artObj as any)?.selected_scales)
          ? (artObj as any).selected_scales.join(", ")
          : "",
      });
    } else if (phase === "EXECUTE") {
      const artObj = typeof artifact === "object" ? artifact : {};
      setFormData({
        recommended_test: (artObj as any)?.recommended_test || "binary_logistic_regression",
        interpretation: (artObj as any)?.interpretation?.primary_finding || "",
      });
    }
  }, [isOpen, phase, artifact]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload = { ...formData };
      if (phase === "DESIGN" && typeof formData.selected_scales === "string") {
        payload.selected_scales = formData.selected_scales
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);
      }
      await onSave(payload);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-stone-50 to-stone-100 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-sm">
              🛡️
            </span>
            <div>
              <h3 className="text-base font-black text-stone-900">
                İncele, düzelt ve onayla
              </h3>
              <p className="text-xs text-stone-500 font-medium">
                {phase} fazı için üretilen artifact verilerini inceleyin, düzenleyin ve onaylayın.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-200/50 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {phase === "DISCOVER" && (
            <>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Araştırma Sorusu
                </label>
                <textarea
                  rows={2}
                  value={formData.question || ""}
                  onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  placeholder="Araştırma sorusunu düzenleyin..."
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-indigo-700 mb-1">
                    P (Popülasyon / Hedef Kitle)
                  </label>
                  <input
                    type="text"
                    value={formData.pico?.P || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pico: { ...formData.pico, P: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-700 mb-1">
                    I (Müdahale / Ana Değişken)
                  </label>
                  <input
                    type="text"
                    value={formData.pico?.I || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pico: { ...formData.pico, I: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-700 mb-1">
                    C (Karşılaştırma / Kontrol)
                  </label>
                  <input
                    type="text"
                    value={formData.pico?.C || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pico: { ...formData.pico, C: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-700 mb-1">
                    O (Sonuç / Çıktı Ölçümü)
                  </label>
                  <input
                    type="text"
                    value={formData.pico?.O || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pico: { ...formData.pico, O: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Literatür Boşluğu (Research Gap)
                </label>
                <textarea
                  rows={3}
                  value={formData.gap || ""}
                  onChange={(e) => setFormData({ ...formData, gap: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-stone-900"
                  placeholder="Literatür boşluğu gerekçesi..."
                />
              </div>
            </>
          )}

          {phase === "DESIGN" && (
            <>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Çalışma Deseni (Study Design)
                </label>
                <select
                  value={formData.study_design || "kesitsel"}
                  onChange={(e) => setFormData({ ...formData, study_design: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-stone-900 cursor-pointer font-medium"
                >
                  <option value="kesitsel">Kesitsel (Cross-sectional)</option>
                  <option value="randomize_kontrollu">Randomize Kontrollü (RCT)</option>
                  <option value="vaka_kontrol">Vaka-Kontrol (Case-Control)</option>
                  <option value="kohort">Kohort (Cohort)</option>
                  <option value="retrospektif">Retrospektif Klinik Çalışma</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Hedef Örneklem Büyüklüğü (Sample Size)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={10}
                    max={10000}
                    value={formData.sample_size || 250}
                    onChange={(e) => setFormData({ ...formData, sample_size: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-stone-900 font-bold"
                    required
                  />
                  <span className="absolute right-4 top-2.5 text-xs text-stone-400 font-semibold">
                    katılımcı
                  </span>
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  Güç analizi (Power Analysis) doğrultusunda belirlenen katılımcı sayısı.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Seçili Ölçekler (Virgülle ayırarak giriniz)
                </label>
                <input
                  type="text"
                  value={formData.selected_scales || ""}
                  onChange={(e) => setFormData({ ...formData, selected_scales: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-stone-900"
                  placeholder="Örn: Aberrant Behavior Checklist (ABC), BASC, OHIP-14"
                />
              </div>
            </>
          )}

          {phase === "EXECUTE" && (
            <>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Önerilen İstatistiksel Test
                </label>
                <select
                  value={formData.recommended_test || "binary_logistic_regression"}
                  onChange={(e) => setFormData({ ...formData, recommended_test: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-stone-900 cursor-pointer font-medium"
                >
                  <option value="binary_logistic_regression">İkili Lojistik Regresyon (Binary Logistic Regression)</option>
                  <option value="multiple_linear_regression">Çoklu Doğrusal Regresyon (Multiple Linear Regression)</option>
                  <option value="chi_square">Ki-Kare Testi (Chi-Square)</option>
                  <option value="independent_t_test">Bağımsız Örneklem T-Testi</option>
                  <option value="one_way_anova">Tek Yönlü ANOVA</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Birincil İstatistiksel Bulgu Yorumu
                </label>
                <textarea
                  rows={3}
                  value={formData.interpretation || ""}
                  onChange={(e) => setFormData({ ...formData, interpretation: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-stone-900"
                  placeholder="Odds Ratio (OR) ve anlamlılık yorumunu revize edin..."
                />
              </div>
            </>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5">
            <span className="text-amber-600 text-sm mt-0.5">ℹ️</span>
            <p className="text-[11px] text-amber-800 leading-snug">
              <strong>Klinik & Metodolojik Sorumluluk:</strong> Onayladığınız bu veriler hem diskteki dosyalara hem de <code>project-memory.json</code> sistem hafızasına kalıcı olarak kaydedilecek ve sonraki tüm fazlarda AI motoruna kesin kısıt olarak beslenecektir.
            </p>
          </div>

          {/* Modal Footer */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? "Kaydediliyor..." : "✓ İnsan Onayını Kaydet ve Koru"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
