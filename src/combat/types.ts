export type Faction = 'ally' | 'enemy';

export type TileType = 'cobblestone' | 'mud' | 'cover' | 'barricade' | 'hazard';

export interface TileCoord {
  col: number; // 0..7
  row: number; // 0..5
}

export interface GridTile {
  coord: TileCoord;
  type: TileType;
  baseType: TileType;
  tempDuration?: number;
  ownerUnitId?: string;
}

export interface BattleGrid {
  cols: 8;
  rows: 6;
  tiles: GridTile[][];
}

export type SkillKind = 'attack' | 'craft' | 'scraft' | 'art' | 'item';
export type DamageStat = 'physical' | 'arts' | 'heal' | 'utility';
export type ElementTag = 'steel' | 'chemistry' | 'rhetoric' | 'medicine' | 'tactics';
export type AoEShape =
  | 'single'
  | 'self'
  | 'circle_s'
  | 'circle_m'
  | 'line'
  | 'cone'
  | 'all_allies'
  | 'all_enemies';

export type TargetFilter = 'enemy' | 'ally' | 'empty_tile' | 'any_tile' | 'self';

export type StatusType =
  | 'burn'
  | 'bleed'
  | 'blind'
  | 'stun'
  | 'confuse'
  | 'atk_up'
  | 'atk_down'
  | 'def_up'
  | 'def_down'
  | 'spd_up'
  | 'spd_down';

export interface ActiveStatus {
  type: StatusType;
  remainingTurns: number;
  tier: 1 | 2;
}

export interface CombatStats {
  maxHp: number;
  maxEp: number;
  atk: number;
  def: number;
  ats: number;
  adf: number;
  spd: number;
  dex: number;
  eva: number;
  mov: number;
  rng: number;
}

export interface UnitResists {
  delay: number;
  impedeImmune: boolean;
  elements: Partial<Record<ElementTag, number>>;
  statusImmune?: StatusType[];
}

export interface CastingState {
  skillId: string;
  targetCoord: TileCoord;
  targetUnitId?: string;
  affectedTiles: TileCoord[];
  recoveryDelay: number;
}

export interface CombatUnit {
  id: string;
  turnOrderSeed: number;
  nameHu: string;
  portraitId: string;
  roleHu: string;
  faction: Faction;
  spriteKey: string;
  color: string;
  coord: TileCoord;
  facing: 'N' | 'S' | 'E' | 'W';
  hp: number;
  ep: number;
  cp: number;
  at: number;
  alive: boolean;
  koAt?: number;
  guarding: boolean;
  baseStats: CombatStats;
  resists: UnitResists;
  statuses: ActiveStatus[];
  casting: CastingState | null;
  craftIds: string[];
  sCraftId?: string;
  artIds: string[];
  aiProfile?: 'aggressive' | 'ranged' | 'caster' | 'officer';
}

export interface StatusApplication {
  type: StatusType;
  chance: number;
  duration: number;
}

export interface SkillDef {
  id: string;
  nameId: string; // HuSentence ID in corpus
  descId: string; // HuSentence ID in corpus
  nameFallback: string;
  kind: SkillKind;
  damageStat: DamageStat;
  element: ElementTag;
  cpCost: number;
  epCost: number;
  rng: number;
  aoeShape: AoEShape;
  aoeLength?: number;
  targetFilter: TargetFilter;
  power: number;
  castDelay: number;
  recoveryDelay: number;
  accuracy?: number;
  critBonus?: number;
  guaranteedHit?: boolean;
  delayPower?: number;
  impede?: boolean;
  cpRestore?: number;
  epRestore?: number;
  cleanseNegative?: boolean;
  spawnTile?: { type: 'cover' | 'hazard'; duration: number };
  statuses?: StatusApplication[];
  itemId?: string;
  overchargeBonus?: {
    partyBuff?: StatusApplication;
    partyCpGain?: number;
    spawnHazardOnAoE?: boolean;
  };
}

export type TurnBonusType =
  | 'crit'
  | 'hp_heal'
  | 'ep_charge'
  | 'zero_cost'
  | 'atk_up'
  | 'cp_boost';

export interface TurnBonusDef {
  type: TurnBonusType;
  nameId: string;
  shortLabel: string;
  weight: number;
  colorHex: string;
}

export interface ATEntry {
  slotIndex: number;
  unitId: string;
  projectedAT: number;
  isCasting: boolean;
  bonus: TurnBonusType | null;
  deltaFromBaseline?: number;
}

export interface BattleLogEntry {
  id: number;
  turnNumber: number;
  actorId?: string;
  category: 'damage' | 'heal' | 'status' | 'bonus' | 'impede' | 'delay' | 'sbreak' | 'system';
  sentenceId?: string;
  text: string;
}

export interface TargetEstimate {
  unitId: string;
  minAmount: number;
  maxAmount: number;
  isHeal: boolean;
  hitChance: number;
  critChance: number;
  willKO: boolean;
  willImpede: boolean;
  delayAT: number;
}

export interface ActionPreview {
  actorId: string;
  stagedMoveCoord: TileCoord | null;
  movePath: TileCoord[];
  command: 'move' | 'wait' | 'attack' | 'craft' | 'scraft' | 'art' | 'item';
  skillId?: string;
  targetCoord?: TileCoord;
  affectedTiles: TileCoord[];
  perTargetEstimates: TargetEstimate[];
  projectedATBar: ATEntry[];
}

export interface CombatEffectEvent {
  id: number;
  kind: 'damage' | 'heal' | 'miss' | 'crit' | 'impede' | 'delay' | 'status' | 'sbreak' | 'slash' | 'aoe';
  coord: TileCoord;
  label?: string;
  color?: string;
  tiles?: TileCoord[];
  timestamp?: number;
}

export type BattlePhase =
  | 'PLAYER_INPUT'
  | 'ENEMY_THINKING'
  | 'ANIMATING'
  | 'VICTORY'
  | 'DEFEAT';

export interface EncounterDef {
  id: string;
  titleHu: string;
  theme: 'tactical_battle' | 'revolution_boss';
  tileset: 'egyetem' | 'nyomda' | 'hajohid' | 'buda_var';
  terrainRows: string[]; // 6 strings of 8 chars: .=cobble, m=mud, c=cover, b=barricade, h=hazard
  enemies: Array<{ unitDefId: string; coord: TileCoord }>;
  allySpawns: TileCoord[];
  introBarkId?: string;
  victoryRewards: {
    xp: number;
    items: Record<string, number>;
  };
}

export interface BattleState {
  battleId: string;
  titleHu: string;
  tileset: EncounterDef['tileset'];
  turnNumber: number;
  phase: BattlePhase;
  grid: BattleGrid;
  units: Record<string, CombatUnit>;
  activeUnitId: string | null;
  activeTurnBonus: TurnBonusType | null;
  turnBonusQueue: (TurnBonusType | null)[];
  pendingSBreakUnitId: string | null;
  preview: ActionPreview | null;
  log: BattleLogEntry[];
  recentEffects: CombatEffectEvent[];
  inventory: Record<string, number>;
  rngState: number;
  lastSCraftCutIn?: {
    unitId: string;
    portraitId: string;
    nameHu: string;
    skillNameId: string;
    skillDescId: string;
    timestamp: number;
  };
  lastActionAnim?: {
    actorId: string;
    targetIds: string[];
    kind: 'attack' | 'cast' | 'scraft' | 'heal';
    isCrit?: boolean;
    impeded?: boolean;
    timestamp: number;
  };
  usedEnemySBreak?: boolean;
}
