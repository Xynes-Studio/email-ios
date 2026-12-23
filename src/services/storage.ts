import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { emailKey } from '../domain/recipients';
import { validateTemplate, type Template, type TemplateFields } from '../domain/templates';

export async function initializeDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.withExclusiveTransactionAsync(async transaction => {
    const row = await transaction.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    if (version > 1) throw new Error('Update the app to open this database.');
    if (version === 0) {
      await transaction.execAsync(`
        CREATE TABLE templates (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          subject TEXT NOT NULL,
          head TEXT NOT NULL,
          body TEXT NOT NULL,
          updatedAt INTEGER NOT NULL
        );
        CREATE TABLE recipients (
          addressKey TEXT PRIMARY KEY NOT NULL,
          address TEXT NOT NULL,
          lastUsed INTEGER NOT NULL
        );
        PRAGMA user_version = 1;
      `);
    }
  });
}

export function listTemplates(db: SQLiteDatabase) {
  return db.getAllAsync<Template>('SELECT * FROM templates ORDER BY updatedAt DESC, id');
}

export function getTemplate(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Template>('SELECT * FROM templates WHERE id = ?', id);
}

export async function saveTemplate(db: SQLiteDatabase, input: TemplateFields, id?: string) {
  const { name, subject, head, body } = validateTemplate(input);
  const updatedAt = Date.now();
  if (id) {
    const result = await db.runAsync(
      'UPDATE templates SET name = ?, subject = ?, head = ?, body = ?, updatedAt = ? WHERE id = ?',
      name, subject, head, body, updatedAt, id,
    );
    if (result.changes !== 1) throw new Error('This template was removed.');
    return id;
  }
  const newId = randomUUID();
  await db.runAsync(
    'INSERT INTO templates (id, name, subject, head, body, updatedAt) VALUES (?, ?, ?, ?, ?, ?)',
    newId, name, subject, head, body, updatedAt,
  );
  return newId;
}

export async function deleteTemplate(db: SQLiteDatabase, id: string) {
  const result = await db.runAsync('DELETE FROM templates WHERE id = ?', id);
  if (result.changes !== 1) throw new Error('This template was already removed.');
}

export async function listRecipients(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ address: string }>(
    'SELECT address FROM recipients ORDER BY lastUsed DESC, addressKey',
  );
  return rows.map(row => row.address);
}

export async function rememberRecipients(db: SQLiteDatabase, addresses: string[]) {
  const lastUsed = Date.now();
  await db.withExclusiveTransactionAsync(async transaction => {
    for (const address of addresses) {
      await transaction.runAsync(
        `INSERT INTO recipients (addressKey, address, lastUsed) VALUES (?, ?, ?)
         ON CONFLICT(addressKey) DO UPDATE SET address = excluded.address, lastUsed = excluded.lastUsed`,
        emailKey(address), address, lastUsed,
      );
    }
  });
}

export async function forgetRecipient(db: SQLiteDatabase, address: string) {
  await db.runAsync('DELETE FROM recipients WHERE addressKey = ?', emailKey(address));
}
