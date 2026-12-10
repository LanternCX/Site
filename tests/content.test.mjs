import assert from 'node:assert/strict';
import test from 'node:test';
import {
	articleId,
	articleRedirects,
	categoryOf,
	isPinned,
	pagesOf,
	paginationItems,
	permalinkIndex,
	sortHomePosts,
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

test('pinned posts sort ahead of chronological posts by explicit rank then date', () => {
	assert.equal(isPinned(true), true);
	assert.equal(isPinned(1), true);
	assert.equal(isPinned(false), false);
	assert.equal(isPinned(undefined), false);

	const posts = [
		{ id: 'regular-new', data: { pubDate: new Date('2026-04-01') } },
		{ id: 'pinned-bool-old', data: { pubDate: new Date('2025-01-01'), pinned: true } },
		{ id: 'pinned-rank-2', data: { pubDate: new Date('2024-06-01'), pinned: 2 } },
		{ id: 'pinned-false', data: { pubDate: new Date('2026-03-01'), pinned: false } },
		{ id: 'pinned-rank-1', data: { pubDate: new Date('2024-01-01'), pinned: 1 } },
		{ id: 'pinned-bool-new', data: { pubDate: new Date('2025-12-01'), pinned: true } },
	];
	const sorted = sortHomePosts(posts);
	assert.deepEqual(
		sorted.map(({ id }) => id),
		['pinned-rank-1', 'pinned-rank-2', 'pinned-bool-new', 'pinned-bool-old', 'regular-new', 'pinned-false'],
	);
	assert.equal(posts[0].id, 'regular-new');
});
