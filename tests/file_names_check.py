"""tools/telegram_lessons.py named_by_file(): audio posted with only a file name (2026-12-03). No network. python3 tests/file_names_check.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from telegram_lessons import named_by_file, SERIES_RE, clean  # noqa: E402

ok = 0
def check(c, m):
    global ok
    if not c: sys.exit("FAIL " + m)
    ok += 1

def L(i, title, date, fn="", hd="", n=None, src="caption", dur=50.0, series="wabil"):
    return {"id": f"h_haddadi7-{i}", "title": title, "title_source": src, "series": series, "series_title": "شرح الوابل الصيب لابن القيم",
            "file_name": fn, "date": date, "hijri": hd, "lesson_number": n, "part": None, "duration_min": dur, "flags": []}

F = "شرح_الوابل_الصيب_{}_فضيلة_الشيخ_حسن_بن_علي_حدادي_الخميس_{}.m4a"
ls = [
    L(1236, "شرح الوابل الصيب لابن القيم — المجلس الخامس", "2026-10-15", hd="1448-5-4", n=5, dur=77.7),
    L(1334, "الوابل الصيب", "2026-11-19", hd="1448-6-9", dur=50.7),                                   # no number in the caption
    L(1417, "شرح الوابل الصيب ٨", "2026-12-03", F.format(8, "9_جمادى_الآخرة"), src="file name", dur=47.2),
    L(1420, "شرح الوابل الصيب ٢", "2026-12-03", F.format(2, "13_ربيع_الآخر"), src="file name", dur=77.1),
    L(1421, "شرح الوابل الصيب ٥", "2026-12-03", F.format(5, "4_جمادى_الأولى"), src="file name", dur=77.7),
    L(1422, "شرح الوابل الصيب ٧", "2026-12-03", F.format(7, "18_جمادى"), src="file name", dur=77.0),     # bare «جمادى»: the video decides
    L(1423, "شرح الوابل الصيب ١", "2026-12-03", F.format(1, "28_ربيع"), src="file name", dur=79.6),      # bare «ربيع», no video: no day
    L(1500, "شرح الوابل الصيب ٥", "2026-12-04", "شرح_الوابل_الصيب_5_فضيلة_الشيخ_حسن_بن_علي_حدادي.m4a", src="file name"),  # no day at all
]
vids = [{"series": "v-wabil", "title": "١٨ جمادى الأولى", "hd": "1448-5-18", "date": "2026-10-29"},
        {"series": "v-wabil", "n": 2, "hd": "1448-4-13", "date": "2026-10-04"}]
named_by_file(ls, vids)
by = {l["id"][11:]: l for l in ls}
check(by["1420"]["title"] == "شرح الوابل الصيب لابن القيم — المجلس الثاني" and by["1420"]["lesson_number"] == 2, "house title " + by["1420"]["title"])
check(by["1420"]["hijri"] == "1448-4-13" and not by["1420"]["flags"], "a full month name gives the day")
check(by["1422"]["hijri"] == "1448-5-18", "bare «جمادى» dated by the unnumbered video on that day: " + by["1422"]["hijri"])
check(by["1423"]["hijri"] == "" and by["1423"]["title"].endswith("المجلس الأول"), "bare «ربيع» and no video: no day guessed")
check(by["1421"]["flags"] == ["same lesson as h_haddadi7-1236"], f"re-upload of lesson 5 held: {by['1421']['flags']}")
check(by["1417"]["flags"] == ["same lesson as h_haddadi7-1334"], f"same day, unnumbered caption, same length: {by['1417']['flags']}")
check(by["1500"]["flags"] == ["same number as (check) h_haddadi7-1236"], f"no day, number already posted: {by['1500']['flags']}")
check(not by["1236"]["flags"] and by["1236"]["title"].endswith("الخامس"), "caption lessons untouched")

# a voice note whose caption is its file name (2026-12-04, الوابل 9)
v = L(1429, "شرح الوابل الصيب 9", "2026-12-04", src="caption")
v["caption"] = "شرح_الوابل_الصيب_9_فضيلة_الشيخ_حسن_بن_علي_حدادي_الخميس_23_جمادى_الآخرة_1448هـ_جامع_البيان_حي_الصفا"
named_by_file([L(1236, "شرح الوابل الصيب لابن القيم — المجلس الخامس", "2026-10-15", hd="1448-5-4", n=5), v], [])
check(v["title"] == "شرح الوابل الصيب لابن القيم — المجلس التاسع" and v["hijri"] == "1448-6-23", "caption that is a file name: " + v["title"])

# «#» in a file name no longer hides the book from the series patterns («شرح_كتاب_#الكبائر_4»)
blob = clean("شرح_كتاب_#الكبائر_4_فضيلة_الشيخ.m4a").replace("#", "")
check(next(sid for sid, _, _, rx in SERIES_RE if rx.search(blob)) == "kabair", "hashtag in a file name")
# a describing post with «[ عنوان الدرس 👇 ]» then the book line: the book, not «عنوان الدرس» (2026-12-10, الوابل 1 Rajab)
from telegram_lessons import desc_title
cap = "💥جديد💥\n\n🎙️تم التسجيل- بحمدالله تعالى 🔊\n\n[ عنوان الدرس 👇 ]\n\n📚- شرح كتاب [ الوابل الصيب ]- للإمام \" ابن القيم \" - رحمه اللّه تعالى..\n\n📋 اليوم - [ الخميس ] \" رجب \" [١٤٤٨/٧/١]"
check("عنوان" not in desc_title(cap), "«عنوان الدرس» is not a title: " + desc_title(cap))
print(f"file_names: {ok} checks pass")
