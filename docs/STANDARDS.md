# Coding Standards

These are the rules for code in this repo. Agents must follow them and must not edit this file.

## Writing code
- Name things clearly. A reader should understand what a function or variable does from its name.
- Keep functions short, with one purpose. If you need "and" to describe it, split it.
- Comment the why, not the what. If the code needs a long comment to be understood, rewrite the code.
- Delete unused code. Never leave it commented out.
- Don't abstract before it's needed. Build the simple version first; extract only when the same logic repeats.
- Follow the style already in the repo over your own preferences.

## What I won't accept
- New dependencies without asking first.
- Changes to files the current change doesn't need.
- Secrets, keys, tokens or URLs hardcoded in the code. They go in environment variables.
- Errors swallowed silently. Handle them or report them.
- Guessing when the spec is unclear. Ask instead.

## Tests
- Every change in behavior comes with a test.
- Test what the code does, not how it does it. A refactor that keeps behavior the same should not break tests.

## What good looks like
A change is good when it does what the spec says, nothing more, is easy to read for someone new, and passes its tests.