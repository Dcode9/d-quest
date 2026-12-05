// Home page controller: search, AI generation, library shelf, entry buttons.
import { $, esc, icon, refreshIcons } from './lib/dom.js';
import { loadLibrary, searchQuizzes, describeQuiz } from './lib/quizzes.js';
import { generateQuiz } from './lib/generate.js';
import { quizCard } from './views/card.js';
import { generationCard } from './views/generation.js';
import { openBuilder } from './views/builder.js';
import { recordInterest, recommend, topicsOf, normDifficulty } from './lib/discover.js';

const PLACEHOLDERS = [
  'Physics', 'Ancient Rome', '10 questions about Space', 'Grade 10 biology',
  'World capitals', 'Music history', 'Python basics', 'Indian freedom struggle'
];

const ui = {
  form: $('#search-form'),
  input: $('#main-search'),
  library: $('#library'),
  libraryGrid: $('#library-grid'),
  results: $('#results'),
  resultsGrid: $('#results-grid'),
  resultsTitle: $('#results-title'),
  status: $('#status')
};

let runId = 0;
let allItems = [];
const filters = { difficulty: '', topic: '' };

function showStatus(html) {
  ui.status.innerHTML = html;
  ui.status.hidden = !html;
  refreshIcons(ui.status);
}

function loadingPanel(text) {
  return `<div class="status-panel" aria-live="polite"><span class="spin-loader" style="width:28px;height:28px;border-width:3px" aria-hidden="true"></span><strong>${esc(text)}</strong><span>This can take up to a minute for a fresh quiz.</span></div>`;
}

function errorPanel(title, detail) {
  return `<div class="status-panel" role="alert"><span class="status-icon is-error" aria-hidden="true">${icon('alert-circle')}</span><strong>${esc(title)}</strong><span>${esc(detail)}</span></div>`;
}

function emptyPanel(title, detail) {
  return `<div class="status-panel" style="grid-column:1/-1"><span class="status-icon" aria-hidden="true">${icon('search-x')}</span><strong>${esc(title)}</strong><span>${esc(detail)}</span></div>`;
}

function fillGrid(grid, items) {
  grid.replaceChildren(...items.map(quizCard));
  refreshIcons(grid);
}

function showLibraryView() {
  runId += 1;
  ui.results.hidden = true;
  ui.library.hidden = false;
  showStatus('');
}

function showResultsView(title) {
  ui.library.hidden = true;
  ui.results.hidden = false;
  ui.resultsTitle.textContent = title;
  ui.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function groundingNote(meta = {}) {
  const grounded = Boolean(meta.webGrounded);
  const text = grounded ? `Web-grounded with ${Number(meta.sourceCount || 0)} live sources` : 'Made by D’Ai from stable knowledge';
  return `<span class="gen-note ${grounded ? 'grounded' : ''}">${icon(grounded ? 'globe' : 'sparkles')}<span>${esc(text)}</span></span>`;
}

async function handleSearch(event) {
  event?.preventDefault();
  const query = ui.input.value.trim();
  if (!query) return;

  // A 6 digit number is a live room PIN.
  if (/^\d{6}$/.test(query) && typeof window.openJoinLive === 'function') {
    window.openJoinLive(query);
    return;
  }

  recordInterest(query, 1);
  const myRun = ++runId;
  showResultsView(`Results for “${query}”`);
  ui.resultsGrid.replaceChildren();
  showStatus(loadingPanel('Searching the quiz bank…'));

  try {
    const found = await searchQuizzes(query);
    if (myRun !== runId) return;
    if (found.length) {
      showStatus(`<div class="results-bar"><span class="gen-note">${icon('search')}<span>${found.length} ${found.length === 1 ? 'match' : 'matches'}, best first</span></span><button type="button" id="gen-anyway" class="btn btn-sm btn-secondary">${icon('sparkles')}<span>Generate a new one instead</span></button></div>`);
      document.getElementById('gen-anyway').addEventListener('click', () => generateFor(query, myRun));
      fillGrid(ui.resultsGrid, found);
      return;
    }
    await generateFor(query, myRun);
  } catch (error) {
    if (myRun !== runId) return;
    console.error('[search]', error);
    showStatus(errorPanel('Search failed', error.message || 'Check your connection and try again.'));
  }
}

async function generateFor(query, myRun) {
  try {
    showStatus('');
    ui.resultsGrid.replaceChildren();
    const build = generationCard(ui.resultsGrid, query);
    const item = await generateQuiz(query, (stage) => {
      if (myRun === runId) build.stage(stage);
    });
    if (myRun !== runId) return;
    const saveNote = { saved: 'Saved to the quiz library', duplicate: 'Already in the library, showing the existing quiz', failed: 'Could not save to the library, it only lives in this tab' }[item.saveState] || '';
    const saveChip = saveNote ? `<span class="gen-note ${item.saveState === 'failed' ? '' : 'grounded'}">${icon(item.saveState === 'failed' ? 'alert-triangle' : 'check')}<span>${esc(saveNote)}</span></span>` : '';
    showStatus(`<div class="results-bar"><span class="gen-row">${groundingNote(item.generationMeta)}${saveChip}</span></div>`);
    if (item.saveState && item.saveState !== 'failed') document.dispatchEvent(new CustomEvent('dquest:library-changed'));
    build.ready(item);
  } catch (error) {
    if (myRun !== runId) return;
    console.error('[search]', error);
    ui.resultsGrid.replaceChildren();
    showStatus(errorPanel('Could not generate quiz', error.message || 'Try a different topic or try again.'));
  }
}

function shelf(title, sub, items) {
  if (!items.length) return null;
  const node = document.createElement('section');
  node.className = 'shelf';
  node.innerHTML = `<div class="section-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div></div><div class="shelf-row"></div>`;
  node.querySelector('.shelf-row').replaceChildren(...items.map(quizCard));
  return node;
}

function renderHub() {
  const shelves = $('#hub-shelves');
  const picks = recommend(allItems, 6);
  const first = (picks.length ? picks : (allItems.filter((i) => i.content?.metadata?.featured).length ? allItems.filter((i) => i.content?.metadata?.featured) : allItems)).slice(0, 6);
  const fresh = allItems.filter((i) => !i.isLocal && !i.isCustomLocal && !first.includes(i)).slice(0, 6);
  const nodes = [
    picks.length ? shelf('Picked for you', 'Based on what you searched, previewed and played.', picks)
      : shelf('Start here', 'A few good ones. Play some and this shelf learns your taste.', first),
    fresh.length ? shelf('Fresh from the community', 'Newest quizzes saved by D’Ai and other players.', fresh) : null
  ].filter(Boolean);
  shelves.replaceChildren(...nodes);
  refreshIcons(shelves);

  const topics = topicsOf(allItems, 12);
  const topicRow = $('#topic-filter');
  topicRow.replaceChildren(...topics.map((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip topic-chip${filters.topic === t ? ' is-on' : ''}`;
    b.setAttribute('aria-pressed', String(filters.topic === t));
    b.textContent = t;
    b.addEventListener('click', () => { filters.topic = filters.topic === t ? '' : t; renderHub(); });
    return b;
  }));
  document.querySelectorAll('#diff-filter .seg-btn').forEach((b) => {
    const on = b.dataset.diff === filters.difficulty;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  });

  const shown = allItems.filter((i) => {
    const info = describeQuiz(i.content || {});
    return (!filters.difficulty || normDifficulty(info.difficulty) === filters.difficulty) && (!filters.topic || info.topic === filters.topic);
  });
  const merged = allItems.reduce((n, i) => n + (i.mergedCount || 0), 0);
  $('#library-count').textContent = `${shown.length} ${shown.length === 1 ? 'quiz' : 'quizzes'}${merged ? `, ${merged} duplicate${merged === 1 ? '' : 's'} merged` : ''}`;
  if (!shown.length) {
    ui.libraryGrid.innerHTML = emptyPanel('Nothing at this level yet', 'Search a topic and D’Ai will write one.');
    refreshIcons(ui.libraryGrid);
    return;
  }
  fillGrid(ui.libraryGrid, shown);
}

async function renderLibrary() {
  if (!allItems.length) ui.libraryGrid.innerHTML = '<div class="status-panel" style="grid-column:1/-1"><span class="spin-loader" style="width:26px;height:26px;border-width:3px" aria-hidden="true"></span><strong>Loading quizzes…</strong></div>';
  try {
    allItems = await loadLibrary();
    if (!allItems.length) {
      ui.libraryGrid.innerHTML = emptyPanel('No quizzes yet', 'Search for any topic and D’Ai will write one.');
      refreshIcons(ui.libraryGrid);
      return;
    }
    renderHub();
  } catch (error) {
    console.error('[library]', error);
    ui.libraryGrid.innerHTML = errorPanel('Could not load the library', 'Check your connection and refresh.');
    refreshIcons(ui.libraryGrid);
  }
}

function startPlaceholderCycle() {
  let i = 0;
  setInterval(() => {
    if (document.activeElement === ui.input || ui.input.value) return;
    i = (i + 1) % PLACEHOLDERS.length;
    ui.input.placeholder = `Try “${PLACEHOLDERS[i]}”`;
  }, 2600);
}

function init() {
  ui.form.addEventListener('submit', handleSearch);
  $('#back-to-library').addEventListener('click', () => { ui.input.value = ''; showLibraryView(); });
  $('#create-quiz-btn').addEventListener('click', () => openBuilder(null, { mode: 'create' }));
  document.querySelectorAll('[data-prompt]').forEach((chip) => chip.addEventListener('click', () => {
    ui.input.value = chip.dataset.prompt;
    handleSearch();
  }));
  document.querySelectorAll('#diff-filter .seg-btn').forEach((b) => b.addEventListener('click', () => { filters.difficulty = b.dataset.diff; renderHub(); }));
  document.addEventListener('dquest:library-changed', () => renderLibrary());
  startPlaceholderCycle();
  renderLibrary();
  refreshIcons();
}

window.addEventListener('error', (e) => console.warn('[dquest]', e.message));
init();

// D'Ai bridge: lets the D'Ai Apps sidebar open a topic directly (?q=topic) or by message.
(function daiBridge() {
  const run = (q) => {
    const topic = String(q || '').trim().slice(0, 200);
    if (!topic) return;
    ui.input.value = topic;
    handleSearch();
  };
  try { run(new URLSearchParams(location.search).get('q')); } catch { /* ignore */ }
  window.addEventListener('message', (ev) => {
    if (!/^https:\/\/(ai\.d-verse\.in|d-ai[\w-]*\.vercel\.app)$/.test(ev.origin)) return;
    if (ev.data && ev.data.type === 'dai:quest' && ev.data.topic) run(ev.data.topic);
  });
})();
