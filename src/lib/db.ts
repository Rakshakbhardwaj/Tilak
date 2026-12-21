import Database from "@tauri-apps/plugin-sql";

let dbPromise: Promise<Database> | null = null;

// One shared connection per window
export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load("sqlite:tilak.db").catch((e) => {
      dbPromise = null; // allow a retry next time
      throw e;
    });
  }
  return dbPromise;
}

export async function kvGet(key: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<{ value: string }[]>(
    "SELECT value FROM kv WHERE key = $1",
    [key]
  );
  return rows.length ? rows[0].value : null;
}

export async function kvSet(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO kv (key, value, updated_at) VALUES ($1, $2, $3)
     ON CONFLICT(key) DO UPDATE SET value = $2, updated_at = $3`,
    [key, value, Date.now()]
  );
}

export async function kvDelete(key: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM kv WHERE key = $1", [key]);
}