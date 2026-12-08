# S901 evidence

One line per manual check: its criterion ID, the date, who looked, and what they saw. Faiz or `truth-checker` adds
each line when the check is true, never before. The coverage script counts a manual criterion as covered when any
line here names its ID, so this header and the blank form below name none.

Which lines are still to come is in `tasks.md` (section "AC coverage").

## Recovery check (manual criterion 11): form for Faiz

Follow `recovery.md` on the Railway test environment. Fill these in yourself. Then add one line under "Lines"
that starts with the criterion ID.

- Date:
- Test address:
- Old passphrase failed like a wrong one (yes / no):
- New passphrase signed in (yes / no):
- Older session got 401 (yes / no):
- Failure counts cleared (yes / no / not tried):
- Result:

## Lines
