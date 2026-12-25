import React, { useState, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useLanguage } from '../../hooks/useLanguage';
import { useSession } from '../../hooks/useSession';
import { AdminLogin } from './AdminLogin';
import { LabelSheet } from './LabelSheet';
import { LoginDialog } from './LoginDialog';
import { AdminDashboard } from './AdminDashboard';
import { ItemEditor } from './ItemEditor';
import { askToConfirm } from '../../utils/feedback';
import { cancelLogin, expiryOf, login as serverLogin, logout as serverLogout, isAuthenticated as checkAuth, renewSession, setLoginPrompt } from '../../utils/auth';

export const Admin: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [editingType, setEditingType] = useState<'exhibition' | 'artifact' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [answerLoginPrompt, setAnswerLoginPrompt] = useState<((loggedIn: boolean) => void) | null>(null);
  const { t } = useLanguage();

  // An expired session asks for a login on top of the editor, then continues.
  useEffect(() => {
    let giveUp = () => {};
    setLoginPrompt(() => new Promise(resolve => {
      giveUp = () => resolve(false);
      setAnswerLoginPrompt(() => (loggedIn: boolean) => {
        setAnswerLoginPrompt(null);
        resolve(loggedIn);
      });
    }));
    return () => {
      setLoginPrompt(undefined);
      cancelLogin(); // Its answer must not open a session after leaving.
      giveUp(); // Requests must not wait for a dialog that is gone.
    };
  }, []);

  // Without a valid session the lists would silently lack the drafts.
  const session = useSession();
  useEffect(() => {
    if (!isAuthenticated || !session) return;
    const check = () => { if (Date.now() >= expiryOf(session)) void renewSession(session); };
    check();
    const timer = setTimeout(check, expiryOf(session) - Date.now() + 1000);
    window.addEventListener('focus', check); // The timer stands still while the computer sleeps.
    return () => { clearTimeout(timer); window.removeEventListener('focus', check); };
  }, [isAuthenticated, session]);

  const question = t('discardChanges');
  const answer = t('discard');
  const mayLeave = async () => !hasUnsavedChanges || await askToConfirm(question, answer);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    hasUnsavedChanges && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    // Trying again to leave asks again; the answer to the earlier question no longer counts.
    let isCurrent = true;
    void askToConfirm(question, answer).then(leave => {
      if (!isCurrent) return;
      if (leave) blocker.proceed();
      else blocker.reset();
    });
    return () => { isCurrent = false; };
  }, [blocker, question, answer]);
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedChanges]);

  const closeEditor = async (saved?: boolean) => {
    if (!saved && !await mayLeave()) return;
    setEditingType(null);
    setEditingId(null);
  };

  // Check for existing session on mount
  useEffect(() => {
    if (checkAuth()) {
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = async (password: string): Promise<boolean> => {
    const success = await serverLogin(password);
    if (success) {
      setIsAuthenticated(true);
      return true;
    }
    return false;
  };

  const handleLogout = async () => {
    if (!await mayLeave()) return;
    await serverLogout();
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  const loginDialog = answerLoginPrompt && (
    <LoginDialog
      onLogin={async password => {
        const success = await serverLogin(password);
        if (success) answerLoginPrompt(true);
        return success;
      }}
      onCancel={() => { cancelLogin(); answerLoginPrompt(false); }}
    />
  );

  if (editingType && editingId) {
    return (
      <>
        <ItemEditor type={editingType} id={editingId} onBack={closeEditor} onUnsavedChange={setHasUnsavedChanges} />
        {loginDialog}
      </>
    );
  }

  if (isPrinting) {
    return (
      <>
        <LabelSheet onBack={() => setIsPrinting(false)} />
        {loginDialog}
      </>
    );
  }

  const openEditor = async (type: 'exhibition' | 'artifact', id: string) => {
    if (!await mayLeave()) return;
    setEditingType(type);
    setEditingId(id);
  };

  return (
    <>
      <AdminDashboard
        onLogout={handleLogout}
        onPrintLabels={async () => { if (await mayLeave()) setIsPrinting(true); }}
        onEditExhibition={id => openEditor('exhibition', id)}
        onEditArtifact={id => openEditor('artifact', id)}
        onAddExhibition={() => openEditor('exhibition', 'new')}
        onAddArtifact={() => openEditor('artifact', 'new')}
        onBusyChange={setHasUnsavedChanges}
      />
      {loginDialog}
    </>
  );
};
