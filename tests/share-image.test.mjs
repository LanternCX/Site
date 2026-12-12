import assert from 'node:assert/strict';
import test from 'node:test';
import { wrapText } from '../src/utils/share-image.mjs';

const measure = text => [...text].length;

test('keeps English words together in mixed-language card titles', () => {
	assert.deepEqual(wrapText('如何使用Agent编码', 6, 3, measure), ['如何使用', 'Agent编', '码']);
});

test('truncates long identifiers and summaries within the available lines', () => {
	assert.deepEqual(wrapText('abcdefghijklmnop', 5, 2, measure), ['abcde', 'fghi…']);
	assert.deepEqual(wrapText('标题正好五', 5, 1, measure), ['标题正好五']);
	assert.deepEqual(wrapText('🚀测试中文标题', 4, 1, measure), ['🚀测试…']);
});
