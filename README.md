# Body Atlas

An offline 3D tour of a lab report (Three.js + GSAP), built as one `BodyAtlas.html`.
Illustrative anatomy only. Not medical advice; check every result with a clinician.

## Privacy
Real reports and photos go in `data/`, which is gitignored. This repo holds only `src/data/sample-report.json`, which is made up.

## Data shape (`src/data/schema.js`)
```json
{
  "patient": { "displayName": "A.B.", "reportDate": "2026-11-02", "pages": 4 },
  "results": [{
    "id": "hb", "name": "Haemoglobin", "panel": "CBC",
    "value": 11.2, "op": null, "unit": "g/dL",
    "range": { "low": 13, "high": 17, "text": "13-17" },
    "flag": "low", "system": "blood", "alsoAffects": ["whole-body"],
    "date": "2026-11-02", "page": 1,
    "history": [{ "date": "2026-05-10", "value": 12.4 }],
    "note": null
  }]
}
```
`system` is one of `SYSTEMS`, `flag` is one of `FLAGS`; `value` is text for non-numeric findings.

## Who builds what
- Claude: 3D scene, UI, doctor questions, WebGL fallback, single-file build, tests, integration
- T3 (Astra): report extraction, per-test explanations, wording review
- Karthik: approves each phase, runs the real report locally

## Run it
```
npm install
npm run dev
```
