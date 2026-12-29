# Body Atlas

Body Atlas turns a lab report into a guided 3D tour of the body. Open a PDF, scan or photo in the page and it is read on your own device. It is one HTML file that works offline.

![Body Atlas showing a translucent 3D body beside a list of lab results](docs/overview.jpg)

> **Not medical advice.** The anatomy is illustrative, not a scan. The explanations cite public sources but haven't been reviewed by a clinician. Check every result with one.

## What it does
- Reads PDFs, scans and photos in the page, then shows each value beside a picture of its line for you to check
- Compares reports from different dates, with a date slider and a list of what changed
- Prints a one-page summary with your own questions for your doctor
- Shows a 3D body you can rotate and zoom, with organs, a skeleton, blood flow, a heartbeat and breathing
- Offers a guided tour, or lets you explore by clicking an organ or its label
- Puts each value beside the lab's range, with trends when the report has earlier readings
- Explains 93 common blood and urine tests in plain English, with sources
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
1. Open `dist/BodyAtlas.html`, then choose **Open a report** or drop a file on the page. It takes PDF, JPG, PNG and WebP.
2. Check each value against the picture of its line. Values read from a scan or photo must each be ticked before you can add them.
3. Open more reports to compare them over time. Two files with the same date are joined.
4. Choose **Save reports to a file** before you close the page. Nothing is kept otherwise. Open that file next time to carry on.

To practise first, use the made-up reports in `samples/`.

### Build a copy with your report inside
This is optional, and only reads PDFs with selectable text.
```
npm run extract -- "path/to/report.pdf" "Name or initials"
npm run extract -- "path/to/report.pdf" "Name or initials" --checked
npm run build:private
```
The first command saves nothing if any line wasn't used, so you can compare first. Add `--date=2026-11-02` if no date was found. The result is `BodyAtlas.html` in the `body-atlas-private` folder in your user folder. You can also put `portrait.jpg` or `portrait.png` there.

## Optional: MedGemma version
This separate version sends scans and photos, after asking, to a [MedGemma](https://deepmind.google/models/gemma/medgemma/) model that you run with [Ollama](https://ollama.com). It also keeps tests Body Atlas doesn't know, under **Other tests**.
```
npm run build:medgemma
npm run server
```
Open `http://127.0.0.1:8787`. Set `OLLAMA_URL` (default `http://127.0.0.1:11435`), `MEDGEMMA_MODEL` (default `medgemma2:26b`) or `PORT` to change where things run.

**Ask about my report** (in **For your doctor**) answers questions in English from the open report, after asking permission:

- Emergency, self-harm and medicine questions get a fixed reply. A word list catches most of them on the page, and a separate MedGemma check runs before anything is answered.
- Values, ranges and high or low always come from the report. Answers with a number that isn't in those results are hidden, and sentences that disagree with the report are removed.
- These checks can still miss things, and no clinician has reviewed the answers. Emergency numbers are for India. Run `node scripts/ask-trial.js` to repeat the trial of 96 made-up questions, and read every answer after changing the model or its instructions.

How pictures are read:

- The device's own reader runs first. Pages it finds too unclear are not sent, because MedGemma can make up believable results for them.
- Every row is compared with the device's own reading. Differences are marked, and you still tick each result.
- There is no login yet, so the server only accepts connections from the same computer. Add a login and HTTPS before you host it for others.

## Privacy
- In `BodyAtlas.html`, reading, checking and viewing all happen on your device. Only the optional MedGemma version can send pages or questions, and it asks first. The built page carries a rule that makes the browser block all network connections. Only clicking a source link opens a website.
- The file from **Save reports to a file** contains your results and isn't encrypted. Keep it somewhere private.
- Private files go in `body-atlas-private`, outside the project, so they aren't committed by accident. Set the `BODY_ATLAS_PRIVATE` environment variable to use another folder, and avoid ones that sync to the cloud.
- `BodyAtlas.html` built from your report contains your results. Share it only with people you trust.
- Please don't attach real reports to GitHub issues.

## Limits
- Reading from pictures makes mistakes, such as `4.8` becoming `48`. Always check. Blurry, handwritten or non-English reports won't read well.
- Only the 93 tests in `src/content/explanations.json` are recognised. Lines it can't read are listed so you can correct them.
- Lab layouts vary, so always compare the extracted results with your report.
- Dates like `03/11/2026` are read day first.
- Results with different units are never compared or converted.
- A PDF can have up to 40 pages.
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
| `src/reader/` | Turns a PDF or picture into rows of text |
| `server/` | Serves the MedGemma version and passes pages and questions to the model |
| `src/review.js` | The checking screen |
| `src/reports.js` | Several reports: joining, history, changes, saving |
| `src/summary.js` | The printed page for a doctor |
| `src/extract/` | Turns report text into data |
| `src/content/` | Test explanations and the tour script |
| `scripts/` | Reads a PDF and saves your private report |
| `samples/` | Made-up PDFs. Rebuild with `python samples/make_reports.py` (needs `pymupdf` and `pillow`) |

Built with [Three.js](https://threejs.org), [GSAP](https://gsap.com), [Vite](https://vite.dev), [PDF.js](https://mozilla.github.io/pdf.js/) and [Tesseract.js](https://tesseract.projectnaptha.com).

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
`extractReport(pages)` takes a list of page texts and returns `{ report, unreadable, pageCounts, sources, names }`. `sources` says which page and line each result came from.
A printed flag is always kept. If the lab printed a range but no flag, the value is compared with that range.
A test that appears more than once gets a unique `id`, and `testId` keeps the original for its explanation.

Dates can be `2026-11-02`, `02-Nov-2026` or `02/11/2026`, which is read day first and saved as `2026-11-02`.

## Licence
[MIT](LICENSE)
