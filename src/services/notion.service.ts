// ============================================================
// NOTION SERVICE - Externe API für Datenpersistenz
// ============================================================
//
// LARAVEL-ÄQUIVALENT: Model mit externer API statt MySQL
//
// In Laravel könntest du einen API-Client als Repository nutzen:
//   class NotionEntryRepository implements EntryRepositoryInterface { ... }
//
// ============================================================
// WARUM NOTION ÜBER EINE SERVERLESS FUNCTION?
// ============================================================
//
// Das NOTION_SECRET darf NIEMALS im Browser landen!
//
//   ❌ FALSCH: Frontend ruft Notion direkt auf
//      → Secret müsste im JavaScript stehen
//      → Jeder kann es im Browser-Quelltext sehen
//
//   ✅ RICHTIG: Frontend ruft /api/notion/entries auf
//      → Serverless Function hat das Secret
//      → Secret ist in Environment Variables versteckt
//      → Niemand sieht den Server-Code
//
// Der "Umweg" über die Serverless Function ist also Absicht,
// nicht Ineffizienz.

import type { Entry, CreateEntryData } from '../types/entry';

// ============================================================
// KONFIGURATION
// ============================================================

/**
 * Notion API Basis-URL.
 * Die Version ist wichtig – Notion ändert manchmal die API.
 */
const NOTION_API_URL = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

/**
 * Prüft ob Notion konfiguriert ist.
 * Beide Werte müssen gesetzt sein.
 */
export function isNotionConfigured(): boolean {
  return !!(
    import.meta.env.NOTION_SECRET && import.meta.env.NOTION_DATABASE_ID
  );
}

/**
 * Debug-Informationen zur Notion-Konfiguration.
 * Zeigt welche Werte gesetzt sind (ohne Secrets preiszugeben).
 */
export function getDebugInfo(): {
  configured: boolean;
  secretSet: boolean;
  secretPreview: string;
  databaseIdSet: boolean;
  databaseIdPreview: string;
} {
  const secret = import.meta.env.NOTION_SECRET ?? '';
  const databaseId = import.meta.env.NOTION_DATABASE_ID ?? '';

  return {
    configured: isNotionConfigured(),
    secretSet: !!secret,
    // Zeige nur die ersten 10 Zeichen des Secrets (sicher genug zum Debuggen)
    secretPreview: secret ? `${secret.substring(0, 10)}...` : '(nicht gesetzt)',
    databaseIdSet: !!databaseId,
    // Database ID kann komplett gezeigt werden (nicht geheim)
    databaseIdPreview: databaseId || '(nicht gesetzt)',
  };
}

/**
 * Gibt die Notion-Konfiguration zurück (nur für interne Verwendung).
 * Wirft einen Fehler wenn nicht konfiguriert.
 */
function getConfig() {
  const secret = import.meta.env.NOTION_SECRET;
  const databaseId = import.meta.env.NOTION_DATABASE_ID;

  if (!secret || !databaseId) {
    const debug = getDebugInfo();
    throw new Error(
      `Notion nicht konfiguriert. ` +
      `Secret: ${debug.secretPreview}, ` +
      `Database ID: ${debug.databaseIdPreview}`
    );
  }

  return { secret, databaseId };
}

// ============================================================
// HELPER: Notion-Response zu unserem Entry-Format konvertieren
// ============================================================

/**
 * Konvertiert ein Notion Page Object zu unserem Entry Interface.
 *
 * Notion hat ein komplexes Datenformat:
 * {
 *   id: "abc-123",
 *   properties: {
 *     Name: { title: [{ plain_text: "Max" }] },
 *     Message: { rich_text: [{ plain_text: "Hallo!" }] }
 *   }
 * }
 *
 * Wir wollen:
 * { id: "abc-123", name: "Max", message: "Hallo!" }
 */
function notionPageToEntry(page: any): Entry {
  // Notion Property-Werte extrahieren (mit Fallbacks)
  const nameProperty = page.properties?.Name?.title?.[0]?.plain_text ?? 'Unbekannt';
  const messageProperty = page.properties?.Message?.rich_text?.[0]?.plain_text ?? '';
  const createdTime = page.created_time ?? new Date().toISOString();

  return {
    id: page.id,
    name: nameProperty,
    message: messageProperty,
    createdAt: createdTime,
  };
}

// ============================================================
// SERVICE METHODEN
// ============================================================

/**
 * Alle Einträge aus Notion laden.
 *
 * Laravel-Äquivalent: Entry::orderBy('created_at', 'desc')->get()
 *
 * Notion API Docs: https://developers.notion.com/reference/post-database-query
 */
export async function getEntries(): Promise<Entry[]> {
  const { secret, databaseId } = getConfig();

  // Notion Database Query API aufrufen
  const response = await fetch(`${NOTION_API_URL}/databases/${databaseId}/query`, {
    method: 'POST',
    headers: {
      // ============================================================
      // HIER WIRD DAS SECRET VERWENDET
      // ============================================================
      // Das passiert auf dem SERVER (Serverless Function).
      // Der Browser sieht diesen Code nie.
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // Sortierung: Neueste zuerst
      sorts: [
        {
          timestamp: 'created_time',
          direction: 'descending',
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = '';

    try {
      const errorJson = JSON.parse(errorText);
      errorDetail = errorJson.message || errorJson.code || errorText;

      // Hilfreiche Hinweise basierend auf dem Fehlercode
      if (errorJson.code === 'unauthorized') {
        errorDetail += ' → Prüfe ob NOTION_SECRET korrekt ist und mit "secret_" beginnt';
      } else if (errorJson.code === 'object_not_found') {
        errorDetail += ' → Prüfe ob die Database ID korrekt ist UND die Integration zur Database eingeladen wurde (Share → Invite)';
      } else if (errorJson.code === 'validation_error') {
        errorDetail += ' → ' + (errorJson.message || 'Validierungsfehler');
      }
    } catch {
      errorDetail = errorText;
    }

    console.error('[notion.service] API Fehler:', {
      status: response.status,
      error: errorDetail,
      databaseId: databaseId.substring(0, 8) + '...',
    });

    throw new Error(`Notion API (${response.status}): ${errorDetail}`);
  }

  const data = await response.json();

  console.log('[notion.service] Erfolgreich geladen:', data.results?.length ?? 0, 'Einträge');

  // Notion-Format zu unserem Format konvertieren
  return data.results.map(notionPageToEntry);
}

/**
 * Neuen Eintrag in Notion erstellen.
 *
 * Laravel-Äquivalent: Entry::create(['name' => $name, 'message' => $message])
 *
 * Notion API Docs: https://developers.notion.com/reference/post-page
 */
export async function addEntry(data: CreateEntryData): Promise<Entry> {
  const { secret, databaseId } = getConfig();

  // Neue Notion Page in der Database erstellen
  const response = await fetch(`${NOTION_API_URL}/pages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${secret}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // In welche Database der Eintrag soll
      parent: {
        database_id: databaseId,
      },
      // Die Daten im Notion Property-Format
      // ============================================================
      // NOTION PROPERTY MAPPING
      // ============================================================
      // Deine Notion Database braucht diese Spalten:
      // - "Name" (Typ: Title)
      // - "Message" (Typ: Text / Rich Text)
      properties: {
        Name: {
          title: [
            {
              text: {
                content: data.name,
              },
            },
          ],
        },
        Message: {
          rich_text: [
            {
              text: {
                content: data.message,
              },
            },
          ],
        },
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = '';

    try {
      const errorJson = JSON.parse(errorText);
      errorDetail = errorJson.message || errorJson.code || errorText;

      // Hilfreiche Hinweise basierend auf dem Fehlercode
      if (errorJson.code === 'validation_error') {
        errorDetail += ' → Prüfe ob deine Notion Database die Spalten "Name" (Title) und "Message" (Text) hat';
      } else if (errorJson.code === 'unauthorized') {
        errorDetail += ' → Integration hat keine Schreibrechte für diese Database';
      }
    } catch {
      errorDetail = errorText;
    }

    console.error('[notion.service] Fehler beim Erstellen:', {
      status: response.status,
      error: errorDetail,
    });

    throw new Error(`Notion API (${response.status}): ${errorDetail}`);
  }

  const page = await response.json();

  console.log('[notion.service] Eintrag erstellt:', page.id);

  return notionPageToEntry(page);
}
