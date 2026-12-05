import './SavedRecipes.css';

export type SavedRecipe = { id: string; title: string; what_it_is: string; pieces: number; steps: number; tools: string[]; saved_at: string };

/** Build sheets the maker chose to keep. They are stored in this browser only: there are no accounts. */
export function SavedRecipes({ recipes, onRemove }: { recipes: SavedRecipe[]; onRemove: (id: string) => void }) {
  return (
    <section className="k-saved k-card" aria-label="Saved recipes">
      <h2 className="k-title">Saved on this device</h2>
      {recipes.length === 0
        ? <p className="k-muted">No recipe saved yet. Accept an upcycle design, then save it.</p>
        : (
          <ul className="k-saved__list">
            {recipes.map(r => (
              <li key={r.id}>
                <div>
                  <strong>{r.title}</strong>
                  <p>{r.what_it_is}</p>
                  <p className="k-saved__meta">{r.pieces} pieces · {r.steps} steps · {r.tools.length ? r.tools.join(', ') : 'no tools'} · saved {r.saved_at.slice(0, 10)}</p>
                </div>
                <button type="button" className="k-saved__remove" onClick={() => onRemove(r.id)} aria-label={`Remove ${r.title}`}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      <p className="k-muted">Kept in this browser only. Clearing the browser's data removes them.</p>
    </section>
  );
}
