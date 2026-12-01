# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change:
   - the review's findings. If no review has run yet, say so in `docs/STATUS.md`, and go through its findings in a later round
   - what the person corrected: their own commits on the branch (`git log main..HEAD`) and what they asked to change
   - what the checks caught, what the Stop hook sent back, and what `docs/STATUS.md` lists as fixed or changed on the way
   - ui-check's report, if it ran
   Before counting something as a mistake, read the change's `plan.md`: the spec describes the change once it's finished, so a part of a later phase that isn't built yet isn't a mistake.
2. Write this change's mistakes in `docs/STATUS.md`, under the change, with what was done about each, if they aren't there already. That list, and the earlier changes' lists in the same file, is how a later round tells a mistake that has happened twice.
3. For a mistake that has happened twice, in this change or across changes, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, and see the check fail on the mistake before keeping it. If the new check finds the mistake elsewhere in the code, fix it there too. A check that depends on the data or today's date should set up the case that fails, rather than wait for the date that shows it.
4. Remove anything out of date.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
