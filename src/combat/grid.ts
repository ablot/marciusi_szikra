import type { AoEShape, BattleGrid, CombatUnit, GridTile, TileCoord, TileType } from './types';

export const GRID_COLS = 8;
export const GRID_ROWS = 6;

const CHAR_TO_TILE: Record<string, TileType> = {
  '.': 'cobblestone',
  m: 'mud',
  c: 'cover',
  b: 'barricade',
  h: 'hazard',
};

export function buildGridFromRows(rows: string[]): BattleGrid {
  const tiles: GridTile[][] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    const rowStr = rows[r] ?? '........';
    const row: GridTile[] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = rowStr[c] ?? '.';
      const type = CHAR_TO_TILE[ch] ?? 'cobblestone';
      row.push({ coord: { col: c, row: r }, type, baseType: type });
    }
    tiles.push(row);
  }
  return { cols: 8, rows: 6, tiles };
}

export function inBounds(c: TileCoord): boolean {
  return c.col >= 0 && c.col < GRID_COLS && c.row >= 0 && c.row < GRID_ROWS;
}

export function sameCoord(a: TileCoord, b: TileCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

export function coordKey(c: TileCoord): string {
  return `${c.col},${c.row}`;
}

export function manhattan(a: TileCoord, b: TileCoord): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

export function chebyshev(a: TileCoord, b: TileCoord): number {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
}

export function tileMoveCost(tile: GridTile): number {
  if (tile.type === 'barricade') return Infinity;
  if (tile.type === 'mud') return 2;
  return 1;
}

export function getUnitAt(units: Record<string, CombatUnit>, coord: TileCoord): CombatUnit | undefined {
  return Object.values(units).find((u) => u.alive && sameCoord(u.coord, coord));
}

const DIRS: TileCoord[] = [
  { col: 0, row: -1 },
  { col: 1, row: 0 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
];

export interface ReachableMap {
  costs: Map<string, number>;
  parents: Map<string, TileCoord | null>;
}

/** 4-directional BFS respecting tile move costs, barricades, and enemy blocking */
export function computeReachable(
  grid: BattleGrid,
  units: Record<string, CombatUnit>,
  mover: CombatUnit
): ReachableMap {
  const maxMov = mover.baseStats.mov;
  const costs = new Map<string, number>();
  const parents = new Map<string, TileCoord | null>();
  const startKey = coordKey(mover.coord);
  costs.set(startKey, 0);
  parents.set(startKey, null);

  const queue: Array<{ coord: TileCoord; cost: number }> = [{ coord: mover.coord, cost: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift()!;
    const curKey = coordKey(cur.coord);
    if (cur.cost > (costs.get(curKey) ?? Infinity)) continue;

    for (const d of DIRS) {
      const next: TileCoord = { col: cur.coord.col + d.col, row: cur.coord.row + d.row };
      if (!inBounds(next)) continue;
      const tile = grid.tiles[next.row][next.col];
      const step = tileMoveCost(tile);
      if (!Number.isFinite(step)) continue;

      const occupant = getUnitAt(units, next);
      if (occupant && occupant.faction !== mover.faction) continue;

      const newCost = cur.cost + step;
      if (newCost > maxMov) continue;

      const nk = coordKey(next);
      if (newCost < (costs.get(nk) ?? Infinity)) {
        costs.set(nk, newCost);
        parents.set(nk, cur.coord);
        queue.push({ coord: next, cost: newCost });
      }
    }
  }

  return { costs, parents };
}

export function getSelectableMoveTiles(
  grid: BattleGrid,
  units: Record<string, CombatUnit>,
  mover: CombatUnit
): TileCoord[] {
  const { costs } = computeReachable(grid, units, mover);
  const out: TileCoord[] = [];
  for (const key of costs.keys()) {
    const [col, row] = key.split(',').map(Number);
    const coord = { col, row };
    const occ = getUnitAt(units, coord);
    if (!occ || occ.id === mover.id) {
      out.push(coord);
    }
  }
  return out;
}

export function reconstructMovePath(map: ReachableMap, dest: TileCoord): TileCoord[] {
  const key = coordKey(dest);
  if (!map.costs.has(key)) return [];
  const path: TileCoord[] = [];
  let cur: TileCoord | null | undefined = dest;
  while (cur) {
    path.unshift(cur);
    cur = map.parents.get(coordKey(cur));
  }
  return path;
}

export function cardinalDirection(from: TileCoord, to: TileCoord): { col: number; row: number } {
  const dx = to.col - from.col;
  const dy = to.row - from.row;
  if (dx === 0 && dy === 0) return { col: 1, row: 0 };
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { col: dx >= 0 ? 1 : -1, row: 0 };
  }
  return { col: 0, row: dy >= 0 ? 1 : -1 };
}

export function getAffectedTiles(
  grid: BattleGrid,
  units: Record<string, CombatUnit>,
  casterCoord: TileCoord,
  targetCoord: TileCoord,
  shape: AoEShape,
  casterFaction: 'ally' | 'enemy',
  aoeLength = 3
): TileCoord[] {
  const result: TileCoord[] = [];
  const pushValid = (c: TileCoord) => {
    if (inBounds(c) && !result.some((r) => sameCoord(r, c))) result.push(c);
  };

  if (shape === 'single') {
    pushValid(targetCoord);
  } else if (shape === 'self') {
    pushValid(casterCoord);
  } else if (shape === 'circle_s') {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (manhattan({ col: c, row: r }, targetCoord) <= 1) pushValid({ col: c, row: r });
      }
    }
  } else if (shape === 'circle_m') {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (chebyshev({ col: c, row: r }, targetCoord) <= 1) pushValid({ col: c, row: r });
      }
    }
  } else if (shape === 'line') {
    const dir = cardinalDirection(casterCoord, targetCoord);
    for (let step = 1; step <= aoeLength; step++) {
      const next = { col: casterCoord.col + dir.col * step, row: casterCoord.row + dir.row * step };
      if (!inBounds(next)) break;
      if (grid.tiles[next.row][next.col].type === 'barricade') break; // line AoEs stop at barricade
      pushValid(next);
    }
  } else if (shape === 'cone') {
    const dir = cardinalDirection(casterCoord, targetCoord);
    const perp = { col: -dir.row, row: dir.col };
    const rows = aoeLength >= 3 ? 3 : 2;
    for (let d = 1; d <= rows; d++) {
      const spread = d === 1 ? 0 : 1;
      for (let s = -spread; s <= spread; s++) {
        pushValid({
          col: casterCoord.col + dir.col * d + perp.col * s,
          row: casterCoord.row + dir.row * d + perp.row * s,
        });
      }
    }
  } else if (shape === 'all_allies') {
    Object.values(units)
      .filter((u) => u.alive && u.faction === casterFaction)
      .forEach((u) => pushValid(u.coord));
  } else if (shape === 'all_enemies') {
    Object.values(units)
      .filter((u) => u.alive && u.faction !== casterFaction)
      .forEach((u) => pushValid(u.coord));
  }

  return result;
}

/** True if a straight orthogonal line between attacker and defender is crossed by a barricade */
export function hasBarricadeProtection(grid: BattleGrid, attacker: TileCoord, defender: TileCoord): boolean {
  const d = manhattan(attacker, defender);
  if (d <= 1) return false;
  const minC = Math.min(attacker.col, defender.col);
  const maxC = Math.max(attacker.col, defender.col);
  const minR = Math.min(attacker.row, defender.row);
  const maxR = Math.max(attacker.row, defender.row);
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if ((c === attacker.col && r === attacker.row) || (c === defender.col && r === defender.row)) continue;
      if (grid.tiles[r][c].type === 'barricade' && manhattan({ col: c, row: r }, defender) === 1) {
        return true;
      }
    }
  }
  return false;
}
