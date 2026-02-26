// ============================================================
// API ROUTE: /api/auth/logout
// ============================================================

import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ cookies, redirect }) => {
  // Cookie löschen
  cookies.delete('splitpay_auth', { path: '/' });

  // Redirect zur Login-Seite
  return redirect('/login', 302);
};
