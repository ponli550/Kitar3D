import preview from '../../.storybook/preview';
import { RecipeCard } from './RecipeCard';
import type { Recipe } from '../types';
import upcycle from '../fixtures/laptop.upcycle.json';
import recipes from '../../../backend/data/upcycle.json';

const offered = upcycle.suggestion.recipes as Recipe[];
const all = recipes.recipes as Recipe[];
const find = (list: Recipe[], id: string) => list.find(r => r.id === id) as Recipe;
const refusal = upcycle.hook_log.find(l => l.rule === 'doNotOpenParts')?.reason;

const meta = preview.meta({ component: RecipeCard });

export const WithGuide = meta.story({ args: { recipe: find(offered, 'panel-to-monitor') } });
export const NoGuide = meta.story({ args: { recipe: find(offered, 'casing-to-stand') } });
export const Refused = meta.story({ args: { recipe: find(all, 'battery-cells-powerbank'), refusedReason: refusal } });
