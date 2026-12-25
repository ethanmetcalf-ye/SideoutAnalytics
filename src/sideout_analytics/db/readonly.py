from typing import Any

from .loader import connect

# Starting points, revisit once the evals show what real questions need.
MAX_ROWS = 200
TIMEOUT_SECONDS = 5


class QueryResult:
    """
    the rows of one read-only query. truncated means there were more rows
    than the cap, so the answer isn't complete.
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
    timeout_seconds: int = TIMEOUT_SECONDS,
) -> QueryResult:
    """
    runs one SELECT written by the model against the api views. The url must
    be the sideout_readonly role's: the role decides what can be read, this
    only limits how much. Raises psycopg.Error when Postgres rejects the query.
    """
    # A new connection each time, not a pool: a SELECT can take the pipeline's
    # advisory lock, which a rollback doesn't release but closing does.
    with connect(readonly_database_url, timeout_seconds=timeout_seconds) as connection:
        connection.autocommit = False
        connection.read_only = True
        connection.execute("SET LOCAL search_path TO api")
        # A named cursor runs the query as DECLARE CURSOR, which only takes a
        # single SELECT, and leaves the rows past the cap on the server.
        with connection.cursor(name="readonly_query") as cursor:
            cursor.execute(query)
            columns = [column.name for column in cursor.description]
            rows = cursor.fetchmany(max_rows + 1)
        connection.rollback()
    return QueryResult(columns, rows[:max_rows], truncated=len(rows) > max_rows)
