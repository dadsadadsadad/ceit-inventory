const { createWriteStream, mkdirSync } = require("node:fs");
const { databaseClient, databaseError } = require("./database.cjs");

// npm run db:backup, saves every table to backups/ceit-inventory-<date>.jsonl
// sign-in sessions and rate limit counters are left out, people just sign in again
const skippedTables = new Set(["_prisma_migrations", "UserSession", "PublicRequestAttempt"]);
const client = databaseClient({ direct: true });

// photos are big, so they're read a few at a time
function batchSize(table) {
  return table === "InventoryItemPhoto" ? 5 : 500;
}

// parents come before the tables that point at them, so a restore can insert in file order
async function tablesInOrder() {
  const { rows: tables } = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  );
  const { rows: links } = await client.query(
    `SELECT child.relname AS child, parent.relname AS parent
     FROM pg_constraint c
     JOIN pg_class child ON child.oid = c.conrelid
     JOIN pg_class parent ON parent.oid = c.confrelid
     JOIN pg_namespace n ON n.oid = child.relnamespace
     WHERE c.contype = 'f' AND n.nspname = 'public' AND child.oid <> parent.oid`,
  );
  const remaining = new Set(
    tables.map((row) => row.tablename).filter((name) => !skippedTables.has(name)),
  );
  const ordered = [];
  while (remaining.size) {
    const ready = [...remaining].filter((name) =>
      links.every((link) => link.child !== name || !remaining.has(link.parent)),
    );
    if (!ready.length) {
      throw new Error("Tables point at each other in a loop.");
    }
    for (const name of ready) {
      ordered.push(name);
      remaining.delete(name);
    }
  }
  return ordered;
}

function write(stream, text) {
  return new Promise((resolve, reject) =>
    stream.write(text, (error) => (error ? reject(error) : resolve())),
  );
}

async function main() {
  await client.connect();
  // one snapshot, so rows saved later match rows saved earlier
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const tables = await tablesInOrder();
  const { rows: migrations } = await client.query(
    `SELECT migration_name FROM "_prisma_migrations"
     WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
     ORDER BY migration_name`,
  );

  mkdirSync("backups", { recursive: true });
  // file name in philippine time, like 2026-12-02-14-30
  const stamp = new Date(Date.now() + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace(/[:T]/g, "-");
  const file = `backups/ceit-inventory-${stamp}.jsonl`;
  const out = createWriteStream(file);
  await write(
    out,
    `${JSON.stringify({
      backup: "ceit-inventory",
      version: 1,
      createdAt: new Date().toISOString(),
      migrations: migrations.map((row) => row.migration_name),
      tables,
    })}\n`,
  );

  const counts = {};
  for (const table of tables) {
    counts[table] = 0;
    await client.query(
      `DECLARE dump NO SCROLL CURSOR FOR SELECT row_to_json(t)::text AS row FROM public."${table}" t`,
    );
    for (;;) {
      const { rows } = await client.query(`FETCH ${batchSize(table)} FROM dump`);
      if (!rows.length) {
        break;
      }
      // row_to_json is already valid json, no need to parse it here
      await write(
        out,
        `{"table":${JSON.stringify(table)},"rows":[${rows.map((row) => row.row).join(",")}]}\n`,
      );
      counts[table] += rows.length;
    }
    await client.query("CLOSE dump");
  }
  await client.query("COMMIT");
  await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
  console.log(JSON.stringify({ file, rows: counts }));
}

main()
  .catch(databaseError)
  .finally(() => client.end());
