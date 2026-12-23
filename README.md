# Body Atlas

Body Atlas turns a lab report PDF into a guided 3D tour of the body. Everything ends up in one HTML file that opens offline, so your results stay on your own computer.

![Body Atlas showing a translucent 3D body beside a list of lab results](docs/overview.jpg)

> **Not medical advice.** The anatomy is illustrative, not a scan. The explanations cite public sources but haven't been reviewed by a clinician. Check every result with one.

## What it does
- Shows a 3D body you can rotate and zoom, with organs, a skeleton, blood flow, a heartbeat and breathing
- Offers a guided tour, or lets you explore by clicking an organ or its label
- Puts each value beside the lab's range, with trends when the report has earlier readings
- Explains 50 common blood and urine tests in plain English, with sources
- Lets you search and filter results, and lists questions to take to your doctor
- Has layers, isolate, pause, reduced motion and optional narration using voices on your device
- Falls back to a clickable 2D body when 3D isn't available

![Close-up of the heart with cholesterol results pointing to it](docs/heart.jpg)

## Try it with the sample report
You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.12 or newer.

```
git clone https://github.com/Karthik99880/body-atlas.git
cd body-atlas
npm install
npm run build
```

Open `dist/BodyAtlas.html` in your browser. The patient and results in it are made up.

## Use your own report
You also need [Python 3](https://www.python.org) with PyMuPDF: `pip install pymupdf`

1. Read the PDF. This saves nothing if any line wasn't used, so you can check it first.
   ```
   npm run extract -- "path/to/report.pdf" "Name or initials"
   ```
2. Compare the page counts and unused lines with your report. Then save it:
   ```
   npm run extract -- "path/to/report.pdf" "Name or initials" --checked
   ```
3. Optional: add `portrait.jpg` or `portrait.png` to the `body-atlas-private` folder in your user folder.
4. Build your copy, then open `BodyAtlas.html` in that same folder:
   ```
   npm run build:private
   ```

To correct a result, edit `report.json` in that folder and build again.

To practise first, use `samples/2-messy-text.pdf`, which is made up.

## Privacy
- Reading the PDF, building and viewing all happen on your computer. The app makes no network requests unless you click a source link.
- Private files go in `body-atlas-private`, outside the project, so they aren't committed by accident. Set the `BODY_ATLAS_PRIVATE` environment variable to use another folder, and avoid ones that sync to the cloud.
- `BodyAtlas.html` built from your report contains your results. Share it only with people you trust.
- Please don't attach real reports to GitHub issues.

## Limits
- The PDF needs selectable text. Scans and photos can't be read yet.
- Only the 50 tests in `src/content/explanations.json` are recognised. Other lines are listed, not guessed.
- Lab layouts vary, so always compare the extracted results with your report.
- Dates like `03/11/2026` are read day first.
- Narration needs an English voice installed on the device.

## For developers
```
npm run dev
npm test
```

| Path | What it holds |
|---|---|
| `src/main.js` | Report panel, search, explanations and doctor questions |
| `src/stage.js` | Tour, result tags, toolbar and narration |
| `src/scene/` | 3D body, organ surfaces, camera and the 2D fallback |
| `src/results.js` | Range markers, trends, ordering and wording |
| `src/extract/` | Turns report text into data |
| `src/content/` | Test explanations and the tour script |
| `scripts/` | Reads a PDF and saves your private report |
| `samples/` | Made-up PDFs. Rebuild with `python samples/make_reports.py` (needs `pymupdf` and `pillow`) |

Built with [Three.js](https://threejs.org), [GSAP](https://gsap.com) and [Vite](https://vite.dev).

### Report data (`src/data/schema.js`)
```json
{
  "patient": { "displayName": "A.B.", "reportDate": "2026-11-02", "pages": 4 },
  "results": [{
    "id": "hb", "name": "Haemoglobin", "panel": "CBC",
    "value": 11.2, "valueText": "11.2", "op": null, "unit": "g/dL",
    "range": { "low": 13, "high": 17, "text": "13-17" },
    "flag": "low", "system": "blood", "alsoAffects": ["whole-body"],
    "date": "2026-11-02", "page": 1,
    "history": [{ "date": "2026-05-10", "value": 12.4 }],
    "note": null
  }]
}
```
`system` is one of `SYSTEMS`, `flag` is one of `FLAGS`; `value` is text for non-numeric findings.
For numbers, `valueText` keeps the value exactly as printed, such as `41.0`. `history` readings can carry it too.

### Explanations (`src/content/explanations.json`)
```json
{
  "hb": {
    "aliases": ["Hemoglobin", "Hb"],
    "measures": "What the test measures",
    "suggests": { "low": "What a low result may suggest", "normal": "...", "high": "..." },
    "higher": "What higher values can mean",
    "lower": "What lower values can mean",
    "step": "One practical step to improve or maintain it",
    "goal": "Lab range compared with a personal treatment goal",
    "habits": "Relevant habits",
    "supplements": "Supplement evidence",
    "risks": "Risks and cautions",
    "clinician": "When to speak to a clinician",
    "sources": [{ "title": "MedlinePlus: Hemoglobin Test", "url": "https://..." }]
  }
}
```
Keys are result ids. `suggests` needs text for each flag the test can have. `validateExplanations` checks the file.

### Extractor (`src/extract/index.js`)
`extractReport(pages)` takes a list of page texts and returns `{ report, unreadable, pageCounts }`.
A printed flag is always kept. If the lab printed a range but no flag, the value is compared with that range.
A test that appears more than once gets a unique `id`, and `testId` keeps the original for its explanation.

Dates can be `2026-11-02`, `02-Nov-2026` or `02/11/2026`, which is read day first and saved as `2026-11-02`.

## Licence
[MIT](LICENSE)
