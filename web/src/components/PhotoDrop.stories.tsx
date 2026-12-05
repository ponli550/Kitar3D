import { expect, fn, fireEvent } from 'storybook/test';
import preview from '../../.storybook/preview';
import { PhotoDrop } from './PhotoDrop';

const meta = preview.meta({ component: PhotoDrop, args: { onChange: fn(), file: null } });

// A one-pixel file made in the test; no photo is shipped with the stories.
const png = () => new File([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))], 'kipas.png', { type: 'image/png' });

export const Empty = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.upload(canvas.getByLabelText('Photo of the item'), png());
    await expect(args.onChange).toHaveBeenCalledOnce();
  },
});
export const NotAPhoto = meta.story({
  play: async ({ canvas, args }) => {
    await fireEvent.change(canvas.getByLabelText('Photo of the item'), { target: { files: [new File(['a,b'], 'list.csv', { type: 'text/csv' })] } });
    await expect(canvas.getByRole('alert')).toHaveTextContent('not a photo');
    await expect(args.onChange).not.toHaveBeenCalled();
  },
});
export const TooLarge = meta.story({
  play: async ({ canvas, args }) => {
    await fireEvent.change(canvas.getByLabelText('Photo of the item'), { target: { files: [new File([new Uint8Array(9 * 1024 * 1024)], 'big.png', { type: 'image/png' })] } });
    await expect(canvas.getByRole('alert')).toHaveTextContent('larger than 8 MB');
    await expect(args.onChange).not.toHaveBeenCalled();
  },
});
export const DraggingOver = meta.story({
  play: async ({ canvasElement }) => {
    const box = canvasElement.querySelector('.k-photo')!;
    await fireEvent.dragOver(box);
    await expect(box).toHaveClass('k-photo--over');
  },
});
export const WithPhoto = meta.story({ args: { file: png() } });
export const Disabled = meta.story({ args: { disabled: true } });
