import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { QRScanner } from '../QRScanner';

interface Camera {
  id: string;
  start: ReturnType<typeof vi.fn<() => Promise<void>>>;
  stop: ReturnType<typeof vi.fn<() => Promise<void>>>;
  success?: (value: string) => void;
  miss?: () => void;
}
const state = vi.hoisted(() => ({ cameras: [] as Camera[], nextStart: async () => {}, scanFile: async (): Promise<string> => 'from-image' }));
vi.mock('../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('html5-qrcode', () => ({ Html5Qrcode: class {
  camera: Camera | undefined;
  constructor(readonly id: string) {}
  start(_camera: unknown, _config: unknown, success: (value: string) => void, miss: () => void) {
    this.camera = { id: this.id, start: vi.fn(state.nextStart), stop: vi.fn(async () => {}), success, miss };
    state.cameras.push(this.camera);
    return this.camera.start();
  }
  stop() { return this.camera!.stop(); }
  scanFile() { return state.scanFile(); }
} }));
beforeEach(() => { state.nextStart = async () => {}; state.scanFile = async () => 'from-image'; });
afterEach(async () => { cleanup(); await act(async () => {}); state.cameras.length = 0; vi.restoreAllMocks(); });
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve)); });

it('keeps the camera alive across callback rerenders and uses the newest callbacks once', async () => {
  const first = vi.fn(); const latest = vi.fn(); const close = vi.fn();
  const view = render(<QRScanner isOpen onClose={close} onScan={first} />);
  await settle();
  view.rerender(<QRScanner isOpen onClose={close} onScan={latest} />);
  expect(state.cameras).toHaveLength(1);
  act(() => { state.cameras[0].success!('code'); state.cameras[0].success!('duplicate'); });
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledExactlyOnceWith('code');
  expect(close).toHaveBeenCalledOnce();
});

it('stops a camera that only becomes ready after the scanner was closed', async () => {
  let ready!: () => void;
  state.nextStart = () => new Promise<void>(resolve => { ready = resolve; });
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  view.rerender(<QRScanner isOpen={false} {...props} />);
  await settle();
  expect(state.cameras[0].stop).not.toHaveBeenCalled();
  ready();
  await settle();
  expect(state.cameras[0].stop).toHaveBeenCalledOnce();
});

it('waits for the previous camera to stop before reopening', async () => {
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  let finish!: () => void;
  state.cameras[0].stop.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  view.unmount();
  await settle();
  render(<QRScanner isOpen {...props} />);
  await settle();
  expect(state.cameras).toHaveLength(1);
  finish();
  await settle();
  expect(state.cameras).toHaveLength(2);
});

it('starts one camera during StrictMode replay and stays quiet about normal scan misses', async () => {
  const warn = vi.spyOn(console, 'warn');
  render(<StrictMode><QRScanner isOpen onClose={vi.fn()} onScan={vi.fn()} /></StrictMode>);
  await settle();
  expect(state.cameras).toHaveLength(1);
  for (let i = 0; i < 10; i++) state.cameras[0].miss!();
  expect(warn).not.toHaveBeenCalled();
});

it('isolates scanner element IDs across unmount/remount', async () => {
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  view.unmount();
  render(<QRScanner isOpen {...props} />);
  await settle();
  expect(state.cameras[0].id).not.toBe(state.cameras[1].id);
});

it('can be opened again after a camera did not stop cleanly', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  state.cameras[0].stop.mockRejectedValue(new Error('fixture stop failed'));
  view.unmount();
  render(<QRScanner isOpen {...props} />);
  await settle();
  expect(state.cameras).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('drops an image result that arrives after the scanner was closed or reopened', async () => {
  let decode!: (value: string) => void;
  state.scanFile = () => new Promise(resolve => { decode = resolve; });
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  fireEvent.change(screen.getByLabelText('qrScanImage'), { target: { files: [new File(['x'], 'label.png')] } });
  view.rerender(<QRScanner isOpen={false} {...props} />);
  view.rerender(<QRScanner isOpen {...props} />);
  expect(document.querySelector('[id$="-image"]')).toBeInTheDocument();
  decode('late');
  await settle();
  expect(document.querySelector('[id$="-image"]')).toBeNull();
  expect(props.onScan).not.toHaveBeenCalled();
  expect(props.onClose).not.toHaveBeenCalled();
});

it('offers a translated image upload when the camera is refused, and can start again later', async () => {
  state.nextStart = async () => { throw new Error('NotAllowedError'); };
  const props = { onClose: vi.fn(), onScan: vi.fn() };
  const view = render(<QRScanner isOpen {...props} />);
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent('qrCameraUnavailable');
  const input = screen.getByLabelText('qrScanImage');
  input.focus();
  expect(input).toHaveFocus();

  state.scanFile = async () => { throw new Error('No QR code'); };
  fireEvent.change(input, { target: { files: [new File(['x'], 'cat.png')] } });
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent('qrCodeNotRecognized');
  expect(props.onScan).not.toHaveBeenCalled();

  state.scanFile = async () => 'from-image';
  fireEvent.change(input, { target: { files: [new File(['x'], 'label.png')] } });
  await settle();
  expect(props.onScan).toHaveBeenCalledExactlyOnceWith('from-image');

  state.nextStart = async () => {};
  view.rerender(<QRScanner isOpen={false} {...props} />);
  view.rerender(<QRScanner isOpen {...props} />);
  await settle();
  expect(state.cameras).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
});
