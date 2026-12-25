import { useEffect, useId } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useDialog } from '../hooks/useDialog';
import { useLanguage } from '../hooks/useLanguage';
import { clearNotice, useFeedback } from '../utils/feedback';

/** Shows what `notify` and `askToConfirm` were called with. */
export function Feedback() {
  const { notice, question } = useFeedback();
  const { pathname } = useLocation();
  const { t } = useLanguage();
  useEffect(() => clearNotice, [pathname]);

  return (
    <>
      {notice && (
        <div role="alert" className="print:hidden fixed inset-x-4 bottom-4 z-[400] mx-auto flex max-w-xl items-start gap-4 rounded-xl border border-neutral-300 bg-white p-4 text-neutral-900 shadow-2xl">
          <p className="min-w-0 flex-1 whitespace-pre-line [overflow-wrap:anywhere]">{notice}</p>
          <button onClick={clearNotice} aria-label={t('close')} className="shrink-0 rounded-full p-1 text-neutral-600 hover:bg-neutral-100 focus-ring-sm">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
      {question && <QuestionDialog key={question.text} {...question} />}
    </>
  );
}

function QuestionDialog({ text, action, answer }: { text: string; action: string; answer: (confirmed: boolean) => void }) {
  const { t } = useLanguage();
  const textId = useId();
  const ref = useDialog<HTMLDivElement>(true, () => answer(false));
  return (
    <div className="print:hidden fixed inset-0 z-[400] flex items-center justify-center bg-black/60 p-4">
      <div ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={textId} tabIndex={-1} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl outline-none">
        <p id={textId} className="mb-6 text-neutral-900">{text}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button onClick={() => answer(false)} className="btn btn-secondary bg-neutral-100 hover:bg-neutral-200">{t('cancel')}</button>
          <button onClick={() => answer(true)} className="btn btn-primary">{action}</button>
        </div>
      </div>
    </div>
  );
}
