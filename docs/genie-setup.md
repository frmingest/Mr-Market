# Set up the Genie on your computer

The Genie is an AI that runs on your computer. A small program there, the helper, fetches your wishes from the game
and hands back answers. No outside company sees a figure.
Nothing here has been tried on your computer or Railway yet. Button names may differ a little.

## Before you start

- The Genie must be merged and the game redeployed. Open the game: **Menu** should show **Rub the lamp**.
- The weekend report job must have read your companies' yearly reports (`docs/railway-reports-job.md`).
  The Genie can only study a company with a read report whose year ended at most 18 months ago.
- Use a graphics card with about 12 GB of memory. The model is about a 9 GB download.

## Windows

1. Install Ollama from https://ollama.com (the Windows installer). If Aladdin already uses it, skip this.
2. Tell Ollama never to use its cloud. Start menu → **Edit environment variables for your account** → **New**.
   Name `OLLAMA_NO_CLOUD`, value `1`. Press **OK**.
3. Quit Ollama (right-click its icon by the clock → **Quit**). Start it again.
4. Open **PowerShell** and get the model:

   ```
   ollama pull qwen3:14b
   ```

5. Check Python. It must be 3.10 or newer:

   ```
   python --version
   ```

   If it is missing or older, install it from https://www.python.org. Tick **Add python.exe to PATH**.
6. Make a key. This prints 64 random characters:

   ```
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

   Copy them. The key is a password. Do not put it in a chat, an email, a file in the project or a command.
7. railway.com → the Mr Market project → the **game** service → **Variables** → **New Variable**.
   Name `GENIE_HELPER_KEY`, value: paste the key. Press **Deploy** and wait for it to finish.
8. On your computer, open **Edit environment variables for your account** again. Add two variables with **New**.
   Typing them here keeps the key out of PowerShell's history.

   | Name | Value |
   |---|---|
   | `GENIE_APP_URL` | the game's address, starting with `https://`, with nothing after the site name |
   | `GENIE_HELPER_KEY` | the same key as on Railway |

9. Get the helper. On GitHub, open `frmingest/Mr-Market` → `tools/genie_helper.py` → **Download raw file**.
   Make a folder for it alone, for example `genie` in your user folder. Move the file there.
10. Close PowerShell and open a new one, so it sees the variables. Run:

    ```
    python $HOME\genie\genie_helper.py
    ```

Leave the window open. The Genie only works while it runs.

## Linux

1. Install Ollama from https://ollama.com.
2. Tell Ollama never to use its cloud. If Ollama runs as a service (the usual install):

   ```
   sudo systemctl edit ollama.service
   ```

   Add these two lines, save, and close:

   ```
   [Service]
   Environment="OLLAMA_NO_CLOUD=1"
   ```

   Then run `sudo systemctl restart ollama`.
3. Get the model: `ollama pull qwen3:14b`
4. Check Python is 3.10 or newer: `python3 --version`
5. Make a key and copy it. The key is a password.

   ```
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```

6. On Railway, add `GENIE_HELPER_KEY` to the **game** service, as in Windows step 7.
7. Put your two settings in a file only you can read. You type the key in the editor, so shell history never holds it.

   ```
   mkdir -p ~/.config ~/genie
   install -m 600 /dev/null ~/.config/genie.env
   nano ~/.config/genie.env
   ```

   Write these two lines, with your own address and key, then save:

   ```
   GENIE_APP_URL=the game's https address
   GENIE_HELPER_KEY=the key
   ```

8. Download `tools/genie_helper.py` from GitHub (as in Windows step 9) into `~/genie`.
9. Run it:

   ```
   (set -a; . ~/.config/genie.env; python3 ~/genie/genie_helper.py)
   ```

## See that it worked

1. The window says `Genie helper started. Press Ctrl+C to stop.` and then `Ready. Waiting for a wish.`
2. In the game: **Menu** → **Rub the lamp**. The panel says **Awake**.
3. Press **Study one company** and then **Study**. The window says a wish arrived. It can take many minutes.

If answers are very slow, run `ollama ps` while he studies. `100% GPU` is right. If part of it says `CPU`,
close other programs that use the graphics card.

## What each line in the window means

The helper says a line once, not every half minute.

| Line | What it means, and what to do |
|---|---|
| `Genie helper started. Press Ctrl+C to stop.` | The settings were accepted. |
| `Ready. Waiting for a wish.` | All is well. |
| `A wish arrived. Studying. This can take many minutes.` | He is reading a company. |
| `Handed in.` | The answer reached the game. |
| `Ollama is not running.` | Start Ollama. |
| `The model is missing.` | Run `ollama pull qwen3:14b`. |
| `The model runs somewhere else, not on this computer. It is refused.` | The model is a cloud or remote one. Get `qwen3:14b` as above. |
| `The app cannot be reached. Trying again.` | Check your internet, the game's address and that Railway is up. |
| `The app's certificate is not trusted. Nothing is sent. Trying again.` | Check the address and your computer's clock. If it stays, stop and tell me. |
| `The app refused the key: the key is not the same as the app's. Trying again later.` | Put the same key in both places. It tries again after 5 minutes, or restart it. |
| `The app is showing the sample town. It asks nothing.` | The game runs in sample mode. There is no lamp there. |
| `The app sent something that cannot be used. Trying again.` | If it stays, tell me. |
| `It did not work. Ollama took too long.` | He gave up after 25 minutes. Check `ollama ps`. |
| `It did not work. Ollama could not answer.` | Check Ollama is running, then press **Study** again. |
| `It did not work. The answer was cut short.` | Press **Study** again. |
| `It did not work. The answer had the wrong shape.` | Press **Study** again. |
| `The app cannot be reached to hand in. Trying again.` | It keeps trying for about six minutes. |
| `Could not hand in. The app will give up on this wish.` | Press **Study** again later. |
| `The app no longer waits for that answer.` | The wish was too old or removed. Nothing to do. |
| `Something went wrong (` a name `). Trying again.` | If it stays, send me that line. |
| `Stopped.` | You pressed Ctrl+C. |

If it stops at once, it names the setting to fix:

| Line | Fix |
|---|---|
| `Set GENIE_APP_URL to the game's https address.` | Add the variable. On Windows, open a new PowerShell. |
| `GENIE_APP_URL must start with https://` or `GENIE_APP_URL is not a plain address.` | Use only `https://` and the site name. |
| `Set GENIE_HELPER_KEY: 32 or more letters and digits, the same as the app's.` | Add the key, the whole of it. |
| A line about `GENIE_OLLAMA_MODEL` or `GENIE_OLLAMA_URL` | You do not need these two. Delete them. |

## Stop it

Press **Ctrl+C** in its window. After two minutes the game says your computer is asleep. A wish waits.
To start again, run the same command.

## Switch it off

1. Railway → the game service → **Variables** → delete `GENIE_HELPER_KEY`. Deploy.
2. Stop the helper. On your computer, delete the two variables (Windows) or `~/.config/genie.env` (Linux).

The panel then says `The lamp is cold. No helper is set up.` Stored readings still open.

## Change a leaked key

Do this if anyone may have seen the key.

1. Make a new key, as above.
2. Railway → the game service → **Variables** → replace `GENIE_HELPER_KEY`. Deploy. The old key stops working then.
3. Put the new key on your computer, where you put the old one.
4. Stop the helper. Open a new window and start it again.
