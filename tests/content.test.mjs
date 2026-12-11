import assert from 'node:assert/strict';
import test from 'node:test';
import {
	articleId,
	articleRedirects,
	categoryOf,
	isPinned,
	pagesOf,
	paginationItems,
	partitionHomePosts,
	permalinkIndex,
	readingTime,
} from '../src/utils/content.mjs';

test('article IDs follow their vault-relative paths', () => {
	assert.equal(articleId('Category/Nested Folder/Article.md'), 'category/nested-folder/article');
	assert.equal(articleId('Another Category/Article.mdx'), 'another-category/article');
});

test('permalinks are present, URL-safe, and unique', () => {
	assert.deepEqual(
		[...permalinkIndex([
			['Category/First.md', 'first-article'],
			['Category/Second.md', 'second-article'],
		])],
		[
			['Category/First.md', 'first-article'],
			['Category/Second.md', 'second-article'],
		],
	);
	assert.throws(() => permalinkIndex([['Category/First.md', 'Not Safe']]), /Invalid permalink/);
	assert.throws(
		() => permalinkIndex([['Category/First.md', 'same'], ['Category/Second.md', 'same']]),
		/Duplicate permalink/,
	);
});

test('old vault paths and declared aliases redirect to permalinks', () => {
	assert.deepEqual(articleRedirects([
		{ entry: 'Category/Long Article.md', permalink: 'short', redirectFrom: ['category/older-name'] },
	]), {
		'/blog/category/long-article/': '/blog/short/',
		'/blog/category/older-name/': '/blog/short/',
	});
});

test('categories remain based on the vault folder', () => {
	assert.equal(categoryOf('short-link', '/repo/src/content/blog/ACM-ICPC/Article.md'), 'acm-icpc');
});

test('pagination helpers split and abbreviate pages', () => {
	assert.deepEqual(pagesOf([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
	assert.deepEqual(paginationItems(1, 8), [1, 2, 3, 4, '…', 8]);
	assert.deepEqual(paginationItems(5, 8), [1, '…', 5, 6, 7, 8]);
	assert.deepEqual(paginationItems(8, 8), [1, '…', 5, 6, 7, 8]);
});

test('pinned posts partition cleanly from chronological posts by explicit rank then date', () => {
	assert.equal(isPinned(true), true);
	assert.equal(isPinned(1), true);
	assert.equal(isPinned(false), false);
	assert.equal(isPinned(undefined), false);

	const posts = [
		{ id: 'regular-new', data: { pubDate: new Date('2026-04-01') } },
		{ id: 'pinned-bool-old', data: { pubDate: new Date('2025-01-01'), pinned: true } },
		{ id: 'pinned-rank-2', data: { pubDate: new Date('2024-06-01'), pinned: 2 } },
		{ id: 'pinned-false', data: { pubDate: new Date('2026-03-01'), pinned: false } },
		{ id: 'pinned-rank-1-old', data: { pubDate: new Date('2024-01-01'), pinned: 1 } },
		{ id: 'pinned-rank-1-new', data: { pubDate: new Date('2025-02-01'), pinned: 1 } },
		{ id: 'pinned-bool-new', data: { pubDate: new Date('2025-12-01'), pinned: true } },
	];
	const { pinned, regular } = partitionHomePosts(posts);
	assert.deepEqual(
		pinned.map(({ id }) => id),
		['pinned-rank-1-new', 'pinned-rank-1-old', 'pinned-rank-2', 'pinned-bool-new', 'pinned-bool-old'],
	);
	assert.deepEqual(
		regular.map(({ id }) => id),
		['regular-new', 'pinned-false'],
	);
	assert.equal(posts[0].id, 'regular-new');

	assert.deepEqual(partitionHomePosts([]), { pinned: [], regular: [] });
	const allPinned = partitionHomePosts([{ id: 'only', data: { pubDate: new Date('2026-01-01'), pinned: true } }]);
	assert.equal(allPinned.pinned.length, 1);
	assert.equal(allPinned.regular.length, 0);
});

test('readingTime estimates minutes for Chinese, English, and mixed content', () => {
	assert.equal(readingTime(''), 1);
	assert.equal(readingTime('短文测试'), 1);
	assert.equal(readingTime('中'.repeat(1200)), 3);
	assert.equal(readingTime('word '.repeat(600)), 3);
	assert.equal(readingTime(`${'中'.repeat(400)} ${'word '.repeat(200)}`), 2);
});
