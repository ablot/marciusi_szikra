import React, { useState } from 'react';
import { assetManager, useAssetManifestReady } from './assetManager';

export type PortraitEmotion =
  | 'neutral'
  | 'determined'
  | 'happy'
  | 'alarmed'
  | 'hurt'
  | 'angry'
  | 'sad'
  | 'confident';

export type PortraitStatus = 'none' | 'hit' | 'lowHp' | 'ko' | 'inspired';

interface PortraitTheme {
  bg1: string;
  bg2: string;
  skin: string;
  skinShade: string;
  hair: string;
  coat: string;
  coatTrim: string;
  cravat: string;
  kokarda?: boolean;
  glasses?: boolean;
  beard?: boolean;
  hat?: 'shako' | 'tophat' | 'bicorne' | 'ribbon' | 'none';
  mustache?: boolean;
}

const PORTRAITS: Record<string, PortraitTheme> = {
  petofi: {
    bg1: '#4D1B1C', bg2: '#25120D',
    skin: '#F3D2B6', skinShade: '#D7AE8D',
    hair: '#2B1D14', coat: '#262C38', coatTrim: '#C89A42', cravat: '#F8F5EE',
    kokarda: true, mustache: true, hat: 'none',
  },
  julia: {
    bg1: '#1E3C2B', bg2: '#132118',
    skin: '#F7DBCA', skinShade: '#DCBAA2',
    hair: '#3E2518', coat: '#3E5443', coatTrim: '#C89A42', cravat: '#CD2A3E',
    kokarda: true, hat: 'ribbon',
  },
  jokai: {
    bg1: '#1D3944', bg2: '#101F26',
    skin: '#F4D6BC', skinShade: '#D8B293',
    hair: '#5A3A24', coat: '#2B3540', coatTrim: '#D6C5A1', cravat: '#EAE0C8',
    kokarda: true, mustache: true, hat: 'none',
  },
  vasvari: {
    bg1: '#4F3918', bg2: '#24180B',
    skin: '#F1CCA9', skinShade: '#D2A57E',
    hair: '#4B2B17', coat: '#543524', coatTrim: '#C89A42', cravat: '#CD2A3E',
    kokarda: true, beard: true, hat: 'none',
  },
  irinyi: {
    bg1: '#2D2A3F', bg2: '#181523',
    skin: '#F2D2B8', skinShade: '#D6AF90',
    hair: '#3C2B1E', coat: '#3B342E', coatTrim: '#C89A42', cravat: '#F8F5EE',
    glasses: true, kokarda: true, hat: 'none',
  },
  irinyi_janos: {
    bg1: '#183C3A', bg2: '#0E2220',
    skin: '#F2D2B8', skinShade: '#D6AF90',
    hair: '#3C2B1E', coat: '#1E4644', coatTrim: '#C89A42', cravat: '#F8F5EE',
    glasses: true, kokarda: true, hat: 'none',
  },
  kofa: {
    bg1: '#4A2426', bg2: '#231112',
    skin: '#F0CEB2', skinShade: '#D2A688',
    hair: '#4A3322', coat: '#6E2D2F', coatTrim: '#EFE5CD', cravat: '#CD2A3E',
    hat: 'ribbon',
  },
  spicli: {
    bg1: '#252930', bg2: '#111418',
    skin: '#E4C2A6', skinShade: '#C19A7C',
    hair: '#2F2C2A', coat: '#2D3138', coatTrim: '#6B7280', cravat: '#1F2937',
    hat: 'tophat',
  },
  landerer: {
    bg1: '#3D2B1F', bg2: '#1C130D',
    skin: '#EBC6A8', skinShade: '#CCA180',
    hair: '#78716C', coat: '#4A3B31', coatTrim: '#D6C5A1', cravat: '#70422D',
    glasses: true, mustache: true, hat: 'none',
  },
  tancsics: {
    bg1: '#262C33', bg2: '#121519',
    skin: '#E4BD9E', skinShade: '#C49A7A',
    hair: '#8A847D', coat: '#373D47', coatTrim: '#9CA3AF', cravat: '#EAE0C8',
    beard: true, hat: 'none',
  },
  roza: {
    bg1: '#4B1F2E', bg2: '#230F16',
    skin: '#F8DDD0', skinShade: '#DBB7A5',
    hair: '#241612', coat: '#7A2034', coatTrim: '#F0CA72', cravat: '#F8F5EE',
    kokarda: true, hat: 'ribbon',
  },
  krenn: {
    bg1: '#33363B', bg2: '#17191C',
    skin: '#EAC8AD', skinShade: '#C9A284',
    hair: '#574838', coat: '#E5E7EB', coatTrim: '#D4A12A', cravat: '#1E293B',
    mustache: true, hat: 'shako',
  },
  lederer: {
    bg1: '#3D1519', bg2: '#19080A',
    skin: '#E2BCA0', skinShade: '#BF9679',
    hair: '#9CA3AF', coat: '#F3F4F6', coatTrim: '#CD2A3E', cravat: '#1F2937',
    mustache: true, hat: 'bicorne',
  },
  censor: {
    bg1: '#2E2B2A', bg2: '#161414',
    skin: '#E6C6AF', skinShade: '#C7A288',
    hair: '#3E3835', coat: '#27272A', coatTrim: '#A1A1AA', cravat: '#991B1B',
    glasses: true, hat: 'tophat',
  },
  waiter: {
    bg1: '#3B281B', bg2: '#1E140D',
    skin: '#EFC9AB', skinShade: '#D0A584',
    hair: '#4A3322', coat: '#272321', coatTrim: '#F8F5EE', cravat: '#231710',
    mustache: true, hat: 'none',
  },
  student: {
    bg1: '#2B3A2D', bg2: '#151E16',
    skin: '#F3D4BA', skinShade: '#D5B090',
    hair: '#6B4226', coat: '#3E4C3E', coatTrim: '#C89A42', cravat: '#EAE0C8',
    kokarda: true, hat: 'none',
  },
  apprentice: {
    bg1: '#3A3224', bg2: '#1D1810',
    skin: '#F4D5BC', skinShade: '#D4AE90',
    hair: '#855834', coat: '#5C4A3A', coatTrim: '#D6C5A1', cravat: '#EAE0C8',
    hat: 'none',
  },
  citizen: {
    bg1: '#2E2A26', bg2: '#171512',
    skin: '#ECC8AE', skinShade: '#CAA285',
    hair: '#52443A', coat: '#4A433D', coatTrim: '#A8A29E', cravat: '#70422D',
    hat: 'none',
  },
  officer: {
    bg1: '#2F3338', bg2: '#15181B',
    skin: '#EAC8AE', skinShade: '#C8A286',
    hair: '#44372E', coat: '#E5E7EB', coatTrim: '#9B1C26', cravat: '#1F2937',
    mustache: true, hat: 'shako',
  },
};

export interface CharacterPortraitProps {
  characterId: string;
  emotion?: PortraitEmotion;
  size?: number;
  status?: PortraitStatus;
  className?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  characterId,
  emotion = 'neutral',
  size = 76,
  status = 'none',
  className = '',
}) => {
  useAssetManifestReady();
  const [imgFailed, setImgFailed] = useState<string | null>(null);
  if (characterId === 'placard') {
    return (
      <div
        className={`portrait-webp-frame ${className}`.trim()}
        style={{
          width: '100%',
          height: '100%',
          background: 'radial-gradient(circle at 50% 35%, #4A3320 0%, #24160C 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-label="Hirdetőtábla"
      >
        <svg viewBox="0 0 80 80" width={size} height={size} style={{ width: '88%', height: '88%' }}>
          <rect x="16" y="10" width="48" height="60" rx="5" fill="#F4EAD2" stroke="#8C6239" strokeWidth="3" />
          <line x1="25" y1="24" x2="55" y2="24" stroke="#5A3921" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="25" y1="34" x2="55" y2="34" stroke="#7A5638" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="25" y1="42" x2="50" y2="42" stroke="#7A5638" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="25" y1="50" x2="46" y2="50" stroke="#7A5638" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="52" cy="56" r="7" fill="#A92622" stroke="#5C1311" strokeWidth="1.5" />
          <circle cx="52" cy="56" r="3" fill="#F0CA72" opacity="0.65" />
        </svg>
      </div>
    );
  }
  const t = PORTRAITS[characterId] ?? PORTRAITS.petofi;
  const gradId = `pbg-${characterId}`;
  const webpUrl = assetManager.getPortraitEntry(characterId, emotion);
  const statusCls = status !== 'none' ? `portrait--${status}` : '';

  if (webpUrl && imgFailed !== webpUrl) {
    return (
      <div
        className={`portrait-webp-frame ${statusCls} ${className}`.trim()}
        style={{
          width: '100%',
          height: '100%',
          background: `radial-gradient(circle at 50% 35%, ${t.bg1} 0%, ${t.bg2} 100%)`,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
        aria-label={characterId}
      >
        <img
          src={webpUrl}
          alt={characterId}
          draggable={false}
          onError={() => setImgFailed(webpUrl)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: '50% 15%',
            display: 'block',
            pointerEvents: 'none',
          }}
        />
      </div>
    );
  }

  // Brow & mouth angles by emotion
  const svgEmotion =
    emotion === 'hurt' || emotion === 'sad' ? 'alarmed' :
    emotion === 'angry' ? 'determined' :
    emotion === 'confident' ? 'happy' :
    emotion;
  const browLeft =
    svgEmotion === 'determined' ? 'M54 66 L72 72' :
    svgEmotion === 'alarmed' ? 'M54 63 L72 60' :
    svgEmotion === 'happy' ? 'M54 66 Q63 61 72 65' :
    'M54 67 L72 66';
  const browRight =
    svgEmotion === 'determined' ? 'M106 66 L88 72' :
    svgEmotion === 'alarmed' ? 'M106 63 L88 60' :
    svgEmotion === 'happy' ? 'M106 66 Q97 61 88 65' :
    'M106 67 L88 66';

  const eyeRadius = svgEmotion === 'alarmed' ? 5.2 : svgEmotion === 'determined' ? 3.8 : 4.2;
  const mouthPath =
    svgEmotion === 'happy' ? 'M68 103 Q80 113 92 103' :
    svgEmotion === 'determined' ? 'M69 105 L91 104' :
    svgEmotion === 'alarmed' ? 'M73 102 Q80 114 87 102 Q80 99 73 102 Z' :
    'M70 105 Q80 108 90 105';

  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      className={`${statusCls} ${className}`.trim()}
      style={{ display: 'block', width: '100%', height: '100%' }}
      aria-label={characterId}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={t.bg1} />
          <stop offset="100%" stopColor={t.bg2} />
        </radialGradient>
      </defs>

      <rect width="160" height="160" fill={`url(#${gradId})`} />

      {/* Subtle sepia corner glow */}
      <circle cx="80" cy="70" r="62" fill="rgba(240, 202, 114, 0.08)" />

      {/* Shoulders & 1848 Coat */}
      <path d="M18 160 Q32 122 80 118 Q128 122 142 160 Z" fill={t.coat} stroke="#1B110C" strokeWidth="3" />
      {/* Lapels */}
      <path d="M56 122 L80 156 L104 122" fill={t.cravat} stroke="#1B110C" strokeWidth="2" />
      <path d="M54 123 L70 160 L48 160 Z" fill={t.coatTrim} opacity="0.35" />
      <path d="M106 123 L90 160 L112 160 Z" fill={t.coatTrim} opacity="0.35" />
      {/* Brass button row */}
      <circle cx="80" cy="144" r="3" fill={t.coatTrim} />

      {/* Hungarian Tricolor Kokárda */}
      {t.kokarda && (
        <g transform="translate(52, 136)">
          <path d="M-4 6 L-10 22 L-4 19 L0 22 L-1 6 Z" fill="#CD2A3E" />
          <path d="M4 6 L10 22 L4 19 L0 22 L1 6 Z" fill="#436F4D" />
          <circle r="10" fill="#CD2A3E" stroke="#1B110C" strokeWidth="1.2" />
          <circle r="6.5" fill="#F8F5EE" />
          <circle r="3.2" fill="#436F4D" />
        </g>
      )}

      {/* Neck */}
      <rect x="68" y="106" width="24" height="22" rx="8" fill={t.skinShade} />

      {/* Back Hair */}
      <path d="M42 74 Q42 28 80 28 Q118 28 118 74 Q120 108 106 112 L54 112 Q40 108 42 74 Z" fill={t.hair} stroke="#1B110C" strokeWidth="2.5" />

      {/* Face */}
      <path d="M49 72 Q49 116 80 120 Q111 116 111 72 Q111 40 80 40 Q49 40 49 72 Z" fill={t.skin} stroke="#1B110C" strokeWidth="2.5" />
      {/* Soft cheek shade */}
      <ellipse cx="60" cy="92" rx="7" ry="4" fill={emotion === 'happy' ? 'rgba(205,42,62,0.22)' : 'rgba(215,150,120,0.25)'} />
      <ellipse cx="100" cy="92" rx="7" ry="4" fill={emotion === 'happy' ? 'rgba(205,42,62,0.22)' : 'rgba(215,150,120,0.25)'} />

      {/* Front Hair */}
      <path d="M45 72 Q46 36 80 34 Q112 36 115 68 Q103 48 80 50 Q62 52 45 72 Z" fill={t.hair} stroke="#1B110C" strokeWidth="2" />

      {/* Hats */}
      {t.hat === 'shako' && (
        <g>
          <path d="M44 48 L50 10 L110 10 L116 48 Z" fill="#1F2937" stroke="#D4A12A" strokeWidth="2.5" />
          <circle cx="80" cy="28" r="7" fill="#D4A12A" />
        </g>
      )}
      {t.hat === 'bicorne' && (
        <g>
          <path d="M22 46 Q80 4 138 46 Q80 38 22 46 Z" fill="#1F2937" stroke="#D4A12A" strokeWidth="2.5" />
          <ellipse cx="80" cy="22" rx="12" ry="6" fill="#CD2A3E" />
        </g>
      )}
      {t.hat === 'tophat' && (
        <g>
          <rect x="48" y="8" width="64" height="36" rx="4" fill="#18181B" stroke="#71717A" strokeWidth="2" />
          <rect x="34" y="40" width="92" height="8" rx="4" fill="#18181B" />
        </g>
      )}
      {t.hat === 'ribbon' && (
        <g>
          <path d="M48 48 Q80 34 112 48" fill="none" stroke="#CD2A3E" strokeWidth="6" strokeLinecap="round" />
          <circle cx="108" cy="48" r="5" fill="#F0CA72" />
        </g>
      )}

      {/* Brows */}
      <path d={browLeft} fill="none" stroke="#1B110C" strokeWidth="3" strokeLinecap="round" />
      <path d={browRight} fill="none" stroke="#1B110C" strokeWidth="3" strokeLinecap="round" />

      {/* Eyes */}
      <circle cx="64" cy="79" r={eyeRadius} fill="#231710" />
      <circle cx="96" cy="79" r={eyeRadius} fill="#231710" />
      <circle cx="65.5" cy="77.5" r="1.5" fill="#F8F5EE" />
      <circle cx="97.5" cy="77.5" r="1.5" fill="#F8F5EE" />

      {/* Glasses */}
      {t.glasses && (
        <g fill="none" stroke="#C89A42" strokeWidth="2">
          <circle cx="64" cy="79" r="9.5" />
          <circle cx="96" cy="79" r="9.5" />
          <line x1="73.5" y1="79" x2="86.5" y2="79" />
        </g>
      )}

      {/* Nose */}
      <path d="M80 82 L77 92 L82 93" fill="none" stroke={t.skinShade} strokeWidth="2.5" strokeLinecap="round" />

      {/* Beard / Mustache */}
      {t.beard && (
        <path d="M56 100 Q80 128 104 100 Q98 118 80 121 Q62 118 56 100 Z" fill={t.hair} opacity="0.92" />
      )}
      {t.mustache && (
        <path d="M64 99 Q74 93 80 99 Q86 93 96 99 Q88 102 80 100 Q72 102 64 99 Z" fill={t.hair} />
      )}

      {/* Mouth */}
      <path
        d={mouthPath}
        fill={emotion === 'alarmed' ? '#7F1D1D' : 'none'}
        stroke="#231710"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Determined/Alarmed emotion lines */}
      {emotion === 'alarmed' && (
        <path d="M114 58 Q120 68 114 70 Q108 68 114 58 Z" fill="#60A5FA" />
      )}
      {emotion === 'determined' && (
        <path d="M18 28 L34 38 M142 28 L126 38" stroke="#F0CA72" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      )}
    </svg>
  );
};
