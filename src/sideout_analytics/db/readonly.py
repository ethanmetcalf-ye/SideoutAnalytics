import time
from typing import Any

from .loader import connect

# Starting points, revisit once the evals show what real questions need.
MAX_ROWS = 200
MAX_CHARACTERS = 100_000
TIMEOUT_SECONDS = 5
# Small, since a batch is in memory before its size is known.
BATCH_ROWS = 10


class QueryResult:
    """
    the rows of one read-only query. truncated means there were more rows
    than the caps allow, so the answer isn't complete.
    """

    def __init__(self, columns: list[str], rows: list[tuple[Any, ...]], truncated: bool) -> None:
        self.columns = columns
        self.rows = rows
        self.truncated = truncated


def run_query(
    readonly_database_url: str,
    query: str,
    *,
    max_rows: int = MAX_ROWS,
    max_characters: int = MAX_CHARACTERS,
    timeout_seconds: int = TIMEOUT_SECONDS,
) -> QueryResult:
    """
    runs one SELECT written by the model against the api views. The url must
    be the sideout_readonly role's: the role decides what can be read, this
    only limits how much. Raises psycopg.Error when Postgres rejects the query,
    and ValueError for a superuser's url, which could read anything.
    """
    deadline = time.monotonic() + timeout_seconds
    rows: list[tuple[Any, ...]] = []
    characters = 0
    truncated = False
    # A new connection each time, not a pool: a SELECT can take the pipeline's
    # advisory lock, which a rollback doesn't release but closing does.
    with connect(readonly_database_url, timeout_seconds=timeout_seconds) as connection:
        if connection.info.parameter_status("is_superuser") != "off":
            raise ValueError("READONLY_DATABASE_URL must not be a superuser's.")
        connection.autocommit = False
        connection.read_only = True
        connection.execute("SET LOCAL search_path TO api")
        # A named cursor runs the query as DECLARE CURSOR, which only takes a
        # single SELECT, and leaves the rows past the caps on the server.
        with connection.cursor(name="readonly_query") as cursor:
            cursor.execute(query)
            columns = [column.name for column in cursor.description]
            while not truncated:
                # Each fetch is its own statement, so it gets only the time that's
                # left. Setting it also undoes a set_config in the query.
                remaining_ms = max(1, int((deadline - time.monotonic()) * 1000))
                connection.execute(f"SET LOCAL statement_timeout = {remaining_ms}")
                batch = cursor.fetchmany(BATCH_ROWS)
                if not batch:
                    break
                for row in batch:
                    characters += sum(len(str(value)) for value in row)
                    if len(rows) == max_rows or characters > max_characters:
                        truncated = True
                        break
                    rows.append(row)
        connection.rollback()
    return QueryResult(columns, rows, truncated)
