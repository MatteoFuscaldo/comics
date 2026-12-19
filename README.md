# The Pull List — Chat-Powered Comic "For You" & Reading Archive

A local, zero-API comic book recommendation page and reading tracker powered directly through chat with **Gemini Neon**.

## How the Workflow Works

1. **Tell Gemini Neon what you've read** (titles, rough ratings, what worked or didn't) and **what you're craving next** (mood, pacing, genres, art style, format).
2. Gemini Neon reads and updates `comics.json` with your history, taste profile, and curated recommendations (with personalized *"Why For You"* rationales and *"Because You Read"* connections), then runs `python3 sync.py` to refresh `comics-data.js`.
3. **Open or refresh the page** to browse your personalized comic rack, mark titles onto your Pull List, log reads, or copy ready-made chat prompts back into your conversation.

---

## Opening the Page

### Option A: Live Two-Way Sync (Recommended)
Run the lightweight Python 3 local server from `/Users/matteo/dev/comics`:

```bash
python3 server.py
```

Then open [http://127.0.0.1:8787](http://127.0.0.1:8787).
- Changes you make in the UI (adding to Pull List, marking a comic Read with a rating/note, dismissing picks, updating your craving) save directly back to `comics.json` and `comics-data.js`.
- Optional custom port: `python3 server.py 9000`.

### Option B: Direct File Viewing (`file://`)
Double-click `index.html` (or open `file:///Users/matteo/dev/comics/index.html`).
- Works offline with zero server via `comics-data.js`.
- Remember to run `python3 sync.py` after manual edits to `comics.json` (Gemini Neon runs this automatically after updating `comics.json` in chat).
- UI changes made in `file://` mode persist in `localStorage` until `comics.json` gets a newer `_meta.updatedAt`, and can be exported via **Export comics.json**.

### Option C: Phone / PWA via Private Vault (Public Shell + Private Data Repo)
Your personal reading list stays completely private in a separate **private** GitHub repository (`MatteoFuscaldo/comics-private`), while the public GitHub Pages site (`MatteoFuscaldo/comics`) serves only the empty app shell behind an unlock gate:

1. Open [https://matteofuscaldo.github.io/comics/](https://matteofuscaldo.github.io/comics/) on your phone.
2. Add it to your Home Screen (**Safari:** Share → *Add to Home Screen*; **Chrome:** Menu → *Install app* / *Add to Home screen*).
3. **One-time unlock:**
   - Create a fine-grained GitHub Personal Access Token scoped **only** to `MatteoFuscaldo/comics-private` with **Contents: Read and write**.
   - Paste it into the **Private Vault** unlock screen (owner/repo/branch/path are pre-filled to `comics-private`).
   - Optionally set a **Device Access Code** so reopening the app asks for a short PIN instead of exposing your list directly. Both the token and the salted SHA-256 PIN hash stay solely in that browser's `localStorage`.
4. **Mac sync workflow with chat:**
   - Before updating recommendations in chat: `git -C data pull`
   - After updating `data/comics.json` and running `python3 sync.py`:
     `git -C data commit -am "Update comics.json" && git -C data push`
   - Connected phones pull the update automatically via the GitHub API.

---

## `comics.json` Schema Reference

```json
{
  "_meta": {
    "schemaVersion": 1,
    "updatedAt": "2026-11-22T16:00:00+01:00",
    "workflow": "Update this file via chat, then run `python3 sync.py` to refresh comics-data.js for file:// viewing."
  },
  "profile": {
    "readerName": "Reader",
    "currentCraving": "",
    "editorialNote": "",
    "favoriteGenres": [],
    "favoriteThemes": [],
    "favoriteCreators": [],
    "preferredFormats": [],
    "avoid": []
  },
  "recommendations": [
    {
      "id": "rec-example",
      "title": "Comic Title",
      "subtitle": "Optional series tagline",
      "creators": { "writer": "Writer Name", "artist": "Artist Name" },
      "publisher": "Image Comics",
      "year": 2015,
      "format": "Complete Series (32 issues)",
      "length": "6 TPBs",
      "genres": ["Sci-Fi", "Drama"],
      "vibes": ["Atmospheric", "Emotional"],
      "matchScore": 95,
      "shelf": "top-pick",
      "pitch": "Spoiler-free premise and hook.",
      "whyForYou": "Personalized rationale tying directly to the reader's history and current craving.",
      "becauseYouRead": ["hist-id-or-title"],
      "status": "suggested",
      "addedAt": "2026-11-22",
      "cover": {
        "bg": "#1B263B",
        "accent": "#FFD60A",
        "ink": "#FFFFFF",
        "badge": "PICK #1",
        "motif": "cosmic",
        "imageUrl": null
      }
    }
  ],
  "history": [
    {
      "id": "hist-example",
      "title": "Comic Title",
      "creators": { "writer": "Writer Name", "artist": "Artist Name" },
      "publisher": "Vertigo",
      "year": 2012,
      "format": "Ongoing / TPB",
      "status": "read",
      "rating": 5,
      "dateRead": "2026-11",
      "genres": ["Sci-Fi", "Space Opera"],
      "vibes": ["Character-Driven", "Inventive"],
      "notes": "What the reader thought.",
      "favoriteElement": "Character chemistry & worldbuilding",
      "cover": {
        "bg": "#E63946",
        "accent": "#FFD60A",
        "ink": "#141414",
        "badge": "5★ FAV",
        "motif": "burst",
        "imageUrl": null
      }
    }
  ]
}
```

### Valid Enum Values
- `history[].status`: `"read"` | `"reading"` | `"want-to-read"` | `"dropped"`
- `recommendations[].shelf`: `"top-pick"` | `"mood-match"` | `"deep-cut"` | `"wildcard"`
- `recommendations[].status`: `"suggested"` | `"watchlist"` | `"dismissed"`
- `cover.motif`: `"burst"` | `"stripes"` | `"halftone"` | `"noir"` | `"cosmic"` | `"grid"`
