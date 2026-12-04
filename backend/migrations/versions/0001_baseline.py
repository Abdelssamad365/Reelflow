"""baseline

Revision ID: 0001
Revises: 
Create Date: 2026-12-04 16:37:08.766198

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0001'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Baseline schema (pre multi-tenant). Creates only missing tables, so databases
    made by the old Base.metadata.create_all() of any age upgrade cleanly."""
    existing = set(sa.inspect(op.get_bind()).get_table_names())

    if 'instagram_accounts' not in existing:
        op.create_table('instagram_accounts',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('instagram_user_id', sa.String(), nullable=False),
        sa.Column('username', sa.String(), nullable=False),
        sa.Column('name', sa.String(), nullable=True),
        sa.Column('profile_picture_url', sa.String(), nullable=True),
        sa.Column('encrypted_access_token', sa.Text(), nullable=False),
        sa.Column('token_expires_at', sa.DateTime(), nullable=True),
        sa.Column('connection_status', sa.String(), nullable=True),
        sa.Column('permissions', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('instagram_accounts', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_instagram_accounts_instagram_user_id'), ['instagram_user_id'], unique=True)
            batch_op.create_index(batch_op.f('ix_instagram_accounts_username'), ['username'], unique=False)

    if 'system_settings' not in existing:
        op.create_table('system_settings',
        sa.Column('key', sa.String(), nullable=False),
        sa.Column('value', sa.Text(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('key')
        )
        with op.batch_alter_table('system_settings', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_system_settings_key'), ['key'], unique=False)

    if 'comment_events' not in existing:
        op.create_table('comment_events',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('instagram_account_id', sa.String(), nullable=False),
        sa.Column('media_id', sa.String(), nullable=False),
        sa.Column('comment_id', sa.String(), nullable=False),
        sa.Column('commenter_id', sa.String(), nullable=False),
        sa.Column('commenter_username', sa.String(), nullable=True),
        sa.Column('comment_text', sa.Text(), nullable=False),
        sa.Column('received_at', sa.DateTime(), nullable=True),
        sa.Column('processing_status', sa.String(), nullable=True),
        sa.ForeignKeyConstraint(['instagram_account_id'], ['instagram_accounts.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('instagram_account_id', 'comment_id', name='uq_account_comment')
        )
        with op.batch_alter_table('comment_events', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_comment_events_comment_id'), ['comment_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_comment_events_instagram_account_id'), ['instagram_account_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_comment_events_media_id'), ['media_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_comment_events_processing_status'), ['processing_status'], unique=False)

    if 'media' not in existing:
        op.create_table('media',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('instagram_account_id', sa.String(), nullable=False),
        sa.Column('media_id', sa.String(), nullable=False),
        sa.Column('media_type', sa.String(), nullable=False),
        sa.Column('media_product_type', sa.String(), nullable=True),
        sa.Column('caption', sa.Text(), nullable=True),
        sa.Column('thumbnail_url', sa.Text(), nullable=True),
        sa.Column('permalink', sa.String(), nullable=True),
        sa.Column('comments_count', sa.Integer(), nullable=True),
        sa.Column('published_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['instagram_account_id'], ['instagram_accounts.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('media', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_media_instagram_account_id'), ['instagram_account_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_media_media_id'), ['media_id'], unique=True)

    if 'automations' not in existing:
        op.create_table('automations',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('instagram_account_id', sa.String(), nullable=False),
        sa.Column('media_id', sa.String(), nullable=True),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('status', sa.String(), nullable=True),
        sa.Column('priority', sa.Integer(), nullable=True),
        sa.Column('trigger_type', sa.String(), nullable=True),
        sa.Column('keywords', sa.JSON(), nullable=True),
        sa.Column('exclude_own_comments', sa.Boolean(), nullable=True),
        sa.Column('exclude_duplicate_commenters', sa.Boolean(), nullable=True),
        sa.Column('public_reply_enabled', sa.Boolean(), nullable=True),
        sa.Column('public_reply_templates', sa.JSON(), nullable=True),
        sa.Column('dm_flow_enabled', sa.Boolean(), nullable=True),
        sa.Column('dm_message_text', sa.Text(), nullable=False),
        sa.Column('dm_quick_replies', sa.JSON(), nullable=True),
        sa.Column('follower_gate_policy', sa.String(), nullable=True),
        sa.Column('follower_prompt_text', sa.Text(), nullable=True),
        sa.Column('cooldown_seconds', sa.Integer(), nullable=True),
        sa.Column('daily_action_limit', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['instagram_account_id'], ['instagram_accounts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['media_id'], ['media.media_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('automations', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_automations_instagram_account_id'), ['instagram_account_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_automations_media_id'), ['media_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_automations_status'), ['status'], unique=False)

    if 'automation_executions' not in existing:
        op.create_table('automation_executions',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('automation_id', sa.String(), nullable=False),
        sa.Column('comment_event_id', sa.String(), nullable=False),
        sa.Column('status', sa.String(), nullable=True),
        sa.Column('eligibility_status', sa.String(), nullable=True),
        sa.Column('public_reply_sent', sa.Boolean(), nullable=True),
        sa.Column('public_reply_id', sa.String(), nullable=True),
        sa.Column('dm_sent', sa.Boolean(), nullable=True),
        sa.Column('dm_message_id', sa.String(), nullable=True),
        sa.Column('resource_delivered', sa.Boolean(), nullable=True),
        sa.Column('actions_attempted', sa.JSON(), nullable=True),
        sa.Column('actions_succeeded', sa.JSON(), nullable=True),
        sa.Column('error_summary', sa.Text(), nullable=True),
        sa.Column('started_at', sa.DateTime(), nullable=True),
        sa.Column('completed_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['automation_id'], ['automations.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['comment_event_id'], ['comment_events.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('automation_executions', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_automation_executions_automation_id'), ['automation_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_automation_executions_comment_event_id'), ['comment_event_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_automation_executions_status'), ['status'], unique=False)

    if 'resources' not in existing:
        op.create_table('resources',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('automation_id', sa.String(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('destination_url', sa.Text(), nullable=False),
        sa.Column('campaign_tag', sa.String(), nullable=True),
        sa.Column('delivery_message', sa.Text(), nullable=True),
        sa.Column('enabled', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['automation_id'], ['automations.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('resources', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_resources_automation_id'), ['automation_id'], unique=False)

    if 'link_clicks' not in existing:
        op.create_table('link_clicks',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('resource_id', sa.String(), nullable=False),
        sa.Column('execution_id', sa.String(), nullable=True),
        sa.Column('clicked_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['execution_id'], ['automation_executions.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['resource_id'], ['resources.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
        )
        with op.batch_alter_table('link_clicks', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_link_clicks_execution_id'), ['execution_id'], unique=False)
            batch_op.create_index(batch_op.f('ix_link_clicks_resource_id'), ['resource_id'], unique=False)



def downgrade() -> None:
    """Downgrade schema."""
    # ### commands auto generated by Alembic - please adjust! ###
    with op.batch_alter_table('link_clicks', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_link_clicks_resource_id'))
        batch_op.drop_index(batch_op.f('ix_link_clicks_execution_id'))

    op.drop_table('link_clicks')
    with op.batch_alter_table('resources', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_resources_automation_id'))

    op.drop_table('resources')
    with op.batch_alter_table('automation_executions', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_automation_executions_status'))
        batch_op.drop_index(batch_op.f('ix_automation_executions_comment_event_id'))
        batch_op.drop_index(batch_op.f('ix_automation_executions_automation_id'))

    op.drop_table('automation_executions')
    with op.batch_alter_table('automations', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_automations_status'))
        batch_op.drop_index(batch_op.f('ix_automations_media_id'))
        batch_op.drop_index(batch_op.f('ix_automations_instagram_account_id'))

    op.drop_table('automations')
    with op.batch_alter_table('media', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_media_media_id'))
        batch_op.drop_index(batch_op.f('ix_media_instagram_account_id'))

    op.drop_table('media')
    with op.batch_alter_table('comment_events', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_comment_events_processing_status'))
        batch_op.drop_index(batch_op.f('ix_comment_events_media_id'))
        batch_op.drop_index(batch_op.f('ix_comment_events_instagram_account_id'))
        batch_op.drop_index(batch_op.f('ix_comment_events_comment_id'))

    op.drop_table('comment_events')
    with op.batch_alter_table('system_settings', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_system_settings_key'))

    op.drop_table('system_settings')
    with op.batch_alter_table('instagram_accounts', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_instagram_accounts_username'))
        batch_op.drop_index(batch_op.f('ix_instagram_accounts_instagram_user_id'))

    op.drop_table('instagram_accounts')
    # ### end Alembic commands ###
