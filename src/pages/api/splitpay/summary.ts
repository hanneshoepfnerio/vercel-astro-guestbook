// ============================================================
// API ROUTE: /api/splitpay/summary
// ============================================================
//
// Berechnet die Schuldenübersicht mit optimierten Überweisungen.

import type { APIRoute } from 'astro';
import { getTransactions, isSplitpayConfigured } from '../../../services/splitpay.service';
import { calculateDebtSummary } from '../../../services/debt-calculator';

// ============================================================
// GET /api/splitpay/summary - Schuldenübersicht
// ============================================================

export const GET: APIRoute = async () => {
  if (!isSplitpayConfigured()) {
    return new Response(
      JSON.stringify({ error: 'Splitpay nicht konfiguriert' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const transactions = await getTransactions();
    const summary = calculateDebtSummary(transactions);

    return new Response(JSON.stringify(summary), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[API /api/splitpay/summary GET] Fehler:', errorMessage);

    return new Response(
      JSON.stringify({
        error: 'Fehler beim Berechnen der Schulden',
        detail: errorMessage,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
