from datetime import date

from app.extract import extract_items


REF = date(2026, 12, 28)  # Monday


def test_iso_date():
    items = extract_items("Submit the form by 2027-01-12.", REF)
    assert [i.due for i in items] == ["2027-01-12"]
    assert items[0].action == "submit"


def test_day_first_slash_date():
    items = extract_items("Last date to apply is 12/01/2027.", REF)
    assert items[0].due == "2027-01-12"
    assert items[0].action == "apply"


def test_day_month_year_words():
    items = extract_items("Fee payment closes on 5 February 2027 at 11:59 pm.", REF)
    assert items[0].due == "2027-02-05"
    assert items[0].due_time == "23:59"
    assert items[0].action == "pay"


def test_month_first_with_comma():
    items = extract_items("The interview is on Jan 12, 2027, at the Gwalior campus.", REF)
    assert items[0].due == "2027-01-12"
    assert items[0].action == "attend"


def test_date_without_year_rolls_forward():
    items = extract_items("Registration closes 3 March.", REF)
    assert items[0].due == "2027-03-03"
    assert items[0].confidence < 0.9


def test_hindi_month_name():
    items = extract_items("शुल्क जमा करने की अंतिम तिथि 15 जनवरी 2027 है।", REF)
    assert items[0].due == "2027-01-15"
    assert items[0].action == "pay"


def test_weekday_only_uses_reference_date():
    items = extract_items("Please attend the session on Friday.", REF)
    assert items[0].due == "2027-01-01"
    assert items[0].confidence <= 0.6


def test_tomorrow():
    items = extract_items("Reply to this mail by tomorrow.", REF)
    assert items[0].due == "2026-12-29"
    assert items[0].action == "respond"


def test_in_three_days():
    items = extract_items("Upload the documents in 3 days.", REF)
    assert items[0].due == "2026-12-31"
    assert items[0].action == "submit"


def test_two_dates_make_two_items():
    items = extract_items(
        "Apply by 10 January 2027. The interview will be held on 20 January 2027.", REF
    )
    assert [i.due for i in items] == ["2027-01-10", "2027-01-20"]
    assert [i.action for i in items] == ["apply", "attend"]


def test_empty_input():
    assert extract_items("", REF) == []
    assert extract_items("   ", REF) == []


def test_text_without_dates_returns_nothing():
    assert extract_items("Thanks for your mail, I will get back to you soon.", REF) == []


def test_snippet_is_the_sentence_not_the_whole_mail():
    text = "Hi team. This is a reminder. Kindly pay the hostel fee by 12 January 2027. Ignore if paid."
    items = extract_items(text, REF)
    assert items[0].snippet.startswith("Kindly pay the hostel fee")
    assert "Ignore if paid" not in items[0].snippet
