import os

from backend.core import config


def test_by_default_the_database_is_in_the_repos_data_folder(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_DB_PATH", raising=False)
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_URL", raising=False)
    monkeypatch.chdir(tmp_path)  # whatever the current folder
    expected = config.REPO_ROOT / "data" / "accountable.db"
    assert config.database_path() == expected
    assert config.database_url() == f"sqlite:///{expected.as_posix()}"
    assert (config.REPO_ROOT / "backend").is_dir()


def test_the_db_path_setting_replaces_the_default(monkeypatch, tmp_path):
    target = tmp_path / "somewhere" / "else.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(target))
    assert config.database_url() == f"sqlite:///{target.as_posix()}"
    assert target.parent.is_dir(), "the folder is created when it's missing"


def test_a_database_url_takes_precedence(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "x.db"))
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_URL", "postgresql://user@localhost/accountable")
    assert config.database_url() == "postgresql://user@localhost/accountable"


def test_the_time_zone_setting(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", "Europe/Madrid")
    assert config.timezone_name() == "Europe/Madrid"
    monkeypatch.delenv("ACCOUNTABLE_TIMEZONE")
    assert config.timezone_name() is None
    assert "ACCOUNTABLE_TIMEZONE" not in os.environ
