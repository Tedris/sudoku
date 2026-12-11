'use strict';
/**
 * game.js — UI state, rendering, and input. Depends on Solver, Hints,
 * PuzzleGen, and (optionally) SUDOKU_REFERENCE.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const padEl = $('pad');
  const messageEl = $('message');
  const timerEl = $('timer');
  const mistakesEl = $('mistakes');
  const difficultyLabelEl = $('difficulty-label');
  const difficultySelect = $('difficulty');
  const hintPanel = $('modal-hint');
  const hintTechniqueEl = $('hint-technique');
  const hintTextEl = $('hint-text');
  const hintApplyBtn = $('btn-hint-apply');
  const notesBtn = $('btn-notes');

  const SAVE_KEY = 'sudoku-save-v1';
  const THEME_KEY = 'sudoku-theme';
  const HISTORY_LIMIT = 300;

  const TECH_NAMES = {
    'naked-single': 'Naked Single',
    'hidden-single': 'Hidden Single',
    'pointing': 'Pointing',
    'boxline': 'Box-Line Reduction',
    'naked-pair': 'Naked Pair',
    'naked-triple': 'Naked Triple',
    'hidden-pair': 'Hidden Pair',
    'hidden-triple': 'Hidden Triple',
    'x-wing': 'X-Wing',
    'swordfish': 'Swordfish',
    'xy-wing': 'XY-Wing',
    'trial': 'Trial and Error',
    'conflict': 'Conflict',
  };

  const state = {
    puzzle: new Array(81).fill(0),   // givens
    solution: new Array(81).fill(0),
    values: new Array(81).fill(0),   // givens + user entries
    notes: Array.from({ length: 81 }, () => new Set()), // manual pencil marks
    autoNotes: false,
    notesMode: false,
    selected: -1,
    focusedDigit: 0,
    difficulty: 'medium',
    elapsed: 0,
    paused: false,
    won: false,
    revealed: false,
    mistakes: 0,
    hint: null,
    history: [],
  };

  let cellEls = [];
  let padBtns = [];
  let timerInterval = null;
  let messageTimeout = null;
  let wrongFlashTimeout = null;
  let unitOverlays = {};
  let solvedPrev = new Set();

  // ---------- board / pad construction ----------
  function buildBoard() {
    boardEl.innerHTML = '';
    cellEls = [];
    for (let i = 0; i < 81; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.i = String(i);
      cell.setAttribute('role', 'gridcell');
      const val = document.createElement('span');
      val.className = 'val';
      const notes = document.createElement('div');
      notes.className = 'notes';
      notes.hidden = true;
      for (let d = 1; d <= 9; d++) {
        const s = document.createElement('span');
        s.textContent = String(d);
        notes.appendChild(s);
      }
      cell.appendChild(val);
      cell.appendChild(notes);
      cell.addEventListener('click', () => onCellClick(i));
      boardEl.appendChild(cell);
      cellEls.push(cell);
    }

    // Solved-unit overlay layer: one outline per row, column, and box.
    unitOverlays = {};
    const layer = document.createElement('div');
    layer.className = 'unit-overlays';
    const addOverlay = (key, top, left, w, h) => {
      const o = document.createElement('div');
      o.className = 'unit-overlay';
      o.style.top = top + '%';
      o.style.left = left + '%';
      o.style.width = w + '%';
      o.style.height = h + '%';
      layer.appendChild(o);
      unitOverlays[key] = o;
    };
    for (let r = 0; r < 9; r++) addOverlay('r' + r, (r * 100) / 9, 0, 100, 100 / 9);
    for (let c = 0; c < 9; c++) addOverlay('c' + c, 0, (c * 100) / 9, 100 / 9, 100);
    for (let b = 0; b < 9; b++) addOverlay('b' + b, (((b / 3) | 0) * 100) / 3, ((b % 3) * 100) / 3, 100 / 3, 100 / 3);
    boardEl.appendChild(layer);
  }

  function buildPad() {
    padEl.innerHTML = '';
    padBtns = [];
    for (let d = 1; d <= 9; d++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.d = String(d);
      b.innerHTML = `${d}<span class="count"></span>`;
      b.addEventListener('click', () => inputDigit(d));
      padEl.appendChild(b);
      padBtns.push(b);
    }
  }

  // ---------- rendering ----------
  function displayedNotes(i) {
    if (state.autoNotes && !state.values[i]) {
      // Manual marks override the auto candidates for cells that have them.
      if (state.notes[i].size) return state.notes[i];
      return new Set(Solver.candidates(state.values, i));
    }
    return state.notes[i];
  }

  /** A unit is solved when every cell matches the solution. */
  function computeSolvedUnits() {
    const solved = new Set();
    const isSolved = (cells) => cells.every((i) => state.values[i] !== 0 && state.values[i] === state.solution[i]);
    for (let r = 0; r < 9; r++) if (isSolved(Solver.ROWS[r])) solved.add('r' + r);
    for (let c = 0; c < 9; c++) if (isSolved(Solver.COLS[c])) solved.add('c' + c);
    for (let b = 0; b < 9; b++) if (isSolved(Solver.BOXES[b])) solved.add('b' + b);
    return solved;
  }

  /** Toggle the persistent solved highlight; flash units that just became solved. */
  function updateUnitHighlights() {
    const solved = computeSolvedUnits();
    for (const key in unitOverlays) unitOverlays[key].classList.toggle('solved', solved.has(key));
    for (const key of solved) {
      if (!solvedPrev.has(key)) {
        const o = unitOverlays[key];
        o.classList.remove('flash');
        void o.offsetWidth; // restart the CSS animation
        o.classList.add('flash');
      }
    }
    solvedPrev = solved;
  }

  function render() {
    const conflicts = $('tgl-conflicts').checked ? Solver.findConflicts(state.values) : new Set();
    const sel = state.selected;
    const selVal = sel >= 0 ? state.values[sel] : 0;

    // pad counts first; a digit that is fully placed can't stay focused
    const counts = new Array(10).fill(0);
    for (const v of state.values) if (v) counts[v]++;
    if (state.focusedDigit && counts[state.focusedDigit] >= 9) state.focusedDigit = 0;
    const focusD = state.focusedDigit;
    const focusCands = focusD ? Solver.allCandidates(state.values) : null;

    for (let i = 0; i < 81; i++) {
      const el = cellEls[i];
      const v = state.values[i];
      el.querySelector('.val').textContent = v ? String(v) : '';

      // notes — displayed digits render; the focused digit is force-shown in bold
      const notesEl = el.querySelector('.notes');
      const shown = (!v) ? displayedNotes(i) : null;
      const focusMark = focusD !== 0 && focusCands[i].includes(focusD);
      const spans = notesEl.children;
      let anyNote = false;
      for (let d = 1; d <= 9; d++) {
        const on = !!(shown && shown.has(d)) || (focusMark && d === focusD);
        spans[d - 1].textContent = on ? String(d) : '';
        spans[d - 1].classList.toggle('on', on);
        spans[d - 1].classList.toggle('fd', focusMark && d === focusD);
        if (on) anyNote = true;
      }
      notesEl.hidden = !anyNote;

      // classes
      el.classList.toggle('given', state.puzzle[i] !== 0);
      el.classList.toggle('selected', i === sel);
      el.classList.toggle('peer', sel >= 0 && i !== sel && Solver.PEERS[sel].includes(i) && $('tgl-peerhighlight').checked);
      el.classList.toggle('same', selVal !== 0 && v === selVal && i !== sel);
      el.classList.toggle('conflict', conflicts.has(i) && state.puzzle[i] === 0);
      el.classList.toggle('hint-target', state.hint != null && state.hint.cells.includes(i));
      el.classList.toggle('hint-elim', state.hint != null && state.hint.elim.some((e) => e.cell === i));
      el.setAttribute('aria-label', `Row ${Solver.rowOf(i) + 1}, column ${Solver.colOf(i) + 1}${v ? `, ${v}` : ', empty'}`);
    }

    padBtns.forEach((b, idx) => {
      const d = idx + 1;
      const remaining = 9 - counts[d];
      b.querySelector('.count').textContent = remaining > 0 ? String(remaining) : '✓';
      b.disabled = remaining === 0;
      b.classList.toggle('done', remaining === 0);
      b.classList.toggle('focused', focusD === d);
      b.setAttribute('aria-pressed', String(focusD === d));
    });

    mistakesEl.textContent = String(state.mistakes);
    difficultyLabelEl.textContent = state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1);
    timerEl.textContent = formatTime(state.elapsed);
    boardEl.classList.toggle('paused', state.paused);
    notesBtn.classList.toggle('active', state.notesMode);
    notesBtn.setAttribute('aria-pressed', String(state.notesMode));
    updateUnitHighlights();
  }

  function formatTime(s) {
    const h = (s / 3600) | 0;
    const m = ((s % 3600) / 60) | 0;
    const sec = s % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(sec).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
  }

  function showMessage(text, kind = '', ms = 4000) {
    messageEl.textContent = text;
    messageEl.className = 'message' + (kind ? ' ' + kind : '');
    clearTimeout(messageTimeout);
    if (ms > 0) messageTimeout = setTimeout(() => { messageEl.textContent = ''; }, ms);
  }

  // ---------- history ----------
  function pushHistory() {
    state.history.push({
      values: state.values.slice(),
      notes: state.notes.map((s) => [...s]),
      mistakes: state.mistakes,
    });
    if (state.history.length > HISTORY_LIMIT) state.history.shift();
  }

  function undo() {
    const snap = state.history.pop();
    if (!snap) { showMessage('Nothing to undo'); return; }
    state.values = snap.values;
    state.notes = snap.notes.map((a) => new Set(a));
    state.mistakes = snap.mistakes;
    state.won = false;
    clearHint();
    render();
    save();
    showMessage('Undid last move');
  }

  // ---------- input ----------
  function onCellClick(i) {
    if (state.paused) { setPaused(false); return; }
    // Tapping the already-selected square clears it — the touch-device
    // equivalent of Escape for deselecting (no keyboard required).
    state.selected = state.selected === i ? -1 : i;
    render();
  }

  function relLabelFor(i, j) {
    if (Solver.rowOf(i) === Solver.rowOf(j)) return 'row ' + (Solver.rowOf(i) + 1);
    if (Solver.colOf(i) === Solver.colOf(j)) return 'column ' + (Solver.colOf(i) + 1);
    return 'box ' + (Solver.boxOf(i) + 1);
  }

  /** If cell i holds a digit that duplicates a peer, explain the conflict; else null. */
  function explainConflictAt(i) {
    const d = state.values[i];
    if (!d) return null;
    for (const p of Solver.PEERS[i]) {
      if (state.values[p] === d) {
        return `${d} at ${Solver.cellName(i)} conflicts with the ${d} at ${Solver.cellName(p)} (same ${relLabelFor(i, p)})`;
      }
    }
    return null;
  }

  function inputDigit(d) {
    if (state.won || state.revealed) return;
    if (state.paused) { setPaused(false); return; }
    const i = state.selected;
    if (i < 0) { toggleDigitFocus(d); return; }
    if (state.puzzle[i] !== 0) { showMessage(`${Solver.cellName(i)} is a given`); return; }

    if (state.notesMode) {
      pushHistory();
      if (state.autoNotes && state.notes[i].size === 0) {
        // First manual edit in this cell refines the current auto candidates.
        state.notes[i] = new Set(Solver.candidates(state.values, i));
      }
      const s = state.notes[i];
      if (s.has(d)) s.delete(d); else s.add(d);
      clearHint();
      render();
      save();
      return;
    }

    // value placement
    if (state.values[i] === d) return;
    pushHistory();
    state.values[i] = d;
    if (d !== state.solution[i]) state.mistakes++;
    // clear this digit from peers' manual notes
    for (const p of Solver.PEERS[i]) state.notes[p].delete(d);
    state.notes[i].clear();
    clearHint();
    render();
    const conf = explainConflictAt(i);
    if (conf) showMessage(conf, 'error', 4500);
    save();
    checkWin();
  }

  /** Select/deselect a digit without a cell: bold its marks on every candidate cell. */
  function toggleDigitFocus(d) {
    state.focusedDigit = state.focusedDigit === d ? 0 : d;
    render();
    if (state.focusedDigit) showMessage(`${d} selected — bold marks show where it can go`, '', 3000);
  }

  function eraseCell() {
    if (state.won || state.revealed) return;
    const i = state.selected;
    if (i < 0) return;
    if (state.puzzle[i] !== 0) { showMessage(`${Solver.cellName(i)} is a given`); return; }
    if (!state.values[i] && !state.notes[i].size) return;
    pushHistory();
    state.values[i] = 0;
    state.notes[i].clear();
    clearHint();
    render();
    save();
  }

  // ---------- hint ----------
  function showHint() {
    if (state.won || state.revealed) return;
    if (state.paused) { setPaused(false); return; }
    if (Solver.findConflicts(state.values).size) {
      showMessage('Fix the highlighted conflicts first — hints assume your entries are consistent', 'error', 5000);
    }
    const hint = Hints.getHint(state.values);
    if (!hint) { showMessage('No hint available'); return; }
    state.hint = hint;
    hintTechniqueEl.textContent = TECH_NAMES[hint.technique] || hint.technique;
    hintTextEl.textContent = hint.explanation;
    hintPanel.hidden = false;

    // Apply button: placement hints, or eliminations against manual notes
    const canPlace = hint.digit != null && hint.elim.length === 0 && hint.technique !== 'conflict';
    const elimAgainstNotes = !canPlace && !state.autoNotes && hint.elim.some((e) =>
      e.digits.some((d) => state.notes[e.cell].has(d)));
    hintApplyBtn.hidden = !(canPlace || elimAgainstNotes);
    hintApplyBtn.textContent = canPlace ? `Place ${hint.digit} in ${Solver.cellName(hint.cells[0])}` : 'Remove from notes';
    render();
  }

  function applyHint() {
    const hint = state.hint;
    if (!hint) return;
    if (hint.digit != null && hint.elim.length === 0 && hint.technique !== 'conflict') {
      pushHistory();
      state.values[hint.cells[0]] = hint.digit;
      if (hint.digit !== state.solution[hint.cells[0]]) state.mistakes++;
      for (const p of Solver.PEERS[hint.cells[0]]) state.notes[p].delete(hint.digit);
      clearHint();
      render();
      save();
      checkWin();
      showMessage(`Applied: ${hint.digit} at ${Solver.cellName(hint.cells[0])}`, 'good');
    } else {
      pushHistory();
      for (const e of hint.elim) for (const d of e.digits) state.notes[e.cell].delete(d);
      clearHint();
      render();
      save();
      showMessage('Removed those candidates from your notes');
    }
  }

  function clearHint() {
    state.hint = null;
    hintPanel.hidden = true;
  }

  // ---------- check / solve ----------
  function checkBoard() {
    const wrong = [];
    for (let i = 0; i < 81; i++) {
      if (state.values[i] && state.values[i] !== state.solution[i]) wrong.push(i);
    }
    clearTimeout(wrongFlashTimeout);
    for (const i of wrong) cellEls[i].classList.add('wrong');
    wrongFlashTimeout = setTimeout(() => {
      for (const i of wrong) cellEls[i].classList.remove('wrong');
    }, 2500);
    if (wrong.length) showMessage(`${wrong.length} cell${wrong.length > 1 ? 's' : ''} don't match the solution`, 'error', 3000);
    else showMessage('No mistakes so far', 'good', 3000);
  }

  function solveBoard() {
    confirmDialog('Reveal solution?', 'This fills in the complete solution and ends the game.').then((yes) => {
      if (!yes) return;
      pushHistory();
      state.values = state.solution.slice();
      state.notes = Array.from({ length: 81 }, () => new Set());
      state.revealed = true;
      clearInterval(timerInterval);
      timerInterval = null;
      clearHint();
      render();
      save();
      showWinModal('Solution revealed', 'You revealed the full solution. Try a harder puzzle next!');
    });
  }

  // ---------- win ----------
  function showWinModal(title, statsText) {
    $('win-title').textContent = title;
    $('win-stats').textContent = statsText;
    openModal('modal-win');
  }

  function checkWin() {
    if (state.won || state.revealed) return;
    if (!Solver.isComplete(state.values)) return;
    state.won = true;
    clearInterval(timerInterval);
    timerInterval = null;
    render();
    save();
    showWinModal('Solved!',
      `Solved on ${state.difficulty} in ${formatTime(state.elapsed)} with ${state.mistakes} mistake${state.mistakes === 1 ? '' : 's'}.`);
  }

  // ---------- timer / pause ----------
  function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (state.paused || state.won || state.revealed) return;
      state.elapsed++;
      timerEl.textContent = formatTime(state.elapsed);
      if (state.elapsed % 10 === 0) save();
    }, 1000);
  }

  function setPaused(p) {
    state.paused = p;
    $('btn-pause').textContent = p ? 'Resume' : 'Pause';
    render();
    save();
  }

  // ---------- new game / persistence ----------
  function newGame(difficulty) {
    const { puzzle, solution } = PuzzleGen.generate(difficulty);
    state.puzzle = puzzle;
    state.solution = solution;
    state.values = puzzle.slice();
    state.notes = Array.from({ length: 81 }, () => new Set());
    state.selected = -1;
    state.focusedDigit = 0;
    state.difficulty = difficulty;
    state.elapsed = 0;
    state.paused = false;
    state.won = false;
    state.revealed = false;
    state.mistakes = 0;
    state.history = [];
    difficultySelect.value = difficulty;
    clearHint();
    startTimer();
    solvedPrev = computeSolvedUnits();
    render();
    save();
    showMessage('Good luck!', 'good', 2500);
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1,
        puzzle: state.puzzle,
        solution: state.solution,
        values: state.values,
        notes: state.notes.map((s) => [...s]),
        autoNotes: state.autoNotes,
        notesMode: state.notesMode,
        difficulty: state.difficulty,
        elapsed: state.elapsed,
        paused: state.paused,
        won: state.won,
        revealed: state.revealed,
        mistakes: state.mistakes,
      }));
    } catch { /* storage full/blocked — play on without persistence */ }
  }

  function load() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* corrupt */ }
    if (!data || data.v !== 1 || !Array.isArray(data.puzzle) || data.puzzle.length !== 81) return false;
    state.puzzle = data.puzzle;
    state.solution = data.solution;
    state.values = data.values;
    state.notes = data.notes.map((a) => new Set(a));
    state.autoNotes = !!data.autoNotes;
    state.notesMode = !!data.notesMode;
    state.difficulty = data.difficulty;
    state.elapsed = data.elapsed | 0;
    state.paused = !!data.paused;
    state.won = !!data.won;
    state.revealed = !!data.revealed;
    state.mistakes = data.mistakes | 0;
    difficultySelect.value = state.difficulty;
    $('tgl-autonotes').checked = state.autoNotes;
    $('btn-pause').textContent = state.paused ? 'Resume' : 'Pause';
    if (!state.won && !state.revealed) startTimer();
    solvedPrev = computeSolvedUnits();
    render();
    return true;
  }

  // ---------- modals ----------
  function openModal(id) { $(id).hidden = false; }
  function closeModal(id) { $(id).hidden = true; }

  let confirmResolve = null;
  function confirmDialog(title, text) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    openModal('modal-confirm');
    return new Promise((resolve) => { confirmResolve = resolve; });
  }
  $('confirm-ok').addEventListener('click', () => { closeModal('modal-confirm'); confirmResolve?.(true); confirmResolve = null; });
  $('confirm-cancel').addEventListener('click', () => { closeModal('modal-confirm'); confirmResolve?.(false); confirmResolve = null; });

  // ---------- reference ----------
  function buildReference() {
    const ref = window.SUDOKU_REFERENCE;
    if (!ref) {
      $('ref-intro').textContent = 'Reference content is not available.';
      return;
    }
    $('ref-intro').textContent = ref.intro;
    const nav = $('ref-tier-nav');
    nav.innerHTML = '';
    const tiers = ['all', 'basic', 'intermediate', 'advanced'];
    for (const t of tiers) {
      const b = document.createElement('button');
      b.textContent = t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1);
      b.dataset.tier = t;
      if (t === 'all') b.classList.add('active');
      b.addEventListener('click', () => {
        nav.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
        renderRefList(t);
      });
      nav.appendChild(b);
    }
    renderRefList('all');
  }

  function renderRefList(tier) {
    const list = $('ref-list');
    list.innerHTML = '';
    for (const t of window.SUDOKU_REFERENCE.techniques) {
      if (tier !== 'all' && t.tier !== tier) continue;
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'ref-item';
      item.innerHTML =
        `<span class="ref-tier-badge ${t.tier}">${t.tier}</span>` +
        `<span class="ref-name"></span><span class="ref-summary"></span>`;
      item.querySelector('.ref-name').textContent = t.name;
      item.querySelector('.ref-summary').textContent = t.summary;
      item.addEventListener('click', () => showTechnique(t));
      list.appendChild(item);
    }
  }

  function showTechnique(t) {
    $('tech-title').textContent = t.name;
    const body = $('tech-body');
    body.innerHTML = '';

    for (const p of t.body) {
      const sec = document.createElement('div');
      sec.className = 'tech-section';
      const para = document.createElement('p');
      para.textContent = p;
      sec.appendChild(para);
      body.appendChild(sec);
    }
    if (t.steps && t.steps.length) {
      const sec = document.createElement('div');
      sec.className = 'tech-section';
      const h = document.createElement('h3');
      h.textContent = 'How to find it';
      const ol = document.createElement('ol');
      for (const s of t.steps) {
        const li = document.createElement('li');
        li.textContent = s;
        ol.appendChild(li);
      }
      sec.appendChild(h);
      sec.appendChild(ol);
      body.appendChild(sec);
    }
    if (t.example) {
      const sec = document.createElement('div');
      sec.className = 'tech-section';
      const box = document.createElement('div');
      box.className = 'tech-example';
      const cap = document.createElement('p');
      cap.className = 'caption';
      cap.textContent = t.example.caption;
      box.appendChild(cap);
      box.appendChild(renderMiniGrid(t.example));
      if (t.example.note) {
        const note = document.createElement('p');
        note.className = 'note';
        note.textContent = t.example.note;
        box.appendChild(note);
      }
      sec.appendChild(box);
      body.appendChild(sec);
    }
    openModal('modal-technique');
  }

  function renderMiniGrid(example) {
    const grid = document.createElement('div');
    grid.className = 'mini-grid';
    const targets = new Set(example.targetCells || []);
    const elims = new Set(example.elimCells || []);
    for (let i = 0; i < 81; i++) {
      const c = document.createElement('div');
      c.className = 'mcell';
      if (example.grid[i]) {
        c.classList.add('given');
        const d = document.createElement('span');
        d.className = 'mdigit';
        d.textContent = String(example.grid[i]);
        c.appendChild(d);
      }
      if (targets.has(i)) c.classList.add('target');
      else if (elims.has(i)) c.classList.add('elim');
      grid.appendChild(c);
    }
    return grid;
  }

  // ---------- theme ----------
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
  }

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    const anyModalOpen = ['modal-reference', 'modal-technique', 'modal-confirm', 'modal-win', 'modal-hint']
      .some((id) => !$(id).hidden);
    if (e.key === 'Escape') {
      for (const id of ['modal-reference', 'modal-technique', 'modal-confirm', 'modal-win']) {
        if (!$(id).hidden) { closeModal(id); confirmResolve?.(false); confirmResolve = null; return; }
      }
      if (state.hint) { clearHint(); render(); return; }
      if (state.selected >= 0) { state.selected = -1; render(); return; }
      if (state.focusedDigit) { state.focusedDigit = 0; render(); }
      return;
    }
    if (anyModalOpen) return;

    if (e.key >= '1' && e.key <= '9') { inputDigit(Number(e.key)); e.preventDefault(); return; }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { eraseCell(); e.preventDefault(); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const cur = state.selected < 0 ? 40 : state.selected;
      let r = Solver.rowOf(cur), c = Solver.colOf(cur);
      if (e.key === 'ArrowUp') r = (r + 8) % 9;
      if (e.key === 'ArrowDown') r = (r + 1) % 9;
      if (e.key === 'ArrowLeft') c = (c + 8) % 9;
      if (e.key === 'ArrowRight') c = (c + 1) % 9;
      state.selected = r * 9 + c;
      render();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'n') { toggleNotesMode(); }
    else if (k === 'u' || (e.ctrlKey && k === 'z')) { undo(); }
    else if (k === 'h') { showHint(); }
    else if (k === 'p') { setPaused(!state.paused); }
    else if (k === 'e') { eraseCell(); }
  });

  // ---------- toggles ----------
  function toggleNotesMode() {
    state.notesMode = !state.notesMode;
    render();
    save();
    showMessage(state.notesMode ? 'Notes mode: digits become pencil marks' : 'Notes mode off');
  }

  // ---------- wiring ----------
  function wire() {
    $('btn-new').addEventListener('click', () => {
      const inProgress = state.values.some((v, i) => v !== state.puzzle[i]) && !state.won && !state.revealed;
      if (inProgress) {
        confirmDialog('Start a new game?', 'Your current progress will be lost.').then((yes) => {
          if (yes) newGame(difficultySelect.value);
        });
      } else newGame(difficultySelect.value);
    });
    difficultySelect.addEventListener('change', () => {
      const inProgress = state.values.some((v, i) => v !== state.puzzle[i]) && !state.won && !state.revealed;
      if (inProgress) {
        confirmDialog(`Switch to ${difficultySelect.value}?`, 'Your current progress will be lost.').then((yes) => {
          if (yes) newGame(difficultySelect.value);
          else difficultySelect.value = state.difficulty;
        });
      } else newGame(difficultySelect.value);
    });
    $('btn-undo').addEventListener('click', undo);
    $('btn-erase').addEventListener('click', eraseCell);
    notesBtn.addEventListener('click', toggleNotesMode);
    $('btn-hint').addEventListener('click', showHint);
    $('btn-hint-close').addEventListener('click', () => { clearHint(); render(); });
    $('hint-backdrop').addEventListener('click', () => { clearHint(); render(); });
    hintApplyBtn.addEventListener('click', applyHint);
    $('btn-check').addEventListener('click', checkBoard);
    $('btn-solve').addEventListener('click', solveBoard);
    $('btn-pause').addEventListener('click', () => setPaused(!state.paused));
    $('btn-win-new').addEventListener('click', () => { closeModal('modal-win'); newGame(state.difficulty); });
    $('btn-reference').addEventListener('click', () => { buildReference(); openModal('modal-reference'); });
    $('btn-theme').addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    $('tgl-autonotes').addEventListener('change', (e) => {
      state.autoNotes = e.target.checked;
      if (state.autoNotes) {
        // Re-enabling auto notes resets manual overrides back to pure candidates.
        state.notes = Array.from({ length: 81 }, () => new Set());
      }
      render();
      save();
    });
    $('tgl-conflicts').addEventListener('change', render);
    $('tgl-peerhighlight').addEventListener('change', render);

    // Tap or click outside cells and controls clears the square selection -
    // the touch-device equivalent of Escape (which needs a keyboard).
    document.addEventListener('click', (e) => {
      if (state.selected < 0) return;
      const t = e.target;
      if (t && typeof t.closest === 'function' &&
          t.closest('.cell, .pad, button, select, input, label, .modal')) return;
      state.selected = -1;
      render();
    });
    for (const m of document.querySelectorAll('.modal')) {
      for (const el of m.querySelectorAll('[data-close]')) {
        el.addEventListener('click', () => {
          closeModal(m.id);
          if (m.id === 'modal-confirm') { confirmResolve?.(false); confirmResolve = null; }
        });
      }
    }
  }

  // ---------- init ----------
  function init() {
    let theme = null;
    try { theme = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
    if (!theme) theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;

    buildBoard();
    buildPad();
    wire();
    if (!load()) newGame('medium');
  }

  init();
})();