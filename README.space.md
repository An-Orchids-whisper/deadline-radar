---
title: Deadline Radar
emoji: 📅
colorFrom: gray
colorTo: yellow
sdk: static
pinned: false
---

Deadline Radar turns a mail, a circular or a notice into one board of what is
due and what you have to do about it. Paste the text, get dated rows grouped by
overdue / today / next 7 days / later, tick them off, and export the open ones
as an .ics file with a one-day-before alarm.

Extraction runs in the browser, so this page needs no server: ISO dates,
day-first dates, month names in English and Hindi, "tomorrow", "in 3 days", and
a bare weekday resolved against the mail's own date. Each row keeps the sentence
the date came from.

The board is stored in your browser's local storage. Nothing is uploaded.
Source and tests: https://github.com/An-Orchids-whisper/deadline-radar
