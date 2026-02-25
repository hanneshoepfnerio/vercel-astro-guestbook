// ============================================================
// TYPESCRIPT INTERFACES
// ============================================================
//
// In Laravel würdest du ein Eloquent Model definieren:
//
//   class Entry extends Model {
//       protected $fillable = ['name', 'message'];
//   }
//
// In TypeScript definieren wir stattdessen ein Interface.
// Das Interface beschreibt NUR die Struktur der Daten,
// es hat keine Methoden wie save() oder delete().
//
// Die Methoden liegen stattdessen im Service Layer (blob.service.ts, notion.service.ts).

/**
 * Ein einzelner Gästebuch-Eintrag.
 *
 * Wird sowohl vom Blob-Storage als auch von Notion genutzt.
 */
export interface Entry {
  /** Eindeutige ID (UUID oder Notion Page ID) */
  id: string;

  /** Name des Besuchers */
  name: string;

  /** Die Nachricht */
  message: string;

  /** Erstellungszeitpunkt als ISO-String */
  createdAt: string;
}

/**
 * Daten die beim Erstellen eines neuen Eintrags übergeben werden.
 *
 * ID und createdAt werden vom System generiert, nicht vom User.
 * Deshalb ein separates Interface ohne diese Felder.
 *
 * In Laravel wäre das vergleichbar mit einem Form Request:
 *   class StoreEntryRequest extends FormRequest {
 *       public function rules() { return ['name' => 'required', 'message' => 'required']; }
 *   }
 */
export interface CreateEntryData {
  name: string;
  message: string;
}
