---
title: Deadline Radar
emoji: 📅
colorFrom: gray
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

Deadline Radar turns a mail, a circular or a PDF into one board of what is due
and what you have to do about it. Paste the text or drop the PDF, get dated
rows grouped by overdue / today / next 7 days / later, and export them as an
.ics with a one-day-before alarm.

Extraction is pattern-based, so it needs no API key: ISO dates, day-first
dates, month names in English and Hindi, "tomorrow", "in 3 days", and a bare
weekday resolved against the mail's own date.

The board lives in your browser; the server keeps nothing.
