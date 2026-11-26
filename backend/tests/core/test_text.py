from backend.core.text import contains_pattern, fold, search_text


def test_fold_lowercases_and_strips_accents():
    assert fold("Álvaro PEÑA") == "alvaro pena"
    assert fold("Müller Straße") == "muller strasse"
    assert fold(None) == ""


def test_like_wildcards_are_escaped():
    assert contains_pattern("50%") == r"%50\%%"
    assert contains_pattern("a_b") == r"%a\_b%"
    assert contains_pattern("c:" + "\\" + "x") == r"%c:\\x%"


def test_search_text_skips_empty_parts():
    assert search_text("Ana Ruiz", None, "", "ACME") == "ana ruiz\nacme"
