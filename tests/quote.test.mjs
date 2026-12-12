import assert from 'node:assert/strict';
import test from 'node:test';
import { citation, locateQuote, quoteHash } from '../src/utils/quote.mjs';

test('anchors a repeated selection to the right occurrence across paragraphs', () => {
	const text = '第一段 🚀\n\n第二段 (x) #1';
	const body = text + '中间' + text;
	const start = body.lastIndexOf(text);
	const hash = new URL(quoteHash(text, start), 'https://example.com/').hash;
	assert.deepEqual(locateQuote(body, hash), [start, body.length]);
	assert.equal(locateQuote('前言' + body, hash), undefined);
});

test('relocates unchanged quotes after edits without linking to altered content', () => {
	const quote = 'a long paragraph '.repeat(500);
	const hash = quoteHash(quote, 0);
	assert.ok(hash.length < 200);
	assert.deepEqual(locateQuote('new ' + quote, hash), [4, 4 + quote.length]);
	assert.equal(locateQuote(quote.slice(0, -1) + '!', hash), undefined);
	assert.equal(locateQuote(quote, '#quote=0.2.a.%ZZ'), undefined);
	assert.equal(locateQuote(quote, '#chapter'), undefined);
});

test('formats inline links and multiline Obsidian quotations with a separate source', () => {
	const url = 'https://example.com/#quote=1.3.ab.(x)';
	const source = '[Note \\[1\\]](https://example.com/#quote=1.3.ab.%28x%29)';
	assert.equal(citation('Note [1]', url), source);
	assert.equal(citation('Note [1]', url, '**Hello**\n\nWorld'), '> **Hello**\n> \n> World\n\n—— ' + source);
});
