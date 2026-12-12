import type { shareData } from '../utils/share';
import { citation } from '../utils/quote.mjs';
import { setupSelection } from './selection';

function png(canvas: HTMLCanvasElement) {
	return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject()));
}

function imageCanvas(source: HTMLImageElement) {
	const canvas = document.createElement('canvas');
	canvas.width = source.naturalWidth;
	canvas.height = source.naturalHeight;
	canvas.getContext('2d')!.drawImage(source, 0, 0);
	return canvas;
}

function copyImage(canvas: HTMLCanvasElement) {
	return navigator.clipboard.write([new ClipboardItem({ 'image/png': png(canvas) })]);
}

async function sendImage(canvas: HTMLCanvasElement, title: string) {
	const file = new File([await png(canvas)], title + '.png', { type: 'image/png' });
	await navigator.share({ title, files: [file] });
}

export function setupSharing(container: HTMLElement, sections: (HTMLElement | null)[]) {
	const article: ReturnType<typeof shareData> = JSON.parse(container.dataset.article!);
	const { title, url } = article;
	const toolbar = container.querySelector<HTMLElement>('.selection')!;
	const selection = setupSelection(document.querySelector('.prose')!, toolbar, url);
	const preview = container.querySelector('dialog')!;
	const canvas = preview.querySelector('canvas')!;
	const notice = container.querySelector<HTMLElement>('.notice')!;
	const menus = [...container.querySelectorAll('details')];
	const system = typeof navigator.share === 'function';
	const canCopy = !!navigator.clipboard?.write && !!window.ClipboardItem;
	const action = (name: string) => container.querySelector<HTMLButtonElement>('[data-action="' + name + '"]')!;
	container.hidden = false;
	action('system').hidden = !system;
	const files = system && navigator.canShare?.({ files: [new File([], 'image.png', { type: 'image/png' })] });
	action('send').hidden = !files;
	action('copy').hidden = !canCopy;
	let timer: ReturnType<typeof setTimeout>;
	function notify(text: string) {
		clearTimeout(timer);
		notice.textContent = text;
		notice.showPopover();
		timer = setTimeout(() => notice.hidePopover(), 1800);
	}

	function closeMenus(except?: Element | null) {
		for (const menu of menus) if (menu !== except) menu.open = false;
	}
	document.addEventListener('click', event => closeMenus((event.target as Element).closest('details')));
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			menus.find(menu => menu.open)?.querySelector('summary')?.focus();
			closeMenus();
		}
	});
	container.addEventListener('focusout', event => {
		if (event.relatedTarget instanceof Element) closeMenus(event.relatedTarget.closest('details'));
	});
	preview.onclick = event => {
		if (event.target !== preview) return;
		const r = preview.getBoundingClientRect();
		if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) preview.close();
	};

	async function copyText(value: string | Promise<string>) {
		if (typeof value === 'string') await navigator.clipboard.writeText(value);
		else if (canCopy) {
			const blob = value.then(text => new Blob([text], { type: 'text/plain' }));
			await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
		} else await navigator.clipboard.writeText(await value);
		notify('已复制');
	}

	container.addEventListener('click', async event => {
		const target = (event.target as Element).closest<HTMLElement>('[data-action]');
		if (!target) return;
		const selected = toolbar.contains(target);
		const quote = selected ? selection() : undefined;
		if (selected && !quote) return;
		closeMenus();
		try {
			switch (target.dataset.action) {
				case 'link': await copyText(quote?.href ?? url); break;
				case 'cite': {
					const text = quote ? import('./quote-markdown').then(({ quoteMarkdown }) =>
						citation(title, quote.href, quoteMarkdown(quote.fragment, url))) : citation(title, url);
					await copyText(text);
					break;
				}
				case 'full':
					await copyText(fetch(article.markdown).then(response => {
						if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error();
						return response.text();
					}));
					break;
				case 'system': await navigator.share({ title, url }); break;
				case 'card': {
					const { drawCard } = await import('./share-card');
					await drawCard(canvas, article, quote?.text);
					preview.showModal();
					preview.querySelector<HTMLElement>('.card-stage')?.scrollTo(0, 0);
					break;
				}
				case 'close': preview.close(); break;
				case 'copy': await copyImage(canvas); notify('图片已复制'); break;
				case 'save': {
					const link = document.createElement('a');
					link.download = title + '.png';
					link.href = canvas.toDataURL();
					link.click();
					break;
				}
				case 'send': await sendImage(canvas, title); break;
			}
			if (quote) getSelection()?.removeAllRanges();
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') return;
			notify(error instanceof Error && error.message.startsWith('选文') ? error.message : '操作失败，请检查浏览器权限后重试');
		}
	});

	const photo = document.querySelector<HTMLImageElement>('[data-image-viewer-content]')!;
	const copy = document.querySelector<HTMLButtonElement>('[data-photo-copy]')!;
	const send = document.querySelector<HTMLButtonElement>('[data-photo-share]')!;
	copy.hidden = !canCopy;
	copy.onclick = async () => {
		try { await copyImage(imageCanvas(photo)); notify('图片已复制'); }
		catch { notify('复制失败，请长按或右键保存图片'); }
	};
	if (!system) send.title = '复制图片链接';
	send.setAttribute('aria-label', send.title);
	send.onclick = async () => {
		const image = new URL(photo.src);
		const href = image.origin === location.origin && !import.meta.env.DEV
			? new URL(image.pathname, url).href : image.href;
		try {
			if (files && image.origin === location.origin) await sendImage(imageCanvas(photo), photo.alt || title);
			else if (system) await navigator.share({ title: photo.alt || title, url: href });
			else await copyText(href);
		} catch (error) {
			if (!(error instanceof DOMException && error.name === 'AbortError')) notify('图片分享失败');
		}
	};

	for (const heading of sections) {
		if (!heading) continue;
		const link = document.createElement('a');
		link.href = url + '#' + encodeURIComponent(heading.id);
		link.className = 'section-share';
		link.title = '复制章节链接';
		link.setAttribute('aria-label', link.title);
		let restore: ReturnType<typeof setTimeout>;
		link.onclick = async event => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			clearTimeout(restore);
			try {
				await navigator.clipboard.writeText(link.href);
				link.dataset.feedback = '✓';
				link.setAttribute('aria-label', '章节链接已复制');
			} catch {
				link.dataset.feedback = '!';
				link.title = '请长按或右键复制链接';
				link.setAttribute('aria-label', link.title);
			}
			restore = setTimeout(() => {
				delete link.dataset.feedback;
				link.title = '复制章节链接';
				link.setAttribute('aria-label', link.title);
			}, 2000);
		};
		heading.append(link);
	}
}
