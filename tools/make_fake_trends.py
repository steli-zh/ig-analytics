"""Make one more fake export, for trying the "Deeper trends" screen. No real data is used.

Run:  python tools/make_fake_trends.py

Writes fake-data/fake-export-trends.zip: one chat of 24 days with Мария Тестова.
Every 4th day has an argument, so there are 6. Expected on the screen (you, Мария):
  Topics: "School and exams" faded, "Travel" appeared, 12 messages each.
  Harsh words 0 and 6, Blame 6 and 0, "Always" and "never" 6 and 0, Asks again 6 and 0, 6 tense moments, 6 jokes left out.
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


if __name__ == "__main__":
    write_zip("fake-export-trends.zip", [("mariyatestova_1000000001", MARIA, [MARIA, ME], trends_chat())])
    print("OK  fake-export-trends.zip")
