# Spec: Language

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

- **The switcher** sits at the bottom of the side menu and shows "EN" and "ES". Its label says "Language" or "Idioma", and each option's name is in its own language ("English", "Español"). The app starts in English.
- **Remembering the choice.** The choice is kept in the browser's local storage, so it survives a refresh, a browser restart and an app restart. The frontend always runs on port 5173 (`strictPort`), so the stored choice is always found. The page's `lang` attribute follows the choice.
- **What's translated.** Everything on screen, through `react-i18next`. The shared texts are in `frontend/src/shared/i18n/<language>/common.json`, and each area's texts in its own `i18n/en.json` and `i18n/es.json`. Numbers, money, dates and relative times are formatted with the browser's `Intl` in `en-US` or `es-419`. The date picker follows the language too (decision 6).
- **What isn't.** Records are never translated, and that includes the sample data, which is in English. Statuses, stages and activity types are translated, because they're part of the interface.
- **Checks.** A unit test fails if one language file has a key the other lacks, or an empty value. In tests, a missing key makes the app throw, and the end-to-end tests check every screen in Spanish for text left in English.
