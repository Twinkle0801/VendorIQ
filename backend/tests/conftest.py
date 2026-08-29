"""Shared pytest fixtures.

Sets DATABASE_URL to a temp file *before* app.config/app.main are imported
anywhere, so the test suite never touches the real dev database.
"""
import os
import shutil
import tempfile
from pathlib import Path

_TEST_DATA_DIR = Path(tempfile.mkdtemp(prefix="vendoriq_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TEST_DATA_DIR / 'test.db').as_posix()}"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client
    shutil.rmtree(_TEST_DATA_DIR, ignore_errors=True)
