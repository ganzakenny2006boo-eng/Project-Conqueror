import assert from 'node:assert/strict';
import test from 'node:test';
import { getSupportCategories } from '../src/data/publicSupportDirectory';

test('citizen discovery offers service categories rather than personal or symptom questions', () => {
  const categories = getSupportCategories('en');
  assert.deepEqual(categories.map((category) => category.value), [
    'Counselling',
    'Psychological support',
    'Psychiatric services',
    'Family and relationship support',
    'Youth and adolescent support',
    'Stress management',
    'Community and nonprofit support',
    'Psychosocial support',
    'Urgent support and crisis referrals',
    'Professional consultations',
    'Other support services',
  ]);
  assert.equal(categories.some((category) => /symptom|diagnos|what are you experiencing/i.test(category.title)), false);
});

test('service category values remain stable across English, French and Kinyarwanda', () => {
  const values = getSupportCategories('en').map((category) => category.value);
  assert.deepEqual(getSupportCategories('fr').map((category) => category.value), values);
  assert.deepEqual(getSupportCategories('rw').map((category) => category.value), values);
});
