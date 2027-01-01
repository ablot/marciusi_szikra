export type MapId =
  | 'pilvax'
  | 'belvaros'
  | 'egyetem'
  | 'nyomda'
  | 'muzeum'
  | 'hajohid'
  | 'buda_var'
  | 'szinhaz';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface PartyStatBonuses {
  maxHp: number;
  maxEp: number;
  atk: number;
  ats: number;
  spd: number;
  startCp: number;
}

export interface DialogueLine {
  sentenceId: string;
  speaker: string;
  portraitId: string;
  emotion?: 'neutral' | 'determined' | 'happy' | 'alarmed' | 'hurt' | 'angry' | 'sad' | 'confident';
}

export interface DialogueOutcome {
  lines: DialogueLine[];
  setFlag?: string;
  setFlags?: string[];
  triggerBattle?: string;
  grantItem?: { id: string; qty: number };
  grantPartyBonus?: Partial<PartyStatBonuses>;
  discoverSecretId?: string;
  toastHu?: string;
  warpTo?: { mapId: MapId; x: number; y: number };
}

export interface NpcDef {
  id: string;
  nameHu: string;
  portraitId: string;
  spriteKey?: string;
  color: string;
  x: number;
  y: number;
  markerColor?: 'gold' | 'cyan';
  visible?: (flags: Record<string, boolean>) => boolean;
  dialogue: (flags: Record<string, boolean>) => DialogueOutcome;
  hasMarker?: (flags: Record<string, boolean>) => boolean;
}

export interface InteractableDef {
  id: string;
  kind: 'chest' | 'sparkle' | 'board' | 'poster' | 'key';
  labelHu: string;
  x: number;
  y: number;
  visible?: (flags: Record<string, boolean>) => boolean;
  alreadyFound?: (flags: Record<string, boolean>) => boolean;
  onInspect: (flags: Record<string, boolean>) => DialogueOutcome;
}

export interface WarpDef {
  x: number;
  y: number;
  targetMap: MapId;
  targetX: number;
  targetY: number;
  labelHu: string;
  requiresFlag?: string;
  requiresFlagToastHu?: string;
}

export interface MapDef {
  id: MapId;
  nameHu: string;
  chapterLabel: string;
  cefrBadge: 'A1' | 'A2' | 'B1' | 'B2' | 'B2+';
  theme: 'pilvax_cafe' | 'pest_march' | 'victory_fanfare';
  isRainy: boolean;
  isInterior: boolean;
  width: number;
  height: number;
  /** Floor/wall grid: '#' wall/building, '.' walkable, 'w' water, 'b' bridge, 't' table/stall/tree, 'p' river pier, 's' stone steps */
  layout: string[];
  spawn: { x: number; y: number };
  npcs: NpcDef[];
  interactables: InteractableDef[];
  warps: WarpDef[];
}
