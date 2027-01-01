"""Friday khutab posted without a caption (2027-01-01): a title typed later as a reply to the audio, and a talk filed as a
lecture whose length matches that day's khutba video. No network. python3 tests/khutba_check.py"""
import json, os, subprocess, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from telegram_lessons import khutba_by_video  # noqa: E402

ok = 0
def check(c, m):
    global ok
    if not c: sys.exit("FAIL " + m)
    ok += 1

# 1) the whole importer on a tiny channel: audio 1517 with no caption, its title as reply 1519 three hours later
T = lambda s: str(1798000000 + s)
msgs = [
    {"id": 1515, "type": "message", "date": "2027-01-01T00:02:03", "date_unixtime": T(-52000),
     "text": "خطيب الجمعة\n\nفضيلة الشيخ حسن بن علي حدادي حفظه الله\n🕌 جامع عبدالله بن عمار حي الأندلس"},
    {"id": 1517, "type": "message", "date": "2027-01-01T14:29:00", "date_unixtime": T(0), "text": "",
     "file": "(File not included.)", "file_name": "audio.m4a", "file_size": 17000000, "media_type": "audio_file",
     "mime_type": "audio/m4a", "duration_seconds": 1200},
    {"id": 1518, "type": "message", "date": "2027-01-01T15:00:00", "date_unixtime": T(1860), "text": "",
     "file": "(File not included.)", "file_name": "audio2.m4a", "file_size": 9000000, "media_type": "audio_file",
     "mime_type": "audio/m4a", "duration_seconds": 600},
    {"id": 1519, "type": "message", "date": "2027-01-01T17:28:00", "date_unixtime": T(10740), "reply_to_message_id": 1517,
     "text": "خطبة الجمعة، نصرة الشعب اليمني وصد عدوان الحوثيين، جامع عبدالله بن عمار، ٢٣ رجب ١٤٤٨هـ"},
]
with tempfile.TemporaryDirectory() as d:
    os.makedirs(f"{d}/h_haddadi7")
    json.dump({"messages": msgs}, open(f"{d}/h_haddadi7/result.json", "w"), ensure_ascii=False)
    subprocess.run([sys.executable, str(ROOT / "tools/telegram_lessons.py")], check=True, cwd=ROOT,
                   env={**os.environ, "TELEGRAM_EXPORTS": d}, stdout=subprocess.DEVNULL)
    out = {l["id"]: l for l in json.load(open(f"{d}/lessons.json"))}
k = out["h_haddadi7-1517"]
check(k["series"] == "khutab" and not k["flags"], f"reply title makes it a khutba: {k['series']} {k['flags']}")
check("نصرة الشعب اليمني" in k["title"], "title from the reply: " + k["title"])
src = (ROOT / "tools/import_telegram.py").read_text()
ns = {"re": __import__("re")}; exec(src[src.index("def tidy"):src.index("out_lessons, skipped")], ns)   # tidy() alone (the module runs on import)
check(ns["tidy"](k["title"]) == "خطبة الجمعة: نصرة الشعب اليمني وصد عدوان الحوثيين", "house title: " + ns["tidy"](k["title"]))
check(k["hijri"] == "1448-7-23", "date from the reply: " + k["hijri"])
check("no title" in out["h_haddadi7-1518"]["flags"], "the reply names only the post it answers")

# 2) a lecture of a Friday matched by the khutba video of that day
def L(i, title, date, dur, series="lectures"):
    return {"id": f"h_haddadi7-{i}", "title": title, "series": series, "series_title": "", "section": "lectures",
            "date": date, "hijri": "", "duration_min": dur, "flags": [] if title else ["no title"]}
vids = [{"id": "O1B35Jm5Fl0", "series": "v-khutab", "title": "خطبة الجمعة ٩ رجب", "hd": "1448-7-9", "date": "2026-12-18", "duration": 1059},
        {"id": "x", "series": "v-lectures", "title": "محاضرة", "hd": "1448-7-10", "date": "2026-12-19", "duration": 2000}]
ls = [L(1485, "الاسباب الجالبة للغنى والرزق", "2026-12-18", 18.1),
      L(1486, "درس الداء والدواء", "2026-12-18", 51.6, series="daa-dawa"),   # a book lesson after Jumu'ah stays
      L(1490, "", "2026-12-18", 17.5),                                           # untitled, same length: takes the video's title
      L(1491, "كلمة", "2026-12-18", 40.0),                                       # same Friday, other length: stays
      L(1492, "محاضرة", "2026-12-19", 33.3)]                                     # not a Friday
khutba_by_video(ls, vids)
by = {l["id"][11:]: l for l in ls}
check(by["1485"]["series"] == "khutab" and by["1485"]["title"] == "خطبة الجمعة: الاسباب الجالبة للغنى والرزق", "matched: " + by["1485"]["title"])
check(by["1485"]["hijri"] == "1448-7-9", "its day from the video")
check(by["1486"]["series"] == "daa-dawa", "book lesson untouched")
check(by["1490"]["title"] == "خطبة الجمعة ٩ رجب" and not by["1490"]["flags"], "untitled takes the video title")
check(by["1491"]["series"] == "lectures" and by["1492"]["series"] == "lectures", "other lengths and days untouched")
print(f"khutba: {ok} checks pass")
