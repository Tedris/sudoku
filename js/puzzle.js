'use strict';
/**
 * puzzle.js — unique-solution puzzle generation.
 * Depends on Solver; uses Hints (if loaded) to verify easy/medium puzzles are
 * solvable with the techniques allowed at that difficulty.
 */
const PuzzleGen = (() => {
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function randInt(lo, hi) { return lo + ((Math.random() * (hi - lo + 1)) | 0); }

  /** Complete random valid grid via randomized backtracking. */
  function randomFullGrid() {
    const grid = new Array(81).fill(0);
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    (function fill(i) {
      if (i === 81) return true;
      for (const d of shuffle(digits.slice())) {
        if (Solver.canPlace(grid, i, d)) {
          grid[i] = d;
          if (fill(i + 1)) return true;
          grid[i] = 0;
        }
      }
      return false;
    })(0);
    return grid;
  }

  /** Remove digits while keeping the solution unique, down to targetGivens. */
  function dig(grid, targetGivens) {
    let givens = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (givens <= targetGivens) break;
      const saved = grid[i];
      grid[i] = 0;
      if (Solver.countSolutions(grid, 2) !== 1) grid[i] = saved;
      else givens--;
    }
    return grid;
  }

  const DIFFICULTIES = {
    easy:   { givens: [38, 42], allowed: ['naked-single', 'hidden-single'] },
    medium: { givens: [32, 36], allowed: ['naked-single', 'hidden-single', 'pointing', 'boxline'] },
    hard:   { givens: [27, 31], allowed: null }, // uniqueness only
    expert: { givens: [23, 27], allowed: null },
  };

  /** Generate { puzzle, solution, difficulty }; puzzle has exactly one solution. */
  function generate(difficulty) {
    const key = DIFFICULTIES[difficulty] ? difficulty : 'medium';
    const spec = DIFFICULTIES[key];
    for (let attempt = 0; attempt < 25; attempt++) {
      const solution = randomFullGrid();
      const puzzle = dig(solution.slice(), randInt(spec.givens[0], spec.givens[1]));
      if (spec.allowed && typeof Hints !== 'undefined') {
        if (!Hints.solveLogically(puzzle, spec.allowed).solved) continue;
      }
      return { puzzle, solution, difficulty: key };
    }
    // Fallback: uniqueness only (logic-verification kept failing)
    const solution = randomFullGrid();
    return { puzzle: dig(solution.slice(), spec.givens[1]), solution, difficulty: key };
  }

  return { generate, DIFFICULTIES };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PuzzleGen;