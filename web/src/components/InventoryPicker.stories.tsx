import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { InventoryPicker } from './InventoryPicker';
import inv from '../fixtures/upcycle.inventory.json';

const options = { materials: inv.materials, tools: inv.tools };
const none = { materials: [], tools: [] };
const meta = preview.meta({ component: InventoryPicker, args: { onChange: fn(), options, value: none, note: inv.note } });

export const NothingTicked = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: inv.materials[0] }));
    await expect(args.onChange).toHaveBeenCalledWith({ materials: [inv.materials[0]], tools: [] });
  },
});
export const AddYourOwn = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const boxes = canvas.getAllByRole('textbox', { name: 'Add your own' });
    await userEvent.type(boxes[1], 'Hand drill{Enter}');
    await expect(args.onChange).toHaveBeenCalledWith({ materials: [], tools: ['hand drill'] });
  },
});
export const SomeTicked = meta.story({ args: { value: { materials: inv.materials.slice(0, 3), tools: [inv.tools[0], 'hand drill'] } } });
export const Disabled = meta.story({ args: { value: options, disabled: true } });
