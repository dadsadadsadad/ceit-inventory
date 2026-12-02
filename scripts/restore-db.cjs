const { createReadStream, existsSync } = require("node:fs");
const { createInterface } = require("node:readline");
const { databaseClient, databaseError } = require("./database.cjs");

// npm run db:restore -- backups/<file>.jsonl
// only into a new, empty database, after npm run db:migrate:deploy has set up its tables
const file = process.argv[2];
const client = databaseClient({ direct: true });

class RestoreError extends Error {}

async function targetColumns() {
  const { rows } = await client.query(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'",
  );
  const columns = new Map();
  for (const row of rows) {
    columns.set(row.table_name, (columns.get(row.table_name) ?? new Set()).add(row.column_name));
  }
  return columns;
}

async function checkTarget(header, columns) {
  const { rows } = await client.query(
    `SELECT migration_name FROM "_prisma_migrations"
     WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
  );
  const applied = new Set(rows.map((row) => row.migration_name));
  const missing = header.migrations.filter((name) => !applied.has(name));
  if (missing.length) {
    throw new RestoreError(
      `This database is missing ${missing.length} of the updates the backup needs. Run npm run db:migrate:deploy first.`,
    );
  }
  for (const table of header.tables) {
    if (!columns.has(table)) {
      throw new RestoreError(
        `This database has no ${table} table. Run npm run db:migrate:deploy first.`,
      );
    }
    const { rows: found } = await client.query(`SELECT 1 FROM public."${table}" LIMIT 1`);
    if (found.length) {
      throw new RestoreError(
        `This database already has data in ${table}. Restore into a new, empty database.`,
      );
    }
  }
}

async function main() {
  if (!file || !existsSync(file)) {
    throw new RestoreError("Usage: npm run db:restore -- backups/<file>.jsonl");
  }
  await client.connect();
  const columns = await targetColumns();
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  const counts = {};
  let header = null;

  for await (const line of lines) {
    if (!line.trim()) {
      continue;
    }
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      throw new RestoreError("That file isn't a CEIT Inventory backup.");
    }
    if (!header) {
      if (entry.backup !== "ceit-inventory" || entry.version !== 1) {
        throw new RestoreError("That file isn't a CEIT Inventory backup.");
      }
      header = entry;
      await checkTarget(header, columns);
      // all or nothing, a failed restore leaves the database empty
      await client.query("BEGIN");
      continue;
    }
    const known = columns.get(entry.table);
    if (!header.tables.includes(entry.table) || !known) {
      throw new RestoreError(`The backup has an unexpected table: ${entry.table}.`);
    }
    // columns added since the backup keep their defaults
    const names = Object.keys(entry.rows[0]);
    const unknown = names.find((name) => !known.has(name));
    if (unknown) {
      throw new RestoreError(
        `The backup has ${entry.table}.${unknown}, which this database doesn't. Run npm run db:migrate:deploy first.`,
      );
    }
    const list = names.map((name) => `"${name}"`).join(", ");
    await client.query(
      `INSERT INTO public."${entry.table}" (${list})
       SELECT ${list} FROM json_populate_recordset(NULL::public."${entry.table}", $1::json)`,
      [JSON.stringify(entry.rows)],
    );
    counts[entry.table] = (counts[entry.table] ?? 0) + entry.rows.length;
  }

  if (!header) {
    throw new RestoreError("That file is empty.");
  }
  await client.query("COMMIT");
  console.log(JSON.stringify({ restored: counts, backupDate: header.createdAt }));
}

main()
  .catch((error) => {
    if (error instanceof RestoreError) {
      console.error(error.message);
      process.exitCode = 1;
      return;
    }
    databaseError(error);
  })
  .finally(() => client.end());
