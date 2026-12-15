import { locateQuote, quoteHash } from '../utils/quote.mjs';

interface SelectionHooks {
	onContextMenu?: () => void;
	onCopy?: (text: string) => void;
}

export function setupSelection(prose: HTMLElement, toolbar: HTMLElement, url: string, hooks: SelectionHooks = {}) {
	let selected: Range | undefined;
	let dragging = false;
	const coarse = matchMedia('(pointer: coarse)');

	function dismiss() {
		toolbar.hidden = true;
		selected = undefined;
	}

	function position() {
		if (!selected) return;
		const rect = selected.getBoundingClientRect();
		const visible = rect.bottom >= 60 && rect.top <= innerHeight;
		toolbar.hidden = !visible;
		if (!visible || coarse.matches) return;

		const { offsetWidth: width, offsetHeight: height } = toolbar;
		const center = (rect.left + rect.right) / 2;
		const left = Math.max(8, Math.min(innerWidth - width - 8, center - width / 2));
		const above = rect.top > height + 72;
		const top = Math.min(innerHeight - height - 12, above ? rect.top - height - 10 : rect.bottom + 10);
		toolbar.style.left = left + 'px';
		toolbar.style.top = top + 'px';
	}

	function update() {
		const selection = getSelection();
		if (dragging || toolbar.contains(document.activeElement)) return;
		const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
		if (!range || !prose.contains(range.commonAncestorContainer) || !range.toString().trim()) {
			dismiss();
			return;
		}
		selected = range.cloneRange();
		position();
	}

	toolbar.onmousedown = (event) => event.preventDefault();
	document.addEventListener('pointerdown', (event) => {
		if (toolbar.contains(event.target as Node)) return;
		dragging = true;
		dismiss();
	});
	for (const event of ['pointerup', 'pointercancel']) {
		document.addEventListener(event, () => {
			if (!dragging) return;
			dragging = false;
			requestAnimationFrame(update);
		});
	}
	document.addEventListener('selectionchange', update);
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !toolbar.hidden) dismiss();
	});
	prose.addEventListener('contextmenu', (event) => {
		const selection = getSelection();
		const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
		if (!range || !prose.contains(range.commonAncestorContainer) || !range.toString().trim()) return;
		event.preventDefault();
		selected = range.cloneRange();
		hooks.onContextMenu?.();
	});
	prose.addEventListener('copy', (event) => {
		const selection = getSelection();
		const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
		if (!range || !prose.contains(range.commonAncestorContainer)) return;
		const text = selection?.toString();
		if (!text?.trim() || !event.clipboardData) return;
		event.preventDefault();
		event.clipboardData.setData('text/plain', text);
		dismiss();
		hooks.onCopy?.(text);
	});
	addEventListener('scroll', position, { passive: true });
	addEventListener('resize', position);

	function restore() {
		if ('highlights' in CSS) CSS.highlights.delete('shared-quote');
		const bounds = locateQuote(prose.textContent ?? '', location.hash);
		if (!bounds) return;
		const range = document.createRange();
		const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT);
		let offset = 0;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const end = offset + (node.textContent?.length ?? 0);
			if (offset <= bounds[0] && bounds[0] < end) range.setStart(node, bounds[0] - offset);
			if (end >= bounds[1]) {
				range.setEnd(node, bounds[1] - offset);
				break;
			}
			offset = end;
		}
		for (let el = range.startContainer.parentElement; el && el !== prose; el = el.parentElement) {
			if (el instanceof HTMLDetailsElement) el.open = true;
		}
		if ('highlights' in CSS) CSS.highlights.set('shared-quote', new Highlight(range));
		else {
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
		}
		requestAnimationFrame(() => scrollBy(0, range.getBoundingClientRect().top - innerHeight * 0.28));
	}
	addEventListener('hashchange', restore);
	if (document.readyState === 'complete') restore();
	else addEventListener('load', restore, { once: true });

	function visibleText(range: Range) {
		const frag = range.cloneContents();
		frag.querySelectorAll('.katex-mathml, button, .section-share').forEach((el) => el.remove());
		return frag.textContent ?? '';
	}

	return () => {
		if (!selected) return;
		const before = document.createRange();
		before.selectNodeContents(prose);
		before.setEnd(selected.startContainer, selected.startOffset);
		const href = url + quoteHash(selected.toString(), before.toString().length);

		const after = document.createRange();
		after.selectNodeContents(prose);
		after.setStart(selected.endContainer, selected.endOffset);

		const contextBefore = visibleText(before)
			.split(/\r?\n/)
			.map((s) => s.trim())
			.filter(Boolean)
			.pop()
			?.slice(-80) ?? '';
		const contextAfter = visibleText(after)
			.split(/\r?\n/)
			.map((s) => s.trim())
			.filter(Boolean)[0]
			?.slice(0, 80) ?? '';

		const fragment = selected.cloneContents();
		// cloneContents omits the common ancestor, including inline formatting and code fences.
		let parent = selected.commonAncestorContainer;
		if (!(parent instanceof Element)) parent = parent.parentElement!;
		while (parent instanceof Element && parent !== prose) {
			const wrapper = parent.cloneNode(false);
			wrapper.appendChild(fragment);
			fragment.append(wrapper);
			parent = parent.parentElement!;
		}
		return {
			href,
			fragment,
			text: visibleText(selected).trim() || selected.toString().trim(),
			before: contextBefore,
			after: contextAfter,
		};
	};
}
