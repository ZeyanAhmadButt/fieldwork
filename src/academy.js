import { cards, downloadCsv, escape, isoToday, number, page, panel, table } from './ui.js';

const storageKey = 'fieldwork.academy.v1';
const tabs = ['Overview', 'Students', 'Attendance', 'Fees', 'Results', 'Reports'];
const idOf = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const today = isoToday();
const demoNames = ['Amina Khan', 'Bilal Ahmed', 'Sara Ali', 'Zain Malik', 'Noor Shah', 'Omar Raza', 'Hania Iqbal', 'Ali Hassan'];
const demoStudents = demoNames.map((name, i) => ({ id: 'AC-' + (101 + i), name, group: i < 4 ? 'Grade 9' : 'Grade 10', fee: i < 4 ? 5000 : 6000 }));
const sample = {
  students: demoStudents,
  attendance: demoStudents.map(({ id }, i) => ({ id, date: today, status: i === 2 ? 'Absent' : i === 6 ? 'Late' : 'Present' })),
  payments: demoStudents.slice(0, 6).map(({ id, fee }, i) => ({ id, date: today, period: today.slice(0, 7), amount: i === 4 ? 2500 : fee })),
  results: demoStudents.map(({ id }, i) => ({ id, term: 'Term 1', subject: 'Mathematics', marks: 66 + i * 4, outOf: 100 })),
};

let database;
let saved = true;
try { database = JSON.parse(localStorage.getItem(storageKey)); } catch { saved = false; }
database ||= structuredClone(sample);
let tab = 'Overview', selectedDate = today, selectedPeriod = today.slice(0, 7), search = '', message = '';
const paid = (id, period) => database.payments.reduce((sum, payment) =>
  sum + (payment.id === id && payment.period === period ? Math.round(payment.amount * 100) : 0), 0) / 100;
const rs = value => `PKR ${number(value, 2)}`;
const mark = (label, tone = '') => `<span class="pill ${tone}">${escape(label)}</span>`;
const studentOptions = () => database.students.map(student => `<option value="${escape(student.id)}">${escape(student.name)} · ${escape(student.id)}</option>`).join('');

function save(update) {
  const next = structuredClone(database);
  update(next);
  database = next;
  try { localStorage.setItem(storageKey, JSON.stringify(database)); saved = true; }
  catch { saved = false; }
}

function summarize(date, period) {
  const attendance = database.attendance.filter(row => row.date === date);
  const attended = attendance.filter(row => row.status === 'Present' || row.status === 'Late').length;
  const fees = database.students.reduce((sum, student) => sum + paid(student.id, period), 0);
  const outstanding = database.students.reduce((sum, student) => sum + Math.max(0, student.fee - paid(student.id, period)), 0);
  return { attendance, attended, fees, outstanding };
}

function studentTable(students) {
  return table(['Student', 'Student ID', 'Class', 'Monthly fee', ''], students.map(student => [
    escape(student.name), escape(student.id), escape(student.group), rs(student.fee),
    `<button class="text-button" data-edit-student="${escape(student.id)}">Edit<span class="sr-only"> ${escape(student.name)}</span></button>`,
  ]));
}

function studentForm(student) {
  return `<form id="student-form" class="form-stack" data-id="${escape(student?.id || '')}">
    <label>Student name<input name="name" value="${escape(student?.name || '')}" required maxlength="80"></label>
    <label>Class<input name="group" value="${escape(student?.group || '')}" required maxlength="40" placeholder="Grade 9"></label>
    <label>Monthly fee (PKR)<input name="fee" value="${student?.fee ?? ''}" type="number" min="0" max="10000000" step=".01" required></label>
    <button class="primary" type="submit">${student ? 'Save student' : 'Add student'}</button>
  </form>`;
}

function attendanceScreen() {
  const marks = new Map(database.attendance.filter(row => row.date === selectedDate).map(row => [row.id, row.status]));
  const rows = database.students.map(student => [escape(student.name), escape(student.group),
    `<select name="${escape(student.id)}" aria-label="Attendance for ${escape(student.name)}">${['Unmarked', 'Present', 'Late', 'Absent', 'Excused'].map(status =>
      `<option ${marks.get(student.id) === status ? 'selected' : ''}>${status}</option>`).join('')}</select>`]);
  return panel('Daily attendance', 'Choose a date and save the complete register.', `<div class="toolbar inner"><label>Date<input id="academy-date" type="date" value="${selectedDate}" required></label></div>
    <form id="attendance-form">${table(['Student', 'Class', 'Status'], rows)}<div class="form-footer"><button class="primary">Save attendance</button></div></form>`);
}

function feesScreen() {
  const rows = database.students.map(student => {
    const received = paid(student.id, selectedPeriod);
    const balance = Math.max(0, student.fee - received);
    return [escape(student.name), rs(student.fee), rs(received), rs(balance), balance ? mark(received ? 'Partial' : 'Due', 'amber') : mark('Settled', 'good')];
  });
  const history = database.payments.filter(payment => payment.period === selectedPeriod).toSorted((a, b) => b.date.localeCompare(a.date));
  const names = new Map(database.students.map(student => [student.id, student.name]));
  return `<div class="split wider">${panel('Monthly fee register', 'Balances use each student’s current monthly fee.', `
    <div class="toolbar inner"><label>Fee month<input id="academy-period" type="month" value="${selectedPeriod}" required></label></div>${table(['Student', 'Fee', 'Received', 'Balance', 'Status'], rows)}`)}
    ${panel('Record payment', 'Payments are added to the selected fee month.', `<form id="payment-form" class="form-stack">
      <label>Student<select name="id" required>${studentOptions()}</select></label>
      <label>Payment date<input name="date" type="date" value="${today}" required></label>
      <label>Amount (PKR)<input name="amount" type="number" min=".01" step=".01" max="10000000" required></label>
      <button class="primary">Record payment</button></form>`)}</div>` +
    panel('Payment history', `Recorded payments for ${selectedPeriod}.`, table(['Date', 'Student', 'Amount'], history.map(payment => [
      escape(payment.date), escape(names.get(payment.id)), escape(rs(payment.amount)),
    ])));
}

function resultsScreen() {
  const names = new Map(database.students.map(student => [student.id, student.name]));
  return `<div class="split wider">${panel('Gradebook', 'Results are grouped by student, term and subject.',
    table(['Student', 'Term', 'Subject', 'Marks', 'Percent'], database.results.map(row => [
      escape(names.get(row.id)), escape(row.term), escape(row.subject), `${number(row.marks, 2)} / ${number(row.outOf, 2)}`, `${number(row.marks / row.outOf * 100, 1)}%`,
    ])))}${panel('Save a result', 'Saving the same student, term and subject updates the existing result.', `<form id="result-form" class="form-stack">
      <label>Student<select name="id" required>${studentOptions()}</select></label>
      <label>Term<input name="term" required maxlength="50" placeholder="Term 1"></label>
      <label>Subject<input name="subject" required maxlength="60" placeholder="Mathematics"></label>
      <div class="fields"><label>Marks<input name="marks" type="number" min="0" step=".01" required></label>
      <label>Out of<input name="outOf" type="number" min=".01" step=".01" value="100" required></label></div>
      <button class="primary">Save result</button></form>`)}</div>`;
}

function overview(report) {
  const { attendance, attended, fees, outstanding } = summarize(selectedDate, selectedPeriod);
  const totals = cards([['Students', number(database.students.length), 'Active records'], ['Attendance', attendance.length ? `${number(attended / attendance.length * 100, 1)}%` : '—', `${attendance.length} marked · ${selectedDate}`],
    ['Fees received', rs(fees), selectedPeriod], ['Fees outstanding', rs(outstanding), selectedPeriod]]);
  const classes = Array.from(Map.groupBy(database.students, student => student.group), ([group, students]) => [
    escape(group), number(students.length), escape(rs(students.reduce((sum, student) => sum + student.fee, 0))),
  ]);
  return totals + `<div class="split wider">${panel('Class summary', 'Student counts and monthly fees by class.', table(['Class', 'Students', 'Monthly fees'], classes))}
    ${panel(report ? 'Download reports' : 'Administration', report ? 'Export records as CSV files for offline reporting.' : 'Manage daily records and export administration reports.',
      report ? `<div class="form-stack"><label>Attendance date<input id="academy-date" value="${selectedDate}" type="date"></label>
        <label>Fee month<input id="academy-period" value="${selectedPeriod}" type="month"></label>
        <button class="secondary" data-report="attendance">Export attendance</button><button class="secondary" data-report="fees">Export fees</button>
        <button class="secondary" data-report="results">Export results</button><button class="secondary" data-report="students">Export student records</button></div>` :
        '<div class="form-stack"><button class="secondary" data-tab="Attendance">Take attendance</button><button class="secondary" data-tab="Fees">Open fee register</button><button class="secondary" data-tab="Reports">View reports</button></div>')}</div>`;
}

function exportReport(kind) {
  let headers, rows;
  if (kind === 'attendance') {
    headers = ['Date', 'Student ID', 'Student', 'Class', 'Status'];
    const marks = new Map(database.attendance.filter(row => row.date === selectedDate).map(row => [row.id, row.status]));
    rows = database.students.map(student => [selectedDate, student.id, student.name, student.group, marks.get(student.id) || 'Unmarked']);
  } else if (kind === 'fees') {
    headers = ['Month', 'Student ID', 'Student', 'Monthly fee (PKR)', 'Received (PKR)', 'Balance (PKR)'];
    rows = database.students.map(student => {
      const received = paid(student.id, selectedPeriod);
      return [selectedPeriod, student.id, student.name, student.fee, received, Math.max(0, student.fee - received)];
    });
  } else if (kind === 'results') {
    const names = new Map(database.students.map(student => [student.id, student.name]));
    headers = ['Student ID', 'Student', 'Term', 'Subject', 'Marks', 'Out of', 'Percent'];
    rows = database.results.map(row => [row.id, names.get(row.id), row.term, row.subject, row.marks, row.outOf, row.marks / row.outOf * 100]);
  } else {
    headers = ['Student ID', 'Student', 'Class', 'Monthly fee (PKR)'];
    rows = database.students.map(student => [student.id, student.name, student.group, student.fee]);
  }
  downloadCsv(`academy-${kind}.csv`, headers, rows);
}

export function academy(root) {
  let editing = null;
  const filtered = () => database.students.filter(student =>
    [student.name, student.id, student.group].some(value => value.toLowerCase().includes(search.toLowerCase())));
  function render() {
    const body = {
      Overview: () => overview(false), Reports: () => overview(true),
      Students: () => `<div class="split wider">${panel('Student directory', 'Find and manage student records.', `
        <div class="toolbar inner"><label>Search<input id="student-search" type="search" value="${escape(search)}" placeholder="Name, ID or class"></label></div>
        <div id="student-list">${studentTable(filtered())}</div>`)}
        ${panel(editing ? 'Edit student' : 'New student', '', studentForm(editing) + (editing ? '<button id="cancel-edit" class="text-button">Cancel edit</button>' : ''))}</div>`,
      Attendance: attendanceScreen, Fees: feesScreen, Results: resultsScreen,
    };
    root.innerHTML = page({ section: 'Smart Academy', title: 'Smart Academy Management System',
      summary: 'Manage student records, attendance, fees, results and administrative reports.' }) +
      `<nav class="tabs" aria-label="Academy sections">${tabs.map(name => `<button data-tab="${name}" ${tab === name ? 'aria-current="page"' : ''}>${name}</button>`).join('')}</nav>
      <p class="notice ${message || !saved ? '' : 'quiet'}" role="status">${escape(!saved ? 'Browser storage is unavailable. Changes are currently held in memory.' :
      message || 'Sample records and changes stay in this browser. Use fictional student records in this demo.')}</p>${body[tab]()}`;
    root.querySelectorAll('[data-tab]').forEach(button => { button.onclick = () => {
      tab = button.dataset.tab; message = ''; editing = null; render();
      root.querySelector(`.tabs [data-tab="${tab}"]`).focus();
    }; });
    root.querySelectorAll('[data-report]').forEach(button => { button.onclick = () => exportReport(button.dataset.report); });
    root.querySelector('#student-list')?.addEventListener('click', event => {
      const edit = event.target.closest('[data-edit-student]');
      if (!edit) return;
      editing = database.students.find(student => student.id === edit.dataset.editStudent);
      render();
      root.querySelector('#student-form input').focus();
    });
    root.querySelector('#student-search')?.addEventListener('input', event => {
      search = event.target.value;
      root.querySelector('#student-list').innerHTML = studentTable(filtered());
    });
    root.querySelector('#cancel-edit')?.addEventListener('click', () => { editing = null; render(); });
    root.querySelector('#academy-date')?.addEventListener('change', event => {
      if (event.target.value) selectedDate = event.target.value;
      message = ''; render(); root.querySelector('#academy-date').focus();
    });
    root.querySelector('#academy-period')?.addEventListener('change', event => {
      if (event.target.value) selectedPeriod = event.target.value;
      message = ''; render(); root.querySelector('#academy-period').focus();
    });
    root.querySelector('#student-form')?.addEventListener('submit', event => {
      event.preventDefault();
      const { name, group, fee } = Object.fromEntries(new FormData(event.target));
      if (!name.trim() || !group.trim()) { message = 'Enter a student name and class.'; root.querySelector('.notice').textContent = message; return; }
      const record = { id: event.target.dataset.id || 'AC-' + idOf().slice(0, 8), name: name.trim(), group: group.trim(), fee: Number(fee) };
      save(next => {
        const index = next.students.findIndex(student => student.id === record.id);
        if (index < 0) next.students.push(record);
        else next.students[index] = record;
      });
      editing = null; search = ''; message = 'Student record saved.'; render();
    });
    root.querySelector('#attendance-form')?.addEventListener('submit', event => {
      event.preventDefault();
      const entries = Array.from(new FormData(event.target)).filter(([, status]) => status !== 'Unmarked');
      save(next => {
        next.attendance = next.attendance.filter(row => row.date !== selectedDate);
        next.attendance.push(...entries.map(([id, status]) => ({ id, date: selectedDate, status })));
      });
      message = `Saved ${entries.length} attendance mark(s) for ${selectedDate}.`; render();
    });
    root.querySelector('#payment-form')?.addEventListener('submit', event => {
      event.preventDefault();
      const { id, date, amount } = Object.fromEntries(new FormData(event.target));
      const balance = Math.round((database.students.find(student => student.id === id).fee - paid(id, selectedPeriod)) * 100);
      if (Math.round(Number(amount) * 100) > balance) {
        root.querySelector('.notice').textContent = 'The payment exceeds the outstanding monthly fee.';
        return;
      }
      save(next => next.payments.push({ id, date, period: selectedPeriod, amount: Number(amount) }));
      message = `Payment recorded for ${selectedPeriod}.`; render();
    });
    root.querySelector('#result-form')?.addEventListener('submit', event => {
      event.preventDefault();
      const { id, term, subject, marks, outOf } = Object.fromEntries(new FormData(event.target));
      if (!term.trim() || !subject.trim() || Number(marks) > Number(outOf)) {
        root.querySelector('.notice').textContent = 'Enter a term and subject. Marks must be within the total.';
        return;
      }
      const record = { id, term: term.trim(), subject: subject.trim(), marks: Number(marks), outOf: Number(outOf) };
      save(next => {
        const index = next.results.findIndex(row => row.id === id && row.term.toLowerCase() === record.term.toLowerCase()
          && row.subject.toLowerCase() === record.subject.toLowerCase());
        if (index < 0) next.results.push(record);
        else next.results[index] = record;
      });
      message = 'Result saved.'; render();
    });
  }
  render();
}
