"""SQLite schema and migrations for Lanius."""

from __future__ import annotations

import contextlib
import sqlite3
import time
from pathlib import Path
from typing import Any, Iterator

from .. import startup_progress
from .metrics import MIGRATION as METRICS_MIGRATION
from .endpoint_index import MIGRATION as ENDPOINT_MIGRATION, register_functions
from .search_index import (
    MIGRATION as SEARCH_MIGRATION,
    REINDEX_MIGRATION,
    REINDEX_RANGE_SQL,
    register_functions as register_search_functions,
)
from .history_index import (
    MEDIA_MIGRATION,
    MIGRATION as HISTORY_MIGRATION,
    REQUEST_NUMBER_MIGRATION,
)

SCHEMA_VERSION = 20

# Version 19 rebuilds a potentially multi-gigabyte FTS5 index. The original
# one-transaction migration could exceed the desktop's 15-minute liveness
# timeout and leave a similarly large WAL every time it was killed. Keep each
# transaction small and persist its high-water mark so the next start resumes.
_SEARCH_REINDEX_VERSION = 19
_SEARCH_REINDEX_BATCH_SIZE = 32
_SEARCH_REINDEX_STATE = "lanius_search_reindex_v19"
_MIGRATION_HEARTBEAT_SECONDS = 5.0
_MIGRATION_PROGRESS_OPCODES = 10_000

_MIGRATIONS: dict[int, tuple[str, ...]] = {
    1: (
        """
        CREATE TABLE IF NOT EXISTS flows (
            id                  TEXT PRIMARY KEY,
            type                TEXT NOT NULL DEFAULT 'http',
            client_addr         TEXT,
            server_addr         TEXT,
            scheme              TEXT,
            method              TEXT,
            host                TEXT,
            port                INTEGER,
            path                TEXT,
            query               TEXT,
            http_version        TEXT,
            request_headers     TEXT,
            request_body        BLOB,
            request_size        INTEGER DEFAULT 0,
            started_at          REAL,
            status_code         INTEGER,
            reason              TEXT,
            response_headers    TEXT,
            response_body       BLOB,
            response_size       INTEGER DEFAULT 0,
            response_mime       TEXT,
            completed_at        REAL,
            duration_ms         REAL,
            error               TEXT,
            source              TEXT NOT NULL DEFAULT 'proxy',
            comment             TEXT
        )
        """,
        "CREATE INDEX IF NOT EXISTS idx_flows_started_at ON flows(started_at DESC)",
        "CREATE INDEX IF NOT EXISTS idx_flows_host ON flows(host)",
        "CREATE INDEX IF NOT EXISTS idx_flows_status ON flows(status_code)",
        """
        CREATE TABLE IF NOT EXISTS events (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            ts          REAL NOT NULL,
            level       TEXT NOT NULL DEFAULT 'info',
            message     TEXT NOT NULL
        )
        """,
    ),
    2: (
        """
        CREATE TABLE IF NOT EXISTS scope_rules (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            kind        TEXT NOT NULL DEFAULT 'include',
            host        TEXT NOT NULL DEFAULT '*',
            path        TEXT NOT NULL DEFAULT '*',
            protocol    TEXT NOT NULL DEFAULT 'any',
            port        INTEGER,
            match_type  TEXT NOT NULL DEFAULT 'glob',
            enabled     INTEGER NOT NULL DEFAULT 1
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS settings (
            key         TEXT PRIMARY KEY,
            value       TEXT NOT NULL
        )
        """,
    ),
    3: (
        # Workspace state: Replay tabs, Decoder tabs, Fuzzer configs.
        # These lived only in the browser, so closing Lanius threw away
        # every request you had been working on.
        """
        CREATE TABLE IF NOT EXISTS workspace (
            key         TEXT PRIMARY KEY,
            value       TEXT NOT NULL,
            updated_at  REAL NOT NULL
        )
        """,
    ),
    4: (
        # Named payload lists for Fuzzer, so a wordlist is pasted once
        # rather than every time a fuzz run is set up.
        """
        CREATE TABLE IF NOT EXISTS payload_sets (
            id          TEXT PRIMARY KEY,
            name        TEXT NOT NULL UNIQUE,
            payloads    TEXT NOT NULL,
            source      TEXT,
            created_at  REAL NOT NULL,
            updated_at  REAL NOT NULL
        )
        """,
        # Listed by name in a picker, so that is what the index is for.
        "CREATE INDEX IF NOT EXISTS idx_payload_sets_name ON payload_sets(name)",
    ),
    5: (
        # The request at three points in its lifecycle: as received, after
        # automatic Match & Replace, and the final request in the normal flow
        # columns. Snapshots are only stored when something changed.
        "ALTER TABLE flows ADD COLUMN request_original TEXT",
        "ALTER TABLE flows ADD COLUMN request_auto_modified TEXT",
        "ALTER TABLE flows ADD COLUMN auto_modified INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE flows ADD COLUMN modified INTEGER NOT NULL DEFAULT 0",
    ),
    6: METRICS_MIGRATION,
    7: ENDPOINT_MIGRATION,
    8: SEARCH_MIGRATION + (
        """CREATE TABLE websocket_messages (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            id TEXT NOT NULL UNIQUE,
            connection_id TEXT NOT NULL,
            host TEXT NOT NULL,
            path TEXT NOT NULL,
            from_client INTEGER NOT NULL,
            is_text INTEGER NOT NULL,
            timestamp REAL NOT NULL,
            content BLOB NOT NULL,
            injected INTEGER NOT NULL,
            dropped INTEGER NOT NULL,
            paused INTEGER NOT NULL
        )""",
        "CREATE INDEX idx_websocket_messages_connection ON websocket_messages(connection_id, seq DESC)",
        "CREATE INDEX idx_websocket_messages_paused ON websocket_messages(paused) WHERE paused = 1",
    ),
    9: (
        """
        CREATE TABLE IF NOT EXISTS issues (
            id              TEXT PRIMARY KEY,
            fingerprint     TEXT NOT NULL UNIQUE,
            plugin_id       TEXT NOT NULL,
            check_id        TEXT NOT NULL,
            scan_mode       TEXT NOT NULL,
            title           TEXT NOT NULL,
            severity        TEXT NOT NULL,
            confidence      TEXT NOT NULL,
            status          TEXT NOT NULL DEFAULT 'open',
            detail          TEXT NOT NULL,
            remediation     TEXT,
            url             TEXT,
            host            TEXT,
            path            TEXT,
            parameter       TEXT,
            flow_id         TEXT,
            evidence        TEXT,
            first_seen      REAL NOT NULL,
            last_seen       REAL NOT NULL,
            occurrences     INTEGER NOT NULL DEFAULT 1
        )
        """,
        "CREATE INDEX IF NOT EXISTS idx_issues_status_severity ON issues(status, severity)",
        "CREATE INDEX IF NOT EXISTS idx_issues_host ON issues(host)",
        "CREATE INDEX IF NOT EXISTS idx_issues_last_seen ON issues(last_seen DESC)",
    ),
    10: (
        """CREATE TABLE flow_annotations (
            flow_id TEXT PRIMARY KEY,
            bookmarked INTEGER NOT NULL DEFAULT 0 CHECK (bookmarked IN (0, 1)),
            color TEXT CHECK (color IN ('red', 'orange', 'yellow', 'green', 'blue', 'purple'))
        )""",
        "CREATE INDEX idx_flow_annotations_bookmarked ON flow_annotations(bookmarked) WHERE bookmarked = 1",
        "CREATE INDEX idx_flow_annotations_color ON flow_annotations(color) WHERE color IS NOT NULL",
        """CREATE TRIGGER flow_annotations_cleanup AFTER DELETE ON flows BEGIN
            DELETE FROM flow_annotations WHERE flow_id = old.id;
        END""",
    ),
    11: (
        # Address on the actual upstream socket, before any NAT or VPN
        # translation. Existing captures cannot be reconstructed.
        "ALTER TABLE flows ADD COLUMN local_source_ip TEXT",
    ),
    12: HISTORY_MIGRATION,
    13: MEDIA_MIGRATION,
    14: (
        """CREATE TABLE IF NOT EXISTS fuzzer_runs (
            id TEXT PRIMARY KEY,
            mode TEXT NOT NULL,
            url TEXT NOT NULL,
            template TEXT NOT NULL,
            payload_sets TEXT NOT NULL,
            concurrency INTEGER NOT NULL,
            delay REAL NOT NULL,
            total INTEGER NOT NULL,
            status TEXT NOT NULL,
            started_at REAL NOT NULL,
            finished_at REAL,
            error TEXT
        )""",
        "CREATE INDEX IF NOT EXISTS idx_fuzzer_runs_started ON fuzzer_runs(started_at DESC)",
        """CREATE TABLE IF NOT EXISTS fuzzer_results (
            run_id TEXT NOT NULL REFERENCES fuzzer_runs(id) ON DELETE CASCADE,
            result_index INTEGER NOT NULL,
            payloads TEXT NOT NULL,
            status_code INTEGER,
            length INTEGER NOT NULL,
            duration_ms REAL,
            error TEXT,
            flow_id TEXT,
            PRIMARY KEY (run_id, result_index)
        )""",
    ),
    15: (
        """CREATE TABLE IF NOT EXISTS egress_ip_observations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family INTEGER NOT NULL CHECK (family IN (4, 6)),
            ip TEXT NOT NULL,
            first_seen_at REAL NOT NULL,
            last_seen_at REAL NOT NULL,
            check_count INTEGER NOT NULL DEFAULT 1 CHECK (check_count >= 1),
            observer_url TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS idx_egress_ip_family_id ON egress_ip_observations(family, id DESC)",
    ),
    16: REQUEST_NUMBER_MIGRATION + (
        """INSERT INTO scope_rules
           (kind, host, path, protocol, port, match_type, enabled)
           SELECT 'exclude', '*.googleapis.com', '*', 'any', NULL, 'glob', 1
           WHERE NOT EXISTS (
               SELECT 1 FROM scope_rules
               WHERE kind='exclude' AND host='*.googleapis.com'
                 AND path='*' AND protocol='any' AND port IS NULL
                 AND match_type='glob'
           )""",
    ),
    17: (
        """INSERT INTO scope_rules
           (kind, host, path, protocol, port, match_type, enabled)
           SELECT 'exclude', '*.google.com', '*', 'any', NULL, 'glob', 1
           WHERE NOT EXISTS (
               SELECT 1 FROM scope_rules
               WHERE kind='exclude' AND host='*.google.com'
                 AND path IN ('*', '/*') AND protocol='any' AND port IS NULL
                 AND match_type='glob'
           )""",
        """INSERT INTO scope_rules
           (kind, host, path, protocol, port, match_type, enabled)
           SELECT 'exclude', '*.gvt1.com', '*', 'any', NULL, 'glob', 1
           WHERE NOT EXISTS (
               SELECT 1 FROM scope_rules
               WHERE kind='exclude' AND host='*.gvt1.com'
                 AND path IN ('*', '/*') AND protocol='any' AND port IS NULL
                 AND match_type='glob'
           )""",
        """INSERT INTO settings (key, value)
           SELECT 'scope.restrict_capture', '1'
           WHERE NOT EXISTS (
               SELECT 1 FROM settings WHERE key='scope.restrict_capture'
           )""",
    ),
    18: (
        "ALTER TABLE flows ADD COLUMN http_mode TEXT",
        "ALTER TABLE flows ADD COLUMN upstream_http_version TEXT",
        "ALTER TABLE flows ADD COLUMN response_http_version TEXT",
        "ALTER TABLE fuzzer_runs ADD COLUMN http_mode TEXT",
    ),
    # Rebuild existing rows for captures saved before combined URLs were indexed.
    19: REINDEX_MIGRATION,
    20: ("ALTER TABLE websocket_messages ADD COLUMN protocol TEXT",),
}


def migration_status(path: Path) -> dict[str, Any]:
    """Which schema a project database is at, without changing it.

    Read through SQLite rather than from the file header: a recent upgrade
    can still sit in the WAL, where the header on disk does not show it.
    A missing database is created fresh at the current schema, so it has
    nothing to upgrade.
    """
    path = Path(path)
    size = sum(
        candidate.stat().st_size
        for candidate in (path, path.with_name(path.name + "-wal"))
        if candidate.exists()
    )
    current = SCHEMA_VERSION
    if path.exists():
        conn = sqlite3.connect(path)
        try:
            current = conn.execute("PRAGMA user_version").fetchone()[0]
        finally:
            conn.close()
    return {
        "current": current,
        "target": SCHEMA_VERSION,
        "pending": 0 < current < SCHEMA_VERSION,
        "size_bytes": size,
    }


@contextlib.contextmanager
def _migration_heartbeat(
    conn: sqlite3.Connection, version: int
) -> Iterator[None]:
    """Keep the shell's liveness clock moving inside a long SQLite statement."""
    if not startup_progress.enabled():
        yield
        return
    last = time.monotonic()

    def heartbeat() -> int:
        nonlocal last
        now = time.monotonic()
        if now - last >= _MIGRATION_HEARTBEAT_SECONDS:
            startup_progress.report(
                "migrating", version=version, target=SCHEMA_VERSION
            )
            last = now
        return 0

    conn.set_progress_handler(heartbeat, _MIGRATION_PROGRESS_OPCODES)
    try:
        yield
    finally:
        conn.set_progress_handler(None, 0)


def _atomic_migration(conn: sqlite3.Connection, version: int) -> None:
    """Apply one ordinary migration without exposing a partial schema."""
    conn.execute("SAVEPOINT lanius_migration")
    try:
        for statement in _MIGRATIONS[version]:
            conn.execute(statement)
        conn.execute(f"PRAGMA user_version = {version}")
        conn.execute("RELEASE SAVEPOINT lanius_migration")
    except Exception:
        conn.execute("ROLLBACK TO SAVEPOINT lanius_migration")
        conn.execute("RELEASE SAVEPOINT lanius_migration")
        raise


def _reindex_search_chunk(
    conn: sqlite3.Connection, first_rowid: int, through_rowid: int
) -> None:
    """Commit one resumable range of the schema-19 search rebuild."""
    conn.execute("SAVEPOINT lanius_search_reindex")
    try:
        conn.execute(REINDEX_RANGE_SQL, (first_rowid, through_rowid))
        conn.execute(
            f"INSERT OR REPLACE INTO {_SEARCH_REINDEX_STATE}(singleton, last_rowid) VALUES (1, ?)",
            (through_rowid,),
        )
        conn.execute("RELEASE SAVEPOINT lanius_search_reindex")
    except Exception:
        conn.execute("ROLLBACK TO SAVEPOINT lanius_search_reindex")
        conn.execute("RELEASE SAVEPOINT lanius_search_reindex")
        raise
    # PASSIVE never waits for readers. At engine startup there are none, so it
    # normally checkpoints the complete range and the next range reuses the
    # same small WAL instead of appending gigabytes.
    conn.execute("PRAGMA wal_checkpoint(PASSIVE)").fetchone()


def _resumable_search_reindex(conn: sqlite3.Connection) -> None:
    """Upgrade the v18 search index in bounded, restart-safe transactions."""
    conn.execute(
        f"""CREATE TABLE IF NOT EXISTS {_SEARCH_REINDEX_STATE} (
            singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
            last_rowid INTEGER NOT NULL
        )"""
    )
    conn.commit()

    checkpoint = conn.execute(
        f"SELECT last_rowid FROM {_SEARCH_REINDEX_STATE} WHERE singleton = 1"
    ).fetchone()
    last_rowid = int(checkpoint[0]) if checkpoint is not None else None
    completed = int(conn.execute(
        "SELECT count(*) FROM flows WHERE rowid <= ?", (last_rowid,)
    ).fetchone()[0])
    total = int(conn.execute("SELECT count(*) FROM flows").fetchone()[0])

    while True:
        if last_rowid is None:
            rowids = conn.execute(
                "SELECT rowid FROM flows ORDER BY rowid LIMIT ?", (_SEARCH_REINDEX_BATCH_SIZE,)
            ).fetchall()
        else:
            rowids = conn.execute(
                "SELECT rowid FROM flows WHERE rowid > ? ORDER BY rowid LIMIT ?",
                (last_rowid, _SEARCH_REINDEX_BATCH_SIZE),
            ).fetchall()
        if not rowids:
            break
        through_rowid = int(rowids[-1][0])
        _reindex_search_chunk(conn, int(rowids[0][0]), through_rowid)
        last_rowid = through_rowid
        completed += len(rowids)
        startup_progress.report(
            "migrating",
            version=_SEARCH_REINDEX_VERSION,
            target=SCHEMA_VERSION,
            completed=completed,
            total=total,
        )

    conn.execute("SAVEPOINT lanius_search_reindex_finish")
    try:
        conn.execute(f"DROP TABLE {_SEARCH_REINDEX_STATE}")
        conn.execute(f"PRAGMA user_version = {_SEARCH_REINDEX_VERSION}")
        conn.execute("RELEASE SAVEPOINT lanius_search_reindex_finish")
    except Exception:
        conn.execute("ROLLBACK TO SAVEPOINT lanius_search_reindex_finish")
        conn.execute("RELEASE SAVEPOINT lanius_search_reindex_finish")
        raise


def migrate(conn: sqlite3.Connection) -> int:
    """Apply pending migrations; returns the resulting schema version."""
    register_functions(conn)
    register_search_functions(conn)
    conn.execute("PRAGMA recursive_triggers=ON")
    current = conn.execute("PRAGMA user_version").fetchone()[0]
    rebuilt_search = False
    for version in sorted(_MIGRATIONS):
        if version <= current:
            continue
        startup_progress.report("migrating", version=version, target=SCHEMA_VERSION)
        with _migration_heartbeat(conn, version):
            if version == _SEARCH_REINDEX_VERSION:
                _resumable_search_reindex(conn)
                rebuilt_search = True
            else:
                # Keep ordinary versions atomic so a crash cannot expose a
                # half-created table while user_version still names the old schema.
                _atomic_migration(conn, version)
        current = version
    conn.commit()
    if rebuilt_search:
        # Reclaim an abandoned pre-fix WAL as well as the final schema-20
        # frames. This is a no-op for rollback-journal and in-memory databases.
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()
    return current
