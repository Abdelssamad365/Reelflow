from pathlib import Path

from alembic import command
from alembic.config import Config

ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def run_migrations() -> None:
    """Bring the database to the latest schema. Safe on every startup and on databases
    created by the old create_all() (the baseline migration only adds missing tables)."""
    # ponytail: runs in-process at startup; with several API replicas, run
    # `alembic upgrade head` as a release step instead.
    command.upgrade(Config(str(ALEMBIC_INI)), "head")
