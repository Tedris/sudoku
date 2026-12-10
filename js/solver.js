'use strict';
/**
 * solver.js — pure sudoku logic. No DOM.
 * Grid representation: array of 81 numbers, row-major (idx = row*9 + col), 0 = empty.
 */
const Solver = (() => {
  const rowOf = (i) => (i / 9) | 0;
  const colOf = (i) => i % 9;
  const boxOf = (i) => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);

  const ROWS = [], COLS = [], BOXES = [];
  for (let r = 0; r < 9; r++) ROWS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) COLS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b++) {
    const br = ((b / 3) | 0) * 3, bc = (b % 3) * 3;
    const cells = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push((br + r) * 9 + bc + c);
    BOXES.push(cells);
  }
  const UNITS = [...ROWS, ...COLS, ...BOXES]; // rows 0-8, cols 9-17, boxes 18-26

  // PEERS[i] = 20 cells sharing row/col/box with i (excluding i)
  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const set = new Set();
    for (const p of ROWS[rowOf(i)]) set.add(p);
    for (const p of COLS[colOf(i)]) set.add(p);
    for (const p of BOXES[boxOf(i)]) set.add(p);
    set.delete(i);
    PEERS.push([...set]);
  }

  /** Digits 1-9 not excluded by filled peers of cell i. */
  function candidates(grid, i) {
    const seen = new Array(10).fill(false);
    for (const p of PEERS[i]) if (grid[p]) seen[grid[p]] = true;
    const out = [];
    for (let d = 1; d <= 9; d++) if (!seen[d]) out.push(d);
    return out;
  }

  /** Candidates for every empty cell. Returns array (81) of arrays. */
  function allCandidates(grid) {
    const out = new Array(81);
    for (let i = 0; i < 81; i++) out[i] = grid[i] ? [] : candidates(grid, i);
    return out;
  }

  /** True if placing d at i breaks no constraint (assumes grid otherwise consistent). */
  function canPlace(grid, i, d) {
    for (const p of PEERS[i]) if (grid[p] === d) return false;
    return true;
  }

  /** Indices of cells that conflict with a peer (same digit twice in a unit). */
  function findConflicts(grid) {
    const bad = new Set();
    for (const unit of UNITS) {
      const byDigit = new Map();
      for (const i of unit) {
        const d = grid[i];
        if (!d) continue;
        if (byDigit.has(d)) {
          byDigit.get(d).forEach((j) => { bad.add(i); bad.add(j); });
          byDigit.set(d, [...byDigit.get(d), i]);
        } else byDigit.set(d, [i]);
      }
    }
    return bad;
  }

  function isComplete(grid) {
    for (let i = 0; i < 81; i++) if (!grid[i]) return false;
    return findConflicts(grid).size === 0;
  }

  /** Backtracking solver with MRV heuristic. Mutates `grid`; returns true if solved. */
  function solve(grid) {
    let best = -1, bestCands = null;
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const c = candidates(grid, i);
      if (c.length === 0) return false; // dead end
      if (!bestCands || c.length < bestCands.length) { best = i; bestCands = c; }
      if (c.length === 1) break;
    }
    if (best === -1) return true; // no empties left
    for (const d of bestCands) {
      grid[best] = d;
      if (solve(grid)) return true;
      grid[best] = 0;
    }
    return false;
  }

  /** Count solutions, stopping at `limit` (default 2 — enough for uniqueness checks). */
  function countSolutions(grid, limit = 2) {
    let count = 0;
    const g = grid.slice();
    (function rec() {
      if (count >= limit) return;
      let best = -1, bestCands = null;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const c = candidates(g, i);
        if (c.length === 0) return;
        if (!bestCands || c.length < bestCands.length) { best = i; bestCands = c; }
        if (c.length === 1) break;
      }
      if (best === -1) { count++; return; }
      for (const d of bestCands) {
        g[best] = d;
        rec();
        g[best] = 0;
        if (count >= limit) return;
      }
    })();
    return count;
  }

  /** Cell name in R{row}C{col} notation (1-based). */
  const cellName = (i) => `R${rowOf(i) + 1}C${colOf(i) + 1}`;
  const boxName = (i) => `B${boxOf(i) + 1}`;

  return {
    rowOf, colOf, boxOf,
    ROWS, COLS, BOXES, UNITS, PEERS,
    candidates, allCandidates, canPlace, findConflicts,
    isComplete, solve, countSolutions,
    cellName, boxName,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Solver;