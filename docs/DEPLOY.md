# Deploying to Google Cloud (Firebase Hosting + Firestore)

The site is static HTML, so Firebase Hosting (Google's CDN) serves it. Enquiry forms post to
`/api/lead`, which Hosting forwards to the Cloud Function in `functions/`; it saves each enquiry in
Firestore (collection `leads`). Everything runs in one Google Cloud project.

## One-time setup

1. Create a project at <https://console.firebase.google.com> (choose "Add project" and pick or create a Google Cloud project).
2. Upgrade it to the **Blaze** (pay-as-you-go) plan. Cloud Functions need it; at this site's traffic the cost is close to zero.
3. In **Build → Firestore Database**, click **Create database**, choose **Production mode** and the **asia-south1 (Mumbai)** location.
4. On your computer:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add        # pick the project, give it the alias "default"
   ```

## Deploy

```bash
npm ci
NEXT_PUBLIC_SITE_URL=https://sterliteeregalpark.in NEXT_PUBLIC_LEAD_ENDPOINT=/api/lead npm run build
firebase deploy
```

`firebase deploy` publishes the site (`out/`), the function and the Firestore rules. Your site is then live at
`https://<project-id>.web.app`. Submit the enquiry form once and check that a document appears in
Firestore → `leads`.

## Connect your Hostinger domain (sterliteeregalpark.in)

1. Firebase console → **Hosting → Add custom domain**. Enter `sterliteeregalpark.in` and keep "Redirect www to this domain" if offered.
2. Firebase shows the DNS records it needs: usually one **TXT** record (to prove ownership) and **A** records for the bare domain. Keep that page open.
3. In Hostinger: **hPanel → Domains → your domain → DNS / Nameservers → DNS records**.
4. **Delete** the existing `A` record for `@` (and any `AAAA` for `@`) that points to Hostinger hosting. Leaving it makes the domain flip between the old and new server.
5. **Add** the records exactly as Firebase shows them (type, name, value). For `www`, add the record Firebase lists (an `A` record or a `CNAME` to `<project-id>.web.app`). Leave your `MX` (email) records alone.
6. Back in Firebase click **Verify**. DNS can take from a few minutes to a few hours. Firebase then issues the HTTPS certificate on its own (up to about 24 hours); the status turns to "Connected".
7. Keep the domain registered and renewed at Hostinger. Only DNS changes; you do not need to move the domain or cancel anything there.

## Reading the enquiries

- Firebase console → **Firestore → leads**: a live list, newest by `createdAt`.
- To get a spreadsheet, export with `gcloud firestore export` to a Cloud Storage bucket, or add the "Export Collections to BigQuery" Firebase extension.
- Fields saved: name, email, country code, mobile, source button, page URL, ad attribution (UTM / gclid) and timestamp. Browsers cannot read or write Firestore directly (`firestore.rules` denies it), only the function can.

## Deploy with Cloud Build

`cloudbuild.yaml` builds the site, tests the function, runs `firebase deploy` and then opens the `lead` Cloud Run service
(`--no-invoker-iam-check`, because the organisation policy blocks public IAM bindings). From a machine signed in to gcloud:

```bash
gcloud builds submit --project sterlitee-website --config cloudbuild.yaml
```

The Cloud Build service account needs the Firebase deploy roles (Firebase Admin) and permission to update Cloud Run services.

## Forwarding enquiries to the CRM

After saving an enquiry in Firestore, the `lead` function also sends it to the CRM (`websiteLead`) with the header
`x-webhook-key`. The key lives only in Secret Manager as **`CRM_WEBHOOK_KEY`** (create it with
`firebase functions:secrets:set CRM_WEBHOOK_KEY --project sterlitee-website`); it is never in the repository. The CRM call has an
8 second limit and can never fail the visitor's submission: the result is stored on the saved enquiry under `crm`
(`ok`, `leadId`, `status` or `error`), so a failed forward can be found in Firestore and re-sent.

## Updating the site later

Run the Deploy commands again. Once a Google service account key is stored as a GitHub secret, the same commands can run from a GitHub Action on every push.
