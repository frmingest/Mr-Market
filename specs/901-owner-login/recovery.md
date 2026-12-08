# Recovery: getting back in (S901-AC11)

Use this when you forgot the passphrase, or a lockout blocks you. The way back is one new hash in Railway and a
redeploy. No database command. No code change.

## What changing the hash does

The server tags every session and every failed try with a short code made from `SESSION_SECRET` and
`OWNER_PASSPHRASE_HASH`. A new hash gives a new tag. So:

- **Old sessions end.** Each gets 401 and the login screen. The rows stay in `owner_sessions`, but no row with the
  old tag works again.
- **Failure counts clear.** Rows in `login_failures` with the old tag stop counting at once, for one caller and for
  all callers. Rows older than 24 hours are removed at the next failed try. This is how you leave a 20-try global lockout.
- **The old passphrase fails** like any wrong one. That try is counted under the new tag.
- **The new passphrase signs in**, once its own limits allow it.

Changing only `SESSION_SECRET` also ends every session and clears the counts (the tag and the token hashes both
depend on it). But the passphrase stays the same, so it does not help if you forgot it. Change the hash.

Never set `TEST_OWNER_PASSPHRASE` or `SAMPLE_MODE` in production. The server refuses to start if either is set.

## Steps

1. **Make the new hash on your own machine.** From the repository root:

   ```
   cd backend && python3 -m app.auth.make_hash
   ```

   It asks twice, with no echo (it reads the passphrase with `getpass`, not from the command line). Use 16
   characters or more. It uses the standard library only and takes a second or two. It prints one line starting
   `scrypt$`. That line is the hash. Copy it. Do not paste it in chat, an issue or git.

2. **Set it in Railway.** Open the service, then Variables. Set `OWNER_PASSPHRASE_HASH` to the new line, exactly.
   The other variables stay as they are:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `SESSION_SECRET` | only if not set already (changing it ends every session): 32 or more characters, from `openssl rand -hex 32` |
   | `OWNER_PASSPHRASE_HASH` | the new line from step 1 |
   | `APP_ENV` | `production` |

3. **Redeploy** the service so it reads the new value. Wait until the deploy is healthy (`/ready`).
   If the deploy fails and its log names `OWNER_PASSPHRASE_HASH`, the line was cut or altered. Copy it again.

4. **Check it worked.** In a private window, at the service address:
   1. Type the old passphrase. It must fail, like a wrong one.
   2. Type the new passphrase. It must open the world.
   3. In a browser that was signed in before the change, reload. It must show the login screen. An API call with
      its old cookie must answer 401.
   4. If you were locked out (429), the new passphrase must now get in without waiting.

5. **Forget the old passphrase and the old hash.** Delete any copy of either.

## Run this on the test environment first

S901-AC11 is checked on the Railway test environment, never on production. Faiz runs steps 1 to 4 there, then
fills in `evidence.md` (date, test address, result). Nothing is filled in for him.

To start the check, sign in on the test address first, so there is an older session to see ended in 4.3. For 4.4,
make wrong tries from one device up to the per-caller limit (5 by default), then follow the steps. The test
environment has its own Railway variables, separate from production; set `APP_ENV=production` there too, so the
start-up refusal in step 3 is real.
