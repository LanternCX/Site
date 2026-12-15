import QRCode from 'qrcode';
import { wrapText } from '../utils/share-image.mjs';
import type { shareData } from '../utils/share';

export interface QuoteCardPayload {
	text: string;
	href: string;
	before?: string;
	after?: string;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}

function hexToRgba(hex: string, alpha: number) {
	const clean = hex.replace('#', '').trim();
	const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
	const num = parseInt(full, 16);
	if (Number.isNaN(num)) return `rgba(250, 250, 250, ${alpha})`;
	const r = (num >> 16) & 255;
	const g = (num >> 8) & 255;
	const b = num & 255;
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function fitTailLine(text: string, maxWidth: number, measure: (s: string) => number) {
	const chars = [...text.trim().replace(/\s+/g, ' ')];
	let out = '';
	for (let i = chars.length - 1; i >= 0; i--) {
		const candidate = chars[i] + out;
		if (measure(candidate) > maxWidth) break;
		out = candidate;
	}
	return out.trimStart();
}

function fitHeadLine(text: string, maxWidth: number, measure: (s: string) => number) {
	const chars = [...text.trim().replace(/\s+/g, ' ')];
	let out = '';
	for (const ch of chars) {
		const candidate = out + ch;
		if (measure(candidate) > maxWidth) break;
		out = candidate;
	}
	return out.trimEnd();
}

function drawQrCode(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	boxSize: number,
	isDark: boolean,
) {
	const qr = QRCode.create(text, { errorCorrectionLevel: 'L' });
	const count = qr.modules.size;
	const pad = isDark ? 10 : 4;
	const inner = boxSize - pad * 2;
	const cell = inner / count;

	if (isDark) {
		drawRoundedRect(ctx, x, y, boxSize, boxSize, 8);
		ctx.fillStyle = '#f0f0f1';
		ctx.fill();
	}

	ctx.fillStyle = '#242529';
	for (let row = 0; row < count; row++) {
		for (let col = 0; col < count; col++) {
			if (!qr.modules.get(row, col)) continue;
			const rx = x + pad + col * cell;
			const ry = y + pad + row * cell;
			ctx.fillRect(rx, ry, Math.ceil(cell), Math.ceil(cell));
		}
	}
}

export async function drawCard(
	canvas: HTMLCanvasElement,
	article: ReturnType<typeof shareData>,
	quote?: QuoteCardPayload,
) {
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
	const bodyTop = headerTop + avatarRadius * 2 + 64;

	const qrBoxSize = 136;
	const footerGapX = 44;
	const footerTextWidth = contentWidth - qrBoxSize - footerGapX;

	// Unified typography across both article & quote cards
	const titleSize = 48;
	const titleStep = 66;
	ctx.font = font(titleSize, 700);
	const titleLines = wrapText(article.title, contentWidth, 3, measure);
	const titleToBodyGap = 32;

	const bodySize = 36;
	const bodyStep = 60;
	ctx.font = font(bodySize, 400);
	const rawDescription = article.description.trim();
	const descriptionTruncated = !quote && /(\.{3}|…)$/.test(rawDescription);
	const cleanDescription = descriptionTruncated ? rawDescription.replace(/(\.{3}|…)+$/, '').trimEnd() : rawDescription;
	const allBodyLines = (quote?.text || cleanDescription)
		.split(/\r?\n/)
		.flatMap((line) => (line.trim() ? wrapText(line, contentWidth, Infinity, measure) : ['']));

	const contextGap = 30;
	const beforeLine = quote?.before ? fitTailLine(quote.before, contentWidth, measure) : '';
	let afterLine = quote?.after ? fitHeadLine(quote.after, contentWidth, measure) : '';
	let bodyLines = allBodyLines;
	let fadeLastArticleLine = false;
	if (descriptionTruncated && bodyLines.length > 1) {
		afterLine = bodyLines[bodyLines.length - 1];
		bodyLines = bodyLines.slice(0, -1);
		fadeLastArticleLine = true;
	}

	const titleHeight = titleLines.length * titleStep;
	const beforeHeight = beforeLine ? bodySize + contextGap : 0;
	const coreHeight = Math.max(bodyStep, (bodyLines.length - 1) * bodyStep + bodySize);
	const afterHeight = afterLine ? (fadeLastArticleLine ? bodyStep : contextGap + bodySize) : 0;
	const bodyHeight = titleHeight + titleToBodyGap + beforeHeight + coreHeight + afterHeight;

	const footerGapY = 64;
	const footerTopPad = 44;
	const footerContentHeight = qrBoxSize;
	const bottomPad = 72;
	const naturalHeight = bodyTop + bodyHeight + footerGapY + footerTopPad + footerContentHeight + bottomPad;

	if (naturalHeight > 14000) throw new Error('选文过长，请分段生成图片');

	const cardHeight = Math.max(720, naturalHeight);
	canvas.width = cardWidth;
	canvas.height = cardHeight;

	const surfaceHex = color('surface');

	// Surface background
	ctx.fillStyle = surfaceHex;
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

	// Body: unified title + excerpt/quote
	ctx.textBaseline = 'alphabetic';
	ctx.textAlign = 'left';
	const extraSpace = Math.max(0, cardHeight - naturalHeight);
	let y = bodyTop + Math.round(extraSpace * 0.42);

	const drawLines = (rows: string[], face: string, token: string, step: number) => {
		ctx.font = face;
		ctx.fillStyle = color(token);
		for (const row of rows) {
			if (row) ctx.fillText(row, padX, y, contentWidth);
			y += step;
		}
	};

	const drawFadedContext = (line: string, baselineY: number, direction: 'up' | 'down') => {
		const topY = baselineY - bodySize - 8;
		const bandHeight = bodySize + 20;
		ctx.save();
		ctx.font = font(bodySize, 400);
		ctx.fillStyle = color('muted');
		ctx.globalAlpha = 0.48;
		ctx.fillText(line, padX, baselineY, contentWidth);
		ctx.restore();

		const grad = ctx.createLinearGradient(0, topY, 0, topY + bandHeight);
		if (direction === 'up') {
			grad.addColorStop(0, hexToRgba(surfaceHex, 0.92));
			grad.addColorStop(0.55, hexToRgba(surfaceHex, 0.45));
			grad.addColorStop(1, hexToRgba(surfaceHex, 0));
		} else {
			grad.addColorStop(0, hexToRgba(surfaceHex, 0));
			grad.addColorStop(0.45, hexToRgba(surfaceHex, 0.45));
			grad.addColorStop(1, hexToRgba(surfaceHex, 0.92));
		}
		ctx.fillStyle = grad;
		ctx.fillRect(padX - 4, topY, contentWidth + 8, bandHeight);
	};

	// Article title
	y += titleSize;
	drawLines(titleLines, font(titleSize, 700), 'heading', titleStep);
	y = y - titleStep + titleToBodyGap;

	// Optional upper faded context (quote mode)
	if (beforeLine) {
		y += bodySize;
		drawFadedContext(beforeLine, y, 'up');
		y += contextGap;
	}

	// Main excerpt / quote body
	y += bodySize;
	drawLines(bodyLines, font(bodySize, 400), 'text', bodyStep);

	// Optional lower faded line (quote trailing context or truncated article excerpt end)
	if (afterLine) {
		y = fadeLastArticleLine ? y : y - bodyStep + contextGap + bodySize;
		drawFadedContext(afterLine, y, 'down');
	}

	// Unified footer with low-density QR code
	const footerDividerY = cardHeight - bottomPad - footerContentHeight - footerTopPad;
	ctx.fillStyle = color('line');
	ctx.fillRect(padX, footerDividerY, contentWidth, 1.5);

	const footerTop = footerDividerY + footerTopPad;
	const qrX = cardWidth - padX - qrBoxSize;
	const qrY = footerTop;
	const isDark = document.documentElement.dataset.theme === 'dark';
	drawQrCode(ctx, article.url, qrX, qrY, qrBoxSize, isDark);

	const host = new URL(article.url).host;
	const textBlockHeight = 32 + 38 + 34;
	const startY = footerTop + Math.round((footerContentHeight - textBlockHeight) / 2);
	ctx.textAlign = 'left';
	ctx.font = font(28, 600);
	ctx.fillStyle = color('heading');
	ctx.fillText('扫码阅读原文', padX, startY + 28, footerTextWidth);

	ctx.font = font(23, 400, monoFamily);
	ctx.fillStyle = color('muted');
	ctx.fillText(`${article.date}  ·  ${article.minutes} min`, padX, startY + 70, footerTextWidth);
	ctx.fillText(host, padX, startY + 104, footerTextWidth);
}
