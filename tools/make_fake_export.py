"""Make fake Instagram exports with KNOWN answers. No real data is used.

Run:  python tools/make_fake_export.py

Writes to fake-data/:
  fake-export-full.zip         4 chats + followers + profile + some fake media
  fake-export-single-chat.zip  1 chat, no follower data, no profile
  fake-export-html.zip         wrong format, the website must explain what to do
  fake-export-followers.zip    only followers and following, no chats
  fake-export-followers-html.zip  the same in the wrong format
  fake-export-part-1.zip       the full export split in two, to upload together
  fake-export-part-2.zip
  expected.json                the right answers, used later by the tests

The answers in EXPECTED are worked out by hand from the plan in main_chat().
check() then reopens the zip, counts everything again, and stops if they differ.
"""
import json
import re
import statistics
import sys
import zipfile
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "fake-data"
SOFIA_WINTER = timezone(timedelta(hours=2))  # all dates are in winter: always UTC+2
ME, MARIA, IVAN = "Alex Demo", "Мария Тестова", "Ivan Testov"
HEART, HEART_PLAIN = "\u2764\ufe0f", "\u2764"  # look alike, but stored differently

EXPECTED = {
    "timezone": "Europe/Sofia",
    "me": ME,
    "conversation_gap_hours": 6,
    "main_chat": {
        "title": MARIA,
        "messages": {"me": 91, "them": 102},
        "conversation_starts": {"me": 25, "them": 18},
        "median_reply_seconds": {"me": 120, "them": 480},
        "busiest_hour": {"hour": 21, "messages": 112},
        # ❤️ and ❤ must be added together, otherwise 😂 wrongly wins
        "top_emoji": [["❤", 40], ["😂", 24], ["🇧🇬", 16], ["👍🏽", 12]],
        # whole words, any case, not inside links
        "words": {
            "me": {"кафе": 24, "mnogo": 16, "кафенце": 12},
            "them": {"утре": 24, "library": 16, "кафе": 0},
        },
        "active_days": 42,
        "first_day": "2026-01-05",
        "last_day": "2026-02-15",
        "busiest_day": {"day": "2026-02-14", "messages": 6},
        "weekdays": [28, 28, 28, 27, 27, 29, 26],  # Monday first
        "months": [["2026-01", 125], ["2026-02", 68]],
        "word_total": {"me": 318, "them": 388},
        "emoji_total": {"me": 36, "them": 57},
        "types": {"me": {"text": 89, "audio": 1, "sticker": 1},
                  "them": {"text": 100, "photo": 1, "share": 1}},
        "longest_streak_days": 42,
    },
    "tie_chat": {"title": IVAN, "messages": {"me": 6, "them": 6}},
    "one_to_one_chats": 3,
    "group_chats": 1,
    # Follow date in each list: see FOLLOWING and FOLLOWERS below. None: date unknown.
    "follow": {
        "followers": 9,
        "following": 12,
        "dont_follow_me": [["fake.brand", "2022-11-11"], ["fake.cafe", "2024-09-09"], ["fake.museum", "2023-02-02"],
                           ["fake.runner", None], ["fake.singer", "2025-07-07"]],
        "i_dont_follow": [["fake.fan1", "2025-08-01"], ["fake.fan2", None]],
        "mutual": [["fake.friend1", "2024-02-01"], ["fake.friend2", "2025-06-20"], ["fake.friend3", "2025-01-05"],
                   ["fake.friend4", "2025-03-04"], ["fake.friend5", None], ["ivan_testov", "2024-01-20"],
                   ["maria.testova", "2023-05-01"]],
    },
}

# When I followed them, and when they followed me. None: the export has no date.
FOLLOWING = {
    "maria.testova": "2023-05-01", "ivan_testov": "2024-01-15", "fake.friend1": "2024-02-01",
    "fake.friend2": "2024-06-20", "fake.friend3": "2025-01-05", "fake.friend4": "2025-03-03", "fake.friend5": None,
    "fake.brand": "2022-11-11", "fake.singer": "2025-07-07", "fake.cafe": "2024-09-09",
    "fake.museum": "2023-02-02", "fake.runner": None,
}
FOLLOWERS = {
    "maria.testova": "2023-04-20", "ivan_testov": "2024-01-20", "fake.friend1": "2024-02-01",
    "fake.friend2": "2025-06-20", "fake.friend3": "2024-12-31", "fake.friend4": "2025-03-04",
    "fake.friend5": "2025-05-05", "fake.fan1": "2025-08-01", "fake.fan2": None,
}


def message(sender, when, text=None, **extra):
    m = {"sender_name": sender, "timestamp_ms": int(when.timestamp() * 1000)}
    if text is not None:
        m["content"] = text
    return {**m, **extra}


def main_chat():
    """40 normal days, then 2 days full of tricky cases."""
    msgs = []
    for d in range(40):
        kind = d % 5                         # 0, 1, 2: I start (24 days). 3, 4: Maria starts (16 days)
        hour = [21, 21, 18, 21, 9][kind]
        t = datetime(2026, 1, 5, hour, 10, tzinfo=SOFIA_WINTER) + timedelta(days=d)
        heart = HEART if d % 2 == 0 else HEART_PLAIN
        love = [{"reaction": "😍", "actor": MARIA}, {"reaction": "😍", "actor": ME}]  # not typed emoji

        def say(sender, wait, text, **extra):
            nonlocal t
            t += timedelta(seconds=wait)
            msgs.append(message(sender, t, text, **extra))

        if kind <= 2:
            say(ME, 0, "Кафе и разходка?" if d % 2 else "Да пием кафе, и да поговорим!", reactions=love)
            say(ME, 30, f"аз съм тук {heart}")
            say(MARIA, 480, "Не мога, утре? 😂")
            say(MARIA, 20, "и да ми пишеш")
            say(ME, 120, "ok, едно кафенце" if d % 2 == 0 else "ok, do it 👍🏽")
        else:
            say(MARIA, 0, "I am at the library, are you there?", reactions=love)
            say(MARIA, 30, f"ti li si {heart}")
            say(ME, 120, "da, mnogo sum umoren")
            say(MARIA, 480, "и аз 🇧🇬")

    # Tricky day 1: things that count, and things that must not.
    noon = datetime(2026, 2, 14, 12, 0, tzinfo=SOFIA_WINTER)
    at = lambda minute: noon + timedelta(minutes=minute)
    msgs += [
        message(MARIA, at(0), photos=[{"uri": "photos/1.jpg", "creation_timestamp": 1771063200}]),
        message(ME, at(1), audio_files=[{"uri": "audio/1.mp4", "creation_timestamp": 1771063260}]),
        message(MARIA, at(2), "Maria sent an attachment.", share={"link": "https://example.com/reel/1"}),
        message(ME, at(3), sticker={"uri": "stickers/1.webp"}),
        message(ME, at(4), "Liked a message"),                               # does not count
        message(MARIA, at(5), f"Reacted {HEART} to your message "),          # does not count
        message(ME, at(6), "Alex started a video call", call_duration=0),    # does not count
        message(ME, at(7), is_unsent=True),                                  # does not count
        message(MARIA, at(8), "The call ended early, or he unsent a message?"),  # normal text
        message(MARIA, at(9), "виж https://example.com/кафе/кафе"),          # word is inside a link
    ]
    # Tricky day 2: 5 h of silence is a slow reply, 7.5 h is a new conversation.
    day = datetime(2026, 2, 15, tzinfo=SOFIA_WINTER)
    msgs += [
        message(ME, day + timedelta(hours=8), "добро утро"),
        message(MARIA, day + timedelta(hours=13), "hey"),
        message(MARIA, day + timedelta(hours=20, minutes=30), "работя 👩‍💻"),
    ]
    return msgs


def tie_chat():
    msgs = []
    for d in range(6):
        t = datetime(2026, 1, 10 + d, 17, 0, tzinfo=SOFIA_WINTER)
        msgs += [message(ME, t, "kade si be"), message(IVAN, t + timedelta(minutes=3), "idvam sled malko")]
    return msgs


def small_chat(*senders):
    t = datetime(2026, 1, 20, 15, 0, tzinfo=SOFIA_WINTER)
    return [message(s, t + timedelta(minutes=i), "fake message") for i, s in enumerate(senders)]


def break_text(value):
    """Copy Instagram's encoding bug: each UTF-8 byte is saved as its own character."""
    if isinstance(value, str):
        return value.encode("utf-8").decode("latin-1")
    if isinstance(value, list):
        return [break_text(v) for v in value]
    if isinstance(value, dict):
        return {k: break_text(v) for k, v in value.items()}
    return value


def write_zip(name, chats, extra_json=None, media=0):
    path = OUT / name
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        def add(inner_path, data):
            info = zipfile.ZipInfo(inner_path, (2026, 2, 16, 12, 0, 0))  # fixed date: same zip each run
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data)

        def add_json(inner_path, obj):
            add(inner_path, json.dumps(break_text(obj), indent=2))

        for folder, title, people, msgs in chats:
            newest_first = sorted(msgs, key=lambda m: -m["timestamp_ms"])
            for n, start in enumerate(range(0, len(newest_first), 100), 1):  # long chats use several files
                add_json(f"your_instagram_activity/messages/inbox/{folder}/message_{n}.json", {
                    "participants": [{"name": p} for p in people],
                    "messages": newest_first[start:start + 100],
                    "title": title,
                    "thread_path": f"inbox/{folder}",
                })
        for inner_path, obj in (extra_json or {}).items():
            add_json(inner_path, obj)
        for i in range(media):  # the website must skip these
            add(f"media/posts/202601/fake_{i}.jpg", b"not a real photo " * 5000)
    return path


def write_html_zip(name, inner_path):
    """What you get when you choose HTML instead of JSON."""
    with zipfile.ZipFile(OUT / name, "w") as z:
        z.writestr(zipfile.ZipInfo(inner_path, (2026, 2, 16, 12, 0, 0)), "<html><body>fake</body></html>")


def split_zip(path):
    """Put every second file in part 1 and the others in part 2, like a large export."""
    with zipfile.ZipFile(path) as whole:
        for part in (1, 2):
            with zipfile.ZipFile(OUT / f"fake-export-part-{part}.zip", "w", zipfile.ZIP_DEFLATED) as z:
                for info in whole.infolist()[part - 1::2]:
                    z.writestr(info, whole.read(info))


def follow_files():
    url = "https://www.instagram.com/"
    base = "connections/followers_and_following/"

    def noon(date):
        return int(datetime.fromisoformat(date + "T12:00+00:00").timestamp()) if date else 0

    return {
        base + "following.json": {"relationships_following": [
            {"title": u, "string_list_data": [{"href": url + "_u/" + u, "timestamp": noon(d)}]}
            for u, d in FOLLOWING.items()]},
        base + "followers_1.json": [
            {"title": "", "media_list_data": [],
             "string_list_data": [{"href": url + u, "value": u, "timestamp": noon(d)}]}
            for u, d in FOLLOWERS.items()],
    }


def check_follow(path):
    """Read the follower files from the finished zip and compare them again."""
    dates = {}
    with zipfile.ZipFile(path) as z:
        for p in z.namelist():
            if "followers_and_following" not in p:
                continue
            data = json.loads(z.read(p))
            rows = data if isinstance(data, list) else data["relationships_following"]
            dates[p.rsplit("/", 1)[1]] = {
                r["title"] or r["string_list_data"][0]["value"]: r["string_list_data"][0]["timestamp"] for r in rows}
    i_follow, follow_me = dates["following.json"], dates["followers_1.json"]

    def rows(names, stamp):
        return [[n, datetime.fromtimestamp(stamp(n), timezone.utc).date().isoformat() if stamp(n) else None]
                for n in sorted(names)]

    found = {
        "followers": len(follow_me),
        "following": len(i_follow),
        "dont_follow_me": rows(i_follow.keys() - follow_me.keys(), i_follow.get),
        "i_dont_follow": rows(follow_me.keys() - i_follow.keys(), follow_me.get),
        "mutual": rows(i_follow.keys() & follow_me.keys(),
                       lambda n: max(i_follow[n], follow_me[n]) if i_follow[n] and follow_me[n] else None),
    }
    problems = [f"{k}: expected {v}, found {found[k]}" for k, v in EXPECTED["follow"].items() if found[k] != v]
    if problems:
        sys.exit(f"{path.name}: follower lists do NOT match:\n  " + "\n  ".join(problems))
    print(f"OK  {path.name}: follower lists")


def check(path):
    """Read the finished zip and count again, without using the plan above."""
    msgs = []
    fix = lambda s: s.encode("latin-1").decode("utf-8")
    with zipfile.ZipFile(path) as z:
        for p in z.namelist():
            if "/inbox/mariya" in p:
                msgs += json.loads(z.read(p))["messages"]
    msgs.sort(key=lambda m: m["timestamp_ms"])

    count, starts, hours, emoji = Counter(), Counter(), Counter(), Counter()
    replies, words, days = {"me": [], "them": []}, {"me": Counter(), "them": Counter()}, set()
    per_day, weekdays, months = Counter(), [0] * 7, Counter()
    word_total, emoji_total = Counter(), Counter()
    types = {"me": Counter(), "them": Counter()}
    previous = None
    for m in msgs:
        text = fix(m.get("content", ""))
        if m.get("is_unsent") or "call_duration" in m or text == "Liked a message" or text.startswith("Reacted "):
            continue
        who = "me" if fix(m["sender_name"]) == ME else "them"
        seconds = m["timestamp_ms"] / 1000
        when = datetime.fromtimestamp(seconds, SOFIA_WINTER)
        count[who] += 1
        hours[when.hour] += 1
        days.add(when.date())
        per_day[when.date().isoformat()] += 1
        weekdays[when.weekday()] += 1
        months[when.strftime("%Y-%m")] += 1
        kinds = {"photos": "photo", "audio_files": "audio", "sticker": "sticker", "share": "share"}
        types[who][next((name for key, name in kinds.items() if key in m), "text")] += 1
        if previous is None or seconds - previous[1] > 6 * 3600:
            starts[who] += 1
        elif previous[0] != who:
            replies[who].append(seconds - previous[1])
        previous = (who, seconds)
        if "share" not in m:
            found_words = re.findall(r"\w+", re.sub(r"https?://\S+", " ", text).lower())
            words[who].update(found_words)
            word_total[who] += len(found_words)
            emoji_total[who] += sum(text.count(e) for e in ["❤", "😂", "🇧🇬", "👍🏽", "👩‍💻"])
            for e, _ in EXPECTED["main_chat"]["top_emoji"]:
                emoji[e] += text.count(e)

    longest = run = 0
    for day in sorted(days):
        run = run + 1 if day - timedelta(days=1) in days else 1
        longest = max(longest, run)

    want = EXPECTED["main_chat"]
    hour, hour_count = hours.most_common(1)[0]
    found = {
        "title": MARIA,
        "messages": dict(count),
        "conversation_starts": dict(starts),
        "median_reply_seconds": {k: statistics.median(v) for k, v in replies.items()},
        "busiest_hour": {"hour": hour, "messages": hour_count},
        "top_emoji": [list(pair) for pair in emoji.most_common()],
        "words": {who: {w: words[who][w] for w in want["words"][who]} for who in words},
        "active_days": len(days),
        "first_day": min(per_day),
        "last_day": max(per_day),
        "busiest_day": dict(zip(("day", "messages"), per_day.most_common(1)[0])),
        "weekdays": weekdays,
        "months": [list(pair) for pair in sorted(months.items())],
        "word_total": dict(word_total),
        "emoji_total": dict(emoji_total),
        "types": {who: dict(c) for who, c in types.items()},
        "longest_streak_days": longest,
    }
    problems = [f"{k}: expected {want[k]}, found {found[k]}" for k in want if found[k] != want[k]]
    if problems:
        sys.exit(f"{path.name} does NOT match the expected answers:\n  " + "\n  ".join(problems))
    print(f"OK  {path.name}  ({path.stat().st_size // 1024} KB)")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    OUT.mkdir(exist_ok=True)
    maria = ("mariyatestova_1000000001", MARIA, [MARIA, ME], main_chat())
    chats = [
        maria,
        ("ivantestov_1000000002", IVAN, [IVAN, ME], tie_chat()),
        ("fakegroup_1000000003", "Fake Group 🎉", [MARIA, IVAN, ME], small_chat(MARIA, IVAN, ME, IVAN)),
        ("instagramuser_1000000004", "Instagram User", ["Instagram User", ME], small_chat("Instagram User", ME)),
    ]
    profile = {"personal_information/personal_information/personal_information.json": {
        "profile_user": [{"string_map_data": {"Username": {"value": "alex.demo"}, "Name": {"value": ME}}}]}}

    full = write_zip("fake-export-full.zip", chats, {**follow_files(), **profile}, media=5)
    single = write_zip("fake-export-single-chat.zip", [maria])
    followers = write_zip("fake-export-followers.zip", [], follow_files())
    check(full)
    check(single)
    check_follow(full)
    check_follow(followers)
    write_html_zip("fake-export-html.zip", "your_instagram_activity/messages/inbox/mariyatestova_1000000001/message_1.html")
    write_html_zip("fake-export-followers-html.zip", "connections/followers_and_following/followers_1.html")
    split_zip(full)
    print("OK  fake-export-html.zip, fake-export-followers-html.zip, fake-export-part-1.zip, fake-export-part-2.zip")
    (OUT / "expected.json").write_text(
        json.dumps(EXPECTED, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("OK  expected.json")


if __name__ == "__main__":
    main()
