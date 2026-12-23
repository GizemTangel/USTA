# USTA Web Arayüzü

USTA'nın React 19 + TypeScript + Vite + Tailwind CSS 4 ile yazılmış arayüzüdür. Proje hakkında ayrıntılı bilgi için kök dizindeki [README](../../README.md) dosyasına bakın.

## Çalıştırma

Kök dizinden API ile birlikte başlatmak önerilir:

```bash
npm run dev
```

Yalnızca arayüzü başlatmak için (API'nin http://localhost:3001 adresinde çalışıyor olması gerekir):

```bash
npm run dev -w web
```

## Klasörler

- `src/App.tsx`: ana sayfa ile çalışma ekranı arasındaki geçiş, model seçimi
- `src/components/PhaseSelector.tsx`: ana sayfa ("Araştırmanda hangi noktadasın?")
- `src/components/ChatView.tsx`: adımlar, sohbet ve makale önizlemesi
- `src/components/ArtifactSummary.tsx`: adım çıktılarını ham JSON yerine okunabilir kart olarak gösterir
- `src/components/ProjectsPanel.tsx`: kayıtlı projeler listesi
- `src/components/UstaMascot.tsx` ve `ustaMascotSvg.ts`: Usta maskotu (normal, düşünüyor, seviniyor hâlleri; SVG)
- `src/components/ManuscriptEditor.tsx`: TipTap tabanlı makale editörü
- `src/components/HitlModal.tsx`: çıktıları inceleme, düzeltme ve onaylama penceresi
- `src/providers.ts`: seçilebilen yapay zekâ sağlayıcıları
- `src/api.ts`: API istemcisi
- `src/index.css`: tema, renkler ve maskot animasyonları (hareket azaltma tercihine uyar)
