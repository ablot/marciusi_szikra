import React, { useEffect, useRef, useState } from 'react';
import { assetManager } from '@/art/assetManager';
import { WeatherSystem } from '@/art/particles';
import { useLanguage } from '@/language/LanguageContext';
import { gameStore } from '@/state/gameStore';
import { getLatestSave, importFullBackup } from '@/state/saveManager';
import { CreditsModal } from './CreditsModal';

export const TitleScreen: React.FC = () => {
  const { openSzotar, dueFlashcardCount, learner, updateSettings, importProgressJson } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [, setSaveRev] = useState(0);
  const [importStatus, setImportStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const hasSave = Boolean(getLatestSave());
  const bilingual = learner.settings.uiLanguage === 'bilingual';

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importFullBackup(text);
      if (!res.ok) {
        setImportStatus({ ok: false, text: res.error });
        return;
      }
      if (res.importedLearner) {
        importProgressJson(JSON.stringify(res.importedLearner));
      }
      setSaveRev((v) => v + 1);
      const parts: string[] = [];
      if (res.importedSlots.length > 0) parts.push(`${res.importedSlots.length} mentés`);
      if (res.importedLearner) parts.push('Szótár');
      setImportStatus({
        ok: true,
        text: `${bilingual ? 'Importálva · Imported' : 'Importálva'} (${parts.join(' + ')})`,
      });
    } catch {
      setImportStatus({ ok: false, text: 'A fájl beolvasása sikertelen.' });
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const weather = new WeatherSystem(75);
    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!document.hidden) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Warm rainy Pest-Buda twilight backdrop
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#1B222E');
        grad.addColorStop(0.55, '#2A1810');
        grad.addColorStop(1, '#150C08');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Painted backdrop (dedicated 1848 key art) if available in manifest
        const bg =
          assetManager.getBattleBackdrop('title_key_art') ??
          assetManager.getBattleBackdrop('danube_hajohid') ??
          assetManager.getBattleBackdrop('pest_plaza');
        if (bg) {
          const bw = bg.width || 1;
          const bh = bg.height || 1;
          const scale = Math.max(w / bw, h / bh);
          const dw = bw * scale;
          const dh = bh * scale;
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
          ctx.restore();
          ctx.fillStyle = 'rgba(18, 11, 8, 0.34)';
          ctx.fillRect(0, 0, w, h);
        }

        // Distant glowing Pilvax & Danube gas-lamp halos
        const flicker = 0.92 + Math.sin(now * 0.006) * 0.08;
        for (const [lx, ly, r] of [
          [w * 0.2, h * 0.35, 140],
          [w * 0.82, h * 0.42, 160],
          [w * 0.5, h * 0.78, 190],
        ]) {
          const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, r * flicker);
          g.addColorStop(0, 'rgba(242, 168, 75, 0.28)');
          g.addColorStop(1, 'rgba(242, 168, 75, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, r * flicker, 0, Math.PI * 2);
          ctx.fill();
        }

        // Faint silhouette of Pest domes & pontoon arches
        if (!bg) {
          ctx.fillStyle = 'rgba(18, 11, 8, 0.65)';
          ctx.fillRect(0, h * 0.72, w, h * 0.28);
          ctx.beginPath();
          ctx.arc(w * 0.18, h * 0.72, 42, Math.PI, 0);
          ctx.arc(w * 0.78, h * 0.72, 58, Math.PI, 0);
          ctx.fill();
        }

        weather.update(dt, w, h, true);
        weather.drawRain(ctx);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="title-screen">
      <canvas ref={canvasRef} className="title-canvas" />
      <div className="title-card">
        <div className="title-year">1848. MÁRCIUS 15. · PEST-BUDA</div>
        <h1 className="title-logo">Márciusi Szikra</h1>
        <div className="title-sub">
          {bilingual ? 'A1 → B2+ Magyar Forradalmi JRPG' : '1848-as Magyar Forradalmi JRPG'}
        </div>
        <div className="tricolor-rule" />

        <div className="title-menu">
          <button type="button" className="menu-btn menu-btn--primary" onClick={() => gameStore.startNewGame()}>
            <span>{bilingual ? 'Új játék · New Game' : 'Új játék'}</span>
            <span className="menu-btn-sub">
              {bilingual ? 'Kezdés a Pilvax Kávéházban (A1 → B2+)' : 'Kezdés a Pilvax Kávéházban'}
            </span>
          </button>

          {hasSave && (
            <button type="button" className="menu-btn menu-btn--secondary" onClick={() => gameStore.continueGame()}>
              <span>{bilingual ? 'Folytatás · Continue' : 'Folytatás'}</span>
              <span className="menu-btn-sub">Mentett állás betöltése</span>
            </button>
          )}

          <button
            type="button"
            className="menu-btn menu-btn--secondary"
            onClick={() => gameStore.startQuickBattle('nyomda_krenn', { practice: true, returnTo: 'title' })}
          >
            <span>{bilingual ? 'Gyors csata · Quick Battle' : 'Gyors csata (Próba)'}</span>
            <span className="menu-btn-sub">Taktikai próbaharc Krenn kapitány ellen</span>
          </button>

          {bilingual && (
            <button type="button" className="menu-btn menu-btn--ghost" onClick={() => openSzotar('saved')}>
              <span>
                📖 Szótár · Dictionary {dueFlashcardCount > 0 ? `(${dueFlashcardCount})` : ''}
              </span>
              <span className="menu-btn-sub">Mentett szavak és tanulókártyák</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
          <button
            type="button"
            aria-label="UI nyelv váltása"
            onClick={() =>
              updateSettings(
                bilingual
                  ? { uiLanguage: 'hu', visualMode: 'immersive' }
                  : { uiLanguage: 'bilingual' }
              )
            }
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '4px 12px',
              borderRadius: 99,
              border: '1px solid rgba(200, 154, 66, 0.7)',
              background: bilingual ? 'rgba(200, 154, 66, 0.22)' : 'rgba(248, 243, 230, 0.08)',
              color: '#F0CA72',
            }}
          >
            {bilingual ? '🌐 UI: HU + EN' : '🌐 UI: Csak HU'}
          </button>
        </div>

        {bilingual && (
          <>
            <p className="title-hint">
              <strong>Tartsd nyomva</strong> bármelyik szót a fordításhoz (Mac: <strong>jobb klikk</strong> vagy{' '}
              <strong>Shift+klikk</strong>), majd koppints a <strong>„Még”</strong> gombra a nyelvtanért!
            </p>
            <p className="title-hint-en">
              Hold / right-click any word to translate · Tap Még for grammar
            </p>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            style={{
              minHeight: 36,
              padding: '6px 12px',
              fontSize: '0.72rem',
              color: 'rgba(248, 243, 230, 0.85)',
              textDecoration: 'underline',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            ⬆ {bilingual ? 'Mentés importálása · Import Save' : 'Mentés importálása (JSON)'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <button
            type="button"
            style={{
              minHeight: 36,
              padding: '6px 12px',
              fontSize: '0.72rem',
              color: 'rgba(248, 243, 230, 0.78)',
              textDecoration: 'underline',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
            onClick={() => setShowCredits(true)}
          >
            Licenc / Készítők
          </button>
        </div>
        {importStatus && (
          <div
            style={{
              marginTop: 4,
              fontSize: '0.74rem',
              fontWeight: 700,
              color: importStatus.ok ? '#8ED69E' : '#F29C98',
            }}
          >
            {importStatus.text}
          </div>
        )}
      </div>
      <CreditsModal open={showCredits} onClose={() => setShowCredits(false)} />
    </div>
  );
};
