'use strict';
/**
 * hints.js — technique detection + human-readable explanations.
 * Depends on Solver (solver.js). Plain script; exposes window.Hints / module.exports.
 *
 * A "finding" is:
 *   { technique, digit|null, cells:[idx], elim:[{cell, digits:[..]}], explanation }
 * `cells` are the pattern/target cells; `elim` lists cells losing candidates.
 */
const Hints = (() => {
  const { rowOf, colOf, boxOf, ROWS, COLS, BOXES, PEERS, cellName, boxName } = Solver;

  // ---------- small helpers ----------
  function relLabel(i, j) {
    if (rowOf(i) === rowOf(j)) return 'row ' + (rowOf(i) + 1);
    if (colOf(i) === colOf(j)) return 'column ' + (colOf(i) + 1);
    return 'box ' + (boxOf(i) + 1);
  }
  function blockerFor(grid, i, d) {
    for (const p of PEERS[i]) if (grid[p] === d) return p;
    return -1;
  }
  function names(list) { return list.map(cellName).join(', '); }

  // ---------- explanations ----------
  function explainNakedSingle(grid, i, d) {
    const byRel = { row: [], col: [], box: [] };
    for (let e = 1; e <= 9; e++) {
      if (e === d) continue;
      const b = blockerFor(grid, i, e);
      if (b < 0) continue; // should not happen for a true naked single
      const r = rowOf(i) === rowOf(b) ? 'row' : colOf(i) === colOf(b) ? 'col' : 'box';
      byRel[r].push(e);
    }
    const parts = [];
    if (byRel.row.length) parts.push(`row ${rowOf(i) + 1} holds ${byRel.row.join(', ')}`);
    if (byRel.col.length) parts.push(`column ${colOf(i) + 1} holds ${byRel.col.join(', ')}`);
    if (byRel.box.length) parts.push(`box ${boxOf(i) + 1} holds ${byRel.box.join(', ')}`);
    return `${cellName(i)} can only be ${d}: every other digit already sits in one of its peers — ${parts.join('; ')}.`;
  }

  function explainHiddenSingle(grid, unitCells, unitLabel, d, pos) {
    const blocked = [];
    for (const x of unitCells) {
      if (x === pos || grid[x]) continue;
      const b = blockerFor(grid, x, d);
      blocked.push(`${cellName(x)} blocked by the ${d} at ${cellName(b)} (${relLabel(x, b)})`);
    }
    return `In ${unitLabel}, ${d} can only go in ${cellName(pos)}: ${blocked.join('; ')}.`;
  }

  function explainPointing(grid, boxIdx, d, posCells, lineLabel, elimCells) {
    const blocked = [];
    for (const x of BOXES[boxIdx]) {
      if (grid[x] || posCells.includes(x)) continue;
      const bl = blockerFor(grid, x, d);
      blocked.push(`${cellName(x)} blocked by the ${d} at ${cellName(bl)} (${relLabel(x, bl)})`);
    }
    return `In box ${boxIdx + 1}, ${d} can only fit in ${names(posCells)} — the box's other empty cells are blocked: ${blocked.join('; ')}. ` +
      `Both cells lie in ${lineLabel}, so the box's ${d} must be there. Remove ${d} from the rest of ${lineLabel}: ${names(elimCells)}.`;
  }

  // ---------- detectors ----------
  // Each returns an array of findings (possibly empty).

  function nakedSingles(grid, cands) {
    const out = [];
    for (let i = 0; i < 81; i++) {
      if (grid[i] || cands[i].length !== 1) continue;
      const d = cands[i][0];
      out.push({
        technique: 'naked-single', digit: d, cells: [i], elim: [],
        explanation: explainNakedSingle(grid, i, d),
      });
    }
    return out;
  }

  function hiddenSingles(grid, cands) {
    const out = [];
    const units = [
      ...ROWS.map((u, i) => ({ cells: u, label: 'row ' + (i + 1) })),
      ...COLS.map((u, i) => ({ cells: u, label: 'column ' + (i + 1) })),
      ...BOXES.map((u, i) => ({ cells: u, label: 'box ' + (i + 1) })),
    ];
    for (const u of units) {
      for (let d = 1; d <= 9; d++) {
        const pos = u.cells.filter((x) => !grid[x] && cands[x].includes(d));
        if (pos.length === 1) {
          out.push({
            technique: 'hidden-single', digit: d, cells: [pos[0]], elim: [],
            explanation: explainHiddenSingle(grid, u.cells, u.label, d, pos[0]),
          });
        }
      }
    }
    return out;
  }

  /** Candidates of d inside a unit, restricted to empty cells. */
  function dPositions(unit, grid, cands, d) {
    return unit.filter((x) => !grid[x] && cands[x].includes(d));
  }

  function pointing(grid, cands) {
    const out = [];
    for (let b = 0; b < 9; b++) {
      for (let d = 1; d <= 9; d++) {
        const pos = dPositions(BOXES[b], grid, cands, d);
        if (pos.length < 2) continue;
        const sameRow = pos.every((x) => rowOf(x) === rowOf(pos[0]));
        const sameCol = pos.every((x) => colOf(x) === colOf(pos[0]));
        if (!sameRow && !sameCol) continue;
        const line = sameRow ? ROWS[rowOf(pos[0])] : COLS[colOf(pos[0])];
        const lineLabel = sameRow ? 'row ' + (rowOf(pos[0]) + 1) : 'column ' + (colOf(pos[0]) + 1);
        const elim = line
          .filter((x) => !BOXES[b].includes(x) && !grid[x] && cands[x].includes(d))
          .map((x) => ({ cell: x, digits: [d] }));
        if (!elim.length) continue;
        out.push({
          technique: 'pointing', digit: d, cells: pos, elim,
          explanation: explainPointing(grid, b, d, pos, lineLabel, elim.map((e) => e.cell)),
        });
      }
    }
    return out;
  }

  function boxLine(grid, cands) {
    const out = [];
    const scan = (line, lineLabel, boxIdx) => {
      for (let d = 1; d <= 9; d++) {
        const pos = dPositions(line, grid, cands, d);
        if (pos.length < 2) continue;
        if (!pos.every((x) => boxOf(x) === boxOf(pos[0]))) continue;
        const box = BOXES[boxOf(pos[0])];
        const elim = box
          .filter((x) => !line.includes(x) && !grid[x] && cands[x].includes(d))
          .map((x) => ({ cell: x, digits: [d] }));
        if (!elim.length) continue;
        out.push({
          technique: 'boxline', digit: d, cells: pos, elim,
          explanation:
            `In ${lineLabel}, ${d} can only fit in ${names(pos)} — all inside box ${boxName(boxOf(pos[0]) + 1)}. ` +
            `So the box's ${d} must lie in ${lineLabel}; remove ${d} from the rest of that box: ${names(elim.map((e) => e.cell))}.`,
        });
      }
    };
    ROWS.forEach((u, r) => scan(u, 'row ' + (r + 1), -1));
    COLS.forEach((u, c) => scan(u, 'column ' + (c + 1), -1));
    return out;
  }

  function nakedPairs(grid, cands) {
    const out = [];
    const units = [
      ...ROWS.map((u, i) => ({ cells: u, label: 'row ' + (i + 1) })),
      ...COLS.map((u, i) => ({ cells: u, label: 'column ' + (i + 1) })),
      ...BOXES.map((u, i) => ({ cells: u, label: 'box ' + (i + 1) })),
    ];
    for (const u of units) {
      const empties = u.cells.filter((x) => !grid[x]);
      // pairs: two cells with identical 2-candidate sets
      const bySet = new Map();
      for (const x of empties) {
        if (cands[x].length !== 2) continue;
        const key = cands[x].join(',');
        if (!bySet.has(key)) bySet.set(key, []);
        bySet.get(key).push(x);
      }
      for (const [key, cells] of bySet) {
        if (cells.length !== 2) continue;
        const digits = key.split(',').map(Number);
        const elim = [];
        for (const x of u.cells) {
          if (grid[x] || cells.includes(x)) continue;
          const lost = digits.filter((d) => cands[x].includes(d));
          if (lost.length) elim.push({ cell: x, digits: lost });
        }
        if (!elim.length) continue;
        out.push({
          technique: 'naked-pair', digit: null, cells, elim,
          explanation:
            `${names(cells)} in ${u.label} each hold only {${digits.join(', ')}} as candidates. ` +
            `Together they must contain the ${digits.join(' and ')}, so those digits leave the other empty cells of ${u.label}: ` +
            elim.map((e) => `${cellName(e.cell)} loses ${e.digits.join('/')}`).join('; ') + '.',
        });
      }
      // triples: 3 cells whose combined candidates are exactly 3 digits
      for (let a = 0; a < empties.length; a++)
        for (let b = a + 1; b < empties.length; b++)
          for (let c = b + 1; c < empties.length; c++) {
            const trio = [empties[a], empties[b], empties[c]];
            const union = new Set();
            for (const x of trio) for (const d of cands[x]) union.add(d);
            if (union.size !== 3) continue;
            if (!trio.every((x) => cands[x].every((d) => union.has(d)))) continue;
            const digits = [...union];
            const elim = [];
            for (const x of u.cells) {
              if (grid[x] || trio.includes(x)) continue;
              const lost = digits.filter((d) => cands[x].includes(d));
              if (lost.length) elim.push({ cell: x, digits: lost });
            }
            if (!elim.length) continue;
            out.push({
              technique: 'naked-triple', digit: null, cells: trio, elim,
              explanation:
                `${names(trio)} in ${u.label} together hold only the candidates {${digits.join(', ')}} among themselves. ` +
                `One of them must be each of those digits, so they leave the other empty cells of ${u.label}: ` +
                elim.map((e) => `${cellName(e.cell)} loses ${e.digits.join('/')}`).join('; ') + '.',
            });
          }
    }
    return out;
  }

  function hiddenPairs(grid, cands) {
    const out = [];
    const units = [
      ...ROWS.map((u, i) => ({ cells: u, label: 'row ' + (i + 1) })),
      ...COLS.map((u, i) => ({ cells: u, label: 'column ' + (i + 1) })),
      ...BOXES.map((u, i) => ({ cells: u, label: 'box ' + (i + 1) })),
    ];
    for (const u of units) {
      const posOf = (d) => u.cells.filter((x) => !grid[x] && cands[x].includes(d));
      for (let d1 = 1; d1 <= 8; d1++)
        for (let d2 = d1 + 1; d2 <= 9; d2++) {
          const p1 = posOf(d1), p2 = posOf(d2);
          if (p1.length !== 2 || p2.length !== 2) continue;
          if (p1[0] !== p2[0] || p1[1] !== p2[1]) continue;
          const elim = p1.map((x) => ({
            cell: x,
            digits: cands[x].filter((d) => d !== d1 && d !== d2),
          })).filter((e) => e.digits.length);
          if (!elim.length) continue;
          out.push({
            technique: 'hidden-pair', digit: null, cells: p1, elim,
            explanation:
              `In ${u.label}, ${d1} and ${d2} can only go in ${names(p1)} — no other empty cell of ${u.label} can hold them. ` +
              `So ${names(p1)} hold exactly ${d1} and ${d2}; their other candidates leave: ` +
              elim.map((e) => `${cellName(e.cell)} loses ${e.digits.join('/')}`).join('; ') + '.',
          });
        }
      // hidden triples
      for (let d1 = 1; d1 <= 7; d1++)
        for (let d2 = d1 + 1; d2 <= 8; d2++)
          for (let d3 = d2 + 1; d3 <= 9; d3++) {
            const p1 = posOf(d1), p2 = posOf(d2), p3 = posOf(d3);
            if (p1.length !== 2 || p2.length !== 2 || p3.length !== 2) continue;
            const union = new Set([...p1, ...p2, ...p3]);
            if (union.size !== 3) continue;
            const elim = [];
            for (const x of union) {
              const lost = cands[x].filter((d) => d !== d1 && d !== d2 && d !== d3);
              if (lost.length) elim.push({ cell: x, digits: lost });
            }
            if (!elim.length) continue;
            out.push({
              technique: 'hidden-triple', digit: null, cells: [...union], elim,
              explanation:
                `In ${u.label}, ${d1}, ${d2} and ${d3} are restricted to ${names([...union])}. ` +
                `Those three cells hold exactly these digits, so their other candidates leave: ` +
                elim.map((e) => `${cellName(e.cell)} loses ${e.digits.join('/')}`).join('; ') + '.',
            });
          }
    }
    return out;
  }

  function xWing(grid, cands) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      // row-based: two rows with d in exactly the same two columns
      const rowPairs = [];
      for (let r = 0; r < 9; r++) {
        const cols = [];
        for (let c = 0; c < 9; c++) {
          const i = r * 9 + c;
          if (!grid[i] && cands[i].includes(d)) cols.push(c);
        }
        if (cols.length === 2) rowPairs.push({ r, cols });
      }
      for (let a = 0; a < rowPairs.length; a++)
        for (let b = a + 1; b < rowPairs.length; b++) {
          const A = rowPairs[a], B = rowPairs[b];
          if (A.cols[0] !== B.cols[0] || A.cols[1] !== B.cols[1]) continue;
          const cells = [A.r * 9 + A.cols[0], A.r * 9 + A.cols[1], B.r * 9 + B.cols[0], B.r * 9 + B.cols[1]];
          const elim = [];
          for (let c = 0; c < 9; c++) {
            if (!A.cols.includes(c)) continue;
            for (let r = 0; r < 9; r++) {
              const i = r * 9 + c;
              if (grid[i] || cells.includes(i) || !cands[i].includes(d)) continue;
              elim.push({ cell: i, digits: [d] });
            }
          }
          if (!elim.length) continue;
          out.push({
            technique: 'x-wing', digit: d, cells, elim,
            explanation:
              `Candidate ${d} appears exactly twice in row ${A.r + 1} (${names(cells.slice(0, 2))}) and exactly twice in row ${B.r + 1} (${names(cells.slice(2))}) — the same two columns. ` +
              `Whichever way row ${A.r + 1} resolves, one of columns ${A.cols.map((c) => c + 1).join(' and ')} gets its ${d} from that row, and likewise row ${B.r + 1}. ` +
              `So remove ${d} from the remaining cells of columns ${A.cols.map((c) => c + 1).join(' and ')}: ${names(elim.map((e) => e.cell))}.`,
          });
        }
      // column-based (transpose)
      const colPairs = [];
      for (let c = 0; c < 9; c++) {
        const rows = [];
        for (let r = 0; r < 9; r++) {
          const i = r * 9 + c;
          if (!grid[i] && cands[i].includes(d)) rows.push(r);
        }
        if (rows.length === 2) colPairs.push({ c, rows });
      }
      for (let a = 0; a < colPairs.length; a++)
        for (let b = a + 1; b < colPairs.length; b++) {
          const A = colPairs[a], B = colPairs[b];
          if (A.rows[0] !== B.rows[0] || A.rows[1] !== B.rows[1]) continue;
          const cells = [A.rows[0] * 9 + A.c, A.rows[1] * 9 + A.c, B.rows[0] * 9 + B.c, B.rows[1] * 9 + B.c];
          const elim = [];
          for (const r of A.rows)
            for (let c = 0; c < 9; c++) {
              const i = r * 9 + c;
              if (grid[i] || cells.includes(i) || !cands[i].includes(d)) continue;
              elim.push({ cell: i, digits: [d] });
            }
          if (!elim.length) continue;
          out.push({
            technique: 'x-wing', digit: d, cells, elim,
            explanation:
              `Candidate ${d} appears exactly twice in column ${A.c + 1} (${names(cells.slice(0, 2))}) and exactly twice in column ${B.c + 1} (${names(cells.slice(2))}) — the same two rows. ` +
              `So remove ${d} from the remaining cells of rows ${A.rows.map((r) => r + 1).join(' and ')}: ${names(elim.map((e) => e.cell))}.`,
          });
        }
    }
    return out;
  }

  function swordfish(grid, cands) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      // row-based: three rows, each with d in exactly 2 cells, union of columns = 3
      const rowsWith2 = [];
      for (let r = 0; r < 9; r++) {
        const cols = [];
        for (let c = 0; c < 9; c++) {
          const i = r * 9 + c;
          if (!grid[i] && cands[i].includes(d)) cols.push(c);
        }
        if (cols.length === 2) rowsWith2.push({ r, cols });
      }
      for (let a = 0; a < rowsWith2.length; a++)
        for (let b = a + 1; b < rowsWith2.length; b++)
          for (let c = b + 1; c < rowsWith2.length; c++) {
            const trio = [rowsWith2[a], rowsWith2[b], rowsWith2[c]];
            const colsUnion = new Set(trio.flatMap((t) => t.cols));
            if (colsUnion.size !== 3) continue;
            const cells = trio.flatMap((t) => [t.r * 9 + t.cols[0], t.r * 9 + t.cols[1]]);
            const elim = [];
            for (const col of colsUnion)
              for (let r = 0; r < 9; r++) {
                const i = r * 9 + col;
                if (grid[i] || cells.includes(i) || !cands[i].includes(d)) continue;
                elim.push({ cell: i, digits: [d] });
              }
            if (!elim.length) continue;
            out.push({
              technique: 'swordfish', digit: d, cells, elim,
              explanation:
                `Candidate ${d} appears exactly twice in each of rows ${trio.map((t) => t.r + 1).join(', ')} — together spanning exactly columns ${[...colsUnion].map((c) => c + 1).join(', ')}. ` +
                `Each of those rows places its ${d} inside those three columns, so the columns' ${d}s are covered; remove ${d} from the other cells of columns ${[...colsUnion].map((c) => c + 1).join(', ')}: ${names(elim.map((e) => e.cell))}.`,
            });
          }
      // column-based (transpose)
      const colsWith2 = [];
      for (let c = 0; c < 9; c++) {
        const rows = [];
        for (let r = 0; r < 9; r++) {
          const i = r * 9 + c;
          if (!grid[i] && cands[i].includes(d)) rows.push(r);
        }
        if (rows.length === 2) colsWith2.push({ c, rows });
      }
      for (let a = 0; a < colsWith2.length; a++)
        for (let b = a + 1; b < colsWith2.length; b++)
          for (let c = b + 1; c < colsWith2.length; c++) {
            const trio = [colsWith2[a], colsWith2[b], colsWith2[c]];
            const rowsUnion = new Set(trio.flatMap((t) => t.rows));
            if (rowsUnion.size !== 3) continue;
            const cells = trio.flatMap((t) => [t.rows[0] * 9 + t.c, t.rows[1] * 9 + t.c]);
            const elim = [];
            for (const row of rowsUnion)
              for (let col = 0; col < 9; col++) {
                const i = row * 9 + col;
                if (grid[i] || cells.includes(i) || !cands[i].includes(d)) continue;
                elim.push({ cell: i, digits: [d] });
              }
            if (!elim.length) continue;
            out.push({
              technique: 'swordfish', digit: d, cells, elim,
              explanation:
                `Candidate ${d} appears exactly twice in each of columns ${trio.map((t) => t.c + 1).join(', ')} — together spanning exactly rows ${[...rowsUnion].map((r) => r + 1).join(', ')}. ` +
                `Remove ${d} from the other cells of rows ${[...rowsUnion].map((r) => r + 1).join(', ')}: ${names(elim.map((e) => e.cell))}.`,
            });
          }
    }
    return out;
  }

  function xyWing(grid, cands) {
    const out = [];
    const twoCand = [];
    for (let i = 0; i < 81; i++) if (!grid[i] && cands[i].length === 2) twoCand.push(i);
    for (const p of twoCand) {
      const [x, y] = cands[p];
      for (const a of twoCand) {
        if (a === p) continue;
        if (!PEERS[p].includes(a)) continue; // wing must share a unit with pivot
        if (!cands[a].includes(x)) continue;
        const z = cands[a].find((d) => d !== x);
        if (z === undefined || z === y) continue;
        for (const b of twoCand) {
          if (b === p || b === a) continue;
          if (!PEERS[p].includes(b)) continue;
          if (!cands[b].includes(y)) continue;
          const zb = cands[b].find((d) => d !== y);
          if (zb !== z) continue;
          if (!PEERS[a].includes(b)) continue; // wings must see each other
          // eliminations: cells seeing both wings
          const seen = new Set();
          for (const q of PEERS[a]) seen.add(q);
          const elim = [];
          for (const q of PEERS[b]) {
            if (!seen.has(q) || q === p || q === a || q === b) continue;
            if (grid[q] || !cands[q].includes(z)) continue;
            elim.push({ cell: q, digits: [z] });
          }
          if (!elim.length) continue;
          out.push({
            technique: 'xy-wing', digit: z, cells: [p, a, b], elim,
            explanation:
              `Pivot ${cellName(p)} is ${x} or ${y}. Wing ${cellName(a)} is ${x} or ${z}; wing ${cellName(b)} is ${y} or ${z} ` +
              `(each wing shares a unit with the pivot, and the wings see each other). ` +
              `If the pivot is ${x}, wing ${cellName(a)} must be ${z}; if it is ${y}, wing ${cellName(b)} must be ${z}. ` +
              `Either way one of the wings is ${z}, so cells seeing both wings cannot be ${z}: ${names(elim.map((e) => e.cell))} lose ${z}.`,
          });
        }
      }
    }
    return out;
  }

  /** Trial-and-error fallback: find a digit whose placement keeps the puzzle solvable. */
  function trialHint(grid, cands) {
    let best = -1, bestLen = 99;
    for (let i = 0; i < 81; i++) {
      if (grid[i] || !cands[i].length) continue;
      if (cands[i].length < bestLen) { best = i; bestLen = cands[i].length; }
    }
    if (best < 0) return null;
    const works = [], fails = [];
    for (const d of cands[best]) {
      const g = grid.slice();
      g[best] = d;
      (Solver.solve(g) ? works : fails).push(d);
    }
    if (works.length === 1 && !fails.length) {
      return {
        technique: 'trial', digit: works[0], cells: [best], elim: [],
        explanation:
          `No pattern-based move is visible right now. ${cellName(best)} is the tightest cell (candidates ${cands[best].join(', ')}). ` +
          `Placing ${works[0]} there keeps the puzzle solvable; the other candidates do not — they force a cell with no valid digit. ` +
          `So ${cellName(best)} = ${works[0]}. (Trial and error — the last resort when no pattern is visible.)`,
      };
    }
    if (works.length === 1) {
      return {
        technique: 'trial', digit: works[0], cells: [best], elim: [],
        explanation:
          `No pattern-based move is visible. ${cellName(best)} has candidates ${cands[best].join(', ')}. ` +
          `Only ${works[0]} keeps the puzzle solvable — placing any of ${fails.join(', ')} forces a contradiction later. ` +
          `So ${cellName(best)} = ${works[0]}. (Trial and error.)`,
      };
    }
    if (!works.length) {
      return {
        technique: 'conflict', digit: null, cells: [best], elim: [],
        explanation:
          `Every candidate at ${cellName(best)} leads to a dead end — one of the digits you have entered must be wrong. ` +
          `Use Check, or look for cells highlighted as conflicts.`,
      };
    }
    return {
      technique: 'trial', digit: works[0], cells: [best], elim: [],
      explanation:
        `No pattern-based move is visible. Several candidates at ${cellName(best)} (${works.join(', ')}) keep the puzzle solvable; ` +
        `try ${works[0]} first. (Trial and error.)`,
    };
  }

  // ---------- public API ----------
  const ORDER = [
    ['naked-single', nakedSingles],
    ['hidden-single', hiddenSingles],
    ['pointing', pointing],
    ['boxline', boxLine],
    ['naked-pair', nakedPairs],
    ['hidden-pair', hiddenPairs],
    ['x-wing', xWing],
    ['swordfish', swordfish],
    ['xy-wing', xyWing],
  ];

  /**
   * Best next hint for the current board.
   * @param grid 81-array (givens + user values; 0 = empty)
   * @param opts.allowed  subset of technique ids to consider (default: all)
   */
  function getHint(grid, opts = {}) {
    const allowed = opts.allowed || ORDER.map(([id]) => id);
    const cands = Solver.allCandidates(grid);
    for (const [id, fn] of ORDER) {
      if (!allowed.includes(id)) continue;
      const findings = fn(grid, cands);
      if (findings.length) return findings[0];
    }
    return trialHint(grid, cands);
  }

  /**
   * Solve a grid using only the given techniques (candidate-state loop).
   * Returns { solved, techniques } — techniques used, in order of first use.
   */
  function solveLogically(grid, allowed) {
    const g = grid.slice();
    let cands = Solver.allCandidates(g);
    const techniques = [];
    const elimDone = new Set(); // "cell:digit" already eliminated
    const useTech = (t) => { if (!techniques.includes(t)) techniques.push(t); };

    for (let guard = 0; guard < 2000; guard++) {
      if (Solver.isComplete(g)) return { solved: true, techniques };
      let progressed = false;

      for (const id of allowed) {
        const fn = ORDER.find(([x]) => x === id)?.[1];
        if (!fn) continue;
        const findings = fn(g, cands);
        if (!findings.length) continue;
        const f = findings[0];
        if (f.technique === 'naked-single' || f.technique === 'hidden-single') {
          g[f.cells[0]] = f.digit;
          cands = Solver.allCandidates(g);
          useTech(f.technique);
          progressed = true;
          break; // restart with fresh candidates
        } else {
          let fresh = 0;
          for (const e of f.elim)
            for (const d of e.digits) {
              const key = e.cell + ':' + d;
              if (elimDone.has(key)) continue;
              elimDone.add(key);
              cands[e.cell] = cands[e.cell].filter((x) => x !== d);
              fresh++;
            }
          if (fresh) { useTech(f.technique); progressed = true; }
        }
      }
      if (!progressed) break;
    }
    return { solved: Solver.isComplete(g), techniques };
  }

  return { getHint, solveLogically, ORDER_IDS: ORDER.map(([id]) => id) };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Hints;