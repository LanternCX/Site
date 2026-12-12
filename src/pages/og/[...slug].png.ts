import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { createRequire } from 'node:module';
import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { shareData } from '../../utils/share';
import { drawArticle } from '../../utils/share-image.mjs';

export async function getStaticPaths() {
	return (await getCollection('blog')).map(post => ({ params: { slug: post.id }, props: { post } }));
}

const require = createRequire(import.meta.url);
for (const [weight, name] of [[400, 'regular'], [700, 'bold']]) {
	GlobalFonts.registerFromPath(`src/assets/fonts/atkinson-${name}.woff`, 'Atkinson' + weight);
	GlobalFonts.registerFromPath(require.resolve(`@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-${weight}-normal.woff`), 'NotoSC' + weight);
}
const avatar = loadImage('public/images/avatar.jpg');

export const GET: APIRoute = async ({ props, site }) => {
	const canvas = createCanvas(1200, 630);
	drawArticle(canvas.getContext('2d'), shareData(props.post, site!), await avatar, 'Atkinson400, NotoSC400', 'Atkinson700, NotoSC700');
	return new Response(new Uint8Array(await canvas.encode('png')), { headers: { 'Content-Type': 'image/png' } });
};
