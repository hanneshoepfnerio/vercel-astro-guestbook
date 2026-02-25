// ============================================================
// API ROUTE: /api/blob/entries
// ============================================================
//
// LARAVEL-ÄQUIVALENT: Controller
//
// In Laravel hättest du:
//
//   Route::get('/api/entries', [EntryController::class, 'index']);
//   Route::post('/api/entries', [EntryController::class, 'store']);
//
//   class EntryController extends Controller {
//       public function index() { return Entry::all(); }
//       public function store(Request $request) { return Entry::create($request->all()); }
//   }
//
// In Astro exportierst du benannte Funktionen für HTTP-Methoden:
//   export const GET = ...   → GET /api/blob/entries
//   export const POST = ...  → POST /api/blob/entries
//
// ============================================================
// DATEIBASIERTES ROUTING
// ============================================================
//
// Der Dateipfad bestimmt die URL:
//   src/pages/api/blob/entries.ts → /api/blob/entries
//
// Das ist Konvention, keine Magie. Astro und Vercel schauen
// einfach auf die Ordnerstruktur.

import type { APIRoute } from 'astro';
import { getEntries, addEntry } from '../../../services/blob.service';

// ============================================================
// GET /api/blob/entries - Alle Einträge laden
// ============================================================
//
// Wird aufgerufen wenn jemand die URL mit GET aufruft:
//   fetch('/api/blob/entries')
//   curl https://deinprojekt.vercel.app/api/blob/entries

export const GET: APIRoute = async () => {
  try {
    // Service aufrufen (wie $this->entryRepository->all() in Laravel)
    const entries = await getEntries();

    // JSON Response zurückgeben
    // In Laravel: return response()->json($entries);
    return new Response(JSON.stringify(entries), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('[API /api/blob/entries GET] Fehler:', error);

    return new Response(
      JSON.stringify({ error: 'Fehler beim Laden der Einträge' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};

// ============================================================
// POST /api/blob/entries - Neuen Eintrag erstellen
// ============================================================
//
// Wird aufgerufen wenn jemand die URL mit POST aufruft:
//   fetch('/api/blob/entries', { method: 'POST', body: JSON.stringify({...}) })
//   curl -X POST -d '{"name":"Max","message":"Hi"}' https://...

export const POST: APIRoute = async ({ request }) => {
  try {
    // Request Body als JSON parsen
    // In Laravel: $request->validate(['name' => 'required', 'message' => 'required'])
    const body = await request.json();

    // Einfache Validierung
    if (!body.name || !body.message) {
      return new Response(
        JSON.stringify({ error: 'Name und Nachricht sind erforderlich' }),
        {
          status: 400, // Bad Request
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // Service aufrufen
    const entry = await addEntry({
      name: body.name,
      message: body.message,
    });

    // Erfolg: 201 Created mit dem neuen Eintrag
    // In Laravel: return response()->json($entry, 201);
    return new Response(JSON.stringify(entry), {
      status: 201, // Created
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[API /api/blob/entries POST] Fehler:', error);

    return new Response(
      JSON.stringify({ error: 'Fehler beim Speichern' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
