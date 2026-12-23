import io
import json
import random
from pathlib import Path

import pymupdf
from PIL import Image, ImageFilter

HERE = Path(__file__).parent
SAMPLE = json.loads((HERE.parent / "src/data/sample-report.json").read_text(encoding="utf-8"))
BASE = {r["id"]: r for r in SAMPLE["results"]}
STAMP = "MADE-UP REPORT FOR TESTING - NOT A REAL PATIENT OR LAB"
COLUMNS = [40, 205, 285, 355, 440, 480]


def row(test, value=None, label=None, limits=None, previous=""):
    base = BASE[test]
    value = value or (base["op"] or "") + (base.get("valueText") or base["value"])
    printed = base["range"] or {"low": None, "high": None, "text": ""}
    low, high = limits or (printed["low"], printed["high"])
    text = f"{low}-{high}" if limits else printed["text"]
    flag = ""
    if value.replace(".", "", 1).isdigit():
        number = float(value)
        above = high is not None and (number >= high if text.startswith("<") else number > high)
        flag = "H" if above else "L" if low is not None and number < low else ""
    return base["panel"], [label or base["name"], value, base["unit"] or "", text, flag, previous]


def build(title, name, date, pages, previous=False):
    doc = pymupdf.open()
    for number, rows in enumerate(pages, 1):
        page = doc.new_page()
        y = 50

        def line(cells, font="helv", size=9):
            nonlocal y
            for x, cell in zip(COLUMNS, cells):
                page.insert_text((x, y), cell, fontname=font, fontsize=size)
            y += size + 8

        line([title], "hebo", 15)
        line([STAMP], "hebo", 8)
        line([f"Patient Name: {name}"])
        line([f"Report Date: {date}"])
        line([f"Page {number} of {len(pages)}"])
        page.draw_line((40, y - 8), (555, y - 8))
        y += 6
        line(["Test Name", "Result", "Unit", "Reference", "Flag", "Previous" if previous else ""], "hebo")
        panel = None
        for current, cells in rows:
            if current != panel:
                y += 5
                line([current], "hebo", 10)
                panel = current
            line(cells, "hebo" if cells[4] else "helv")
    return doc


def scan(doc):
    random.seed(1)
    out = pymupdf.open()
    for page in doc:
        pixels = page.get_pixmap(dpi=150, colorspace=pymupdf.csGRAY)
        image = Image.frombytes("L", (pixels.width, pixels.height), pixels.samples)
        image = image.rotate(1.2, Image.Resampling.BICUBIC, fillcolor=255).filter(ImageFilter.GaussianBlur(0.6))
        noise = Image.frombytes("L", image.size, random.randbytes(image.width * image.height))
        image = Image.blend(image, noise, 0.12)
        data = io.BytesIO()
        image.save(data, "JPEG", quality=60)
        out.new_page(width=page.rect.width, height=page.rect.height).insert_image(page.rect, stream=data.getvalue())
    return out


healthy = dict(hb="14.0", pcv="42.0", mcv="87.5", mch="29.2", mchc="33.3", alt="29", creat="0.9",
               tc="166", ldl="92", hba1c="5.3", tsh="2.1", vitd="24", urine_pus="2")
clean = [[row(i, healthy.get(i)) for i, r in BASE.items() if r["page"] == p] for p in range(1, 6)]

metabolic = [
    [row("fbs", "148", "Glucose Fasting", previous="10-May-2026 161"),
     row("hba1c", "7.4", "Glycated Haemoglobin", previous="10-May-2026 7.9"),
     row("tc", "242", "Cholesterol Total", previous="10-May-2026 251"),
     row("tg", "236", "Triglyceride"), row("hdl", "37", "HDL"),
     row("ldl", "158", "LDL", previous="10-May-2026 169"), row("vldl", "47", "VLDL"),
     row("alt", "52", "SGPT"), row("ast", "38", "SGOT"), row("tbil", "0.7", "Bilirubin Total")],
    [row("urea", "31", "Serum Urea"), row("creat", "1.1", "Creatinine"), row("uric", "7.6", "Serum Uric Acid"),
     row("microalb", "42", "Microalbumin Urine"),
     row("sodium", "137", "Na+"), row("potassium", "4.6", "K+"), row("chloride", "101", "Cl-"),
     row("urine_colour", "Yellow", "Color"), row("urine_glucose", "1+", "Sugar"),
     row("urine_protein", "Trace"), row("urine_pus", "2-4")],
]

anaemia = [[
    row("hb", "9.8", "Hemoglobin", (12, 15)), row("rbc", "4.1", "RBC", (3.8, 4.8)),
    row("pcv", "31.4", "Hematocrit", (36, 46)), row("mcv", "76.6"), row("mch", "23.9"), row("mchc", "31.2"),
    row("rdw", "16.8", "RDW"), row("wbc", "6.9", "TLC"), row("plt", "398", "Platelets"),
    row("tsh", "8.9"), row("t3", "1.0"), row("t4", "5.6"),
    row("vitd", "19", "25-OH Vitamin D"), row("b12", "168"),
]]

build("Sample Lab One", "Sample Patient A", "2026-11-02", clean).save(HERE / "1-clean-text.pdf")
build("Sample Lab Two", "Sample Patient B", "14-Nov-2026", metabolic, True).save(HERE / "2-messy-text.pdf")
scan(build("Sample Lab Three", "Sample Patient C", "03/11/2026", anaemia)).save(HERE / "3-scan.pdf")
