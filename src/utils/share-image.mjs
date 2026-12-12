export function wrapText(text, width, limit, measure) {
	const lines = [''];
	const words = text.trim().replace(/\s+/g, ' ').match(/[a-zA-Z0-9_]+|./gu) ?? [];
	for (const word of words) {
		for (const part of measure(word) > width ? [...word] : [word]) {
			const last = lines.length - 1;
			if (measure(lines[last] + part) <= width) {
				lines[last] += part;
			} else if (lines.length < limit) {
				lines.push(part.trimStart());
			} else {
				const chars = [...lines[last].trimEnd()];
				while (chars.length && measure(chars.join('') + '…') > width) chars.pop();
				lines[last] = chars.join('') + '…';
				return lines;
			}
		}
	}
	return lines;
}

export function drawArticle(ctx, article, avatar, font, bold) {
	const { width, height } = ctx.canvas;
	const p = { surface: '#fafafa', heading: '#1c1d20', text: '#242529', muted: '#696c77', line: '#e1e1e3', accent: '#4078c0' };
	const left = 68;
	const available = width - 2 * left;
	ctx.fillStyle = p.surface;
	ctx.fillRect(0, 0, width, height);
	const label = (text, y, size, color, family = font, weight = 400) => {
		ctx.fillStyle = color;
		ctx.font = weight + ' ' + size + 'px ' + family;
		ctx.fillText(text, left, y, available);
	};
	const radius = 32;
	const center = 88;
	ctx.save();
	ctx.beginPath();
	ctx.arc(left + radius, center, radius, 0, Math.PI * 2);
	ctx.clip();
	ctx.drawImage(avatar, left, center - radius, radius * 2, radius * 2);
	ctx.restore();
	ctx.save();
	ctx.translate(radius * 2 + 24, 0);
	label(article.brand, center + 11, 30, p.heading, 'monospace, ' + font, 700);
	ctx.restore();
	const measure = (value) => ctx.measureText(value).width;
	const size = 60;
	ctx.font = '700 ' + size + 'px ' + bold;
	const title = wrapText(article.title, available, 2, measure);
	const bodySize = 30;
	ctx.font = '400 ' + bodySize + 'px ' + font;
	const summary = wrapText(article.description, available, 2, measure);
	let y = 244 - (title.length - 1) * 34;
	for (const line of title) {
		label(line, y, size, p.heading, bold, 700);
		y += 76;
	}
	for (const line of summary) {
		label(line, y, bodySize, p.text);
		y += 46;
	}
	const divider = 484;
	ctx.fillStyle = p.line;
	ctx.fillRect(left, divider, available, 2);
	label(article.category, 547, 28, p.accent);
	label(article.date + '   ·   ' + article.minutes + ' min', 592, 26, p.muted);
	const host = new URL(article.url).host;
	ctx.textAlign = 'right';
	ctx.fillStyle = p.muted;
	ctx.fillText(host, width - left, 592);
}
