import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecastMonths, monthlySeries, parseSales } from '../src/business.js';
import { analyzeCareer } from '../src/career.js';
import { readCsv } from '../src/ui.js';
import { auditChart } from '../src/vizguard.js';

test('sales import rejects impossible dates and malformed grouped amounts', () => {
  const input = readCsv('Date,Category,Sales,Cost\r\n2025-01-15,"Home, Inc." ,"1,250",850\n2025-02-30,Home,120,80\n2025-03-15,Home,"1,2",80');
  const { rows, invalid } = parseSales(input);
  assert.equal(invalid, 2);
  assert.deepEqual(rows, [{ date: '2025-01-15', category: 'Home, Inc.', sales: 1250, cost: 850 }]);
});

test('forecast fills missing months and computes a three-month linear projection', () => {
  const rows = parseSales(readCsv('Date,Category,Sales,Cost\n2025-01-15,A,10,50\n2025-03-15,A,30,50\n2025-04-15,A,40,50')).rows;
  const points = monthlySeries(rows, 'profit');
  assert.deepEqual(points.map(point => point.value), [-40, 0, -20, -10]);
  assert.equal(forecastMonths(points, 'profit').length, 3);
  assert.equal(forecastMonths(points.slice(0, 2), 'profit').length, 0);
  assert.deepEqual(forecastMonths([
    { key: '2025-01', value: 10 }, { key: '2025-02', value: 20 }, { key: '2025-03', value: 30 },
  ], 'sales').map(point => point.value), [40, 50, 60]);
});

test('career match deduplicates synonyms and respects skill boundaries and literal custom terms', () => {
  const report = analyzeCareer('SKILLS\nPostgreSQL, C++ and Reactively\n- Improved accuracy by 10%', 'SQL, C++, and React', 'C++, SQL');
  assert.deepEqual(report.matches.map(item => item.label), ['SQL', 'C++']);
  assert.deepEqual(report.gaps, ['React']);
  assert.deepEqual(report.sections, ['Skills']);
  assert.equal(report.impact, 1);
});

const spec = {
  source: 'label,value\nA,100\nB,110',
  chart: 'label,value\nA,100\nB,115\nC,125',
  claims: '[{"from":"A","to":"B","percent":10},{"label":"B","value":115},{"label":"C","value":125}]',
  minimum: '95', maximum: '120', units: 'orders', title: 'Orders', type: 'bar',
};

test('explicitly disclaimed CV experience does not count as evidence', () => {
  const report = analyzeCareer('No experience with SQL, but built dashboards with Tableau.', 'SQL and Tableau');
  assert.deepEqual(report.gaps, ['SQL']);
  assert.deepEqual(report.matches.map(item => item.label), ['Tableau']);
});

test('audit rejects shifted CSV fields and reads quoted thousands correctly', () => {
  assert.throws(() => auditChart({ ...spec, source: 'label,value\nA,1,200' }), /column count/);
  assert.equal(auditChart({ ...spec, source: 'label,value\nA,"1,200"' }).source[0].value, 1200);
});

test('chart audit distinguishes discrepancies, missing evidence and correct growth', () => {
  const result = auditChart(spec);
  assert.deepEqual(result.claimRows.map(row => row.status), ['Verified', 'Contradicted', 'Unverifiable']);
  assert.ok(result.findings.some(finding => finding.label === 'Missing zero baseline'));
  assert.ok(result.findings.some(finding => finding.label === 'Clipped values'));
  assert.ok(result.findings.some(finding => finding.label === 'Chart value mismatch'));
  assert.ok(result.findings.some(finding => finding.label === 'Unsupported chart value'));
});

test('a matching bar chart with complete settings has no findings', () => {
  const result = auditChart({ ...spec, chart: spec.source, minimum: '0', claims: '[]' });
  assert.deepEqual(result.findings, []);
  assert.throws(() => auditChart({ ...spec, source: spec.source + '\na,12' }), /duplicate label/);
});
