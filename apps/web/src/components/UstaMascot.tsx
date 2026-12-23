import { useId } from "react";
import { USTA_SVG, USTA_AVATAR_VIEWBOX, type UstaMood } from "./ustaMascotSvg";

interface UstaMascotProps {
  mood?: UstaMood;
  /** "avatar": yuvarlak içinde yalnızca baş; "full": tam boy karakter */
  variant?: "avatar" | "full";
  size?: number;
  className?: string;
}

const AVATAR_SVG: Record<UstaMood, string> = {
  normal: USTA_SVG.normal.replace('viewBox="0 0 240 300"', `viewBox="${USTA_AVATAR_VIEWBOX}"`),
  think: USTA_SVG.think.replace('viewBox="0 0 240 300"', `viewBox="${USTA_AVATAR_VIEWBOX}"`),
  happy: USTA_SVG.happy.replace('viewBox="0 0 240 300"', `viewBox="${USTA_AVATAR_VIEWBOX}"`),
};

/** Her örneğin gradyan kimlikleri benzersiz olsun: gizli (display:none) bir kopyadaki tanımlar diğerlerini bozmasın. */
function withUniqueIds(svg: string, uid: string): string {
  return svg.split('id="um').join(`id="um${uid}`).split("url(#um").join(`url(#um${uid}`);
}

/** USTA'nın maskotu: sohbette avatar, boş ekranlarda tam boy karakter olarak kullanılır. */
export default function UstaMascot({ mood = "normal", variant = "avatar", size = 36, className = "" }: UstaMascotProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (variant === "avatar") {
    return (
      <span
        className={`usta-mascot-avatar flex-shrink-0 ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: withUniqueIds(AVATAR_SVG[mood], uid) }}
      />
    );
  }
  return (
    <span
      className={`usta-mascot-full inline-block ${className}`}
      style={{ width: size, height: size * 1.25 }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: withUniqueIds(USTA_SVG[mood], uid) }}
    />
  );
}
