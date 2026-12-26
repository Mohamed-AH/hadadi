"""tools/youtube_sync.py: titles -> series / lesson number / Hijri date. No network. Run: python tests/youtube_sync_check.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import youtube_sync as Y

S = {"v-daa-dawa": "شرح الداء والدواء لابن القيم", "v-lectures": "محاضرات وندوات ودروس"}
cases = [
    ("شرح الداء والدواء 13 | فضيلة الشيخ حسن بن علي حدادي | الجمعة 17 جمادى الآخرة 1448هـ", {"series": "v-daa-dawa", "n": 13}, "1448-6-17"),
    ("شرح كتاب #الكبائر 6 | فضيلة الشيخ حسن بن علي حدادي | الأربعاء 15 جمادى الأخرة 1448هـ", {"series": "v-kabair", "n": 6}, "1448-6-15"),
    ("خطبة الجمعة 17 جمادى الآخرة 1448هـ | فضيلة الشيخ حسن بن علي حدادي", {"series": "v-khutab", "title": "خطبة الجمعة ١٧ جمادى الآخرة"}, "1448-6-17"),
    ("خطبة الجمعة (فضل الصدقة) | فضيلة الشيخ حسن بن علي حدادي | الجمعة 24 جمادى الآخرة 1448", {"series": "v-khutab", "title": "خطبة الجمعة: فضل الصدقة"}, "1448-6-24"),
    ("محاضرة بعنوان: الثبات | الشيخ حسن حدادي | الأحد 5/7/1448", {"series": "v-lectures", "title": "محاضرة بعنوان: الثبات"}, "1448-7-5"),
    ("شرح الوابل الصيب | فضيلة الشيخ حسن بن علي حدادي | الخميس 18 جمادى الأولى 1448هـ", {"series": "v-wabil", "title": "شرح الوابل الصيب (١٨ جمادى الأولى)"}, "1448-5-18"),
    ("شرح الأصول الثلاثة 1 | فضيلة الشيخ حسن بن علي حدادي | السبت ٣ رجب ١٤٤٨هـ", {"series": Y.slug("شرح الأصول الثلاثة"), "n": 1, "new_series": "شرح الأصول الثلاثة"}, "1448-7-3"),
    ("شرح الوابل الصيب 9 | فضيلة الشيخ حسن بن علي حدادي | الخميس 23 جمادى الآخرة1448هـ", {"series": "v-wabil", "n": 9}, "1448-6-23"),   # no space before the year (held on 11 Dec)
    ("شرح كتاب التوحيد 3 | الشيخ عبدالله البخاري", None, ""),
]
ok = fail = 0
for title, exp, hd in cases:
    got = Y.classify(title, S)
    if got == exp and (exp is None or Y.hijri_of(title) == hd): ok += 1
    else: fail += 1; print("FAIL", title, "\n  got", got, Y.hijri_of(title), "\n  exp", exp, hd)

# the Sheikh's own channel: his name -> added without it; another scholar or no name -> held; skip / hold / known ids respected
def check(name, got, exp):
    global ok, fail
    if got == exp: ok += 1
    else: fail += 1; print("FAIL", name, "\n  got", got, "\n  exp", exp)

check("own: name cut", Y.classify2("سر النجاح  وأساس الفلاح   الشيخ حسن علي حدادي", 91), ("v-fawaid", "سر النجاح وأساس الفلاح"))
check("own: abu ammar", Y.classify2("محبطات الأعمال  يستخف به كثير من الناس  الشيخ حسن علي حدادي ابو عمار", 257), ("v-fawaid", "محبطات الأعمال يستخف به كثير من الناس"))
check("own: long talk", Y.classify2("فضل العلم والعلماء وواجبات المعلمين والمعلمات الشيخ حسن حدادي", 2503), ("v-lectures", "فضل العلم والعلماء وواجبات المعلمين والمعلمات"))
check("own: khutba", Y.classify2("خطبة الجمعة فضل الصدقة الشيخ حسن بن علي حدادي", 1300), ("v-khutab", "خطبة الجمعة فضل الصدقة"))
check("own: dots", Y.classify2("ما الذي يتمناه الكافر بعد الموت؟؟.    مختارات من خطب ودروس    الشيخ   حسن بن علي حدادي", 119), ("v-fawaid", "ما الذي يتمناه الكافر بعد الموت؟"))
check("own: other scholar", Y.classify2("كلام ابن عثيمين في الصبر الشيخ حسن حدادي", 100), None)
check("own: no name", Y.classify2("هل حياتك كلها مشاكل  اسمع الحل", 184), None)
FEED = "<feed><entry><yt:videoId>aaaaaaaaaa1</yt:videoId><published>2025-03-08T22:40:43+00:00</published></entry></feed>"
check("feed: Riyadh day", Y.feed_dates(FEED), {"aaaaaaaaaa1": "2025-03-09"})
data = {"videos": [{"id": "known000001"}], "skip": ["skipped0001"], "hold": ["holding0001"]}
L = {"entries": [{"id": "aaaaaaaaaa1", "title": "سر النجاح الشيخ حسن علي حدادي", "duration": 91},
                 {"id": "aaaaaaaaaa2", "title": "أبواب جهنم الشيخ حسن علي حدادي", "duration": 121},
                 {"id": "aaaaaaaaaa3", "title": "هل حياتك كلها مشاكل", "duration": 184},
                 {"id": "known000001", "title": "x الشيخ حسن حدادي", "duration": 9},
                 {"id": "skipped0001", "title": "الفوزان", "duration": 9},
                 {"id": "holding0001", "title": "٧ مارس، ٢٠٢٤", "duration": 9}]}
added, held = Y.own_channel(data, {"known000001"}, [L], Y.feed_dates(FEED))
check("own: added", [(v["id"], v["series"]) for v in added], [("aaaaaaaaaa1", "v-fawaid"), ("aaaaaaaaaa2", "v-fawaid")])
check("own: posted", [v.get("posted") for v in data["videos"][1:]], ["2025-03-09", ""])
check("own: held", sorted(h["id"] for h in held), ["aaaaaaaaaa3", "holding0001"])
# a book lesson on the Sheikh's own channel (2026-11-28): «ربيع» the month is not Sheikh Rabi'; a lesson the recordings channel
# already has is skipped, a new one joins the book's series
check("others: month rabi", Y.OTHERS.search("الجمعة 21 ربيع الآخر 1448هـ"), None)
check("others: sheikh rabi", bool(Y.OTHERS.search("كلمة الشيخ ربيع المدخلي")), True)
d2 = {"videos": [{"id": "Da4yamkpPEk", "series": "v-daa-dawa", "n": 5, "hd": "1448-4-21", "duration": 3000}]}
L2 = {"entries": [{"id": "uQ5-T707EdI", "title": "شرح الداء والدواء 5 | فضيلة الشيخ حسن بن علي حدادي | الجمعة 21 ربيع الآخر 1448هـ", "duration": 3000},
                  {"id": "newbook0014", "title": "شرح الداء والدواء 14 | فضيلة الشيخ حسن بن علي حدادي | الجمعة 1 رجب 1448هـ", "duration": 3100}]}
a2, h2 = Y.own_channel(d2, {"Da4yamkpPEk"}, [L2], {})
check("own: book lesson", ([v["id"] for v in a2], h2, d2["videos"][-1]), (["newbook0014"], [], {"id": "newbook0014", "series": "v-daa-dawa", "n": 14, "hd": "1448-7-1", "duration": 3100}))
# a held video the team cleared ("approve"): their title and date, YouTube's length, off "hold" and "approve"
d3 = {"videos": [], "hold": ["holding0002", "holding0003"], "approve": {"holding0002": {"title": "آداب المساجد", "posted": "2026-05-09"}, "holding0003": {"title": "طويل"}}}
L3 = {"entries": [{"id": "holding0002", "title": "٩ مايو، ٢٠٢٦", "duration": 300}, {"id": "holding0003", "title": "x", "duration": 2000}]}
a3, h3 = Y.own_channel(d3, set(), [L3], {"holding0003": "2024-01-02"})
check("approve: added", (d3["videos"], h3, d3["hold"], d3["approve"]),
      ([{"id": "holding0002", "series": "v-fawaid", "title": "آداب المساجد", "posted": "2026-05-09", "duration": 300},
        {"id": "holding0003", "series": "v-lectures", "title": "طويل", "posted": "2024-01-02", "duration": 2000}], [], [], {}))
# a past live stream has no length in the listing: the approved video is asked for by itself (2026-12-01: 2 of the 5 stayed held)
d4 = {"videos": [], "hold": ["livestrm001", "livestrm002"], "approve": {"livestrm001": {"title": "حب المساكين", "posted": "2026-05-09"}, "livestrm002": {"title": "آداب المساجد"}}}
L4 = {"entries": [{"id": "livestrm001", "title": "٩ مايو، ٢٠٢٦", "duration": None}, {"id": "livestrm002", "title": "٩ مايو، ٢٠٢٦"}]}
a4, h4 = Y.own_channel(d4, set(), [L4], {}, probe=lambda v: {"livestrm001": 2400}.get(v, 0))
check("approve: live stream probed", ([(v["id"], v["series"], v["duration"]) for v in d4["videos"]], [h["id"] for h in h4], d4["hold"]),
      ([("livestrm001", "v-lectures", 2400)], ["livestrm002"], ["livestrm002"]))
check("sort key", sorted([{"hd": "1448-3-1"}, {"posted": ""}, {"posted": "2024-06-11"}], key=Y.vkey), [{"hd": "1448-3-1"}, {"posted": "2024-06-11"}, {"posted": ""}])
# 26 Dec 2026: «حداذي» (a typo in the title) still names him; a dated title gets its own title and Hijri date, not «… | فضيلة | …»
d5 = {"series": [{"id": "v-khutab", "title": "خطب"}, {"id": "v-lectures", "title": "محاضرات"}], "videos": [{"id": "oldkhutba01", "series": "v-khutab", "title": "خطبة", "hd": "1448-5-24", "duration": 1080}]}
L5 = {"entries": [{"id": "nZm8zMfIiPo", "title": "محاضرة: عناية الإسلام بالأشخاص ذوي الإعاقة | فضيلة الشيخ حسن بن علي حداذي | الخميس 23/6/1448هـ", "duration": 3300},
                  {"id": "khutbaday01", "title": "خطبة الجمعة 24 جمادى الأولى 1448هـ | فضيلة الشيخ حسن بن علي حدادي", "duration": 1083}]}
a5, h5 = Y.own_channel(d5, {"oldkhutba01"}, [L5], {})
check("own: typo in the name, dated lecture", (h5, d5["videos"][1:]),
      ([], [{"id": "nZm8zMfIiPo", "series": "v-lectures", "title": "محاضرة: عناية الإسلام بالأشخاص ذوي الإعاقة", "hd": "1448-6-23", "duration": 3300}]))
# the recordings channel respects "skip" too: al-Wabil 2 was replaced by the Sheikh's own upload and re-added on 13 Dec, which broke
# import_youtube.mjs («a skipped video is also listed»)
import io, json as J, tempfile, contextlib
with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
    J.dump({"entries": [{"id": "ypH7oI-4VLk", "title": "شرح الوابل الصيب 2 | فضيلة الشيخ حسن بن علي حدادي | الخميس 13 ربيع الآخر 1448هـ", "duration": 4627}]}, f, ensure_ascii=False)
out = io.StringIO()
with contextlib.redirect_stdout(out): Y.main(["--listing", f.name, "--dry-run"])
check("recordings channel: skipped video not re-added", J.loads(out.getvalue().strip().splitlines()[-1])["added"], [])
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import sync as SY
NODE = "file:///x/tools/import_youtube.mjs:28\n  throw new Error(...)\n\nError: a skipped video is also listed: ypH7oI-4VLk\n    at file:///x:28:29\n\nNode.js v22.23.5\n"
check("report: the error line, not the Node footer", SY.why(NODE), "Error: a skipped video is also listed: ypH7oI-4VLk")
check("report: Python traceback", SY.why("Traceback (most recent call last):\n  File x\nRuntimeError: boom\n"), "RuntimeError: boom")
check("report: plain last line", SY.why("something odd\n"), "something odd")
print(f"{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
