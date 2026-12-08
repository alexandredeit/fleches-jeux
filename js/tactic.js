/* ----- Tactic : cut-throat sur les cases 11 à 20, plus le double et le triple ----- */

const TAC_NUMS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TAC_TARGETS = TAC_NUMS.concat(['DBL', 'TRP']);   // 'DBL' et 'TRP' : doubles et triples de n'importe quel chiffre
const TAC_COLORS = ['#FF5C4D', '#3FD29A', '#F2B84B', '#7AA7FF', '#E58AE5', '#9BE564'];
const TAC_DESC = 'Cases 11 à 20, plus une case « Double » et une case « Triple ». Sur 11 à 20 : simple = 1 marque, double = 2, triple = 3. Une case est fermée à 3 marques ; les marques en trop rapportent des points aux adversaires qui ne l’ont pas encore fermée. Pour un double ou un triple, une fenêtre demande si la fléchette va sur le chiffre (deux ou trois marques) ou sur la case Double ou Triple (une marque). Ces deux cases ne rapportent pas de points. Gagne celui qui ferme toutes les cases avec le moins de points.';

let tacCfg = { names: ['Joueur 1', 'Joueur 2'] };
let tc = null;

const tacLabel = t => (t === 'DBL' ? 'Double' : t === 'TRP' ? 'Triple' : String(t));
const tacValue = t => (typeof t === 'number' ? t : 0);
const tacColor = q => TAC_COLORS[q % TAC_COLORS.length];

function buildTacKeys() {
  $('tkeys').innerHTML = TAC_NUMS.map(n => `<button class="key" data-n="${n}">${n}</button>`).join('');
}

// Ajoute m marques sur la case ti du joueur p ; les marques en trop donnent des points aux adversaires ouverts
function tacHit(p, ti, m) {
  const t = tc.targets[ti];
  const a = tc.marks[p][ti];
  const used = Math.min(m, Math.max(0, 3 - a));
  const excess = m - used;
  tc.marks[p][ti] = a + m;
  const open = tc.names.map((_, q) => q).filter(q => q !== p && tc.marks[q][ti] < 3);
  if (excess <= 0 || open.length === 0) return 0;
  const pts = tacValue(t) * excess;
  if (pts === 0) return 0;
  open.forEach(q => { tc.points[q] += pts; });
  return pts;
}

function checkTacWin() {
  for (let p = 0; p < tc.names.length; p++) {
    if (!tc.targets.every((_, ti) => tc.marks[p][ti] >= 3)) continue;
    const others = tc.points.filter((_, q) => q !== p);
    if (others.every(o => tc.points[p] <= o)) { tc.winner = p; return; }
  }
}

function newTactic() {
  const names = tacCfg.names.map((n, i) => n.trim() || `Joueur ${i + 1}`);
  tacCfg.names = names;
  tc = {
    names,
    targets: TAC_TARGETS.slice(),
    marks: names.map(() => TAC_TARGETS.map(() => 0)),
    points: names.map(() => 0),
    turn: 0,
    darts: 0,
    thrown: names.map(() => 0),
    winner: null,
    info: `${names[0]} commence.`
  };
  history = [];
  setMult(1);
  show('tgame');
  refreshTac();
}

// Une fléchette sur un chiffre (11 à 20) avec le multiplicateur m, ou null pour une fléchette ratée
function tacThrowNumber(n, m) {
  history.push(JSON.stringify(tc));
  if (history.length > 300) history.shift();
  const p = tc.turn;
  tc.thrown[p]++;
  tc.darts++;
  let text;
  if (n === null) {
    text = 'Fléchette ratée';
  } else {
    const ti = tc.targets.indexOf(n);
    const pts = tacHit(p, ti, m);
    text = `${m === 3 ? 'Triple ' : m === 2 ? 'Double ' : ''}${n} : ${Math.min(tc.marks[p][ti], 3)}/3`;
    if (pts) text += ` · +${pts} aux adversaires`;
    buzz();
  }
  tacEndDart(text);
}

// Appui sur un chiffre : avec Double ou Triple, le joueur choisit entre le chiffre et la case
function tacDart(n) {
  if (!tc || tc.winner !== null) return;
  if (n !== null && mult > 1) { openTacChoice(n, mult); return; }
  tacThrowNumber(n, 1);
}

// Case neutre « Double » ou « Triple » (key = 'DBL' ou 'TRP') : une marque, sans chiffre
function tacSpecial(key) {
  if (!tc || tc.winner !== null) return;
  history.push(JSON.stringify(tc));
  if (history.length > 300) history.shift();
  const p = tc.turn;
  tc.thrown[p]++;
  tc.darts++;
  const ti = tc.targets.indexOf(key);
  tacHit(p, ti, 1);
  buzz();
  tacEndDart(`${tacLabel(key)} : ${Math.min(tc.marks[p][ti], 3)}/3`);
}

// Fenêtre de choix : Double ou Triple sur un chiffre, ou la case correspondante
let tacPending = null;

function openTacChoice(n, m) {
  tacPending = { n, m };
  const key = m === 3 ? 'TRP' : 'DBL';
  const label = tacLabel(key);
  $('tchoiceTitle').textContent = `${label} ${n}`;
  $('tchoiceNum').textContent = `Sur le ${n} (${m} marques)`;
  $('tchoiceSpec').textContent = `Remplir la case ${label} (1 marque)`;
  $('tchoice').hidden = false;
  $('tchoiceNum').focus();
}

function closeTacChoice() {
  tacPending = null;
  $('tchoice').hidden = true;
}

function tacEndDart(text) {
  checkTacWin();
  tc.info = text;
  setMult(1);
  toast(text);
  refreshTac();
}

function tacPass() {
  if (!tc || tc.winner !== null) return;
  history.push(JSON.stringify(tc));
  tc.turn = (tc.turn + 1) % tc.names.length;
  tc.darts = 0;
  tc.info = `À ${tc.names[tc.turn]}`;
  setMult(1);
  toast(tc.info);
  refreshTac();
}

function tacUndo() {
  if (!history.length) return;
  tc = JSON.parse(history.pop());
  setMult(1);
  toast('Coup annulé');
  refreshTac();
}

function renderTactic() {
  if (!tc) return;
  const n = tc.names.length;
  const over = tc.winner !== null;
  const p = tc.turn;
  $('ttable').style.setProperty('--n', n);
  $('tturn').textContent = over ? 'Partie terminée' : `Tour : ${tc.names[p]}`;
  $('tcount').textContent = `Fléchettes ce tour : ${tc.darts}`;

  const head = '<div class="crow chead"><span></span>' + tc.names.map((nm, q) =>
    `<span class="cname${!over && q === p ? ' cur' : ''}" style="--pc:${tacColor(q)}">${esc(nm)}</span>`).join('') + '</div>';

  const rows = tc.targets.map((t, ti) => {
    const all = tc.names.every((_, q) => tc.marks[q][ti] >= 3);
    const cells = tc.names.map((_, q) => {
      const a = tc.marks[q][ti];
      const sym = a === 0 ? '·' : a === 1 ? '/' : a === 2 ? 'X' : '⊗';
      const extra = a > 3 ? `<small>+${a - 3}</small>` : '';
      return `<span class="mk${a >= 3 ? ' closed' : ''}" style="--pc:${tacColor(q)}">${sym}${extra}</span>`;
    }).join('');
    const small = typeof t === 'string' ? ' style="font-size:.8rem"' : '';
    return `<div class="crow ctr${all ? ' done' : ''}"><span class="clab"${small}>${esc(tacLabel(t))}</span>${cells}</div>`;
  }).join('');

  const pts = '<div class="crow cpts"><span class="clab">Pts</span>' + tc.points.map((v, q) =>
    `<span class="pv" style="--pc:${tacColor(q)}">${v}</span>`).join('') + '</div>';

  $('ttable').innerHTML = head + rows + pts;
  $('tinfo').textContent = tc.info || '';
  $('tmult').querySelectorAll('button').forEach(b => { b.disabled = over; });
  $('tkeys').querySelectorAll('.key').forEach(b => { b.disabled = over; });
  $('tneutral').querySelectorAll('.btn').forEach(b => { b.disabled = over; });
  $('tpass').disabled = over;
  $('tundo').disabled = !history.length;

  $('tend').hidden = !over;
  if (over) {
    const total = tc.thrown.reduce((s, x) => s + x, 0);
    $('ttitle').textContent = `${tc.names[tc.winner]} gagne !`;
    $('ttext').textContent = `Tactic · ${total} fléchettes lancées · points : ${tc.names.map((nm, q) => `${nm} ${tc.points[q]}`).join(', ')}.`;
  }
}

function refreshTac() {
  renderTactic();
  saveTac();
}

function saveTac() {
  try { localStorage.setItem(KEY, JSON.stringify({ tacCfg, tc, history })); } catch (e) {}
}

function renderTsetup() {
  $('tdesc').textContent = TAC_DESC;
  $('tplist').innerHTML = tacCfg.names.map((n, i) =>
    `<div class="prowin drag" data-row="${i}"><span class="grip" title="Glisser pour changer l’ordre" aria-label="Déplacer ce joueur">≡</span><input data-i="${i}" maxlength="18" value="${esc(n)}" aria-label="Nom du joueur ${i + 1}" autocomplete="off">`
    + (tacCfg.names.length > 2 ? `<button class="btn ghost rm" data-rm="${i}" aria-label="Retirer ce joueur">×</button>` : '')
    + '</div>').join('');
  $('taddP').disabled = tacCfg.names.length >= 6;
  $('tresume').hidden = !(tc && tc.winner === null);
}

function showTsetup() {
  show('tsetup');
  $('menu').hidden = true;
  renderTsetup();
}

/* ----- événements ----- */

$('menu').addEventListener('click', showTsetup);
$('tplist').addEventListener('input', e => {
  const i = +e.target.dataset.i;
  if (!Number.isNaN(i)) tacCfg.names[i] = e.target.value;
});
enableReorder($('tplist'), (from, to) => {
  const [moved] = tacCfg.names.splice(from, 1);
  tacCfg.names.splice(to, 0, moved);
  renderTsetup();
});
$('tplist').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]');
  if (!b) return;
  tacCfg.names.splice(+b.dataset.rm, 1);
  renderTsetup();
});
$('taddP').addEventListener('click', () => {
  if (tacCfg.names.length >= 6) return;
  tacCfg.names.push(`Joueur ${tacCfg.names.length + 1}`);
  renderTsetup();
});
$('tstart').addEventListener('click', newTactic);
$('tresume').addEventListener('click', () => { show('tgame'); renderTactic(); });
$('tkeys').addEventListener('click', e => {
  const b = e.target.closest('.key');
  if (!b || b.disabled) return;
  tacDart(+b.dataset.n);
});
$('tneutral').addEventListener('click', e => {
  const b = e.target.closest('[data-k]');
  if (!b || b.disabled) return;
  if (b.dataset.k === 'miss') tacThrowNumber(null, 1);
  else tacSpecial(b.dataset.k);
});
$('tchoiceNum').addEventListener('click', () => {
  const pd = tacPending; closeTacChoice();
  if (pd) { setMult(1); tacThrowNumber(pd.n, pd.m); }
});
$('tchoiceSpec').addEventListener('click', () => {
  const pd = tacPending; closeTacChoice();
  if (pd) { setMult(1); tacSpecial(pd.m === 3 ? 'TRP' : 'DBL'); }
});
$('tchoiceCancel').addEventListener('click', closeTacChoice);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && tacPending) closeTacChoice(); });
$('tundo').addEventListener('click', tacUndo);
$('tpass').addEventListener('click', tacPass);
$('tagain').addEventListener('click', newTactic);
$('tchange').addEventListener('click', showTsetup);

/* ----- démarrage ----- */

(function init() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (s) {
    tacCfg = s.tacCfg || tacCfg;
    tc = s.tc || null;
    history = s.history || [];
  }
  buildTacKeys();
  if (tc && tc.winner === null) { show('tgame'); renderTactic(); }
  else showTsetup();
})();
