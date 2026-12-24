"""Make two more fake exports, for trying the "Deeper trends" screen. No real data is used.

Run:  python tools/make_fake_trends.py

Writes fake-data/fake-export-trends.zip: one chat of 24 days with Мария Тестова.
Every 4th day has an argument, so there are 6. Expected on the screen (you, Мария):
  Topics: "School and exams" faded, "Travel" appeared, 12 messages each.
  Harsh words 0 and 6, Blame 6 and 0, "Always" and "never" 6 and 0, Asks again 6 and 0, 6 tense moments, 6 jokes left out.

Writes fake-data/fake-export-changes.zip: 6 months with Мария Тестова, where March is different.
Expected under "What stands out most", in some order: March has more messages, Мария replies slower,
more warm messages from you, more about Travel. And one silence of 15 days in May.
"""
from datetime import datetime, timedelta

from make_fake_export import MARIA, ME, SOFIA_WINTER, message, write_zip

NORMAL = [  # (minutes after 12:00, who, text)
    (0, ME, "Добро утро, слънце"), (2, MARIA, "Добро утро ❤️"), (5, ME, "На работа съм до 6"),
    (9, MARIA, "Аз съм вкъщи и чета"), (12, ME, "Ще се видим утре"), (15, MARIA, "Да, лека вечер"),
    (20, ME, "Благодаря ти за снощи"), (22, MARIA, "Много си сладка"), (25, ME, "I will call you later"),
    (30, MARIA, "Ок, до после"), (32, ME, "Лека нощ слънце"), (33, MARIA, "Лека нощ слънце"),
]
ARGUMENT = [  # (minutes after 18:00, who, text)
    (0, ME, "Къде си?"), (20, ME, "Идваш ли?"), (60, MARIA, "Бях на работа"),
    (61, ME, "Ти винаги закъсняваш"), (62, MARIA, "Много си глупава"), (63, ME, "Заради теб изпуснахме филма"),
    (120, MARIA, "Извинявай, мило"),
]
JOKE = [(40, MARIA, "You idiot 😂"), (41, ME, "хахаха")]


def trends_chat():
    msgs = []
    for d in range(24):
        noon = datetime(2026, 1, 5 + d, 12, 0, tzinfo=SOFIA_WINTER)
        day = NORMAL + (JOKE if d % 4 == 1 else [])
        # Exams in the first half, the sea in the second half.
        topic = ("Имам изпит по математика", "Уча за изпита в университета") if d < 12 else ("Резервирах хотел на морето", "Морето и плажа ме чакат")
        day = day + [(45, ME, topic[d % 2])]
        msgs += [message(who, noon + timedelta(minutes=m), text) for m, who, text in day]
        if d % 4 == 0:
            msgs += [message(who, noon + timedelta(hours=6, minutes=m), text) for m, who, text in ARGUMENT]
    return msgs


PLAIN = [(ME, "Как мина денят ти"), (MARIA, "Добре, а твоят"), (ME, "И моят добре"), (MARIA, "Радвам се да чуя"), (ME, "Ще пиша по-късно"), (MARIA, "Ок, до после")]


def changes_chat():
    """Every day 6 messages, a reply after 2 or 3 minutes. In March 18 messages, and Мария replies after 40 minutes."""
    msgs = []
    for d in range(181):  # 1 January to 30 June 2026
        t = datetime(2026, 1, 1, 12, 0, tzinfo=SOFIA_WINTER) + timedelta(days=d)
        if t.month == 5 and 10 <= t.day < 24 or (t.month != 3 and d % 6 == 5):  # the long silence, and a free day each week
            continue
        march = t.month == 3
        for k, (who, text) in enumerate(PLAIN * (3 if march else 1)):
            t += timedelta(minutes=40 if march and who == MARIA else 2 + d % 2)
            if march and k in (2, 8):
                text = "Обичам те"
            if march and k in (3, 10) or d % 30 == 7 and k == 3:
                text = "Кога тръгваме за морето"
            if d % 10 == 3 and k == 4:
                text = "Обичам те"
            msgs.append(message(who, t, text))
    return msgs


if __name__ == "__main__":
    write_zip("fake-export-trends.zip", [("mariyatestova_1000000001", MARIA, [MARIA, ME], trends_chat())])
    write_zip("fake-export-changes.zip", [("mariyatestova_1000000001", MARIA, [MARIA, ME], changes_chat())])
    print("OK  fake-export-trends.zip, fake-export-changes.zip")
