import TurndownService from 'turndown';

const markdown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
markdown.addRule('fencedCode', {
	filter: 'pre',
	replacement: (_, node) => {
		const code = node.textContent ?? '';
		const fence = '`'.repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), match => match[0].length + 1)));
		return '\n\n' + fence + (node.getAttribute('data-language') ?? '') + '\n' + code + '\n' + fence + '\n\n';
	},
});
markdown.addRule('strike', { filter: ['del', 's'], replacement: text => '~~' + text + '~~' });
markdown.keep('table');

export function quoteMarkdown(fragment: DocumentFragment, url: string) {
	fragment.querySelectorAll('button, .section-share').forEach(node => node.remove());
	for (const el of fragment.querySelectorAll('.katex')) {
		const source = el.querySelector('annotation')?.textContent;
		const delimit = el.closest('.katex-display') ? '$$' : '$';
		if (source) el.replaceWith(delimit + source + delimit);
	}
	for (const el of fragment.querySelectorAll('a[href], img[src]')) {
		const attr = el.matches('a') ? 'href' : 'src';
		el.setAttribute(attr, new URL(el.getAttribute(attr)!, url).href);
	}
	return markdown.turndown(fragment);
}
