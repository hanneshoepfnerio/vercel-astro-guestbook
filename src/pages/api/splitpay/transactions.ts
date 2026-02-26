// ============================================================
// API ROUTE: /api/splitpay/transactions
// ============================================================

import type { APIRoute } from 'astro';
import {
  getTransactions,
  addTransaction,
  getParticipants,
  isSplitpayConfigured,
  getDebugInfo,
} from '../../../services/splitpay.service';

// ============================================================
// GET /api/splitpay/transactions - Alle Transaktionen laden
// ============================================================

export const GET: APIRoute = async ({ url }) => {
  if (!isSplitpayConfigured()) {
    const debug = getDebugInfo();
    return new Response(
      JSON.stringify({
        error: 'Splitpay nicht konfiguriert',
        debug,
        hints: [
          !debug.secretSet && 'NOTION_SECRET fehlt',
          !debug.databaseIdSet && 'SPLITPAY_DB_ID fehlt',
        ].filter(Boolean),
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Optional: Nur Teilnehmer zurückgeben
    if (url.searchParams.get('participants') === 'true') {
      const participants = await getParticipants();
      return new Response(JSON.stringify({ participants }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const transactions = await getTransactions();
    return new Response(JSON.stringify(transactions), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[API /api/splitpay/transactions GET] Fehler:', errorMessage);

    return new Response(
      JSON.stringify({
        error: 'Fehler beim Laden der Transaktionen',
        detail: errorMessage,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

// ============================================================
// POST /api/splitpay/transactions - Neue Transaktion erstellen
// ============================================================

export const POST: APIRoute = async ({ request }) => {
  if (!isSplitpayConfigured()) {
    return new Response(
      JSON.stringify({ error: 'Splitpay nicht konfiguriert' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await request.json();

    // Validierung
    if (!body.description || !body.paidBy || body.amount === undefined) {
      return new Response(
        JSON.stringify({
          error: 'description, paidBy und amount sind erforderlich',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const amount = parseFloat(body.amount);
    if (isNaN(amount) || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'amount muss eine positive Zahl sein' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const transaction = await addTransaction({
      description: body.description,
      paidBy: body.paidBy,
      amount,
      when: body.when,
      date: body.date,
      splitAmong: body.splitAmong,
      type: body.type,
    });

    return new Response(JSON.stringify(transaction), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[API /api/splitpay/transactions POST] Fehler:', errorMessage);

    return new Response(
      JSON.stringify({
        error: 'Fehler beim Erstellen der Transaktion',
        detail: errorMessage,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
