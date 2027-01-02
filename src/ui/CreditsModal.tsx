import React from 'react';
import { useEscapeToClose } from './useEscapeToClose';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ open, onClose }) => {
  useEscapeToClose(open, onClose);
  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Licenc és készítők">
      <div className="sheet-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <span className="sheet-title">Licenc / Készítők</span>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Bezárás">✕</button>
        </div>

        <div className="sheet-body" style={{ fontSize: '0.84rem', lineHeight: 1.5, color: '#231710' }}>
          <section>
            <h3 style={{ margin: '0 0 4px', fontSize: '0.92rem', color: '#8B1E2E' }}>Tereptextúrák (CC0 1.0)</h3>
            <p style={{ margin: 0 }}>
              A macskakő, mészkőlap, fa padló, tégla, vakolat, bársony és sár felületek a{' '}
              <strong>Poly Haven</strong> és az <strong>ambientCG</strong> nyílt, közkincsű (CC0 1.0) gyűjteményeiből származnak.
            </p>
          </section>

          <section>
            <h3 style={{ margin: '8px 0 4px', fontSize: '0.92rem', color: '#8B1E2E' }}>
              Karakter- és környezeti elemek (CC-BY-SA 3.0 / 4.0)
            </h3>
            <p style={{ margin: 0 }}>
              A térképen és csatában látható karakterlapok a{' '}
              <strong>Universal LPC Spritesheet Character Generator</strong> (Liberated Pixel Cup — bluecarrot16, Sharm,
              Tuomo Untinen, William.Thompsonj és közreműködőik) anyagaira épülnek, 1848-as színpalettára hangolva és
              kokárdával kiegészítve. A módosított lapok a <strong>CC-BY-SA 3.0 / 4.0</strong> licenc alá tartoznak.
            </p>
            <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: '#5C4838' }}>
              Részletes lista: <code>./CREDITS.md</code> és <code>./assets/licenses/LPC_CREDITS.csv</code>
            </p>
          </section>

          <section>
            <h3 style={{ margin: '8px 0 4px', fontSize: '0.92rem', color: '#8B1E2E' }}>1848-as portrék és hátterek</h3>
            <p style={{ margin: 0 }}>
              A főszereplők és történelmi alakok arcképei korabeli közkincsű ábrázolások (Barabás Miklós, Orlai Petrics
              Soma, Szerelmey Miklós, Johann Baptist Clarot litográfiái és az 1845-ös Petőfi-dagerrotípia) nyomán készültek.
              Laborfalvi Róza arcképe Barabás Miklós 1848-as közkincsű litográfiájából (Wikimedia Commons, Közkincs) készült.
              A várostérkép alapja Gustav Emich 1850-es <em>Plan von Ofen und Pest</em> térképe (Wikimedia Commons, Közkincs).
            </p>
          </section>

          <section>
            <h3 style={{ margin: '8px 0 4px', fontSize: '0.92rem', color: '#8B1E2E' }}>Zene (Közkincs + GeneralUser GS)</h3>
            <p style={{ margin: 0 }}>
              1848-as magyar dallamok (<em>Kossuth Lajos azt üzente</em>, <em>Rákóczi-induló</em>,{' '}
              <em>A csitári hegyek alatt</em>, verbunkos) saját hangszerelései, a{' '}
              <strong>GeneralUser GS</strong> SoundFonttal (<strong>S. Christian Collins</strong>) renderelve.
            </p>
          </section>

          <section>
            <h3 style={{ margin: '8px 0 4px', fontSize: '0.92rem', color: '#8B1E2E' }}>Betűtípusok (SIL OFL 1.1)</h3>
            <p style={{ margin: 0 }}>EB Garamond, Noto Sans és JetBrains Mono (magyar ékezetekkel).</p>
          </section>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="hu-meg-btn" onClick={onClose}>
              Rendben
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
