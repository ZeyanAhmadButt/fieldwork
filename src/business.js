import { bindChartDetails, cards, chart, downloadCsv, escape, number, page, panel, readCsv, table } from './ui.js';

const demo = Array.from({ length: 12 }, (_, month) =>
  ['Accessories', 'Home & Living', 'Stationery', 'Electronics'].map((category, i) => {
    const sales = 2900 + month * 300 + ((month * 19 + i * 13) % 11) * 220 + i * 310;
    return { date: `2026-${String(month + 1).padStart(2, '0')}-15`, category, sales,
      cost: Math.round(sales * [0.58, 0.63, 0.47, 0.72][i]) };
  })).flat();
const headers = ['Date', 'Category', 'Sales', 'Cost'];
const monthName = key => new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(key + '-01T00:00:00Z'));

function dateKey(value) {
  if (value instanceof Date) return Number.isNaN(+value) ? '' : value.toISOString().slice(0, 10);
  const key = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '';
  const date = new Date(key + 'T00:00:00Z');
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === key ? key : '';
}

function amount(value) {
  const text = String(value ?? '').trim().replace(/^[\$€£]/, '');
  return /^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(text) ? Number(text.replaceAll(',', '')) : NaN;
}

export function parseSales(grid) {
  const normalized = (grid[0] || []).map(value => String(value).trim().toLowerCase());
  const indexes = headers.map(name => normalized.indexOf(name.toLowerCase()));
  if (indexes.includes(-1)) throw new Error('Include Date, Category, Sales and Cost column headings in the first row.');
  let invalid = 0;
  const rows = [];
  for (const entry of grid.slice(1)) {
    if (!entry.some(value => value !== undefined && value !== null && value !== '')) continue;
    const [rawDate, rawCategory, rawSales, rawCost] = indexes.map(i => entry[i]);
    const date = dateKey(rawDate);
    const category = String(rawCategory ?? '').trim();
    const sales = amount(rawSales);
    const cost = amount(rawCost);
    if (!date || !category || !Number.isFinite(sales) || !Number.isFinite(cost)) invalid++;
    else rows.push({ date, category, sales, cost });
  }
  if (!rows.length) throw new Error('No valid sales rows were found. Use ISO dates (YYYY-MM-DD) or Excel date cells, category text and numeric amounts.');
  return { rows, invalid };
}

function addMonths(key, months) {
  const date = new Date(key + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 7);
}

export function monthlySeries(rows, metric) {
  const totals = new Map();
  rows.forEach(row => {
    const key = row.date.slice(0, 7);
    totals.set(key, (totals.get(key) || 0) + (metric === 'profit' ? row.sales - row.cost : row.sales));
  });
  const months = Array.from(totals.keys()).sort();
  if (!months.length) return [];
  const [firstYear, firstMonth] = months[0].split('-').map(Number);
  const [lastYear, lastMonth] = months.at(-1).split('-').map(Number);
  const span = Math.min((lastYear - firstYear) * 12 + lastMonth - firstMonth + 1, 120);
  return Array.from({ length: span }, (_, i) => {
    const key = addMonths(months.at(-1), i - span + 1);
    return { key, label: monthName(key), value: totals.get(key) || 0 };
  });
}

export function forecastMonths(points, metric) {
  if (points.length < 3) return [];
  const last = points.at(-1).key;
  const values = points.slice(-12).map(point => point.value);
  const meanX = (values.length - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / values.length;
  const slope = values.reduce((sum, value, i) => sum + (i - meanX) * (value - meanY), 0)
    / values.reduce((sum, _, i) => sum + (i - meanX) ** 2, 0);
  return Array.from({ length: 3 }, (_, i) => {
    const value = meanY + slope * (values.length + i - meanX);
    return { label: monthName(addMonths(last, i + 1)), value: metric === 'sales' ? Math.max(0, value) : value };
  });
}

async function salesFile(file) {
  if (file.size > 20_000_000) throw new Error('Choose a file under 20 MB.');
  if (/\.csv$/i.test(file.name)) {
    const grid = readCsv(await file.text());
    const malformed = grid.findIndex(row => row.length !== grid[0].length);
    if (malformed >= 0) throw new Error(`CSV record ${malformed + 1} has a different column count from the header. Quote amounts containing commas.`);
    return { sheets: [], data: parseSales(grid) };
  }
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Choose an .xlsx or .csv file.');
  const { default: readExcelFile } = await import('read-excel-file/browser');
  const workbook = await readExcelFile(file);
  const sheets = workbook.map(sheet => {
    try { return { name: sheet.sheet, data: parseSales(sheet.data) }; }
    catch (error) { return { name: sheet.sheet, error: error.message }; }
  });
  const index = sheets.findIndex(sheet => sheet.data);
  if (index < 0) throw new Error(sheets[0]?.error || 'The workbook has no data sheets.');
  return { sheets, index, data: sheets[index].data };
}

let data = { rows: demo, invalid: 0 };
let source = 'Sample dataset';
let sheets = [];
let sheetIndex = 0;
let category = '';
let metric = 'sales';
let currency = 'USD';
let projectForecast = true;
let message = '';
let importCounter = 0;

export function business(root) {
  function render() {
    const money = value => currency === 'units' ? number(value, 2) : new Intl.NumberFormat('en', {
      style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 0,
    }).format(value);
    const shortMoney = value => new Intl.NumberFormat('en', {
      ...(currency === 'units' ? {} : { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }),
      notation: 'compact', maximumFractionDigits: 1,
    }).format(value);
    const categories = [...new Set(data.rows.map(row => row.category))].sort();
    const selected = category ? data.rows.filter(row => row.category === category) : data.rows;
    const sales = selected.reduce((sum, row) => sum + row.sales, 0);
    const cost = selected.reduce((sum, row) => sum + row.cost, 0);
    const series = monthlySeries(selected, metric);
    const projections = projectForecast ? forecastMonths(series, metric) : [];
    const breakdown = Array.from(Map.groupBy(selected, row => row.category), ([label, group]) => {
      const revenue = group.reduce((sum, row) => sum + row.sales, 0);
      return { label, revenue, profit: revenue - group.reduce((sum, row) => sum + row.cost, 0) };
    }).sort((a, b) => b.revenue - a.revenue);
    const metricLabel = metric === 'sales' ? 'Sales' : 'Gross profit';
    root.innerHTML = page({ section: 'Business Intelligence', title: 'Business Intelligence Dashboard',
      summary: 'Track sales, understand margins and forecast monthly performance.',
      actions: '<button class="secondary" id="export-sales">Export report</button><label class="button primary file-button">Upload Excel / CSV<input id="sales-file" type="file" accept=".xlsx,.csv"></label>' }) +
      `<div class="toolbar"><span class="source"><span class="live-dot"></span>${escape(source)}</span>
        ${sheets.length ? `<label>Sheet<select id="worksheet">${sheets.map((sheet, i) => `<option value="${i}" ${i === sheetIndex ? 'selected' : ''} ${sheet.error ? 'disabled' : ''}>${escape(sheet.name)}${sheet.error ? ' (invalid)' : ''}</option>`).join('')}</select></label>` : ''}
        <button class="text-button" id="sales-template">CSV template</button><button class="text-button" id="sales-sample">Load sample</button>
        <div class="toolbar-right"><label>Category<select id="category"><option value="">All categories</option>${categories.map(item => `<option ${category === item ? 'selected' : ''}>${escape(item)}</option>`).join('')}</select></label>
        <label>Amounts<select id="currency">${['USD', 'PKR', 'EUR', 'GBP', 'units'].map(item => `<option ${currency === item ? 'selected' : ''}>${item}</option>`).join('')}</select></label></div></div>
      <p class="notice ${message ? '' : 'quiet'}" role="status">${escape(message || (data.invalid ? `${data.invalid} invalid row(s) skipped. Check dates, categories and amounts.` : 'Upload a sheet with Date, Category, Sales and Cost columns.'))}</p>` +
      cards([['Total sales', money(sales), `${number(selected.length)} transaction rows`], ['Gross profit', money(sales - cost), `Costs ${money(cost)}`],
        ['Gross margin', sales === 0 ? '—' : `${number((sales - cost) / sales * 100, 1)}%`, 'Profit as a share of sales'],
        ['Categories', number(breakdown.length), 'In the current selection']]) +
      `<div class="split wider">${panel('Monthly performance', 'Monthly totals and a three-month projection.', `
        <div class="chart-controls"><div class="segmented" aria-label="Chart metric"><button data-metric="sales" aria-pressed="${metric === 'sales'}">Sales</button><button data-metric="profit" aria-pressed="${metric === 'profit'}">Profit</button></div>
        <label class="check"><input id="forecast-toggle" type="checkbox" ${projectForecast ? 'checked' : ''}> Show forecast</label></div>
        ${chart({ points: series, forecast: projections, name: `Monthly ${metricLabel.toLowerCase()}`, format: shortMoney, markFormat: money })}
        <p class="fine-print">${projections.length ? 'Dashed line uses a linear trend fitted to up to 12 months. Months without rows count as zero. The chart shows up to 120 months.' : 'A forecast requires at least three monthly periods. The chart shows up to 120 months.'}</p>`)}
      ${panel('Sales by category', 'Revenue and gross profit for the current selection.', table(['Category', 'Sales', 'Profit'],
      breakdown.map(item => [escape(item.label), escape(money(item.revenue)), escape(money(item.profit))])))}</div>`;
    bindChartDetails(root);
    root.querySelector('#sales-file').onchange = async event => {
      const file = event.target.files[0];
      if (!file) return;
      const requestId = ++importCounter;
      root.querySelector('.notice').textContent = 'Reading file…';
      try {
        const load = await salesFile(file);
        if (requestId !== importCounter) return;
        ({ data, sheets, index: sheetIndex } = load);
        source = file.name;
        currency = 'units';
        category = '';
        message = '';
      } catch (error) {
        if (requestId !== importCounter) return;
        message = error.message || 'The file could not be read.';
      }
      render();
    };
    root.querySelector('#worksheet')?.addEventListener('change', event => {
      sheetIndex = Number(event.target.value);
      data = sheets[sheetIndex].data;
      category = '';
      message = '';
      render();
      root.querySelector('#worksheet').focus();
    });
    root.querySelector('#category').onchange = event => { category = event.target.value; render(); root.querySelector('#category').focus(); };
    root.querySelector('#currency').onchange = event => { currency = event.target.value; render(); root.querySelector('#currency').focus(); };
    root.querySelector('#forecast-toggle').onchange = event => { projectForecast = event.target.checked; render(); root.querySelector('#forecast-toggle').focus(); };
    root.querySelectorAll('[data-metric]').forEach(button => { button.onclick = () => {
      metric = button.dataset.metric; render(); root.querySelector(`[data-metric="${metric}"]`).focus();
    }; });
    root.querySelector('#sales-sample').onclick = () => {
      importCounter++;
      currency = 'USD';
      data = { rows: demo, invalid: 0 }; source = 'Sample dataset'; sheets = []; message = ''; category = ''; render();
    };
    root.querySelector('#sales-template').onclick = () => downloadCsv('sales-upload-template.csv', headers,
      demo.slice(0, 12).map(row => [row.date, row.category, row.sales, row.cost]));
    root.querySelector('#export-sales').onclick = () => downloadCsv('business-intelligence-report.csv',
      [...headers, 'Gross profit', 'Reporting currency label'], selected.map(row => [row.date, row.category, row.sales, row.cost, row.sales - row.cost, currency]));
  }
  render();
}
