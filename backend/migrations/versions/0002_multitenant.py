"""multitenant: workspaces, users, memberships, jobs; workspace_id on tenant tables

Existing single-user data is moved into one "My workspace" with no members. Nobody is
attached to it automatically; to keep that data, add a membership row for its owner by hand.

Revision ID: 0002
Revises: 0001
"""
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0002'
down_revision: Union[str, Sequence[str], None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TENANT_TABLES = [
    "instagram_accounts", "media", "automations",
    "comment_events", "automation_executions", "link_clicks",
]


def upgrade() -> None:
    op.create_table('workspaces',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table('users',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('email', sa.String(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_users_email', 'users', ['email'])
    op.create_table('memberships',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('user_id', sa.String(), nullable=False),
        sa.Column('workspace_id', sa.String(), nullable=False),
        sa.Column('role', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['workspace_id'], ['workspaces.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'workspace_id', name='uq_membership'),
    )
    op.create_index('ix_memberships_user_id', 'memberships', ['user_id'])
    op.create_index('ix_memberships_workspace_id', 'memberships', ['workspace_id'])
    op.create_table('jobs',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('kind', sa.String(), nullable=False),
        sa.Column('payload', sa.JSON(), nullable=False),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('run_at', sa.DateTime(), nullable=False),
        sa.Column('last_error', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_jobs_run_at', 'jobs', ['run_at'])
    op.create_index('ix_jobs_status', 'jobs', ['status'])

    # 1. Nullable column first, 2. backfill existing rows, 3. then enforce NOT NULL + FK.
    for table in TENANT_TABLES:
        with op.batch_alter_table(table) as batch_op:
            batch_op.add_column(sa.Column('workspace_id', sa.String(), nullable=True))

    bind = op.get_bind()
    has_data = any(bind.execute(sa.text(f"SELECT 1 FROM {t} LIMIT 1")).first() for t in TENANT_TABLES)
    if has_data:
        ws_id = str(uuid.uuid4())
        bind.execute(
            sa.text("INSERT INTO workspaces (id, name, created_at) VALUES (:id, 'My workspace', :now)"),
            {"id": ws_id, "now": datetime.now(timezone.utc)},
        )
        for table in TENANT_TABLES:
            bind.execute(sa.text(f"UPDATE {table} SET workspace_id = :id"), {"id": ws_id})

    for table in TENANT_TABLES:
        with op.batch_alter_table(table) as batch_op:
            batch_op.alter_column('workspace_id', existing_type=sa.String(), nullable=False)
            batch_op.create_index(f'ix_{table}_workspace_id', ['workspace_id'])
            batch_op.create_foreign_key(f'fk_{table}_workspace', 'workspaces', ['workspace_id'], ['id'], ondelete='CASCADE')


def downgrade() -> None:
    for table in TENANT_TABLES:
        with op.batch_alter_table(table) as batch_op:
            batch_op.drop_constraint(f'fk_{table}_workspace', type_='foreignkey')
            batch_op.drop_index(f'ix_{table}_workspace_id')
            batch_op.drop_column('workspace_id')
    op.drop_table('jobs')
    op.drop_table('memberships')
    op.drop_table('users')
    op.drop_table('workspaces')
