import { esc, icon, el, openModal, refreshIcons } from '../lib/dom.js';
import { upsertLocalQuiz } from '../lib/storage.js';
import { publishQuiz, extendQuizAI, editQuizAI } from '../lib/generate.js';

const blankQuestion = () => ({ question: '', options: ['', '', '', ''], correctIndex: 0 });
const blankQuiz = () => ({
  title: 'My Quiz',
  metadata: { topic: 'Custom', difficulty: 'Medium', grade: 'All Grades', emoji: '' },
  questions: [blankQuestion()]
});

let uid = 0;

function questionBlock(q, index) {
  const blockId = ++uid;
  const group = `correct-${blockId}`;
  const options = [0, 1, 2, 3].map((i) => {
    const letter = String.fromCharCode(65 + i);
    const optId = `q-${blockId}-opt-${i}`;
    return `
      <div class="builder-opt">
        <input type="radio" name="${group}" value="${i}" ${Number(q.correctIndex) === i ? 'checked' : ''} aria-label="Mark option ${letter} as correct">
        <label for="${optId}" class="sr-only">Option ${letter}</label>
        <input id="${optId}" class="input builder-option" value="${esc(q.options?.[i] || '')}" placeholder="Option ${letter}">
      </div>`;
  }).join('');
  const qInputId = `q-${blockId}-text`;
  return el(`
    <div class="builder-q">
      <div class="builder-q-head"><b>Question ${index}</b>
        <button type="button" class="btn btn-sm btn-icon" data-remove aria-label="Remove question ${index}">${icon('trash-2')}</button>
      </div>
      <label for="${qInputId}" class="sr-only">Question ${index} text</label>
      <input id="${qInputId}" class="input builder-question" value="${esc(q.question || '')}" placeholder="Write the question prompt">
      ${options}
    </div>`);
}

// opts: { id, mode: 'create' | 'edit' | 'edit-ai', onSaved }
export function openBuilder(quiz = null, opts = {}) {
  const source = JSON.parse(JSON.stringify(quiz || blankQuiz()));
  const meta = source.metadata || {};
  const heading = opts.focusAI ? 'Extend or edit with AI' : opts.mode === 'edit-ai' ? 'Edit AI quiz' : opts.mode === 'edit' ? 'Edit quiz' : 'Create a quiz';

  const { root, close } = openModal(`
    <div class="modal-panel">
      <div class="modal-head">
        <div><h2>${heading}</h2><p>Build by hand or refine an AI draft. Save to this device or publish to the library.</p></div>
        <button type="button" class="btn btn-sm btn-icon" data-close aria-label="Close quiz editor">${icon('x')}</button>
      </div>
      <div class="modal-body">
        <div class="builder-grid">
          <div class="field wide"><label for="b-title">Quiz title</label><input id="b-title" class="input" value="${esc(source.title || '')}" placeholder="e.g. Solar System Fundamentals"></div>
          <div class="field"><label for="b-topic">Topic</label><input id="b-topic" class="input" value="${esc(meta.topic || 'Custom')}" placeholder="e.g. Science"></div>
          <div class="field"><label for="b-grade">Grade</label><input id="b-grade" class="input" value="${esc(String(meta.grade || 'All Grades'))}" placeholder="e.g. Grade 10"></div>
          <div class="field wide"><label for="b-diff">Difficulty</label>
            <select id="b-diff" class="select">${['Easy', 'Medium', 'Hard'].map((d) => `<option ${String(meta.difficulty || 'Medium') === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
          </div>
        </div>
        <section class="ai-panel" id="ai-panel" aria-label="AI helper">
          <div class="ai-head"><b>${icon('sparkles')}<span>AI helper</span></b><button type="button" id="ai-undo" class="btn btn-sm" hidden>Undo AI change</button></div>
          <div class="ai-row">
            <label for="ai-instr" class="sr-only">Instruction for AI</label>
            <input id="ai-instr" class="input" maxlength="800" placeholder="e.g. Make the questions more challenging">
            <button type="button" id="ai-edit" class="btn btn-purple">${icon('wand-2')}<span>Apply AI edit</span></button>
          </div>
          <div class="ai-row">
            <label class="ai-count" for="ai-count"><span>Questions</span><select id="ai-count" class="select">${[3, 5, 10, 15, 20].map((n) => `<option ${n === 5 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
            <button type="button" id="ai-more" class="btn">${icon('plus')}<span>Add questions</span></button>
            <button type="button" id="ai-extend" class="btn">${icon('layers')}<span>Extend quiz</span></button>
          </div>
          <p class="ai-hint">Add questions keeps the same difficulty. Extend quiz adds deeper, harder questions. Review everything before saving.</p>
        </section>
        <div id="b-status" class="builder-status" role="status"></div>
        <div id="b-questions"></div>
        <button type="button" id="b-add" class="btn btn-purple btn-block">${icon('plus')}<span>Add question</span></button>
      </div>
      <div class="modal-foot">
        <button type="button" id="b-local" class="btn">Save on this device</button>
        <button type="button" id="b-publish" class="btn btn-lime">Publish quiz</button>
        <button type="button" id="b-play" class="btn btn-ink">${icon('play')}<span>Save and play</span></button>
      </div>
    </div>`);

  const list = root.querySelector('#b-questions');
  const status = (text, kind = 'ok') => {
    const node = root.querySelector('#b-status');
    node.className = `builder-status ${kind}`;
    node.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    node.textContent = text;
  };
  const clearInvalids = () => {
    root.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
  };
  const renumber = () => list.querySelectorAll('.builder-q').forEach((block, i) => {
    block.querySelector('.builder-q-head b').textContent = `Question ${i + 1}`;
    block.querySelector('[data-remove]')?.setAttribute('aria-label', `Remove question ${i + 1}`);
  });
  const add = (q = blankQuestion()) => {
    const block = questionBlock(q, list.children.length + 1);
    block.querySelector('[data-remove]').addEventListener('click', () => { block.remove(); renumber(); });
    list.appendChild(block);
    refreshIcons(block);
  };
  (source.questions?.length ? source.questions : [blankQuestion()]).forEach(add);

  const collect = () => ({
    id: opts.id || source.id,
    suggestions: source.suggestions,
    title: root.querySelector('#b-title').value.trim(),
    metadata: {
      topic: root.querySelector('#b-topic').value.trim() || 'Custom',
      grade: root.querySelector('#b-grade').value.trim() || 'All Grades',
      difficulty: root.querySelector('#b-diff').value,
      emoji: meta.emoji || ''
    },
    questions: Array.from(list.querySelectorAll('.builder-q')).map((block) => ({
      question: block.querySelector('.builder-question').value.trim(),
      options: Array.from(block.querySelectorAll('.builder-option')).map((i) => i.value.trim()),
      correctIndex: Number(block.querySelector('input[type="radio"]:checked')?.value || 0)
    })).filter((q) => q.question && q.options.some(Boolean))
  });

  const validate = (data) => {
    clearInvalids();
    if (!data.title) {
      const titleInput = root.querySelector('#b-title');
      titleInput.setAttribute('aria-invalid', 'true');
      titleInput.focus();
      return 'Add a quiz title.';
    }
    if (!data.questions.length) {
      const firstQ = list.querySelector('.builder-question');
      if (firstQ) { firstQ.setAttribute('aria-invalid', 'true'); firstQ.focus(); }
      return 'Add at least one complete question.';
    }
    const incompleteBlock = Array.from(list.querySelectorAll('.builder-q')).find((block) => {
      const qText = block.querySelector('.builder-question').value.trim();
      const optsVals = Array.from(block.querySelectorAll('.builder-option')).map((i) => i.value.trim());
      return (qText || optsVals.some(Boolean)) && (!qText || optsVals.some((o) => !o));
    });
    if (incompleteBlock || data.questions.some((q) => q.options.length < 4 || q.options.some((o) => !o))) {
      const target = incompleteBlock?.querySelector('.builder-question:placeholder-shown, .builder-option:placeholder-shown')
        || Array.from(incompleteBlock?.querySelectorAll('.input') || []).find((inp) => !inp.value.trim());
      if (target) { target.setAttribute('aria-invalid', 'true'); target.focus(); }
      return 'Fill in all four answer options for each question.';
    }
    return null;
  };

  const saveLocal = () => {
    const data = collect();
    const problem = validate(data);
    if (problem) { status(problem, 'err'); return null; }
    const item = upsertLocalQuiz(data, opts.id || data.id);
    status('Saved on this device.', 'ok');
    document.dispatchEvent(new CustomEvent('dquest:library-changed'));
    return item;
  };

  // ---- AI helper: results land in the form for review, nothing is saved until you save.
  let undoState = null;
  const aiButtons = ['#ai-edit', '#ai-more', '#ai-extend'].map((q) => root.querySelector(q));
  const instrBox = root.querySelector('#ai-instr');
  const setForm = (data) => {
    root.querySelector('#b-title').value = data.title || '';
    root.querySelector('#b-topic').value = data.metadata?.topic || 'Custom';
    root.querySelector('#b-grade').value = String(data.metadata?.grade || 'All Grades');
    root.querySelector('#b-diff').value = ['Easy', 'Medium', 'Hard'].includes(data.metadata?.difficulty) ? data.metadata.difficulty : 'Medium';
    list.replaceChildren();
    (data.questions?.length ? data.questions : [blankQuestion()]).forEach((q) => add(q));
  };
  const runAI = async (label, work) => {
    const current = collect();
    const problem = validate(current);
    if (problem) { status(`Finish the quiz first. ${problem}`, 'err'); return; }
    aiButtons.forEach((b) => { b.disabled = true; });
    status(`${label}…`, 'busy');
    try {
      const result = await work(current);
      undoState = current;
      root.querySelector('#ai-undo').hidden = false;
      result(current);
    } catch (error) {
      status(error.message || 'The AI request failed. Try again.', 'err');
    } finally {
      aiButtons.forEach((b) => { b.disabled = false; });
    }
  };
  const extend = (style, label) => runAI(label, async (current) => {
    const count = Number(root.querySelector('#ai-count').value) || 5;
    const fresh = await extendQuizAI(current, { count, style, instruction: instrBox.value.trim() });
    return (cur) => {
      fresh.forEach((q) => add(q));
      status(`Added ${fresh.length} questions (${cur.questions.length + fresh.length} total). Review them, then save.`, 'ok');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    };
  });
  root.querySelector('#ai-more').addEventListener('click', () => extend('more', 'Writing more questions'));
  root.querySelector('#ai-extend').addEventListener('click', () => extend('deeper', 'Extending the quiz'));
  root.querySelector('#ai-edit').addEventListener('click', () => {
    const instruction = instrBox.value.trim();
    if (!instruction) {
      instrBox.setAttribute('aria-invalid', 'true');
      status('Enter what you want the AI to change first.', 'err');
      instrBox.focus();
      return;
    }
    instrBox.removeAttribute('aria-invalid');
    runAI('Editing with AI', async (current) => {
      const edited = await editQuizAI(current, instruction);
      return () => { setForm({ ...edited }); status('AI edit applied. Review it, then save or undo.', 'ok'); instrBox.value = ''; };
    });
  });
  root.querySelector('#ai-undo').addEventListener('click', () => {
    if (!undoState) return;
    setForm(undoState); undoState = null;
    root.querySelector('#ai-undo').hidden = true;
    status('AI change undone.', 'ok');
  });
  if (opts.focusAI) setTimeout(() => instrBox.focus({ preventScroll: false }), 50);

  root.querySelector('#b-add').addEventListener('click', () => add());
  root.querySelector('#b-local').addEventListener('click', saveLocal);
  root.querySelector('#b-play').addEventListener('click', () => {
    const item = saveLocal();
    if (item) window.location.href = `player.html?id=${encodeURIComponent(item.id)}`;
  });
  root.querySelector('#b-publish').addEventListener('click', async () => {
    const data = collect();
    const problem = validate(data);
    if (problem) { status(problem, 'err'); return; }
    status('Publishing quiz…', 'busy');
    try {
      const saved = await publishQuiz(data);
      if (saved.duplicate && !saved.updated) {
        status('A quiz with this title and topic is already published. Change the title to publish a new copy, or save it on this device.', 'err');
        return;
      }
      status(saved.updated ? 'Published. Existing quiz updated with your new questions.' : 'Quiz published.', 'ok');
      document.dispatchEvent(new CustomEvent('dquest:library-changed'));
    } catch (error) {
      status(`Unable to publish: ${error.message}`, 'err');
    }
  });
  return { close };
}
