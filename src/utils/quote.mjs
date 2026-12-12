// Keep URLs bounded even for long selections. Verify the whole range before highlighting.
function fingerprint(value) {
	let hash = 2166136261;
	for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
	return (hash >>> 0).toString(36);
}

export function quoteHash(text, start) {
	const prefix = [...text.slice(0, 32)].slice(0, 12).join('').toWellFormed();
	return '#quote=' + [start, text.length, fingerprint(text), encodeURIComponent(prefix)].join('.');
}

export function locateQuote(body, hash) {
	const match = /^#quote=(\d+)\.(\d+)\.([a-z0-9]+)\.(.+)$/.exec(hash);
	if (!match) return;
	const [, offset, size, digest, encoded] = match;
	let prefix;
	try { prefix = decodeURIComponent(encoded); } catch { return; }
	const length = Number(size);
	if (!length || length > body.length || !prefix) return;
	const matches = start => start + length <= body.length && fingerprint(body.slice(start, start + length)) === digest;
	if (body.startsWith(prefix, +offset) && matches(+offset)) return [+offset, +offset + length];
	// After an edit, move only to an unambiguous match, limiting work for untrusted URLs.
	let found;
	let budget = body.length * 4;
	for (let i = body.indexOf(prefix); i !== -1 && i + length <= body.length; i = body.indexOf(prefix, i + 1)) {
		budget -= length;
		if (budget < 0) return;
		if (!matches(i)) continue;
		if (found) return;
		found = [i, i + length];
	}
	return found;
}

export function citation(title, url, markdown = '') {
	const source = '[' + title.replace(/[\\[\]]/g, '\\$&') + '](' + url.replaceAll('(', '%28').replaceAll(')', '%29') + ')';
	return markdown ? markdown.trim().replace(/^/gm, '> ') + '\n\n—— ' + source : source;
}
