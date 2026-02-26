// ============================================================
// API ROUTE: /api/auth/login
// ============================================================

import type { APIRoute } from 'astro';

// Rate Limiting: IP -> { attempts, lockedUntil }
// Hinweis: In-memory, wird bei Cold Start zurueckgesetzt
// Bietet aber Schutz waehrend warmer Instanzen
const rateLimitMap = new Map<string, { attempts: number; lockedUntil: number }>();

// Konfiguration
const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30; // Nach 3 Fehlversuchen: 30s Sperre
const CLEANUP_INTERVAL = 60000; // Alte Eintraege alle 60s loeschen

// Cleanup alte Eintraege (Memory Leak verhindern)
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of rateLimitMap.entries()) {
    if (data.lockedUntil < now - 300000) { // 5 min alte Eintraege loeschen
      rateLimitMap.delete(ip);
    }
  }
}, CLEANUP_INTERVAL);

function getClientIP(request: Request): string {
  // Vercel/Cloudflare Header
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  return 'unknown';
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const password = import.meta.env.SPLITPAY_PASSWORD;
  const clientIP = getClientIP(request);

  if (!password) {
    return new Response(
      JSON.stringify({ error: 'Kein Passwort konfiguriert (SPLITPAY_PASSWORD)' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Rate Limit pruefen
  const rateData = rateLimitMap.get(clientIP);
  const now = Date.now();

  if (rateData && rateData.lockedUntil > now) {
    const remainingSeconds = Math.ceil((rateData.lockedUntil - now) / 1000);
    return new Response(
      JSON.stringify({
        error: `Zu viele Fehlversuche. Bitte warte ${remainingSeconds} Sekunden.`,
        lockedUntil: rateData.lockedUntil,
        remainingSeconds,
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await request.json();

    if (!body.password) {
      return new Response(
        JSON.stringify({ error: 'Passwort erforderlich' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (body.password !== password) {
      // Fehlversuch zaehlen
      const currentAttempts = (rateData?.attempts ?? 0) + 1;

      if (currentAttempts >= MAX_ATTEMPTS) {
        // Sperren
        rateLimitMap.set(clientIP, {
          attempts: currentAttempts,
          lockedUntil: now + (LOCKOUT_SECONDS * 1000),
        });

        // Kuenstliche Verzoegerung (erschwert Timing-Attacken)
        await sleep(1000);

        return new Response(
          JSON.stringify({
            error: `Zu viele Fehlversuche. Bitte warte ${LOCKOUT_SECONDS} Sekunden.`,
            lockedUntil: now + (LOCKOUT_SECONDS * 1000),
            remainingSeconds: LOCKOUT_SECONDS,
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Noch nicht gesperrt, aber Versuche zaehlen
      rateLimitMap.set(clientIP, {
        attempts: currentAttempts,
        lockedUntil: 0,
      });

      // Kleine Verzoegerung nach jedem Fehlversuch
      await sleep(500 * currentAttempts);

      const remaining = MAX_ATTEMPTS - currentAttempts;
      return new Response(
        JSON.stringify({
          error: `Falsches Passwort. Noch ${remaining} Versuch${remaining === 1 ? '' : 'e'}.`,
          attemptsRemaining: remaining,
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Erfolg: Rate Limit zuruecksetzen
    rateLimitMap.delete(clientIP);

    // Auth Cookie setzen
    cookies.set('splitpay_auth', 'authenticated', {
      path: '/',
      httpOnly: true,
      secure: import.meta.env.PROD,
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 30, // 30 Tage
    });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Ungültige Anfrage' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
