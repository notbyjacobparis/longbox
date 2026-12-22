# Longbox

Magic: The Gathering and Riftbound collection app for iPhone. No computer has to stay on.

| File | What it does |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The app |
| `sw.js` | Lets it open with no signal, and keeps card images you have already seen |
| `scripts/build-data.mjs` | Collects Riftbound cards, TCGplayer prices, artists and the USD to CAD rate |
| `.github/workflows/update.yml` | Runs that script daily and publishes the site |

## Set up once

1. Put these files in a **public** GitHub repository, on the `main` branch.
2. In the repository, open Settings, then Pages. Under Source, pick **GitHub Actions**.
3. Open the Actions tab, choose "Update prices and publish", and press Run workflow.
4. On the iPhone, open the address it shows in Safari, tap Share, then Add to Home Screen.

The repository holds the app only. Your collection is stored on your phone, so use Back up in Settings.

## Undo

- In the app: every delete shows an Undo button for a few seconds. Restore loads an older backup.
- On GitHub: each change is a commit that can be reverted. Deleting the repository takes the site down.

## Sources

Magic data and images: Scryfall. Riftbound prices: TCGplayer through TCGCSV. Riftbound artists and images: Riftcodex. Exchange rate: Frankfurter.
Fan-made. Not made or endorsed by Wizards of the Coast or Riot Games.
