import { useDialog } from '../../hooks/useDialog';
import { useLanguage } from '../../hooks/useLanguage';
import { AdminLogin } from './AdminLogin';

/** Renews an expired session on top of the current page, so that no draft is lost. */
export function LoginDialog({ onLogin, onCancel }: { onLogin: (password: string) => Promise<boolean>; onCancel: () => void }) {
  const { t } = useLanguage();
  const ref = useDialog<HTMLDivElement>(true, onCancel);
  return (
    <div className="print:hidden fixed inset-0 z-[300] overflow-y-auto bg-black/60">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="login-dialog-title" tabIndex={-1} className="outline-none">
        <AdminLogin titleId="login-dialog-title" title={t('sessionExpired')} text={t('sessionExpiredText')} onLogin={onLogin} onCancel={onCancel} />
      </div>
    </div>
  );
}
