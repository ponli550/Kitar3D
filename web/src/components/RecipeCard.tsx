import type { Recipe } from '../types';
import { words } from '../types';
import './RecipeCard.css';

/** One upcycling recipe. A refused recipe stays visible with the reason, so the user sees the rule at work. */
export function RecipeCard({ recipe, refusedReason }: { recipe: Recipe; refusedReason?: string }) {
  return (
    <article className={`k-recipe k-card${refusedReason ? ' k-recipe--refused' : ''}`}>
      <header className="k-recipe__head">
        <h2 className="k-title">{recipe.title}</h2>
        {recipe.difficulty && <span className="k-tag">{recipe.difficulty}</span>}
      </header>
      {refusedReason ? <p className="k-recipe__refused" role="alert">Not offered. {refusedReason}</p> : (
        <dl className="k-recipe__facts">
          <dt>Makes</dt><dd>{recipe.output ?? 'Not stated'}</dd>
          <dt>Uses</dt><dd>{recipe.uses.map(words).join(', ')}</dd>
          <dt>You also need</dt><dd>{recipe.extra_parts ?? 'Not stated'}</dd>
          <dt>Tools</dt><dd>{recipe.tools ?? 'Not stated'}</dd>
          <dt>Safety</dt><dd>{recipe.safety ?? 'Not stated'}</dd>
        </dl>
      )}
      <footer className="k-recipe__foot">
        {recipe.guide_url ? <a href={recipe.guide_url} target="_blank" rel="noreferrer">Published guide</a> : <span className="k-muted">No published guide linked</span>}
        {!recipe.checked && <span className="k-tag k-tag--warning">not yet checked by the team</span>}
      </footer>
    </article>
  );
}
