"""Every unit test keeps to a second, but a fixture shared by many tests doesn't
count towards the second of the first test that asks for it (conftest.py)."""

import time

import pytest

# Each over a second on its own.
SLOW = 1.05


@pytest.fixture(scope="session")
def _slow_session_setup():
    time.sleep(SLOW)


@pytest.fixture(scope="module")
def slow_shared_setup(_slow_session_setup):
    time.sleep(SLOW)


def test_a_slow_session_fixture_doesnt_count_against_the_first_test_using_it(_slow_session_setup):
    time.sleep(0.1)


def test_a_slow_shared_fixture_doesnt_count_against_the_first_test_using_it(slow_shared_setup):
    # Fails with "over the 1 s" if the shared setup were counted here.
    time.sleep(0.1)
