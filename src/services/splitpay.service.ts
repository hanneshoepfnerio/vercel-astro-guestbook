// ============================================================
// SPLITPAY SERVICE - Notion CRUD für Transaktionen
// ============================================================

import type { Transaction, CreateTransactionData, TransactionType } from '../types/splitpay';

const NOTION_API_URL = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

/**
 * Prüft ob Splitpay konfiguriert ist.
 */
export function isSplitpayConfigured(): boolean {
  return !!(
    import.meta.env.NOTION_SECRET && import.meta.env.SPLITPAY_DB_ID
  );
}

/**
 * Debug-Informationen zur Konfiguration.
 */
export function getDebugInfo(): {
  configured: boolean;
  secretSet: boolean;
  databaseIdSet: boolean;
} {
  return {
    configured: isSplitpayConfigured(),
    secretSet: !!import.meta.env.NOTION_SECRET,
    databaseIdSet: !!import.meta.env.SPLITPAY_DB_ID,
  };
}

/**
 * Gibt die Konfiguration zurück.
 */
function getConfig() {
  const secret = import.meta.env.NOTION_SECRET;
  const databaseId = import.meta.env.SPLITPAY_DB_ID;

  if (!secret || !databaseId) {
    throw new Error('Splitpay nicht konfiguriert. Setze NOTION_SECRET und SPLITPAY_DB_ID.');
  }

  return { secret, databaseId };
}

/**
 * Konvertiert eine Notion Page zu einer Transaction.
 */
function notionPageToTransaction(page: any): Transaction {
  const props = page.properties;

  // description (Title)
  const description = props?.description?.title?.[0]?.plain_text ?? '';

  // paidBy (Select)
  const paidBy = props?.paidBy?.select?.name ?? '';

  // amount (Number)
  const amount = props?.amount?.number ?? 0;

  // when (Date)
  const when = props?.when?.date?.start ?? page.created_time?.split('T')[0] ?? '';

  // splitAmong (Multi-Select)
  const splitAmong: string[] = props?.splitAmong?.multi_select?.map((s: any) => s.name) ?? [];

  // type (Select)
  const type: TransactionType = props?.type?.select?.name ?? 'Ausgabe';

  return {
    id: page.id,
    description,
    paidBy,
    amount,
    when,
    splitAmong,
    type,
    createdAt: page.created_time,
  };
}

/**
 * Alle Transaktionen laden.
 */
export async function getTransactions(): Promise<Transaction[]> {
  const { secret, databaseId } = getConfig();

  const response = await fetch(`${NOTION_API_URL}/databases/${databaseId}/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sorts: [
        { property: 'when', direction: 'descending' },
        { timestamp: 'created_time', direction: 'descending' },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[splitpay.service] API Fehler:', response.status, errorText);
    throw new Error(`Notion API (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.results.map(notionPageToTransaction);
}

/**
 * Liest die Select-Optionen direkt aus der Notion-Datenbank.
 * Gibt die verfuegbaren Werte fuer "Wer" und "Geteilt mit" zurueck.
 */
export async function getDatabaseOptions(): Promise<{
  paidByOptions: string[];
  splitAmongOptions: string[];
}> {
  const { secret, databaseId } = getConfig();

  const response = await fetch(`${NOTION_API_URL}/databases/${databaseId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[splitpay.service] Fehler beim Laden der DB-Optionen:', response.status, errorText);
    throw new Error(`Notion API (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const properties = data.properties;

  // "paidBy" Select-Optionen
  const paidByOptions: string[] = properties?.paidBy?.select?.options?.map((o: any) => o.name) ?? [];

  // "splitAmong" Multi-Select-Optionen
  const splitAmongOptions: string[] = properties?.splitAmong?.multi_select?.options?.map((o: any) => o.name) ?? [];

  return {
    paidByOptions: paidByOptions.sort(),
    splitAmongOptions: splitAmongOptions.sort(),
  };
}

/**
 * Alle einzigartigen Teilnehmer aus den Transaktionen extrahieren.
 * @deprecated Nutze getDatabaseOptions() stattdessen
 */
export async function getParticipants(): Promise<string[]> {
  const transactions = await getTransactions();

  const participants = new Set<string>();

  for (const t of transactions) {
    if (t.paidBy) {
      participants.add(t.paidBy);
    }
    for (const p of t.splitAmong) {
      participants.add(p);
    }
  }

  return Array.from(participants).sort();
}

/**
 * Neue Transaktion erstellen.
 */
export async function addTransaction(data: CreateTransactionData): Promise<Transaction> {
  const { secret, databaseId } = getConfig();

  const type = data.type ?? 'Ausgabe';
  const when = data.when ?? new Date().toISOString().split('T')[0];
  const splitAmong = data.splitAmong ?? [];

  const properties: any = {
    // description (Title)
    description: {
      title: [{ text: { content: data.description } }],
    },
    // paidBy (Select)
    paidBy: {
      select: { name: data.paidBy },
    },
    // amount (Number)
    amount: {
      number: data.amount,
    },
    // when (Date)
    when: {
      date: { start: when },
    },
    // type (Select)
    type: {
      select: { name: type },
    },
  };

  // splitAmong (Multi-Select) - nur wenn nicht leer
  if (splitAmong.length > 0) {
    properties.splitAmong = {
      multi_select: splitAmong.map(name => ({ name })),
    };
  }

  const response = await fetch(`${NOTION_API_URL}/pages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[splitpay.service] Fehler beim Erstellen:', response.status, errorText);
    throw new Error(`Notion API (${response.status}): ${errorText}`);
  }

  const page = await response.json();
  return notionPageToTransaction(page);
}

/**
 * Transaktion löschen (archivieren).
 */
export async function deleteTransaction(id: string): Promise<void> {
  const { secret } = getConfig();

  const response = await fetch(`${NOTION_API_URL}/pages/${id}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      archived: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[splitpay.service] Fehler beim Löschen:', response.status, errorText);
    throw new Error(`Notion API (${response.status}): ${errorText}`);
  }
}
