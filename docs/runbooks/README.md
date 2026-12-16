# ChurchOS runbook

How to keep the church website running, and what to do when something goes wrong. Commands are for **Azure Cloud Shell (Bash)** at <https://shell.azure.com>, signed in with an account that has access to the church subscription. Nothing here prints a password.

Last reviewed: 03/12/2026.

---

## 1. Where everything is

| Thing | Name / address |
|---|---|
| Website | `ca-churchos-web` — https://ca-churchos-web.yellowrock-9c9f9080.uksouth.azurecontainerapps.io |
| API (the server) | `ca-churchos-api` — health check: `…/api/health` on the API address |
| Database | PostgreSQL Flexible Server `psql-churchos-…` (private, UK South), database `churchos` |
| Secrets | Key Vault `kv-churchos-…`: `database-url`, `db-admin-password`, `jwt-access-secret`, `jwt-refresh-secret`, `graph-client-secret` |
| Images | Container registry `crchurchosrfhp424e4u2wc`, tagged with the git commit |
| Database migrations | Container Apps job `job-churchos-migrate` (runs on every deploy) |
| Logs | Log Analytics workspace `log-churchos` (kept 30 days) |
| Everything above | Resource group `rg-churchos-prod`, subscription `13172b5c-74f4-4ce7-9083-8a1f6651196a`, region UK South |
| Code | GitHub `samafeni/ChurchOS`, branch `main` |
| Email sending | Entra app registration **ChurchOS Mail** (`58f60c61-3105-4df7-a0db-4aa0825d1c88`), sends as hello@rccgcarlisle.org |

Set these once per Cloud Shell session:

```bash
RG=rg-churchos-prod
VAULT=$(az keyvault list -g $RG --query "[0].name" -o tsv)
PG=$(az postgres flexible-server list -g $RG --query "[0].name" -o tsv)
```

---

## 2. Deploying changes

- **Every push to `main` deploys automatically**: tests → build → database migrations → API → website → health check. If any step fails, nothing after it runs and the live site stays on the previous version.
- **Watch a deploy:** https://github.com/samafeni/ChurchOS/actions. GitHub emails the person who pushed if it fails.
- **Re-run a deploy** without new code: Actions → *Test and deploy* → **Run workflow** on `main`.

### Undo a bad deploy (roll back)

Preferred: revert the commit and push; the pipeline redeploys the previous code.

```bash
git revert <bad-commit> && git push https://suresammie@github.com/samafeni/ChurchOS.git main
```

Fast, while you fix it properly: point the apps back at the previous images (the tag is the previous good commit, shown on the Actions page).

```bash
GOOD=<previous-good-commit-sha>
az containerapp update -g $RG -n ca-churchos-api --image crchurchosrfhp424e4u2wc.azurecr.io/churchos-api:$GOOD -o none
az containerapp update -g $RG -n ca-churchos-web --image crchurchosrfhp424e4u2wc.azurecr.io/churchos-web:$GOOD -o none
```

Database migrations are **not** undone by a rollback. Every migration so far only adds things, so older code keeps working with the newer database.

---

## 3. Something is broken

1. **Is it the whole site or one feature?** Open the website, then the API health address. If health says `ok`, the server and database are up and the problem is in one feature.
2. **Did a deploy just happen?** Check https://github.com/samafeni/ChurchOS/actions. If the last deploy is red, the live site is still the previous version. Read the failed step. If the problem started right after a green deploy, roll back (section 2).
3. **Read the API logs** (server errors are logged with the route, never with personal data):

   ```bash
   az containerapp logs show -g $RG -n ca-churchos-api --tail 200
   az containerapp logs show -g $RG -n ca-churchos-web --tail 100
   ```

4. **Restart** (safe; takes about a minute):

   ```bash
   for APP in ca-churchos-api ca-churchos-web; do
     REV=$(az containerapp revision list -g $RG -n $APP --query "[?properties.active]|[0].name" -o tsv)
     az containerapp revision restart -g $RG -n $APP --revision $REV
   done
   ```

5. **Database down?** In the Azure portal open the PostgreSQL server → *Overview*. If it shows *Stopped*, click **Start**. If it is *Available* but the site can't reach it, check the `database-url` secret has not been changed (section 5).
6. **Emails not arriving?** Most likely the ChurchOS Mail client secret has expired (it lasts one year). See section 5.3.

### Known behaviours

- Daily jobs (greetings, appointment reminders, handovers, weekly services) run once a day from **7am UK time**, checked every 10 minutes. If the API was down at 7am, they run as soon as it is back.
- Broadcast emails go out about one every 2.5 seconds. A restart part-way through resumes where it stopped.

---

## 4. Restore the database

Azure keeps **7 days** of automatic backups and can restore to any minute within them.

1. Azure portal → the PostgreSQL server → **Restore**.
2. Choose *Point in time*, pick a time just **before** the problem (UK time is shown; check the time zone), and give the new server a name such as `psql-churchos-restore-YYYYMMDD`. Keep the same network settings.
3. When it is ready (10–20 minutes), copy its **Server name** (ending `.postgres.database.azure.com`).
4. Point the site at it by updating the connection string (the password is unchanged):

   ```bash
   NEW_HOST=<new-server-name>.postgres.database.azure.com
   OLD=$(az keyvault secret show --vault-name $VAULT -n database-url --query value -o tsv)
   NEW=$(echo "$OLD" | sed -E "s#@[^:/]+:5432#@$NEW_HOST:5432#")
   az keyvault secret set --vault-name $VAULT -n database-url --value "$NEW" -o none
   unset OLD NEW
   ```

5. Restart the API (section 3, step 4) and check the site.
6. Keep the old server for a week in case anything needs copying across, then delete it.

**Restoring loses everything entered after the restore time** (registrations, prayer requests, appointments). Note down the restore time and let staff know.

To restore a single person's record instead of the whole database, restore to a new server as above **without** switching the site over, and ask a developer to copy that record back.

---

## 5. Change passwords and keys

All secrets live only in Key Vault. The apps read them when a new revision starts, so **restart the API after any change** (section 3, step 4).

### 5.1 Sign-in keys (JWT) — every year, or at once if leaked

Changing these signs everyone out (they just sign in again).

```bash
az keyvault secret set --vault-name $VAULT -n jwt-access-secret  --value "$(openssl rand -hex 32)" -o none
az keyvault secret set --vault-name $VAULT -n jwt-refresh-secret --value "$(openssl rand -hex 32)" -o none
```

### 5.2 Database password — every year, or if leaked

Put a new password in Key Vault, then re-run the setup script, which changes the database password and rebuilds the connection string to match.

```bash
az keyvault secret set --vault-name $VAULT -n db-admin-password --value "$(openssl rand -base64 36 | tr -dc 'A-Za-z0-9' | head -c 32)Aa1" -o none
git clone https://github.com/samafeni/ChurchOS.git && cd ChurchOS
bash infrastructure/azure/deploy.sh
```

### 5.3 Email sending secret (ChurchOS Mail) — **expires every year**

If this expires, **no emails go out** (sign-up links, password resets, greetings, alerts). Check the expiry date in Entra ID → App registrations → ChurchOS Mail → Certificates & secrets, and renew a month before:

```bash
NEW=$(az ad app credential reset --id 58f60c61-3105-4df7-a0db-4aa0825d1c88 --append \
  --display-name "churchos-api $(date +%Y-%m)" --years 1 --query password -o tsv)
az keyvault secret set --vault-name $VAULT -n graph-client-secret --value "$NEW" -o none
unset NEW
```

Restart the API, send yourself a password-reset email to test, then delete the old secret in the app registration.

---

## 6. Staff access

- **Who is staff:** only accounts on `@rccgcarlisle.org` can hold admin roles. Super Admins change roles on a person's page (Admin → People → person → *Access*).
- **Current Super Admins:** Pastor Samuel Afeni, Pastor Christabel Afeni, Samuel Ejeh. Keep at least two.
- **Someone leaves:** remove their roles on their person page, then disable their Microsoft 365 account (admin.microsoft.com → Users). Disabling the mailbox alone also blocks their admin access, because it is tied to the church email.
- **Lost phone (two-step sign-in):** a Super Admin opens their person page → **Reset two-step sign-in**.
- **Require two-step sign-in for all staff:** Admin → Settings → *Require two-step sign-in for staff*.

---

## 7. Alerts

Two layers, both email the Super Admins:

1. **From the app itself (automatic):** server errors, the 7am jobs failing, broadcast emails stopping. At most one email per problem per hour. To send them elsewhere, set the API environment variable `ALERT_EMAILS` (comma-separated).
2. **From Azure (run once):** API/website restarting, server errors, database down or nearly full:

   ```bash
   git clone https://github.com/samafeni/ChurchOS.git && cd ChurchOS
   bash infrastructure/azure/alerts.sh
   ```

3. **If the whole site is down,** neither of the above can email, so add a free outside check: create an account at https://uptimerobot.com, add an *HTTP(s)* monitor for the website address and one for the API health address, every 5 minutes, alerting the Super Admins' emails.

---

## 8. Outside services: text messages, postcode search, Xero

Each one is off until its key is added, and the site works without it (texts are skipped, addresses are typed, giving reports use what is recorded here). To switch one on, in Azure Cloud Shell from the repo root:

```bash
bash infrastructure/azure/connect-service.sh twilio    # text messages (Twilio account SID, auth token, sender)
bash infrastructure/azure/connect-service.sh address   # postcode search (Ideal Postcodes API key)
bash infrastructure/azure/connect-service.sh xero      # Xero (client id and secret from developer.xero.com)
```

You type the secret; it goes straight into Key Vault. Re-run the same line to change a key. **If `deploy.sh` is ever run again, re-run these afterwards.**

Xero: the app at developer.xero.com must have the redirect address shown in Admin → Giving → Xero (`https://<website>/api/giving/xero/callback`). After the script, open that tab and press **Connect Xero**. Money received into accounts 4000–4005 and 4009 is brought in every morning (read-only).

## 9. Yearly checklist (each December)

- [ ] Renew the ChurchOS Mail secret (5.3) if it expires within 3 months.
- [ ] Rotate sign-in keys (5.1) and the database password (5.2).
- [ ] Review who has admin roles; remove anyone who has left.
- [ ] Test a restore (section 4) to a new server, look at it, then delete it.
- [ ] Re-read the privacy policy against what the site does.
- [ ] Update "Last reviewed" at the top of this page.

## 10. Two churches: Carlisle and Limelight

One codebase serves both churches. Each has its own Azure subscription,
database, website and settings, and its own release.

| | Church 1: RCCG Carlisle Prayer Chapel | Church 2: RCCG The Limelight Church |
|---|---|---|
| Deploys from | `main` (every push) | `limelight` branch (only when pushed there) |
| Settings | `packages/church-config/churches/carlisle.js` | `packages/church-config/churches/limelight.js` |
| Website wording and photos | `apps/web/src/churches/carlisle/` | `apps/web/src/churches/limelight/` |
| Infra scripts | run as they are | `CHURCH=limelight bash infrastructure/azure/<script>.sh` |

**Service times, names, pastors, codes, bank details and page wording** are
each church's own: change them in that church's files above. A change to one
church's files never shows on the other's site.

**Releasing to Limelight.** Push to `main` as usual (Carlisle updates). When
the same changes should reach Limelight too, push `main` to its branch, on
the Mac:

```
cd ~/Dev/ChurchOS && git push https://suresammie@github.com/samafeni/ChurchOS.git main:limelight
```

That runs the tests and deploys Limelight only. A fix for Limelight alone
can be committed on the `limelight` branch, then brought back into `main`.

**Database migrations change structure only.** Both churches' databases run
the same migrations, so a migration must never insert one church's people,
roles, events, sermons or wording. Use the church's config, `prisma/seed.ts`
or the admin screens instead. `test/migrations-church-neutral.spec.ts` fails
the build if a new migration names a church or inserts church data.

**Before Limelight goes live**, set the repository variable `LIMELIGHT_LIVE`
to `true`. From then on its deploy stops if `limelight.js` still has any
`TODO` value (bank details, giving links, YouTube channel and so on).
