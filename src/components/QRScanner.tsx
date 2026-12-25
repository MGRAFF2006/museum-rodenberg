import React, { useEffect, useRef, useId, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, QrCode } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useDialog } from '../hooks/useDialog';

interface QRScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (qrCode: string) => void;
}

// Shared by all scanners, because closing one removes it before its camera has stopped.
let cameraStopped: Promise<unknown> = Promise.resolve();

export const QRScanner: React.FC<QRScannerProps> = ({ isOpen, onClose, onScan }) => {
  const readerId = 'qr-reader-' + useId().replace(/:/g, '');
  const callbacks = useRef({ onClose, onScan });
  // Each opening is its own session; results that arrive after closing are dropped.
  const session = useRef(0);
  const [problem, setProblem] = useState<'qrCameraUnavailable' | 'qrCodeNotRecognized' | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const { t } = useLanguage();
  useEffect(() => { callbacks.current = { onClose, onScan }; });

  const finish = (qrCode: string, startedIn: number) => {
    if (session.current !== startedIn) return;
    session.current++;
    callbacks.current.onScan(qrCode);
    callbacks.current.onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const current = ++session.current;
    setProblem(null);
    setIsStarting(true);
    // StrictMode/reopening must wait until the previous camera has stopped.
    const started = cameraStopped.then(async () => {
      if (cancelled) return;
      const scanner = new Html5Qrcode(readerId);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: (width, height) => {
          const size = Math.max(50, Math.floor(Math.min(width, height) * 0.75));
          return { width: size, height: size };
        } },
        qrCode => finish(qrCode, current),
        () => { /* Frames without a QR code are expected. */ },
      );
      return scanner;
    });
    started.catch(() => {
      if (!cancelled) setProblem('qrCameraUnavailable');
    }).finally(() => {
      if (!cancelled) setIsStarting(false);
    });
    return () => {
      cancelled = true;
      session.current++;
      // A camera that is still starting can only be stopped once it runs.
      cameraStopped = started.catch(() => undefined)
        .then(scanner => scanner?.stop())
        .catch(error => console.error('QR camera did not stop cleanly:', error));
    };
  }, [isOpen, readerId]);

  const scanImage = async (file: File) => {
    const current = session.current;
    setProblem(null);
    // The library looks this element up again once the picture has loaded, even if the scanner is closed by then.
    const reader = document.createElement('div');
    reader.id = `${readerId}-image`;
    reader.hidden = true;
    document.body.append(reader);
    try {
      finish(await new Html5Qrcode(reader.id).scanFile(file, false), current);
    } catch {
      if (session.current === current) setProblem('qrCodeNotRecognized');
    } finally {
      reader.remove();
    }
  };

  const dialogRef = useDialog<HTMLDivElement>(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-75 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={t('qrScanner')} className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-full overflow-y-auto transform transition-all outline-none">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <div className="h-10 w-10 bg-primary-50 rounded-lg flex items-center justify-center mr-4">
                <QrCode className="h-6 w-6 text-primary-800" />
              </div>
              <h2 className="text-xl font-bold text-neutral-900 leading-tight">{t('qrScanner')}</h2>
            </div>
            <button
              onClick={onClose}
              aria-label={t('close')}
              className="p-2 rounded-full text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-all"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="mb-6">
            <p className="text-neutral-500 text-sm leading-relaxed">
              {t('qrScannerText')}
            </p>
          </div>

          {problem && <p role="alert" className="mb-4 text-sm text-red-700">{t(problem)}</p>}
          {isStarting && <p role="status" className="mb-4 text-sm text-neutral-600">{t('cameraLoading')}</p>}
          <div id={readerId} className="w-full overflow-hidden rounded-xl" />

          <label className="btn mt-4 w-full border border-neutral-300 hover:bg-neutral-50 cursor-pointer text-center focus-within:ring-2 focus-within:ring-primary-500 focus-within:ring-offset-2">
            {t('qrScanImage')}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void scanImage(file);
              }}
            />
          </label>

          <div className="mt-4 flex justify-end">
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-neutral-100 text-neutral-600 font-medium rounded-xl hover:bg-neutral-200 transition-all text-sm"
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
