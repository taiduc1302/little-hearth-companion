import { LANGUAGES, useLanguage, type Lang } from "./i18n";

export function LanguagePicker() {
  const { lang, setLang, t } = useLanguage();
  return (
    <fieldset className="languages">
      <legend>{t("settings.language")}</legend>
      <div>
        {(Object.keys(LANGUAGES) as Lang[]).map((id) => (
          <button
            key={id}
            type="button"
            lang={id}
            aria-pressed={lang === id}
            onClick={() => setLang(id)}
          >
            {LANGUAGES[id]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
