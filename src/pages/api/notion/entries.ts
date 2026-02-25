// ============================================================
// API ROUTE: /api/notion/entries
// ============================================================
//
// LARAVEL-ÄQUIVALENT: Controller mit externer API
//
// Diese Route zeigt wie man einen externen Service (Notion)
// sicher über eine Serverless Function anspricht.
//
// ============================================================
// WARUM DIESE ROUTE EXISTIERT
// ============================================================
//
// Browser → /api/notion/entries → Notion API
//              ↑
//              Hier liegt das Secret sicher
//
// Der Browser darf das Notion Secret NIE sehen.
// Diese Serverless Function ist der sichere Mittelsmann.

import type { APIRoute } from 'astro';
import {
  getEntries,
  addEntry,
  isNotionConfigured,
  getDebugInfo,
} from '../../../services/notion.service';

// ============================================================
// GET /api/notion/entries - Alle Einträge aus Notion laden
// ============================================================

export const GET: APIRoute = async () => {
  const debug = getDebugInfo();

  // Prüfen ob Notion überhaupt konfiguriert ist
  if (!isNotionConfigured()) {
    console.log('[API /api/notion/entries] Nicht konfiguriert:', debug);

    return new Response(
      JSON.stringify({
        error: 'Notion ist nicht konfiguriert',
        debug: {
          secretSet: debug.secretSet,
          secretPreview: debug.secretPreview,
          databaseIdSet: debug.databaseIdSet,
          databaseIdPreview: debug.databaseIdPreview,
        },
        hints: [
          !debug.secretSet && 'NOTION_SECRET fehlt - hole es von notion.so/my-integrations',
          !debug.databaseIdSet && 'NOTION_DATABASE_ID fehlt - kopiere die ID aus der Database URL',
          debug.secretSet && !debug.secretPreview.startsWith('secret_') && 'NOTION_SECRET sollte mit "secret_" beginnen',
        ].filter(Boolean),
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    console.log('[API /api/notion/entries] Lade Einträge...');
    const entries = await getEntries();

    return new Response(JSON.stringify(entries), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[API /api/notion/entries GET] Fehler:', errorMessage);

    return new Response(
      JSON.stringify({
        error: 'Fehler beim Laden aus Notion',
        detail: errorMessage,
        debug: {
          databaseIdPreview: debug.databaseIdPreview,
        },
        hints: [
          errorMessage.includes('unauthorized') && 'Secret ist ungültig oder abgelaufen',
          errorMessage.includes('object_not_found') && 'Database nicht gefunden - wurde die Integration eingeladen? (Share → Invite)',
        ].filter(Boolean),
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};

// ============================================================
// POST /api/notion/entries - Neuen Eintrag in Notion erstellen
// ============================================================

export const POST: APIRoute = async ({ request }) => {
  const debug = getDebugInfo();

  // Prüfen ob Notion konfiguriert ist
  if (!isNotionConfigured()) {
    return new Response(
      JSON.stringify({
        error: 'Notion ist nicht konfiguriert',
        debug: {
          secretSet: debug.secretSet,
          databaseIdSet: debug.databaseIdSet,
        },
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const body = await request.json();

    // Validierung
    if (!body.name || !body.message) {
      return new Response(
        JSON.stringify({ error: 'Name und Nachricht sind erforderlich' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('[API /api/notion/entries] Erstelle Eintrag...');

    const entry = await addEntry({
      name: body.name,
      message: body.message,
    });

    return new Response(JSON.stringify(entry), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[API /api/notion/entries POST] Fehler:', errorMessage);

    return new Response(
      JSON.stringify({
        error: 'Fehler beim Speichern in Notion',
        detail: errorMessage,
        hints: [
          errorMessage.includes('validation_error') && 'Prüfe ob die Database Spalten "Name" (Title) und "Message" (Text) hat',
          errorMessage.includes('unauthorized') && 'Integration hat keine Schreibrechte',
        ].filter(Boolean),
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
