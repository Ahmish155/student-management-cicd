const form = document.getElementById('form');
const rows = document.getElementById('rows');
const message = document.getElementById('message');

function show(text, type) {
  message.textContent = text;
  message.className = type;
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function loadStudents() {
  const students = await api('/api/students');
  rows.replaceChildren(...students.map((s) => {
    const tr = document.createElement('tr');
    // textContent is used so that stored values are never treated as HTML
    for (const value of [s.id, s.roll_no, s.name, s.email, s.course, s.created_at]) {
      tr.insertCell().textContent = value;
    }
    const button = document.createElement('button');
    button.textContent = 'Delete';
    button.setAttribute('aria-label', `Delete ${s.name}`);
    button.onclick = () => removeStudent(s);
    tr.insertCell().append(button);
    return tr;
  }));
  document.getElementById('count').textContent = `(${students.length})`;
  document.getElementById('empty').hidden = students.length > 0;
}

async function removeStudent(student) {
  if (!confirm(`Delete ${student.name}?`)) return;
  try {
    await api(`/api/students/${student.id}`, { method: 'DELETE' });
    show(`${student.name} was removed.`, 'ok');
    await loadStudents();
  } catch (err) {
    show(err.message, 'error');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const student = Object.fromEntries(new FormData(form));
  try {
    await api('/api/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(student)
    });
    form.reset();
    show(`${student.name} was added.`, 'ok');
    await loadStudents();
  } catch (err) {
    show(err.message, 'error');
  }
});

api('/api/info').then((info) => { document.getElementById('container').textContent = info.container; }).catch(() => {});
loadStudents().catch((err) => show(err.message, 'error'));
