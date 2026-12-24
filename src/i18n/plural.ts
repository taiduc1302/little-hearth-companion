import type { Lang } from "./types";

type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const plural = (lang: Lang, count: number, forms: Forms): string =>
  forms[new Intl.PluralRules(lang).select(count)] ?? forms.other;
