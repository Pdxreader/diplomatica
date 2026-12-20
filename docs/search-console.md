# Google Search Console: daily sitemap submission

`.github/workflows/search-console.yml` resubmits `https://diplomatica.io/sitemap.xml`
to the Search Console property `sc-domain:diplomatica.io` every day (11:17 UTC) and
about 5 minutes after every deploy of `main`. Each run logs when Google last
downloaded the sitemap and any errors it reported.

It signs in as a Google Cloud **service account**, not as a person. Setup is one-time
and free (the Search Console API has no charge).

## One-time setup (needs the Google account that owns the Search Console property)

1. **Google Cloud project.** Open <https://console.cloud.google.com/projectcreate>,
   create a project named `diplomatica-search` (no billing account needed).
2. **Turn on the APIs.** Enable the Search Console API and the Site Verification API (<https://console.cloud.google.com/apis/library/siteverification.googleapis.com>).
   Search Console API: Open
   <https://console.cloud.google.com/apis/library/searchconsole.googleapis.com>,
   check the new project is selected at the top, and click **Enable**.
3. **Service account.** Open
   <https://console.cloud.google.com/iam-admin/serviceaccounts/create>, name it
   `sitemap-submitter`, click **Create and continue**, skip the optional role and
   user-access steps, then **Done**. Copy its email
   (`sitemap-submitter@<project-id>.iam.gserviceaccount.com`).
4. **Key.** Click the service account, **Keys > Add key > Create new key > JSON**.
   A `.json` file downloads. Treat it like a password.
   - If Google says key creation is disabled by an organization policy
     (`iam.disableServiceAccountKeyCreation`), the project sits inside an organization
     that blocks keys; create the project under "No organization" instead.
5. **Give it access in Search Console.** Open
   <https://search.google.com/search-console/users?resource_id=sc-domain%3Adiplomatica.io>,
   **Add user**, paste the service account email, permission **Owner**.
   (Submitting sitemaps needs Owner; Full is not always enough.)
   - If it says **"Failed to add user: email not found"** (a Google bug with new
     service accounts since April 2026), skip this step. On its first run the
     workflow has the service account verify the domain itself: the log prints a
     `TXT diplomatica.io google-site-verification=...` record. Add it in Cloudflare
     (DNS > Records > Add record, type TXT, name `@`, DNS only), run the workflow
     again, and the service account becomes a verified owner.
6. **GitHub secret.** Open
   <https://github.com/Pdxreader/diplomatica/settings/secrets/actions/new>, name
   `GSC_SERVICE_ACCOUNT_JSON`, paste the whole contents of the JSON file, **Add secret**.
   Then delete the downloaded file.
7. **Test.** Open
   <https://github.com/Pdxreader/diplomatica/actions/workflows/search-console.yml>,
   **Run workflow**. The log should say `Submitted https://diplomatica.io/sitemap.xml`.

## Notes

- Resubmitting tells Google the sitemap is worth re-reading; it does not force a
  crawl. What makes Google (and Bing) trust the sitemap is an accurate `<lastmod>` per
  page: each URL reports the date of the data it shows (`pageLastmod()` in
  `src/lib/lastmod.js`), and pages with no data date carry none.
- To revoke: remove the service account in Search Console (Users and permissions)
  and delete its key in Google Cloud.
- Bing and other IndexNow engines are pinged separately after each deploy
  (`.github/workflows/indexnow.yml`).
