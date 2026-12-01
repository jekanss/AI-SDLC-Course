# Spec: Accessibility

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Every screen meets WCAG 2.1 AA:

- **Contrast.** The colors under [Design](design.md) meet the minimums in both modes: 4.5:1 for text, and 3:1 for large text, controls and chart marks.
- **Focus.** It's always visible: a 2 px ring, 2 px outside the element, in dark Cerulean (`#0B6E8F`) in light mode, and in Sea Green on the side menu and everywhere in dark mode (decision 17). Dialogs keep the focus inside them and give it back when they close.
- **Keyboard.** Everything works with the keyboard alone, the pipeline included. A "Skip to content" link is the first thing Tab reaches. The top bar's search box and the user menu follow the WAI-ARIA combobox and menu patterns ([`search.md`](search.md), [`account.md`](account.md)).
- **Structure.** Each page has one `h1`, landmarks (`header` for the top bar, `nav`, `main`) and a document title such as "Deals · Accountable". The sign-in screen has its own `h1`, a `main` and the title "Sign in · Accountable".
- **Forms.** Every field has a visible label. Errors are linked to their fields and announced.
- **Charts.** They have text labels and a table view (decision 4).
- **Motion.** It is kept short, and it is switched off when the system asks for reduced motion.
- **Checks.** The end-to-end tests run `@axe-core/playwright` on every screen, the sign-in screen, the search box's open results and the open user menu included, in light mode in both languages, and on every screen in dark mode in English, and fail on any violation. Spanish doesn't change the colors, so dark mode isn't checked twice.
