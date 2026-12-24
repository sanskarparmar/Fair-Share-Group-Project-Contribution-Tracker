const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const levels = {1: 'Easy', 2: 'Medium', 3: 'Hard'};
let data = {members: [], tasks: []};
try { data = JSON.parse(localStorage.getItem('fairshare')) || data; } catch (e) {}

// A task earns points only when done, confirmed and not disputed
const points = t => t.status === 'Done' && t.by && !t.disputed ? t.hours * t.level : 0;
const sum = list => list.reduce((a, b) => a + b, 0);
const options = list => list.map(n => `<option>${esc(n)}</option>`).join('');

function render() {
  try { localStorage.setItem('fairshare', JSON.stringify(data)); } catch (e) {}
  const {members, tasks} = data;
  $('team').textContent = members.join(', ') || 'Add at least two members.';
  const owner = $('owner').value, filter = $('filter').value;
  $('owner').innerHTML = '<option value="">Done by…</option>' + options(members);
  $('filter').innerHTML = '<option value="">Everyone</option>' + options(members);
  $('owner').value = owner;
  $('filter').value = filter;

  const scores = members.map(m => sum(tasks.filter(t => t.owner === m).map(points)));
  const total = sum(scores);
  const shares = scores.map(s => total ? s / total * 100 : 0);
  let verdict = 'No confirmed work yet.';
  if (total && members.length > 1) {
    const top = Math.max(...shares);
    if (top > 160 / members.length) verdict = 'One person is carrying the team';
    else if (top - Math.min(...shares) > 20) verdict = 'Uneven';
    else verdict = 'Balanced';
  }
  $('meter').textContent = verdict;
  $('chart').innerHTML = members.map((m, i) =>
    `<div>${esc(m)}: ${shares[i].toFixed(0)}% (${scores[i]} points)</div><div class="bar" style="width:${shares[i]}%"></div>`).join('');

  // Suggest whoever has the lightest load, counting unfinished tasks too
  const load = m => sum(tasks.filter(t => t.owner === m).map(t => t.hours * t.level));
  $('next').textContent = members.length > 1
    ? 'Give the next task to: ' + [...members].sort((a, b) => load(a) - load(b))[0] : '';

  $('board').innerHTML = tasks.map((t, i) => {
    if (filter && t.owner !== filter) return '';
    const state = t.disputed ? `Disputed by ${esc(t.disputed)}` : t.by ? `Confirmed by ${esc(t.by)}` : 'Not confirmed';
    const review = t.status !== 'Done' ? '' : `
      <select id="who${i}" aria-label="Reviewer">${options(members.filter(m => m !== t.owner))}</select>
      <button data-act="confirm" data-i="${i}">Confirm</button>
      <button data-act="dispute" data-i="${i}">Dispute</button>`;
    return `<div class="task"><b>${esc(t.owner)}</b>: ${esc(t.title)}<br>
      ${t.hours} h, ${levels[t.level]}, ${state}, ${points(t)} points<br>
      <select data-act="status" data-i="${i}" aria-label="Status">
      ${['To do', 'In progress', 'Done'].map(s => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}
      </select>${review}</div>`;
  }).join('') || '<p>No tasks yet.</p>';
}

$('addMember').onclick = () => {
  const name = $('name').value.trim();
  const taken = data.members.some(m => m.toLowerCase() === name.toLowerCase());
  $('error').textContent = '';
  if (name.length < 2 || taken) {
    $('team').textContent = 'Enter a new name with at least 2 characters.';
    return;
  }
  data.members.push(name);
  $('name').value = '';
  render();
};

$('addTask').onclick = () => {
  const title = $('title').value.trim(), owner = $('owner').value;
  const hours = Number($('hours').value);
  let error = '';
  if (data.members.length < 2) error = 'Add at least two members first.';
  else if (title.length < 3) error = 'Task needs at least 3 characters.';
  else if (!owner) error = 'Choose who is doing the task.';
  else if (!(hours > 0 && hours <= 100)) error = 'Hours must be above 0 and at most 100.';
  $('error').textContent = error;
  if (error) return;
  data.tasks.push({title, owner, hours, level: Number($('level').value), status: 'To do', by: '', disputed: ''});
  $('title').value = $('hours').value = '';
  render();
};

$('board').onclick = e => {
  const {act, i} = e.target.dataset;
  if (act !== 'confirm' && act !== 'dispute') return;
  const who = $('who' + i).value;
  data.tasks[i].by = act === 'confirm' ? who : '';
  data.tasks[i].disputed = act === 'dispute' ? who : '';
  render();
};

$('board').onchange = e => {
  if (e.target.dataset.act !== 'status') return;
  Object.assign(data.tasks[e.target.dataset.i], {status: e.target.value, by: '', disputed: ''});
  render();
};

$('filter').onchange = render;

let armed = false;
$('reset').onclick = () => {
  if (!armed) { armed = true; $('reset').textContent = 'Tap again to clear'; return; }
  data = {members: [], tasks: []};
  armed = false;
  $('reset').textContent = 'Clear all data';
  render();
};
render();
