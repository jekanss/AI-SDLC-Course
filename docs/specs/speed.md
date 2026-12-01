# Spec: Speed

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Every screen shows its data in under a second (decision 13). To get there:

- `npm run dev` serves the built frontend: Vite's dev server sends each module separately, which took more than a second on each refresh
- the dashboard and the pipeline each take one API call
- the side menu's counts take one small call of their own, which is cached and refreshed after each change
- tables fetch one page at a time
- the frontend caches responses with TanStack Query and refreshes them after each change, without fetching a record it has just deleted
