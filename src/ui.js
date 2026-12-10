export const escape = (value = '') => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export const number = (value, digits = 0) => new Intl.NumberFormat('en', {
  maximumFractionDigits: digits,
}).format(value);

export function page({ section, title, summary, actions = '' }) {
  return `<div class="topbar"><span>Portfolio / <strong>${section}</strong></span></div>
    <header class="page-header"><div><h1>${title}</h1><p>${summary}</p></div>
    <div class="actions">${actions}</div></header>`;
}

export function cards(items) {
  return `<div class="metrics">${items.map(([label, value, context], i) => `
    <article class="metric"><div class="metric-label"><span class="metric-mark mark-${i % 4}"></span>${escape(label)}</div>
      <strong>${escape(value)}</strong><small>${escape(context)}</small></article>`).join('')}</div>`;
}

export function panel(title, detail, content, extra = '') {
  return `<section class="panel ${extra}"><header><h2>${title}</h2>${detail ? `<p>${detail}</p>` : ''}</header>
    ${content}</section>`;
}

export function table(headers, rows) {
  return `<div class="table-scroll"><table><thead><tr>${headers.map(h => `<th scope="col">${escape(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">No records to display.</td></tr>`}</tbody></table></div>`;
}

export function downloadCsv(filename, headers, rows) {
  const content = [headers, ...rows].map(row => row.map(value => {
    const raw = String(value ?? '');
    const safe = typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readCsv(text) {
  const rows = [];
  const input = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  let row = [], cell = '', quoted = false;
  for (let i = 0; i <= input.length; i++) {
    const char = input[i];
    if (char === '"' && quoted && input[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"' && (quoted || !cell)) {
      quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n' || char === undefined)) {
      row.push(cell.trim());
      cell = '';
      if (char !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (char !== undefined) {
      cell += char;
    }
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted value.');
  return rows;
}

let chartSequence = 0;
export function chart({ points, forecast = [], type = 'line', min, max, name, format = number, markFormat = format, colors = [] }) {
  const width = 720, height = 280, left = 78, right = 23, top = 20, bottom = 46;
  const series = [...points, ...forecast];
  if (!series.length) return '<p class="empty">No chart data for this selection.</p>';
  const floor = min ?? Math.min(0, ...series.map(point => point.value));
  const ceiling = max ?? Math.max(1, ...series.map(point => point.value)) * 1.12;
  const spacing = (width - left - right) / series.length;
  const x = i => left + spacing * (i + 0.5);
  const y = value => top + (ceiling - value) / (ceiling - floor) * (height - top - bottom);
  const line = (data, offset = 0) => data.map(({ value }, i) => `${x(i + offset)},${y(value)}`).join(' ');
  const baseline = y(Math.max(floor, Math.min(0, ceiling)));
  const bars = type === 'bar';
  const clipId = 'plot-range-' + ++chartSequence;
  const ticks = Array.from({ length: 5 }, (_, i) => {
    const value = ceiling - (ceiling - floor) * i / 4;
    return `<line class="gridline" x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}"/>
      <text class="tick" x="${left - 10}" y="${y(value) + 4}" text-anchor="end">${escape(format(value))}</text>`;
  }).join('');
  const marks = series.map(({ label, value }, i) => {
    const amount = Math.max(floor, Math.min(value, ceiling));
    const hint = escape(`${label} · ${markFormat(value)}${i >= points.length ? ' (forecast)' : ''}`);
    const barWidth = Math.min(44, spacing * 0.56);
    const mark = bars
      ? `<rect fill="${colors[i] || 'var(--chart)'}" x="${x(i) - barWidth / 2}" y="${Math.min(y(amount), baseline)}" width="${barWidth}" height="${Math.max(Math.abs(y(amount) - baseline), 1)}" rx="3"/>`
      : `<circle cx="${x(i)}" cy="${y(amount)}" r="5" class="${i >= points.length ? 'forecast-point' : 'point'}"/>`;
    return `<g tabindex="0" role="img" aria-label="${hint}"><title>${hint}</title>${mark}</g>${
      (i % Math.ceil(series.length / 10) === 0) ? `<text class="tick" x="${x(i)}" y="${height - 17}" text-anchor="middle">${escape(String(label).slice(0, 13))}</text>` : ''}`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${width} ${height}" role="group" aria-label="${escape(name)}">
    ${ticks}${bars ? '' : `<defs><clipPath id="${clipId}"><rect x="${left}" y="${top}" width="${width - left - right}" height="${height - top - bottom}"/></clipPath></defs>
      <g clip-path="url(#${clipId})"><polygon class="area" points="${x(0)},${baseline} ${line(points)} ${x(points.length - 1)},${baseline}"/>
      <polyline class="trend" points="${line(points)}"/>${forecast.length ? `<polyline class="forecast" points="${line([points.at(-1), ...forecast], points.length - 1)}"/>` : ''}</g>`}${marks}</svg></div>`;
}

export function isoToday() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function bindChartDetails(container) {
  container.querySelectorAll('.chart').forEach(plot => {
    const status = document.createElement('p');
    status.className = 'chart-detail';
    status.textContent = 'Hover over or focus a mark to see its value.';
    plot.append(status);
    plot.querySelectorAll('g[tabindex]').forEach(mark => {
      const show = () => { status.textContent = mark.getAttribute('aria-label'); };
      mark.addEventListener('mouseenter', show);
      mark.addEventListener('focus', show);
    });
  });
}
