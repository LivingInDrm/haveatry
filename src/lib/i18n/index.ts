import type { Locale } from "@/lib/markets";
import { DICTIONARIES, en, type DictKey } from "./dictionaries";

export type { DictKey };

export type Translator = ((key: DictKey, vars?: Record<string, string | number>) => string) & {
  locale: Locale;
};

/** 极简 i18n：缺失的 key 自动回落到英文，模板变量用 {{name}}。 */
export function getT(locale: Locale): Translator {
  const dict = DICTIONARIES[locale] ?? {};
  const t = ((key: DictKey, vars?: Record<string, string | number>) => {
    const raw = dict[key] ?? en[key] ?? key;
    if (!vars) return raw;
    return raw.replace(/\{\{(\w+)\}\}/g, (_, k: string) =>
      vars[k] === undefined ? "" : String(vars[k]),
    );
  }) as Translator;
  t.locale = locale;
  return t;
}
