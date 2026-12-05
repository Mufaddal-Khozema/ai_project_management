from piccolo.apps.migrations.auto.migration_manager import MigrationManager


ID = "2026-11-28T00:00:00:000000"
VERSION = "1.37.0"
DESCRIPTION = "remove project membership table"


async def forwards():
    manager = MigrationManager(
        migration_id=ID,
        app_name="lib",
        description=DESCRIPTION,
    )
    manager.drop_table(
        class_name="ProjectMember",
        tablename="project_members",
        schema=None,
    )
    return manager
