// Solo quiz state machine: start, question, options, lock, reveal, finish.
import { esc, icon, refreshIcons, topicIconName } from '../lib/dom.js';
import { generateQuiz, suggestNextAI, extendQuizAI } from '../lib/generate.js';
import { generationCard } from '../views/generation.js';
import { cacheQuiz } from '../lib/storage.js';
import { pickSuggestions, nextHeading, fallbackPool } from '../lib/suggest.js';

const TIME_PER_QUESTION = 30;
const LOCK_MS = 1800;
const POINTS = 1000;
const LETTERS = ['A', 'B', 'C', 'D'];

export function createGame({ stage, hud, audio, quiz }) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  const s = { index: 0, score: 0, correct: 0, phase: 'start', picked: null, timer: null, left: TIME_PER_QUESTION };

  const onKey = (event) => {
    if (s.phase === 'ready' && (event.code === 'Space' || event.code === 'ArrowRight')) { event.preventDefault(); revealOptions(); }
    else if (s.phase === 'options' && /^[1-4]$/.test(event.key)) pick(Number(event.key) - 1);
    else if (s.phase === 'revealed' && (event.code === 'Enter' || event.code === 'ArrowRight')) next();
  };

  function setHud() {
    const total = questions.length;
    hud.progress.textContent = s.phase === 'start' || s.phase === 'done' ? `${total} ${total === 1 ? 'question' : 'questions'}` : `Question ${s.index + 1} of ${total}`;
    hud.score.textContent = s.score.toLocaleString();
    const ratio = total ? Math.min(s.index + (s.phase === 'revealed' || s.phase === 'done' ? 1 : 0), total) / total : 0;
    hud.bar.style.setProperty('--progress', String(ratio));
    hud.bar.parentElement?.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  function render(html) {
    stage.innerHTML = html;
    refreshIcons(stage);
    setHud();
  }

  function start({ auto = false } = {}) {
    s.phase = 'start';
    const topicIcon = topicIconName(quiz.metadata?.topic, quiz.title);
    render(`
      <section class="screen center animate-slideUp">
        <div class="hero-badge" aria-hidden="true">${icon(topicIcon)}</div>
        <h1 class="screen-title">${esc(quiz.title || 'Quiz')}</h1>
        <p class="screen-sub">${questions.length} ${questions.length === 1 ? 'question' : 'questions'}. 30 seconds each. Every correct answer earns ${POINTS.toLocaleString()} points.</p>
        <div class="screen-actions">
          <button id="go" class="btn btn-lime btn-big" type="button">${icon('play')}<span>Start quiz</span></button>
          <a class="btn" href="index.html">${icon('home')}<span>Home</span></a>
        </div>
        <p class="tip">Keyboard shortcuts: press 1 to 4 to answer, Space to reveal options.</p>
      </section>`);
    document.getElementById('go').addEventListener('click', () => {
      audio.play('intro');
      s.index = 0; s.score = 0; s.correct = 0;
      intro();
    });
    // Arrived from a "next quiz" button: skip the start screen.
    if (auto) document.getElementById('go').click();
  }

  function intro() {
    s.phase = 'intro';
    render(`<section class="screen center"><div class="q-badge pop" aria-hidden="true">${s.index + 1}</div><p class="screen-sub">Question ${s.index + 1} of ${questions.length}</p></section>`);
    setTimeout(() => { audio.stop('intro'); showQuestion(); }, 1100);
  }

  function showQuestion() {
    const q = questions[s.index];
    s.phase = 'ready'; s.picked = null; s.left = TIME_PER_QUESTION;
    audio.play('incoming');
    render(`
      <section class="screen play animate-slideUp">
        <div class="q-card"><span class="q-num">Q${s.index + 1}</span><h2 class="q-text">${esc(q.question)}</h2></div>
        <div id="timer" class="timer-wrap" hidden>
          <div class="timer" id="timer-box" role="timer" aria-label="Seconds remaining">
            <span id="timer-text">${TIME_PER_QUESTION}</span>
            <span class="timer-flag">${icon('alert-triangle')}<span>Hurry</span></span>
          </div>
        </div>
        <div id="options" class="options is-hidden">
          ${(q.options || []).map((opt, i) => `
            <button class="opt" data-i="${i}" type="button">
              <b>${LETTERS[i]}</b>
              <span class="opt-label">${esc(opt)}</span>
              <span class="opt-state"></span>
            </button>`).join('')}
        </div>
        <div id="foot" class="foot">
          <button id="reveal" class="btn btn-secondary btn-big" type="button">${icon('eye')}<span>Reveal options</span></button>
        </div>
      </section>`);
    document.getElementById('reveal').addEventListener('click', revealOptions);
    stage.querySelectorAll('.opt').forEach((btn) => btn.addEventListener('click', () => pick(Number(btn.dataset.i))));
  }

  function revealOptions() {
    if (s.phase !== 'ready') return;
    s.phase = 'options';
    audio.pause('incoming');
    audio.play('clock', true);
    document.getElementById('options').classList.remove('is-hidden');
    document.getElementById('timer').hidden = false;
    document.getElementById('foot').innerHTML = '';
    tick();
  }

  function tick() {
    const text = document.getElementById('timer-text');
    const ring = document.getElementById('timer-box');
    clearInterval(s.timer);
    s.timer = setInterval(() => {
      s.left -= 1;
      if (text) text.textContent = s.left;
      if (ring) ring.classList.toggle('is-low', s.left <= 5);
      if (s.left <= 0) { clearInterval(s.timer); timeUp(); }
    }, 1000);
  }

  function mark(i, cls, badgeHtml = '') {
    const btn = stage.querySelector(`.opt[data-i="${i}"]`);
    if (!btn) return;
    btn.classList.add(cls);
    if (badgeHtml) {
      const slot = btn.querySelector('.opt-state');
      if (slot) slot.innerHTML = badgeHtml;
    }
  }

  function pick(i) {
    if (s.phase !== 'options') return;
    clearInterval(s.timer);
    s.phase = 'locked'; s.picked = i;
    audio.pause('clock');
    audio.play('lock');
    mark(i, 'is-picked', `${icon('lock')}<span>Locked</span>`);
    stage.querySelectorAll('.opt').forEach((b) => { b.disabled = true; });
    refreshIcons(stage);
    setTimeout(reveal, LOCK_MS);
  }

  function timeUp() {
    s.phase = 'locked';
    audio.pause('clock');
    audio.play('timeup');
    stage.querySelectorAll('.opt').forEach((b) => { b.disabled = true; });
    reveal();
  }

  function reveal() {
    const q = questions[s.index];
    const right = parseInt(q.correctIndex, 10);
    s.phase = 'revealed';
    stage.querySelectorAll('.opt').forEach((b) => {
      b.classList.remove('is-picked');
      const slot = b.querySelector('.opt-state');
      if (slot) slot.innerHTML = '';
    });
    mark(right, 'is-correct', `${icon('check')}<span>Correct</span>`);
    const gotIt = s.picked === right;
    if (s.picked !== null && !gotIt) mark(s.picked, 'is-wrong', `${icon('x')}<span>Wrong</span>`);
    if (gotIt) { s.score += POINTS; s.correct += 1; }
    if (s.picked !== null || gotIt) setTimeout(() => audio.play(gotIt ? 'correct' : 'wrong'), 80);
    const last = s.index >= questions.length - 1;
    const verdictIcon = gotIt ? 'check-circle-2' : s.picked === null ? 'clock' : 'x-circle';
    const verdictText = gotIt ? `Correct! +${POINTS.toLocaleString()}` : s.picked === null ? 'Time’s up' : 'Not quite';
    document.getElementById('foot').innerHTML = `
      <p class="verdict ${gotIt ? 'good' : 'bad'}">${icon(verdictIcon)}<span>${verdictText}</span></p>
      <button id="next" class="btn btn-lime btn-big" type="button"><span>${last ? 'See results' : 'Next question'}</span>${icon('arrow-right')}</button>`;
    refreshIcons(stage);
    document.getElementById('next').addEventListener('click', next);
    setHud();
  }

  function next() {
    if (s.phase !== 'revealed') return;
    audio.stopAll();
    if (s.index < questions.length - 1) { s.index += 1; intro(); } else finish();
  }

  // Related quizzes after the result, like an "up next" shelf.
  async function showUpNext() {
    try {
      const [{ loadLibrary, playUrl, describeQuiz }, { relatedTo, recordInterest }] = await Promise.all([import('../lib/quizzes.js'), import('../lib/discover.js')]);
      const me = { id: quiz.id || '', content: quiz };
      recordInterest(me, 2);
      const more = relatedTo(me, await loadLibrary(), 3);
      const box = document.getElementById('up-next');
      if (!more.length || !box) return;
      box.innerHTML = `<h3>Up next</h3>${more.map((m) => {
        const mi = describeQuiz(m.content || {});
        return `<a class="related-item" href="${esc(playUrl(m))}">
          <span class="related-emoji" aria-hidden="true">${icon(topicIconName(mi.topic, mi.title))}</span>
          <span class="related-text">
            <b>${esc(mi.title)}</b>
            <span class="related-meta"><span>${esc(mi.topic)}</span><span>${esc(mi.difficulty)}</span><span>${mi.count} questions</span></span>
          </span>
        </a>`;
      }).join('')}`;
      box.hidden = false;
      refreshIcons(box);
    } catch { /* related quizzes are optional */ }
  }

  // "What next?" buttons. The AI offers about ten candidates; the score decides which three show.
  async function showNextButtons(pct) {
    const box = document.getElementById('next-quiz');
    if (!box) return;
    const difficulty = quiz.metadata?.difficulty || 'Medium';
    let pool = Array.isArray(quiz.suggestions) ? quiz.suggestions.filter((x) => x?.prompt) : [];
    const needFresh = pool.length < 6 || pool.every((x) => !x.kind);
    if (needFresh) {
      box.hidden = false;
      box.innerHTML = '<h3>What next?</h3><p class="next-note">Picking quizzes that fit your score…</p>';
      try {
        const fresh = await suggestNextAI(quiz);
        if (fresh.length) pool = fresh.concat(pool.filter((x) => !fresh.some((f) => f.title === x.title)));
      } catch { /* fall back below */ }
    }
    if (!pool.length) pool = fallbackPool(quiz);
    let list = pickSuggestions(pool, { pct, difficulty, count: 3 });
    if (!list.length) list = pickSuggestions(fallbackPool(quiz), { pct, difficulty, count: 3 });
    box.hidden = false;
    box.innerHTML = `<h3>${esc(nextHeading(pct))}</h3><div class="next-list">${list.map((x, i) => `
      <button type="button" class="next-btn" data-i="${i}">
        <span class="next-emoji" aria-hidden="true">${icon(topicIconName(x.title, x.prompt))}</span>
        <span class="next-text"><b>${esc(x.title)}</b></span>
        ${icon('arrow-right')}
      </button>`).join('')}</div>
      <p class="next-note" id="next-note" role="status"></p>`;
    refreshIcons(box);
    const note = box.querySelector('#next-note');
    box.querySelectorAll('.next-btn').forEach((btn) => btn.addEventListener('click', async () => {
      const choice = list[Number(btn.dataset.i)];
      box.querySelectorAll('.next-btn').forEach((b) => { b.disabled = true; });
      btn.classList.add('is-busy');
      const buildHost = document.createElement('div');
      box.append(buildHost);
      const build = generationCard(buildHost, choice.title);
      note.textContent = '';
      try {
        const item = await generateQuiz(choice.prompt, (st) => { build.stage(st); });
        build.ready(item);
        window.location.href = `player.html?id=${encodeURIComponent(item.id)}&autostart=1`;
      } catch (error) {
        box.querySelectorAll('.next-btn').forEach((b) => { b.disabled = false; });
        btn.classList.remove('is-busy');
        build.remove();
        note.textContent = error.message || 'Could not create that quiz. Try again.';
        note.classList.add('err');
      }
    }));
  }

  function finish() {
    s.phase = 'done';
    const total = questions.length;
    const pct = total ? Math.round((s.correct / total) * 100) : 0;
    const msg = pct === 100 ? 'Flawless run!' : pct >= 70 ? 'Great run!' : pct >= 40 ? 'Solid effort' : 'Keep practising';
    const badgeIcon = pct >= 70 ? 'trophy' : pct >= 40 ? 'award' : 'flame';
    render(`
      <section class="screen center animate-slideUp">
        <div class="hero-badge" aria-hidden="true">${icon(badgeIcon)}</div>
        <h1 class="screen-title">${msg}</h1>
        <div class="result-grid">
          <div class="result"><small>Score</small><b>${s.score.toLocaleString()}</b></div>
          <div class="result"><small>Correct</small><b>${s.correct}/${total}</b></div>
          <div class="result"><small>Accuracy</small><b>${pct}%</b></div>
        </div>
        <div class="screen-actions">
          <button id="again" class="btn btn-lime btn-big" type="button">${icon('rotate-ccw')}<span>Play again</span></button>
          <button id="extend-run" class="btn btn-sm" type="button">${icon('layers')}<span>Extend +5</span></button>
          <a class="btn btn-sm" href="index.html">${icon('home')}<span>Home</span></a>
        </div>
        <p id="extend-note" class="next-note" role="status"></p>
        <div id="extend-build"></div>
        <div id="next-quiz" class="next-quiz" hidden></div>
        <div id="up-next" class="up-next" hidden></div>
      </section>`);
    showNextButtons(pct);
    showUpNext();
    document.getElementById('extend-run').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const note = document.getElementById('extend-note');
      button.disabled = true;
      note.textContent = 'Five deeper questions. Your original quiz stays unchanged.';
      const build = generationCard(document.getElementById('extend-build'), quiz.metadata?.topic || quiz.title);
      build.stage('Writing new questions, without repeating this quiz…');
      try {
        const fresh = await extendQuizAI(quiz, { count: 5, style: 'deeper' });
        const id = `practice-${Date.now()}`;
        const content = { ...quiz, id, title: `${quiz.title} — Next level`, questions: fresh, suggestions: [] };
        cacheQuiz(id, content);
        build.ready({ id, content, isTemp: true });
        window.location.href = `player.html?id=${encodeURIComponent(id)}&autostart=1`;
      } catch (error) {
        build.remove();
        button.disabled = false;
        note.textContent = error.message || 'Could not extend. Try again.';
        note.classList.add('err');
      }
    });
    document.getElementById('again').addEventListener('click', () => { s.index = 0; s.score = 0; s.correct = 0; intro(); });
  }

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause('clock'); else if (s.phase === 'options') window.DQSfx?.countdown(s.left); });
  return { start };
}
