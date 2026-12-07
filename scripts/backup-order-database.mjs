import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Create a consistent snapshot, including committed data still in SQLite's WAL.
const [sourceArg, destinationArg] = process.argv.slice(2);
if (!sourceArg || !destinationArg) {
  console.error('Usage: node scripts/backup-order-database.mjs <existing-sqlite-file> <new-backup-file>');
  process.exit(1);
}
const source = resolve(sourceArg);
const destination = resolve(destinationArg);
if (!existsSync(source)) throw new Error('Source database does not exist.');
if (existsSync(destination)) throw new Error('Backup destination already exists. Choose a new path.');

const db = new DatabaseSync(source, { readOnly: true });
try {
  const integrity = db.prepare('PRAGMA integrity_check').get();
  if (integrity.integrity_check !== 'ok') throw new Error('Source database failed integrity_check.');
  await backup(db, destination);
} finally {
  db.close();
}
const snapshot = new DatabaseSync(destination, { readOnly: true });
try {
  if (snapshot.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
    throw new Error('Backup failed integrity_check; do not use this file.');
  }
  console.log('Consistent SQLite backup created and integrity checked. Protect it: it contains customer and order data.');
} finally {
  snapshot.close();
}
