import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const readSrc = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('Rwanda emergency support banner is fixed at the bottom and has an accessible motion control', () => {
  const emergency = readSrc('src/components/EmergencySupport.tsx');
  const styles = readSrc('src/index.css');
  const app = readSrc('src/App.tsx');

  assert.match(emergency, /fixed inset-x-0 bottom-0/);
  assert.match(emergency, /setPaused\(\(value\) => !value\)/);
  assert.match(emergency, /prefers-reduced-motion/);
  assert.match(styles, /@keyframes pc-emergency-marquee/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(app, /case '\/emergency':\s*return <EmergencyHelpPage \/>/);
  assert.match(app, /!staffArea/);
});

test('Rwanda emergency contact numbers are clickable and separated by service type', () => {
  const emergency = readSrc('src/components/EmergencySupport.tsx');
  for (const number of ['112', '912', '111', '113', '110', '116', '3512', '3511', '114', '118', '997']) {
    assert.ok(emergency.includes(`number: '${number}'`), `missing official contact ${number}`);
  }
  assert.match(emergency, /href=\{\`tel:\$\{item\.number\}\`\}/);
  assert.match(emergency, /group: 'urgent'/);
  assert.match(emergency, /group: 'specialist'/);
  assert.match(emergency, /https:\/\/www\.gov\.rw\/emergency/);
  assert.match(emergency, /https:\/\/www\.police\.gov\.rw\//);
});
