# Spec: Sample data

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. The seed script lives in `backend/seed/` and uses a fixed random seed, so it always produces the same records. Every date is set relative to the day it runs, so the charts are always full over the last 12 months. Every record and activity in it is added by "Sample data", a `users` row nobody can sign in as (decision 19).

- **About 30 organizations** across technology, manufacturing, healthcare, retail, logistics and finance, with fictional names that don't match real companies.
- **About 150 contacts**: roughly half leads, a quarter qualified and a quarter customers. A few have no organization.
- **About 90 deals**, from $2,000 to $250,000:
  - about 30 won and 15 lost, spread over the last 12 months, with revenue won in every month
  - about 45 open, across the four open stages, some expected to close in the months ahead
  - 4 to 6 of the open deals late
  - every deal has stage changes that make sense for its stage
- **About 400 activities**:
  - 5 to 8 overdue follow-ups
  - 8 to 12 upcoming follow-ups
  - a few follow-ups already done

A second, larger data set, 1,000 contacts and 300 deals, is used only by the speed tests.
