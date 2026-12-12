import { locateQuote, quoteHash } from '../utils/quote.mjs';

export function setupSelection(prose: HTMLElement, toolbar: HTMLElement, url: string) {
	let selected: Range | undefined;
	let dragging = false;
	const trigger = toolbar.querySelector('button')!;
	const menu = toolbar.querySelector<HTMLElement>('.panel')!;
	function expand(open: boolean) {
		trigger.setAttribute('aria-expanded', String(open));
		menu.hidden = !open;
		if (open) position();
	}
	function dismiss() {
		expand(false);
		toolbar.hidden = true;
		selected = undefined;
	}
	function position() {
		if (!selected) return;
		const rect = selected.getBoundingClientRect();
		toolbar.hidden = rect.bottom < 60 || rect.top > innerHeight;
		if (toolbar.hidden) {
			expand(false);
			return;
		}
		const { offsetWidth: width, offsetHeight: height } = toolbar;
		const center = (rect.left + rect.right) / 2;
		const clampLeft = (w: number) => Math.max(8, Math.min(innerWidth - w - 8, center - w / 2));
		const left = clampLeft(width);
		const below = matchMedia('(pointer: coarse)').matches && rect.bottom + height + 32 < innerHeight;
		const above = !below && rect.top > height + 72;
		const top = Math.min(innerHeight - height - 12, above ? rect.top - height - 8 : rect.bottom + 12);
		if (!menu.hidden) {
			const fitsAbove = top > menu.offsetHeight + 68;
			const fitsBelow = top + height + menu.offsetHeight + 12 < innerHeight;
			toolbar.toggleAttribute('data-above', fitsAbove && (above || !fitsBelow));
			toolbar.style.setProperty('--menu-left', clampLeft(menu.offsetWidth) - left + 'px');
		}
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
	toolbar.onmousedown = event => event.preventDefault();
	trigger.onclick = event => {
		const opening = menu.hidden;
		expand(opening);
		if (opening && event.detail === 0) menu.querySelector('button')?.focus({ preventScroll: true });
	};
	toolbar.addEventListener('focusout', event => {
		if (event.relatedTarget instanceof Node && !toolbar.contains(event.relatedTarget)) expand(false);
	});
	document.addEventListener('pointerdown', event => {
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
	document.addEventListener('keydown', event => {
		if (event.key !== 'Escape' || toolbar.hidden) return;
		if (menu.hidden) dismiss();
		else {
			if (menu.contains(document.activeElement)) trigger.focus({ preventScroll: true });
			expand(false);
		}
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

	return () => {
		if (!selected) return;
		expand(false);
		const before = document.createRange();
		before.selectNodeContents(prose);
		before.setEnd(selected.startContainer, selected.startOffset);
		const href = url + quoteHash(selected.toString(), before.toString().length);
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
		return { href, fragment, text: getSelection()?.toString().trim() || selected.toString().trim() };
	};
}
