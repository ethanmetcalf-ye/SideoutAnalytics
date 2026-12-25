# Deploy

`.github/workflows/deploy-app.yml` deploys every commit on `main` that passes CI:

1. `publish` builds two arm64 images and pushes them to `ghcr.io/ethanmetcalf-ye/sideoutanalytics`: the app as `sha-<commit>` and `latest`, and Caddy with the web build and the Caddyfile (`web/Dockerfile`) as `web-sha-<commit>` and `web-latest`.
2. `deploy` assumes `AWS_DEPLOY_ROLE_ARN` through GitHub OIDC and sends an SSM Run Command to `EC2_INSTANCE_ID`. As the user that owns the clone, the server checks out the commit in `/opt/sideout/app` and runs `docker compose pull migrate api scheduler caddy` and `docker compose up -d --wait api scheduler caddy` in `deploy/` with `APP_TAG=sha-<commit>`. It fails unless `api`, `scheduler` and `caddy` end up on that commit's images.

One run at a time (publish and deploy together). A run that is waiting is replaced by a newer one, not queued behind it, so only the newest commit gets deployed. Run it by hand from the Actions tab (Run workflow, branch `main`).

## One-time setup

In AWS:

1. IAM identity provider: `token.actions.githubusercontent.com`, audience `sts.amazonaws.com`.
2. A deploy role of its own (not the instance role, or the server could send commands to itself) trusting only that provider, with `token.actions.githubusercontent.com:sub` = `repo:ethanmetcalf-ye@68034896/SideoutAnalytics@1425030278:ref:refs/heads/main` (StringEquals). The repo uses GitHub's immutable subject format, which adds the owner and repo IDs, so a deleted and recreated repo with the same name can't assume the role. Check the prefix with `gh api repos/ethanmetcalf-ye/SideoutAnalytics/actions/oidc/customization/sub`. Permissions: `ssm:SendCommand` on the instance ARN and on `arn:aws:ssm:<region>::document/AWS-RunShellScript`, and `ssm:GetCommandInvocation`.
3. The instance role has `AmazonSSMManagedInstanceCore`. Check that the instance appears under Systems Manager, Fleet Manager.

In GitHub, repository variables: `AWS_DEPLOY_ROLE_ARN`, `AWS_REGION`, `EC2_INSTANCE_ID`.

On the server, the deploy runs as the owner of `/opt/sideout/app` (`ethan` today), who must be in the `docker` group:

```sh
id "$(stat -c '%U' /opt/sideout/app)"
```

## Read-only role

The migration creates `sideout_readonly` without a login (ADR-006). Once per server, after the migration has run, set its password. `\password` prompts for it, so it stays out of the shell history:

```sh
cd /opt/sideout/app/deploy
docker compose exec postgres psql -U <POSTGRES_USER> -d <POSTGRES_DB> -c 'ALTER ROLE sideout_readonly LOGIN' -c '\password sideout_readonly'
```

Then set `READONLY_DATABASE_URL` in `deploy/.env` and run `docker compose up -d api`.

## Image visibility

The `sideoutanalytics` package is public, so the server pulls without logging in (the first deploy did). If it is ever made private, run `docker login ghcr.io` on the server as the owner of the clone with a `read:packages` token, or deploys fail on the pull. The old containers keep running, because the pull comes before `up`.

Check what is running:

```sh
cd /opt/sideout/app/deploy && docker compose images
```

## Rollback

Every deployed commit's images stay in GHCR as `sha-<commit>` and `web-sha-<commit>`, so rolling back rebuilds nothing. Find the last good SHA in the Actions history (the deploy run's `deploy $SHA` comment) or in the package's tag list.

### 1. Check for a migration

Rolling back the image doesn't roll back the schema, and alembic treats the database's revision as the truth: an image can only work with revisions its `migrations/` knows. See whether the bad release added any:

```sh
cd /opt/sideout/app && git fetch -q origin
git diff --name-only <good-sha> <bad-sha> -- migrations/versions
```

- **None:** go to step 2.
- **Additive** (a new table, a new nullable column): leave the schema. The old code ignores it, but the good image's `migrate` can't find the database's revision and fails, so step 2 must skip it.
- **Anything else** (a dropped or renamed column, a new `NOT NULL`): downgrade first, using the bad image, because the good image doesn't have the new migration and can't undo it. Downgrading can drop data, so run `backup.sh` before it.

  ```sh
  cd /opt/sideout/app/deploy
  export APP_TAG=sha-<bad-sha>    # the image that is running now
  # alembic heads prints one line per head; this assumes there is one (no branched migrations)
  target=$(APP_TAG=sha-<good-sha> docker compose run --rm -T migrate /app/.venv/bin/alembic heads | cut -d' ' -f1)
  docker compose stop api scheduler
  docker compose run --rm -T migrate /app/.venv/bin/alembic downgrade "$target"
  ```

### 2. Roll back prod (minutes)

On the server as the owner of the clone, check out the good commit so `deploy/` matches its image, and start that image:

```sh
cd /opt/sideout/app && git checkout -q --detach <good-sha>
cd deploy && export APP_TAG=sha-<good-sha>
docker compose up -d --wait api scheduler caddy    # no migration, or after a downgrade
docker compose images
```

After an **additive** migration, start everything but `migrate`, so the good image's `migrate` doesn't run (postgres is already up):

```sh
docker compose up -d --wait --no-deps api scheduler caddy
```

Until the revert below is deployed, use `--no-deps` for any manual `up` too. Keep `APP_TAG` exported for other compose commands in that shell (see Manual compose commands).

### 3. Make `main` match

Revert the bad commit on a branch, then open a PR and merge it. Without the revert, the next merge deploys the bad code again. The rollback fixes prod; the revert fixes `main`, and merging it deploys an image built from `main`.

```sh
git switch main && git pull && git switch -c revert-<bad-sha>
git revert <bad-sha>
```

After an **additive** migration, keep the migration file. A plain revert deletes it, and the revert's own deploy then fails in `migrate` the same way as in step 1:

```sh
git revert --no-commit <bad-sha>
git checkout <bad-sha> -- migrations/versions/<file>
git commit
```

After a **downgrade**, a plain revert is right: the migration is gone from the database and from `main`.

### Rollback drills

Roll back to an earlier good image and forward again, then check `/health/freshness` both ways. Record each drill here, with anything that surprised you.

| Date | From → To | Migration? | Time | Result |
| --- | --- | --- | --- | --- |
| 2026-11-21 | sha-87e6c26 → sha-2f92adf → sha-87e6c26 | none | ~5 min | healthy both ways; step 2 worked as written both ways, nothing surprising |

## Manual compose commands

Without `APP_TAG`, compose uses `latest`. After a failed deploy, `latest` can be newer than what is running, so a manual `docker compose up` would upgrade. Pin the running tag first:

```sh
export APP_TAG=$(docker inspect -f '{{.Config.Image}}' sideout-api-1 | cut -d: -f2)
```

`docker compose exec` (as in `backup.sh` and `restore.md`) doesn't start containers, so it is safe without `APP_TAG`.
