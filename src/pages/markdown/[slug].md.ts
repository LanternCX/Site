import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';

export async function getStaticPaths() {
	return (await getCollection('blog')).map(post => ({
		params: { slug: post.id }, props: { path: post.filePath },
	}));
}

export const GET: APIRoute = async ({ props }) =>
	new Response(await readFile(props.path, 'utf8'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
