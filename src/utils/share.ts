import type { CollectionEntry } from 'astro:content';
import { SITE_BRAND } from '../consts';
import { categoryLabel, excerpt, formatDate, readingTime } from './content.mjs';

export function shareData(post: CollectionEntry<'blog'>, site: URL) {
	const path = post.filePath!.replaceAll('\\', '/').split('src/content/blog/').pop()!;
	return {
		source: 'https://github.com/LanternCX/Blogs/blob/main/' + path.split('/').map(encodeURIComponent).join('/'),
		markdown: `/markdown/${post.id}.md`,
		brand: SITE_BRAND,
		title: post.data.title,
		description: post.data.description || excerpt(post.body ?? ''),
		category: categoryLabel(post.id, post.filePath),
		date: formatDate(post.data.pubDate),
		minutes: readingTime(post.body ?? ''),
		url: new URL(`/blog/${post.id}/`, site).href,
		image: new URL(`/og/${post.id}.png`, site).href,
	};
}
