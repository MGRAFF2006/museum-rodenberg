import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AssetPicker, type AssetType } from '../AssetSelector';

const { uploadAssets } = vi.hoisted(() => ({ uploadAssets: vi.fn() }));
vi.mock('../../../hooks/useAssets', () => ({
  useAssets: () => ({ assets: [], isLoading: false, uploadAssets }),
}));
vi.mock('../../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  uploadAssets.mockReset();
});

async function upload(assetType: AssetType) {
  const onSelect = vi.fn();
  const onClose = vi.fn();
  const { rerender } = render(<AssetPicker isOpen onSelect={onSelect} onClose={onClose} assetType={assetType} />);
  const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'uploadNew' }));
  const input = click.mock.contexts[0] as HTMLInputElement;
  const file = new File(['fixture'], 'fixture.png', { type: 'image/png' });
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => { fireEvent.change(input); });
  return { onSelect, onClose, file, input, rerender };
}

it.each<AssetType>(['image', 'audio', 'video', 'all'])('selects the file uploaded from the %s picker', async assetType => {
  uploadAssets.mockResolvedValue([{ id: 'fixture' }]);
  const { onSelect, onClose, file } = await upload(assetType);
  expect(uploadAssets).toHaveBeenCalledExactlyOnceWith([file]);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('fixture');
  expect(onClose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('shows a failed upload without selecting anything, and recovers on retry', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  uploadAssets.mockRejectedValueOnce(new Error('Upload failed: 500'));
  const { onSelect, onClose, input } = await upload('image');
  expect(screen.getByRole('alert')).toHaveTextContent('uploadFailed');
  expect(onSelect).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  uploadAssets.mockResolvedValueOnce([{ id: 'retry' }]);
  await act(async () => { fireEvent.change(input); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('retry');
});

it('ignores an upload that finishes after its dialog was closed', async () => {
  let finish: (assets: unknown[]) => void = () => {};
  uploadAssets.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const { onSelect, onClose, rerender } = await upload('image');
  for (const isOpen of [false, true]) rerender(<AssetPicker isOpen={isOpen} onSelect={onSelect} onClose={onClose} assetType="image" />);
  await act(async () => { finish([{ id: 'late' }]); });
  expect(onSelect).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

it('takes the focus and closes with Escape', () => {
  const onClose = vi.fn();
  render(<AssetPicker isOpen onSelect={vi.fn()} onClose={onClose} />);
  expect(screen.getByRole('dialog', { name: 'selectAsset' })).toHaveFocus();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});
