# Body Atlas

An offline 3D tour of a lab report (Three.js + GSAP), built as one `BodyAtlas.html`.
Illustrative anatomy only. Not medical advice; check every result with a clinician.

## Open it
Double-click `dist/BodyAtlas.html`. It needs no internet or installation. This copy holds the made-up sample report.

## Use your own report
Private files stay in `body-atlas-private` in your user folder, because this project folder is inside OneDrive and could sync.
Set the `BODY_ATLAS_PRIVATE` environment variable to use another folder.

1. Install Python's PDF reader once: `pip install pymupdf`
2. Run `npm run extract -- "path/to/report.pdf" "Name or initials"` and compare the page counts and unused lines with your report.
3. Run it again with `--checked` at the end to save `report.json`. Add or correct any result there by hand.
4. Optional: put `portrait.jpg` or `portrait.png` in the same folder.
5. Run `npm run build:private`, then open `BodyAtlas.html` in that folder.

## Limits
- Scanned reports and photos can't be read yet. The PDF needs selectable text.
- Only the 50 tests in `src/content/explanations.json` are recognised. Other lines are listed, not guessed.
- Explanations come from cited public sources but haven't been reviewed by a clinician.
- The anatomy is illustrative and built in code. It is not medically exact.
- Narration needs an English voice installed on the device. Online voices are never used.
- Source links need internet when clicked.

## Privacy
Real reports and photos never belong in this repo. The reports here are made up: `src/data/sample-report.json` and the PDFs in `samples/`.
Rebuild the PDFs with `python samples/make_reports.py` (needs `pymupdf` and `pillow`).

## Data shape (`src/data/schema.js`)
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

## Explanations shape (`src/content/explanations.json`)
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

## Extractor (`src/extract/index.js`)
`extractReport(pages)` takes a list of page texts and returns `{ report, unreadable, pageCounts }`.
A printed flag is always kept. If the lab printed a range but no flag, the value is compared with that range.
A test that appears more than once gets a unique `id`, and `testId` keeps the original for its explanation.

Dates can be `2026-11-02`, `02-Nov-2026` or `02/11/2026`, which is read day first and saved as `2026-11-02`.

## Who builds what
- Claude: 3D scene, UI, doctor questions, WebGL fallback, single-file build, tests, integration
- T3 (Astra): report extraction, per-test explanations, wording review
- Karthik: approves each phase, runs the real report locally

## Run it
```
npm install
npm run dev
npm test
npm run build
```
