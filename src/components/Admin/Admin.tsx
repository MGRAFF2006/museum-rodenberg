import React, { useState, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useLanguage } from '../../hooks/useLanguage';
import { AdminLogin } from './AdminLogin';
import { LabelSheet } from './LabelSheet';
import { LoginDialog } from './LoginDialog';
import { AdminDashboard } from './AdminDashboard';
import { ExhibitionEditor } from './ExhibitionEditor';
import { ArtifactEditor } from './ArtifactEditor';
import { cancelLogin, login as serverLogin, logout as serverLogout, isAuthenticated as checkAuth, setLoginPrompt } from '../../utils/auth';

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

  const mayLeave = () => !hasUnsavedChanges || window.confirm(t('discardChanges'));
  useBlocker(({ currentLocation, nextLocation }) =>
    currentLocation.pathname !== nextLocation.pathname && !mayLeave());
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedChanges]);

  const closeEditor = (saved?: boolean) => {
    if (!saved && !mayLeave()) return;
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
    if (!mayLeave()) return;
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
    const Editor = editingType === 'exhibition' ? ExhibitionEditor : ArtifactEditor;
    return (
      <>
        <Editor id={editingId} onBack={closeEditor} onUnsavedChange={setHasUnsavedChanges} />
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

  const openEditor = (type: 'exhibition' | 'artifact', id: string) => {
    if (!mayLeave()) return;
    setEditingType(type);
    setEditingId(id);
  };

  return (
    <>
      <AdminDashboard
        onLogout={handleLogout}
        onPrintLabels={() => { if (mayLeave()) setIsPrinting(true); }}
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
