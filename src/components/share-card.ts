import { wrapText } from '../utils/share-image.mjs';
import type { shareData } from '../utils/share';

export async function drawCard(canvas: HTMLCanvasElement, article: ReturnType<typeof shareData>, quote?: string) {
	const avatar = new Image();
	avatar.src = '/images/avatar.jpg';
	await Promise.all([avatar.decode(), document.fonts.ready]);

	const style = getComputedStyle(document.body);
	const color = (token: string) => style.getPropertyValue('--' + token).trim();
	const monoFamily = style.getPropertyValue('--font-mono').trim() || 'ui-monospace, SFMono-Regular, Menlo, monospace';
	const uiFamily = style.fontFamily;
	const font = (size: number, weight = 400, family = uiFamily) => `${weight} ${size}px ${family}`;

	const ctx = canvas.getContext('2d')!;
	const cardWidth = 1080;
	const padX = 88;
	const contentWidth = cardWidth - padX * 2;
	const measure = (text: string) => ctx.measureText(text).width;

	const headerTop = 80;
	const avatarRadius = 28;
	const headerCenterY = headerTop + avatarRadius;
	const bodyTop = headerTop + avatarRadius * 2 + 76;

	const quoteIndent = 34;
	const titleSize = quote ? 32 : 54;
	const titleStep = quote ? 46 : 74;
	ctx.font = font(titleSize, quote ? 600 : 700);
	const titleLines = wrapText(article.title, contentWidth, 4, measure);

	const bodySize = quote ? 40 : 34;
	const bodyStep = quote ? 68 : 56;
	const bodyMaxWidth = quote ? contentWidth - quoteIndent : contentWidth;
	ctx.font = font(bodySize, 400);
	const bodyLines = (quote || article.description)
		.split(/\r?\n/)
		.flatMap((line) => (line.trim() ? wrapText(line, bodyMaxWidth, Infinity, measure) : ['']));

	const bodyHeight = quote
		? Math.max(bodyStep, (bodyLines.length - 1) * bodyStep + bodySize)
		: titleLines.length * titleStep + 24 + bodyLines.length * bodyStep;

	const footerGap = 76;
	const footerMetaHeight = quote ? 46 + titleLines.length * titleStep + 48 : 56;
	const bottomPad = 76;
	const naturalHeight = bodyTop + bodyHeight + footerGap + footerMetaHeight + bottomPad;

	if (naturalHeight > 14000) throw new Error('选文过长，请分段生成图片');

	const cardHeight = Math.max(680, naturalHeight);
	canvas.width = cardWidth;
	canvas.height = cardHeight;

	// Surface background
	ctx.fillStyle = color('surface');
	ctx.fillRect(0, 0, cardWidth, cardHeight);

	// Header: avatar + monospace brand + category
	ctx.save();
	ctx.beginPath();
	ctx.arc(padX + avatarRadius, headerCenterY, avatarRadius, 0, Math.PI * 2);
	ctx.clip();
	ctx.drawImage(avatar, padX, headerTop, avatarRadius * 2, avatarRadius * 2);
	ctx.restore();

	ctx.beginPath();
	ctx.arc(padX + avatarRadius, headerCenterY, avatarRadius, 0, Math.PI * 2);
	ctx.strokeStyle = color('line');
	ctx.lineWidth = 1.5;
	ctx.stroke();

	ctx.textBaseline = 'middle';
	ctx.textAlign = 'left';
	ctx.fillStyle = color('heading');
	ctx.font = font(28, 600, monoFamily);
	ctx.fillText(article.brand, padX + avatarRadius * 2 + 22, headerCenterY + 1);

	if (article.category) {
		ctx.textAlign = 'right';
		ctx.fillStyle = color('accent');
		ctx.font = font(24, 500, monoFamily);
		ctx.fillText(article.category, cardWidth - padX, headerCenterY + 1);
	}

	// Body
	ctx.textBaseline = 'alphabetic';
	ctx.textAlign = 'left';
	const extraSpace = Math.max(0, cardHeight - naturalHeight);
	let y = bodyTop + Math.round(extraSpace * 0.42);

	const drawLines = (rows: string[], x: number, maxW: number, face: string, token: string, step: number) => {
		ctx.font = face;
		ctx.fillStyle = color(token);
		for (const row of rows) {
			if (row) ctx.fillText(row, x, y, maxW);
			y += step;
		}
	};

	if (quote) {
		const quoteStartY = y;
		y += bodySize;
		drawLines(bodyLines, padX + quoteIndent, bodyMaxWidth, font(bodySize, 400), 'text', bodyStep);
		const ruleHeight = Math.max(bodySize + 8, y - bodyStep - quoteStartY + 10);
		ctx.fillStyle = color('accent');
		ctx.fillRect(padX, quoteStartY + 2, 4, ruleHeight);
	} else {
		y += titleSize;
		drawLines(titleLines, padX, contentWidth, font(titleSize, 700), 'heading', titleStep);
		y += 20;
		drawLines(bodyLines, padX, contentWidth, font(bodySize, 400), 'text', bodyStep);
	}

	// Footer
	const footerDividerY = cardHeight - bottomPad - footerMetaHeight;
	ctx.fillStyle = color('line');
	ctx.fillRect(padX, footerDividerY, contentWidth, 1.5);

	const host = new URL(article.url).host;
	const metaY = cardHeight - bottomPad;

	if (quote) {
		y = footerDividerY + 56;
		drawLines(titleLines, padX, contentWidth, font(titleSize, 600), 'heading', titleStep);
		ctx.font = font(24, 400, monoFamily);
		ctx.fillStyle = color('muted');
		ctx.textAlign = 'left';
		ctx.fillText(host, padX, metaY);
		ctx.textAlign = 'right';
		ctx.fillText(article.date, cardWidth - padX, metaY);
	} else {
		ctx.font = font(24, 400, monoFamily);
		ctx.fillStyle = color('muted');
		ctx.textAlign = 'left';
		ctx.fillText(`${article.date}  ·  ${article.minutes} min`, padX, metaY);
		ctx.textAlign = 'right';
		ctx.fillText(host, cardWidth - padX, metaY);
	}
}
