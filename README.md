# Sterlitee Regal Park — production build

Static production build of [sterliteeregalpark.in](https://sterliteeregalpark.in), served by Firebase Hosting
(Google Cloud project `sterlitee-website`, region asia-south1).

- `out/` — the built site (generated; do not edit by hand).
- `functions/` — the `lead` Cloud Function that stores enquiries in Firestore (`leads`) and forwards them to the CRM.
- `firebase.json`, `firestore.rules` — Hosting, rewrite `/api/lead` → `lead`, and Firestore rules (no client access).
- `docs/DEPLOY.md` — how to deploy and connect the domain.

The application source is maintained privately; this repository only holds the deployable output.
