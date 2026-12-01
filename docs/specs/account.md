# Spec: Signing in and the user menu

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Where the data and the sign-in service live is in [`deployment.md`](deployment.md). The `users` table and the token check on the API are in [`data-and-api.md`](data-and-api.md).

## Who can sign in

Everyone on the team signs in with an email and a password, through Supabase Auth. There is no sign-up page: people are added, and their password set, in Supabase's dashboard. Everyone who can sign in can do everything: there are no roles or permissions.

A person's **name** is the full name set in their user metadata in Supabase's dashboard (`full_name`), or the part of their email before the @ when there is none (decision 19). It is used for their initials and wherever a record says who added it. A name changed in Supabase's dashboard shows once that person next uses the app.

## The sign-in screen

Signed out, every address shows the sign-in screen in place of the page, with no side menu or top bar. The address stays as it was, so after signing in the person lands on the page they asked for, with its search, sort, page and filter.

The screen is the page background with one panel in the middle, 400 px wide, with 32 px of space inside. From the top:

- the wordmark, "Accountable" with its small Sea Green mark, and the tagline "Sales, kept in order" under it
- the title, **Sign in**, the page's `h1`
- **Email** and **Password** fields, both required
- the **Sign in** main button, the full width of the panel. While signing in it is disabled and says "Signing in…"
- under the button, in `ink-muted` small text: "No account? Ask the person who runs Accountable to add you."

Under the panel sits the language switcher, EN and ES, the same as in the side menu but drawn for the page background. The screen follows the stored language and theme, with no theme choice of its own.

If the email or password is wrong, a message under the fields says "The email or password is wrong." in `raspberry-text`, the password field is emptied and the focus goes back to it. If Supabase can't be reached, it says "Can't reach the sign-in service. Check your connection and try again." Both are read out by screen readers. Errors under a field (an empty field, or an email that doesn't look like one) follow the forms' rules in [`records.md`](records.md).

The document title is "Sign in · Accountable".

## Staying signed in

The browser keeps the session in its local storage, so a person stays signed in after a refresh or a browser restart until they sign out. The session is renewed in the background before its token runs out. If it can't be renewed, or the API answers that the person is signed out, the app shows the sign-in screen at the same address, with the message "Your session ended. Sign in again." What was typed in an open form is lost.

Each tab shares the same session: signing out in one tab shows the sign-in screen in the others the next time they fetch data.

## The user menu

The person's initials sit at the right of the top bar ([`frame.md`](frame.md)): the first letters of the first and last words of their name, or one letter for a single word, the same rule as a pipeline card's initials. They are a 36 px round button in the Sea Green badge's colors. Its accessible name and tooltip are "Account menu: Ana Ruiz".

It opens a menu below it, aligned to its right edge, with:

- the person's name, and their email under it in `ink-muted`
- **Theme**, with three choices: **Light** (`Sun`), **Dark** (`Moon`) and **System** (`Monitor`). The chosen one has a tick, and choosing one changes the screen at once and keeps the menu open. How the theme works is in [`dark-mode.md`](dark-mode.md)
- a line, then **Sign out** (`LogOut`)

The theme choices are a radio group in the menu (`menuitemradio`), so a screen reader hears which one is chosen. The menu opens with Enter, Space or the down arrow, moves with the arrow keys and closes with Escape, giving the focus back to the initials.

## Signing out

**Sign out** ends the session in Supabase and in the browser, empties every cached response, and shows the sign-in screen at the dashboard's address (`/`), so the next person to sign in on that browser sees nothing of the last one's screens. The language and theme stay, since they belong to the browser, not the person.

## Signing in without Supabase

The end-to-end tests, ui-check and `npm run dev:local` ([`commands.md`](commands.md)) sign in without Supabase and without anyone's real password (decision 20). The app shows the same sign-in screen, and accepts only the local test user:

| Name | Email | Password |
|---|---|---|
| Sam Taylor | `sam@example.com` | `accountable-local` |

This sign-in works only when `ACCOUNTABLE_AUTH=local` is set, which only the tests and `npm run dev:local` do. With it, the app ignores Supabase's settings even when `.env` has them: it uses a SQLite database and never contacts Supabase. It accepts the local sign-in only for requests addressed to `localhost`, `127.0.0.1` or `::1`, so it can't work on Render, and `render.yaml` never sets it.
