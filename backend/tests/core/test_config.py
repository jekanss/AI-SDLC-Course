import os

import pytest

from backend.core import config

SUPABASE = {
    "DATABASE_URL": "postgresql://postgres.abcd:secret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
    "SUPABASE_URL": "https://abcd.supabase.co/",
    "SUPABASE_PUBLISHABLE_KEY": "the-publishable-key",
}


@pytest.fixture
def supabase_mode(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_AUTH", raising=False)
    for name, value in SUPABASE.items():
        monkeypatch.setenv(name, value)


def test_by_default_the_database_is_in_the_repos_data_folder(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_DB_PATH", raising=False)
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


def test_supabase_mode_uses_database_url_with_the_psycopg_driver(supabase_mode):
    assert config.auth_mode() == "supabase"
    assert config.database_url() == (
        "postgresql+psycopg://postgres.abcd:secret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
    )
    assert config.supabase_url() == "https://abcd.supabase.co"
    assert config.supabase_publishable_key() == "the-publishable-key"


@pytest.mark.parametrize(
    ("given", "used"),
    [
        ("postgres://u:p@host:5432/db", "postgresql+psycopg://u:p@host:5432/db"),
        ("postgresql+psycopg://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
    ],
)
def test_other_postgres_addresses(supabase_mode, monkeypatch, given, used):
    monkeypatch.setenv("DATABASE_URL", given)
    assert config.database_url() == used


def test_without_database_url_the_sqlite_file_is_used(supabase_mode, monkeypatch, tmp_path):
    monkeypatch.delenv("DATABASE_URL")
    assert config.database_url() == f"sqlite:///{(tmp_path / 'test.db').as_posix()}"


def test_local_mode_ignores_the_supabase_settings_even_when_set(supabase_mode, monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_AUTH", "local")
    assert config.auth_mode() == "local"
    assert config.database_url() == f"sqlite:///{(tmp_path / 'test.db').as_posix()}"
    assert config.supabase_url() is None
    assert config.supabase_publishable_key() is None


def test_the_tests_run_in_local_mode_without_any_supabase_setting():
    assert config.auth_mode() == "local"
    assert not any(name in os.environ for name in SUPABASE)


def test_the_deployed_address_joins_the_allowed_hosts(monkeypatch):
    assert config.allowed_hosts() == {"localhost", "127.0.0.1", "::1"}
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "Accountable.onrender.com")
    assert config.allowed_hosts() == {"localhost", "127.0.0.1", "::1", "accountable.onrender.com"}


def test_the_allowed_hosts_setting_widens_the_list(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_ALLOWED_HOSTS", "crm.example.com, ,other.example ")
    assert config.allowed_hosts() == {"localhost", "127.0.0.1", "::1", "crm.example.com", "other.example"}


def test_serving_the_frontend_is_switched_on_by_its_setting(monkeypatch):
    assert not config.serve_frontend()
    monkeypatch.setenv("ACCOUNTABLE_SERVE_FRONTEND", "1")
    assert config.serve_frontend()


def test_the_time_zone_setting(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", "Europe/Madrid")
    assert config.timezone_name() == "Europe/Madrid"
    monkeypatch.delenv("ACCOUNTABLE_TIMEZONE")
    assert config.timezone_name() is None
    assert "ACCOUNTABLE_TIMEZONE" not in os.environ
