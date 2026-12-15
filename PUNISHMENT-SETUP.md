# Punishment dashboard — GitHub-only setup

1. Repo Settings -> Pages -> Source: **GitHub Actions**.
2. Repo Settings -> Secrets and variables -> Actions -> add: `LITEBANS_DB_HOST`, `LITEBANS_DB_PORT`, `LITEBANS_DB_NAME`, `LITEBANS_DB_USER` (SELECT-only user), `LITEBANS_DB_PASS`.
3. Shockbyte panel: allow remote connections for that database user (allowed host `%`) — GitHub runners use changing IPs.
4. Actions tab -> "Deploy website" -> Run workflow. The "Export punishments" step must be green.
5. Data refreshes about every 10 minutes (GitHub may delay scheduled runs). Nothing is committed: the data file only exists in the deployed site.
