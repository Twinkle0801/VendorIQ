"""SQLAlchemy engine, session factory, and declarative base."""
from collections.abc import Generator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATA_DIR, get_settings

settings = get_settings()

DATA_DIR.mkdir(parents=True, exist_ok=True)

# check_same_thread=False is required for SQLite when accessed across
# FastAPI's request-handling threads.
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a DB session and closes it afterward."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine: Engine | None = None) -> None:
    """Create all tables that don't yet exist, then apply any pending
    lightweight column migrations. Safe to call on every startup.

    This project has no migration framework (Alembic, etc.) -- `create_all`
    only creates missing tables, it never alters an existing one. The one
    schema change so far that adds a column to an already-existing table
    (analysis_results.superseded_at, for Phase 6 run history) needs an
    explicit, idempotent ALTER TABLE here instead.

    `target_engine` defaults to this module's real engine; tests pass a
    separate engine to verify the migration against an isolated copy of a
    database without touching the app's actual connection.
    """
    from app.db import models  # noqa: F401  (ensures models are registered)

    target_engine = target_engine or engine
    Base.metadata.create_all(bind=target_engine)
    _migrate_add_superseded_at_column(target_engine)


def _migrate_add_superseded_at_column(target_engine: Engine) -> None:
    """Adds analysis_results.superseded_at if it isn't already present, and
    backfills it so the "at most one current row" invariant holds
    immediately afterward.

    Guarded so it's a no-op on a database that already has the column
    (including a brand-new one, where create_all() just created the table
    with the column already in place) and safe to run on every startup.

    A plain ALTER TABLE ADD COLUMN gives every pre-existing row NULL --
    on a database with more than one existing row, that would leave more
    than one row looking "current" (superseded_at IS NULL) at once. The
    backfill keeps only the most recent pre-existing row current and marks
    every older one superseded, matching what would have been true all
    along if this column had existed from the start.
    """
    with target_engine.connect() as conn:
        existing_columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(analysis_results)")}
        if "superseded_at" in existing_columns:
            return

        conn.exec_driver_sql("ALTER TABLE analysis_results ADD COLUMN superseded_at DATETIME")
        conn.exec_driver_sql(
            """
            UPDATE analysis_results
            SET superseded_at = CURRENT_TIMESTAMP
            WHERE id NOT IN (
                SELECT id FROM analysis_results ORDER BY created_at DESC LIMIT 1
            )
            """
        )
        conn.commit()
