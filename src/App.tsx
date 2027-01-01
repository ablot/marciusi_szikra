import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageProvider } from '@/language/LanguageContext';
import { useGameStore } from '@/state/gameStore';
import { CombatView } from './ui/CombatView';
import { ExplorationView } from './ui/ExplorationView';
import { MegGrammarSheet } from './ui/MegGrammarSheet';
import { NaploModal } from './ui/NaploModal';
import { SaveLoadModal } from './ui/SaveLoadModal';
import { SzotarModal } from './ui/SzotarModal';
import { TaskaModal } from './ui/TaskaModal';
import { TerkepModal } from './ui/TerkepModal';
import { TitleScreen } from './ui/TitleScreen';
import { TopHudBar } from './ui/TopHudBar';
import { WordPopover } from './ui/WordPopover';

const LanguageOverlayRoot: React.FC = () => {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      <WordPopover />
      <MegGrammarSheet />
      <SzotarModal />
    </>,
    document.body
  );
};

const GameShell: React.FC = () => {
  const snap = useGameStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [naploOpen, setNaploOpen] = useState(false);
  const [taskaOpen, setTaskaOpen] = useState(false);
  const [terkepOpen, setTerkepOpen] = useState(false);

  return (
    <div className="app-shell">
      {snap.mode !== 'title' && (
        <TopHudBar
          onOpenSaveMenu={() => setMenuOpen(true)}
          onOpenNaplo={() => setNaploOpen(true)}
          onOpenTaska={() => setTaskaOpen(true)}
          onOpenTerkep={() => setTerkepOpen(true)}
        />
      )}

      {snap.mode === 'title' && <TitleScreen />}
      {snap.mode === 'explore' && (
        <ExplorationView
          onOpenNaplo={() => setNaploOpen(true)}
          onOpenTaska={() => setTaskaOpen(true)}
          onOpenTerkep={() => setTerkepOpen(true)}
          anyModalOpen={menuOpen || naploOpen || taskaOpen || terkepOpen}
        />
      )}
      {snap.mode === 'combat' && <CombatView />}

      {snap.toast && (
        <div
          style={{
            position: 'fixed',
            top: 'calc(var(--sat, 0px) + 54px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 800,
            padding: '6px 14px',
            borderRadius: 99,
            background: 'rgba(42, 24, 16, 0.94)',
            border: '1.5px solid #F0CA72',
            color: '#F8F3E6',
            fontSize: '0.82rem',
            fontWeight: 700,
            boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
            pointerEvents: 'none',
          }}
        >
          {snap.toast}
        </div>
      )}

      <TerkepModal open={terkepOpen} onClose={() => setTerkepOpen(false)} />
      <TaskaModal open={taskaOpen} onClose={() => setTaskaOpen(false)} />
      <NaploModal open={naploOpen} onClose={() => setNaploOpen(false)} />
      <SaveLoadModal open={menuOpen} onClose={() => setMenuOpen(false)} />
      <LanguageOverlayRoot />
    </div>
  );
};

export const App: React.FC = () => (
  <LanguageProvider>
    <GameShell />
  </LanguageProvider>
);

export default App;
