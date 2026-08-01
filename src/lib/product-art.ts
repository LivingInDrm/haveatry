/**
 * 商品图生成器：无任何外部图片依赖，按 (kind, seed, color) 确定性地生成 SVG。
 * 商家接入自己的图床后，把 ProductImage.url 填上即可自动覆盖这里的占位图。
 */

export type ArtKind =
  | "storage"
  | "kitchen"
  | "bedding"
  | "decor"
  | "bath"
  | "cleaning"
  | "lighting";

const KINDS: ArtKind[] = ["storage", "kitchen", "bedding", "decor", "bath", "cleaning", "lighting"];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const int = m ? parseInt(m[1], 16) : 0xc8b6a6;
  const r = clamp(((int >> 16) & 255) + amount, 0, 255);
  const g = clamp(((int >> 8) & 255) + amount, 0, 255);
  const b = clamp((int & 255) + amount, 0, 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function normalizeKind(input: string | undefined): ArtKind {
  const k = (input ?? "").toLowerCase();
  return (KINDS as string[]).includes(k) ? (k as ArtKind) : "storage";
}

type Ctx = { c: string; dark: string; light: string; rnd: () => number };

function basket({ c, dark, light }: Ctx): string {
  return `
    <path d="M245 330 L555 330 L520 596 Q516 626 486 626 L314 626 Q284 626 280 596 Z" fill="${c}"/>
    <path d="M400 330 L555 330 L520 596 Q516 626 486 626 L400 626 Z" fill="${dark}" opacity=".35"/>
    <rect x="232" y="306" width="336" height="40" rx="20" fill="${light}"/>
    <rect x="232" y="306" width="336" height="16" rx="8" fill="#ffffff" opacity=".28"/>
    ${Array.from({ length: 7 }, (_, i) => {
      const y = 372 + i * 34;
      const inset = 6 + i * 4.6;
      return `<path d="M${248 + inset} ${y} L${552 - inset} ${y}" stroke="${dark}" stroke-width="3" opacity=".3"/>`;
    }).join("")}
    <path d="M300 356 Q400 392 500 356" stroke="#ffffff" stroke-width="6" opacity=".22" fill="none"/>
  `;
}

function kitchenJar({ c, dark, light }: Ctx): string {
  return `
    <rect x="352" y="236" width="96" height="34" rx="12" fill="${dark}"/>
    <rect x="332" y="262" width="136" height="46" rx="16" fill="${light}"/>
    <path d="M318 300 Q400 286 482 300 L470 592 Q468 622 438 622 L362 622 Q332 622 330 592 Z" fill="${c}"/>
    <path d="M400 292 Q444 292 482 300 L470 592 Q468 622 438 622 L400 622 Z" fill="${dark}" opacity=".3"/>
    <rect x="348" y="352" width="26" height="200" rx="13" fill="#ffffff" opacity=".3"/>
    <rect x="356" y="430" width="188" height="0" fill="none"/>
    <path d="M330 470 Q400 456 470 470 L470 592 Q468 622 438 622 L362 622 Q332 622 330 592 Z" fill="${light}" opacity=".45"/>
  `;
}

function bedding({ c, dark, light }: Ctx): string {
  return `
    <rect x="238" y="500" width="326" height="96" rx="26" fill="${dark}"/>
    <rect x="252" y="416" width="298" height="94" rx="26" fill="${c}"/>
    <rect x="268" y="330" width="266" height="94" rx="26" fill="${light}"/>
    <path d="M268 376 Q401 348 534 376" stroke="#ffffff" stroke-width="5" opacity=".38" fill="none"/>
    <path d="M252 462 Q401 434 550 462" stroke="#ffffff" stroke-width="5" opacity=".26" fill="none"/>
    <path d="M238 546 Q401 518 564 546" stroke="#ffffff" stroke-width="5" opacity=".18" fill="none"/>
    <circle cx="330" cy="330" r="0" fill="none"/>
  `;
}

function vase({ c, dark, light, rnd }: Ctx): string {
  const stems = Array.from({ length: 3 }, (_, i) => {
    const dx = (i - 1) * 62 + (rnd() * 16 - 8);
    const tip = 176 + rnd() * 46;
    return `
      <path d="M400 400 Q${400 + dx * 0.5} ${310} ${400 + dx} ${tip}" stroke="#6f8465" stroke-width="6" fill="none" stroke-linecap="round"/>
      <ellipse cx="${400 + dx}" cy="${tip - 6}" rx="26" ry="34" fill="#7d9470" transform="rotate(${dx * 0.16} ${400 + dx} ${tip})"/>
      <ellipse cx="${400 + dx * 0.72}" cy="${tip + 74}" rx="18" ry="26" fill="#8fa681" opacity=".9" transform="rotate(${-dx * 0.2} ${400 + dx * 0.72} ${tip + 74})"/>
    `;
  }).join("");
  return `
    ${stems}
    <path d="M344 384 Q400 366 456 384 L482 552 Q486 620 400 620 Q314 620 318 552 Z" fill="${c}"/>
    <path d="M400 372 Q432 372 456 384 L482 552 Q486 620 400 620 Z" fill="${dark}" opacity=".3"/>
    <ellipse cx="400" cy="384" rx="56" ry="16" fill="${light}"/>
    <ellipse cx="400" cy="384" rx="40" ry="10" fill="${dark}" opacity=".55"/>
    <path d="M348 470 Q356 560 372 604" stroke="#ffffff" stroke-width="8" opacity=".25" fill="none"/>
  `;
}

function bathBottle({ c, dark, light }: Ctx): string {
  return `
    <rect x="378" y="204" width="44" height="60" rx="10" fill="${dark}"/>
    <path d="M422 224 L470 224 Q484 224 484 238 L484 252" stroke="${dark}" stroke-width="14" fill="none" stroke-linecap="round"/>
    <rect x="352" y="258" width="96" height="40" rx="14" fill="${light}"/>
    <path d="M330 296 L470 296 Q492 296 492 320 L492 590 Q492 622 460 622 L340 622 Q308 622 308 590 L308 320 Q308 296 330 296 Z" fill="${c}"/>
    <path d="M400 296 L470 296 Q492 296 492 320 L492 590 Q492 622 460 622 L400 622 Z" fill="${dark}" opacity=".28"/>
    <rect x="338" y="352" width="22" height="190" rx="11" fill="#ffffff" opacity=".32"/>
    <rect x="348" y="404" width="104" height="120" rx="10" fill="#ffffff" opacity=".16"/>
  `;
}

function sprayBottle({ c, dark, light }: Ctx): string {
  return `
    <path d="M296 268 L392 268 L392 300 L330 300 Z" fill="${dark}"/>
    <rect x="376" y="238" width="52" height="86" rx="14" fill="${light}"/>
    <path d="M336 320 L466 320 Q492 320 492 348 L492 588 Q492 622 458 622 L344 622 Q310 622 310 588 L310 348 Q310 320 336 320 Z" fill="${c}"/>
    <path d="M400 320 L466 320 Q492 320 492 348 L492 588 Q492 622 458 622 L400 622 Z" fill="${dark}" opacity=".26"/>
    <rect x="340" y="392" width="120" height="128" rx="12" fill="#ffffff" opacity=".2"/>
    <rect x="340" y="560" width="120" height="12" rx="6" fill="#ffffff" opacity=".24"/>
  `;
}

function lamp({ c, dark, light }: Ctx): string {
  return `
    <path d="M286 386 Q400 214 514 386 Z" fill="${c}"/>
    <path d="M400 300 Q470 320 514 386 L400 386 Z" fill="${dark}" opacity=".26"/>
    <ellipse cx="400" cy="386" rx="114" ry="20" fill="${light}"/>
    <ellipse cx="400" cy="390" rx="86" ry="13" fill="#ffe9bd" opacity=".85"/>
    <rect x="392" y="392" width="16" height="182" rx="8" fill="${dark}"/>
    <ellipse cx="400" cy="586" rx="86" ry="24" fill="${c}"/>
    <ellipse cx="400" cy="578" rx="86" ry="24" fill="${light}"/>
    <ellipse cx="400" cy="440" rx="150" ry="52" fill="#ffe9bd" opacity=".18"/>
  `;
}

const RENDERERS: Record<ArtKind, (ctx: Ctx) => string> = {
  storage: basket,
  kitchen: kitchenJar,
  bedding,
  decor: vase,
  bath: bathBottle,
  cleaning: sprayBottle,
  lighting: lamp,
};

export function productArtSvg(opts: {
  kind?: string;
  seed?: string;
  color?: string;
  size?: number;
}): string {
  const kind = normalizeKind(opts.kind);
  const seed = opts.seed ?? "1";
  const rnd = mulberry(hash(`${kind}:${seed}`));
  const base = opts.color && /^#?[0-9a-f]{6}$/i.test(opts.color) ? opts.color : "#c8b6a6";
  const c = base.startsWith("#") ? base : `#${base}`;
  const size = opts.size ?? 800;

  // 同一商品的不同图位（seed 不同）做轻微色相与角度变化，看起来像多角度实拍
  const tilt = (rnd() - 0.5) * 5;
  const tone = Math.round((rnd() - 0.5) * 26);
  const main = shade(c, tone);
  const ctx: Ctx = { c: main, dark: shade(main, -34), light: shade(main, 30), rnd };

  const bgTop = shade(main, 96);
  const bgBottom = shade(main, 58);
  const uid = hash(`${kind}${seed}${c}`).toString(36).slice(0, 6);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="${size}" height="${size}" role="img">
  <defs>
    <linearGradient id="bg${uid}" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="${bgTop}"/>
      <stop offset="100%" stop-color="${bgBottom}"/>
    </linearGradient>
    <radialGradient id="spot${uid}" cx="0.34" cy="0.24" r="0.78">
      <stop offset="0%" stop-color="#ffffff" stop-opacity=".55"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shadow${uid}" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0%" stop-color="#3b302a" stop-opacity=".34"/>
      <stop offset="100%" stop-color="#3b302a" stop-opacity="0"/>
    </radialGradient>
    <filter id="grain${uid}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${hash(seed) % 100}"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope=".055"/></feComponentTransfer>
      <feBlend in2="SourceGraphic" mode="multiply"/>
    </filter>
  </defs>
  <rect width="800" height="800" fill="url(#bg${uid})"/>
  <rect width="800" height="800" fill="url(#spot${uid})"/>
  <ellipse cx="400" cy="642" rx="230" ry="52" fill="url(#shadow${uid})"/>
  <g transform="rotate(${tilt.toFixed(2)} 400 460)">
    ${RENDERERS[kind](ctx)}
  </g>
  <rect width="800" height="800" filter="url(#grain${uid})" opacity=".5" fill="#ffffff" fill-opacity="0"/>
</svg>`;
}

/** 分类 slug → 画风。新增分类时在这里登记即可。 */
export const CATEGORY_ART: Record<string, ArtKind> = {
  storage: "storage",
  kitchen: "kitchen",
  bedding: "bedding",
  decor: "decor",
  bath: "bath",
  cleaning: "cleaning",
  lighting: "lighting",
};
