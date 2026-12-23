import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, Extension } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";

interface Props {
  markdown: string;
  saving: boolean;
  downloading: boolean;
  onChange: (markdown: string) => void;
  onSave: (markdown: string) => void;
  onDownload: (markdown: string) => void;
  onClose: () => void;
  isDirty: boolean;
}

/**
 * Editörün ürettiği Markdown'ı USTA biçimine döndürür: [n] atıfları ve [Öneri: ...] gibi etiketler
 * kaçış karakteriyle (\\[1\\]) yazılmamalı, "<" gibi karakterler HTML kodu olarak kalmamalıdır;
 * aksi halde atıf denetimi, Word çıktısı ve [Öneri] sayımı bozulur.
 */
export function normalizeEditorMarkdown(md: string): string {
  return md
    .replace(/\\([\[\]])/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** [Öneri: …], [Varsayım: …] ve doldurulması gereken [Etiket: ...] yer tutucularını bulur. */
const PLACEHOLDER_RE = /\[(Öneri|Varsayım|[A-ZÇĞİÖŞÜa-zçğıöşü][^\[\]:]{1,40}):\s*([^\[\]]*)\]/g;

function placeholderClass(label: string, value: string): string | null {
  if (label === "Öneri") return "usta-oneri";
  if (label === "Varsayım") return "usta-varsayim";
  if (/^(?:\.\.\.|…)$/.test(value.trim())) return "usta-eksik";
  return null;
}

/** Yer tutucuları editörde renkli gösterir (metni değiştirmez, yalnızca görünüm). */
const PlaceholderHighlight = Extension.create({
  name: "placeholderHighlight",
  addProseMirrorPlugins() {
    const build = (doc: PMNode) => {
      const decos: Decoration[] = [];
      doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return;
        for (const m of node.text.matchAll(PLACEHOLDER_RE)) {
          const cls = placeholderClass(m[1], m[2]);
          if (!cls || m.index === undefined) continue;
          decos.push(Decoration.inline(pos + m.index, pos + m.index + m[0].length, { class: cls }));
        }
      });
      return DecorationSet.create(doc, decos);
    };
    return [
      new Plugin({
        key: new PluginKey("placeholderHighlight"),
        state: {
          init: (_, { doc }) => build(doc),
          apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old),
        },
        props: { decorations(state) { return this.getState(state); } },
      }),
    ];
  },
});

/** Metindeki [Öneri: X] etiketlerini kaldırıp önerilen değeri (X) metinde bırakır. */
export function acceptAllProposals(md: string): string {
  return md.replace(/\[Öneri:\s*([^\[\]]*?)\s*\]/g, "$1");
}

export function countProposals(md: string): number {
  return (md.match(/\[Öneri:/g) ?? []).length;
}

const PROPOSAL_NOTE = /^[^\n]*\[Öneri\] ile işaretlenmiş \d+ önerilen değer[^\n]*\n?/m;

/**
 * "Tamamlanması Gereken Bilgiler" bölümündeki öneri sayısı notunu metnin güncel durumuna eşitler:
 * öneri kalmadıysa not (ve boş kalan bölüm başlığı) silinir, kaldıysa sayı güncellenir.
 */
export function syncProposalNote(md: string): string {
  const n = countProposals(md.replace(PROPOSAL_NOTE, ""));
  let out = md;
  if (n === 0) {
    out = out.replace(PROPOSAL_NOTE, "");
    // Başlığın altında başka içerik kalmadıysa başlığı da kaldır
    out = out.replace(/^#{1,3}\s*Tamamlanması Gereken Bilgiler\s*\n+(?=#{1,3}\s|\s*(?![\s\S]))/m, "");
  } else {
    out = out.replace(/(\[Öneri\] ile işaretlenmiş )\d+( önerilen değer)/, `$1${n}$2`);
  }
  return out.replace(/\n{3,}/g, "\n\n");
}

/**
 * Tam ekran, Word benzeri makale editörü (İP 5).
 * Kullanıcı biçimli metni doğrudan düzenler; arka planda Markdown'a çevrilir
 * (kaydetme, Word çıktısı ve proje kaydı Markdown üzerinden çalışmaya devam eder).
 */
export function ManuscriptEditor({ markdown, saving, downloading, onChange, onSave, onDownload, onClose, isDirty }: Props) {
  const [, force] = useState(0);
  // Editörün açılıştaki Markdown'ı (tablo boşlukları gibi biçim farkları normalleştirilmiş hali).
  // İlk etkileşimde tablo eklentisinin belgeyi normalleştirmesi "kaydedilmemiş değişiklik" sayılmasın diye kullanılır.
  const baseline = useRef<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit, TableKit.configure({ table: { resizable: false } }), Markdown, PlaceholderHighlight],
    content: markdown,
    contentType: "markdown",
    editorProps: { attributes: { class: "usta-doc focus:outline-none", spellcheck: "true", lang: "tr" } },
    onCreate: ({ editor }) => {
      baseline.current = normalizeEditorMarkdown(editor.getMarkdown());
    },
    onUpdate: ({ editor }) => {
      const md = normalizeEditorMarkdown(editor.getMarkdown());
      onChange(md === baseline.current ? markdown : md);
    },
    onSelectionUpdate: () => force((n) => n + 1),
    onTransaction: () => force((n) => n + 1),
  });

  // Esc ile kapat, Ctrl+S ile kaydet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editor) onSave(normalizeEditorMarkdown(editor.getMarkdown()));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, onClose, onSave]);

  if (!editor) return null;

  const Btn = ({ label, title, active, onClick, disabled }: { label: React.ReactNode; title: string; active?: boolean; onClick: () => void; disabled?: boolean }) => (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      className={`min-w-[34px] h-8 px-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-30 ${
        active ? "bg-indigo-100 text-indigo-700" : "text-stone-700 hover:bg-stone-100"
      }`}
    >
      {label}
    </button>
  );
  const Sep = () => <span className="w-px h-6 bg-stone-200 mx-1" />;
  const c = () => editor.chain().focus();

  const currentMd = normalizeEditorMarkdown(editor.getMarkdown());
  const proposalCount = countProposals(currentMd);

  // İmleçten sonraki ilk [Öneri: …] etiketini seçer ve görünür alana kaydırır (sondaysa başa döner)
  const goToNextProposal = () => {
    const hits: { from: number; to: number }[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      for (const m of node.text.matchAll(/\[Öneri:[^\[\]]*\]/g)) {
        if (m.index !== undefined) hits.push({ from: pos + m.index, to: pos + m.index + m[0].length });
      }
    });
    if (!hits.length) return;
    const after = editor.state.selection.to;
    const next = hits.find((h) => h.from >= after) ?? hits[0];
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, next.from, next.to)).scrollIntoView());
    editor.view.focus();
  };

  // Tüm önerileri onayla: etiketler kalkar, önerilen değerler metinde kalır (Ctrl+Z ile geri alınabilir)
  const acceptAll = () => {
    const next = syncProposalNote(acceptAllProposals(currentMd));
    editor.commands.setContent(next, { contentType: "markdown", emitUpdate: true });
    onChange(normalizeEditorMarkdown(editor.getMarkdown()));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-100">
      {/* Üst çubuk */}
      <div className="bg-white border-b border-stone-200 shadow-sm">
        <div className="flex items-center justify-between gap-4 px-5 py-3">
          <div className="min-w-0">
            <p className="text-sm font-black text-stone-900">Makale Editörü</p>
            <p className="text-[11px] text-stone-500">
              {isDirty ? "Kaydedilmemiş değişiklikler var" : "Tüm değişiklikler kaydedildi"} · Ctrl+S kaydet · Esc kapat
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => onSave(normalizeEditorMarkdown(editor.getMarkdown()))}
              disabled={!isDirty || saving}
              className="whitespace-nowrap text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-semibold disabled:opacity-40"
            >
              {saving ? "Kaydediliyor…" : isDirty ? "Kaydet" : "Kaydedildi"}
            </button>
            <button
              onClick={() => onDownload(normalizeEditorMarkdown(editor.getMarkdown()))}
              disabled={downloading}
              className="whitespace-nowrap text-sm bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-4 py-2 rounded-xl font-semibold disabled:opacity-40"
            >
              {downloading ? "Hazırlanıyor…" : "Word indir"}
            </button>
            <button
              onClick={onClose}
              className="whitespace-nowrap text-sm bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 px-4 py-2 rounded-xl font-semibold"
            >
              Kapat
            </button>
          </div>
        </div>

        {/* Biçimlendirme araç çubuğu */}
        <div className="flex flex-wrap items-center gap-0.5 px-5 pb-2">
          <Btn label="↶" title="Geri al (Ctrl+Z)" onClick={() => c().undo().run()} disabled={!editor.can().undo()} />
          <Btn label="↷" title="Yinele (Ctrl+Y)" onClick={() => c().redo().run()} disabled={!editor.can().redo()} />
          <Sep />
          <Btn label="Normal" title="Normal metin" active={editor.isActive("paragraph")} onClick={() => c().setParagraph().run()} />
          <Btn label="Başlık 1" title="Ana başlık" active={editor.isActive("heading", { level: 1 })} onClick={() => c().toggleHeading({ level: 1 }).run()} />
          <Btn label="Başlık 2" title="Bölüm başlığı" active={editor.isActive("heading", { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()} />
          <Btn label="Başlık 3" title="Alt başlık" active={editor.isActive("heading", { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()} />
          <Sep />
          <Btn label={<b>K</b>} title="Kalın (Ctrl+B)" active={editor.isActive("bold")} onClick={() => c().toggleBold().run()} />
          <Btn label={<i>İ</i>} title="İtalik (Ctrl+I)" active={editor.isActive("italic")} onClick={() => c().toggleItalic().run()} />
          <Sep />
          <Btn label="• Liste" title="Madde işaretli liste" active={editor.isActive("bulletList")} onClick={() => c().toggleBulletList().run()} />
          <Btn label="1. Liste" title="Numaralı liste" active={editor.isActive("orderedList")} onClick={() => c().toggleOrderedList().run()} />
          <Btn label="❝ Alıntı" title="Alıntı" active={editor.isActive("blockquote")} onClick={() => c().toggleBlockquote().run()} />
          <div className="ml-auto flex items-center gap-2 pl-3">
            {proposalCount > 0 ? (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={goToNextProposal}
                  className="h-8 px-3 rounded-lg text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100"
                  title="Sıradaki öneriye git"
                >
                  Sıradaki öneri ({proposalCount})
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={acceptAll}
                  className="h-8 px-3 rounded-lg text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700"
                  title="Tüm [Öneri: …] etiketlerini kaldırır, önerilen değerleri metinde bırakır. Ctrl+Z ile geri alınabilir."
                >
                  Tümünü onayla
                </button>
              </>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700">Onay bekleyen öneri yok</span>
            )}
          </div>
        </div>
      </div>

      {/* Sayfa */}
      <div className="flex-grow overflow-y-auto py-8 px-4">
        <div className="mx-auto max-w-[860px] bg-white shadow-md border border-stone-200 rounded-sm px-16 py-14 min-h-full">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
