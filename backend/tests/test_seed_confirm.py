"""``npm run seed`` asks before it replaces the data the whole team shares.

Nothing here reaches Supabase: ``run`` is replaced by one that only records
which database it would have seeded, and the settings point at addresses that
don't exist.
"""

import pytest

from backend.core import config
from backend.seed import __main__ as seed_command

PROJECT = "https://test-project.supabase.co"


@pytest.fixture
def seeded(monkeypatch):
    """The database each seed would have filled, in order."""
    urls: list[str] = []

    def fake_run(size: str = "sample", if_missing: bool = False) -> bool:
        urls.append(config.database_url())
        return True

    monkeypatch.setattr(seed_command, "run", fake_run)
    return urls


@pytest.fixture
def supabase_settings(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    monkeypatch.setenv("DATABASE_URL", "postgresql://seed:secret@db.test-project.invalid:5432/postgres")
    monkeypatch.setenv("SUPABASE_URL", PROJECT)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")


class Answers:
    """Answers the question with ``reply``, and keeps what was asked."""

    def __init__(self):
        self.reply = ""
        self.asked: list[str] = []

    def __call__(self, prompt: str = "") -> str:
        self.asked.append(prompt)
        return self.reply


@pytest.fixture
def answers(monkeypatch):
    fake = Answers()
    monkeypatch.setattr("builtins.input", fake)
    return fake


def test_with_supabase_it_names_the_project_and_seeds_on_yes(supabase_settings, seeded, answers, capsys):
    answers.reply = "yes"
    seed_command.main([])
    assert PROJECT in capsys.readouterr().out
    assert answers.asked == [f"{seed_command.QUESTION}\n> "]
    assert seeded == ["postgresql+psycopg://seed:secret@db.test-project.invalid:5432/postgres"]


@pytest.mark.parametrize("reply", ["", "no", "y", "YES please", "Yes"])
def test_with_supabase_anything_but_yes_stops_with_nothing_changed(supabase_settings, seeded, answers, capsys, reply):
    answers.reply = reply
    with pytest.raises(SystemExit) as stopped:
        seed_command.main([])
    assert stopped.value.code == 1
    assert "Nothing was changed." in capsys.readouterr().out
    assert seeded == []


def test_with_supabase_no_answer_at_all_stops_it(supabase_settings, seeded, monkeypatch):
    def no_input(prompt: str = "") -> str:
        raise EOFError

    monkeypatch.setattr("builtins.input", no_input)
    with pytest.raises(SystemExit):
        seed_command.main([])
    assert seeded == []


def test_local_seeds_the_sqlite_file_and_asks_nothing(supabase_settings, seeded, answers):
    seed_command.main(["--local"])
    assert answers.asked == []
    assert seeded == [f"sqlite:///{config.database_path().as_posix()}"]


def test_without_the_settings_it_seeds_the_sqlite_file_and_asks_nothing(monkeypatch, seeded, answers):
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    seed_command.main([])
    assert answers.asked == []
    assert seeded == [f"sqlite:///{config.database_path().as_posix()}"]


def test_if_missing_asks_nothing_since_it_replaces_nothing(supabase_settings, seeded, answers):
    seed_command.main(["--if-missing"])
    assert answers.asked == []
    assert len(seeded) == 1
