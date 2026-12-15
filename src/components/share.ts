import type { shareData } from '../utils/share';
import { setupSelection } from './selection';

function png(canvas: HTMLCanvasElement) {
	return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject())));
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
	const dialog = container.querySelector<HTMLDialogElement>('.share-dialog')!;
	const canvas = dialog.querySelector('canvas')!;
	const notice = container.querySelector<HTMLElement>('.notice')!;
	const system = typeof navigator.share === 'function';
	const canCopy = !!navigator.clipboard?.write && !!window.ClipboardItem;
	const action = (name: string) => container.querySelector<HTMLButtonElement>('[data-action="' + name + '"]')!;
	let activeQuote: ReturnType<typeof selection>;

	async function openShareDialog(quote?: ReturnType<typeof selection>) {
		activeQuote = quote;
		dialog.dataset.mode = quote ? 'quote' : 'article';
		toolbar.hidden = true;
		const { drawCard } = await import('./share-card');
		await drawCard(
			canvas,
			article,
			quote ? { text: quote.text, href: quote.href, before: quote.before, after: quote.after } : undefined,
		);
		if (!dialog.open) dialog.showModal();
		dialog.querySelector<HTMLElement>('.card-stage')?.scrollTo(0, 0);
	}

	const selection = setupSelection(document.querySelector('.prose')!, toolbar, url, {
		onContextMenu: () => {
			const quote = selection();
			if (quote) void openShareDialog(quote);
		},
		onCopy: () => notify('已复制内容'),
	});

	container.hidden = false;
	const files = !!(system && navigator.canShare?.({ files: [new File([], 'image.png', { type: 'image/png' })] }));
	action('send').hidden = !files;

	let noticeTimer: ReturnType<typeof setTimeout>;
	function notify(text: string) {
		clearTimeout(noticeTimer);
		notice.textContent = text;
		notice.showPopover();
		noticeTimer = setTimeout(() => notice.hidePopover(), 1800);
	}

	const doneTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
	function flashDone(button: HTMLElement) {
		clearTimeout(doneTimers.get(button));
		button.dataset.done = 'true';
		doneTimers.set(
			button,
			setTimeout(() => {
				delete button.dataset.done;
			}, 1800),
		);
	}

	dialog.onclick = (event) => {
		if (event.target !== dialog) return;
		const r = dialog.getBoundingClientRect();
		if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
	};
	dialog.addEventListener('close', () => {
		if (activeQuote) getSelection()?.removeAllRanges();
	});

	function fallbackCopyText(text: string) {
		const host = (document.querySelector('dialog[open]') as HTMLElement | null) ?? document.body;
		const area = document.createElement('textarea');
		area.value = text;
		area.setAttribute('readonly', '');
		area.style.position = 'fixed';
		area.style.opacity = '0';
		area.style.pointerEvents = 'none';
		host.append(area);
		area.select();
		const ok = document.execCommand('copy');
		area.remove();
		if (!ok) throw new Error('copy failed');
	}

	async function writeText(value: string | Promise<string>) {
		if (typeof value !== 'string' && canCopy) {
			try {
				const blob = value.then((text) => new Blob([text], { type: 'text/plain' }));
				await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
				return;
			} catch {
				// Fall through to writeText / execCommand fallback
			}
		}
		const text = await value;
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			fallbackCopyText(text);
		}
	}

	container.addEventListener('click', async (event) => {
		const target = (event.target as Element).closest<HTMLElement>('[data-action]');
		if (!target) return;
		try {
			switch (target.dataset.action) {
				case 'bar-link':
					await writeText(url);
					flashDone(target);
					break;
				case 'article-open':
					await openShareDialog();
					break;
				case 'quote-open': {
					const quote = selection();
					if (!quote) return;
					await openShareDialog(quote);
					break;
				}
				case 'modal-link':
					await writeText(activeQuote?.href ?? url);
					flashDone(target);
					break;
				case 'quote-text':
					if (!activeQuote) return;
					await writeText(activeQuote.text);
					flashDone(target);
					break;
				case 'quote-md': {
					if (!activeQuote) return;
					const clone = activeQuote.fragment.cloneNode(true) as DocumentFragment;
					const text = import('./quote-markdown').then(({ quoteMarkdown }) => quoteMarkdown(clone, url));
					await writeText(text);
					flashDone(target);
					break;
				}
				case 'full':
					await writeText(
						fetch(article.markdown).then((response) => {
							if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error();
							return response.text();
						}),
					);
					flashDone(target);
					break;
				case 'close':
					dialog.close();
					break;
				case 'image': {
					const doneLabel = target.querySelector<HTMLElement>('.done-label');
					if (canCopy) {
						try {
							await copyImage(canvas);
							if (doneLabel) doneLabel.textContent = '已复制';
							flashDone(target);
							break;
						} catch {
							// Fall back to saving PNG if clipboard image write is blocked
						}
					}
					const link = document.createElement('a');
					link.download = title + '.png';
					link.href = canvas.toDataURL();
					link.click();
					if (doneLabel) doneLabel.textContent = '已保存';
					flashDone(target);
					break;
				}
				case 'send':
					await sendImage(canvas, title);
					break;
			}
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') return;
			console.error('[share]', error);
			notify(error instanceof Error && error.message.startsWith('选文') ? error.message : '操作失败，请重试');
		}
	});

	const photo = document.querySelector<HTMLImageElement>('[data-image-viewer-content]')!;
	const copy = document.querySelector<HTMLButtonElement>('[data-photo-copy]')!;
	const send = document.querySelector<HTMLButtonElement>('[data-photo-share]')!;
	copy.hidden = !canCopy;
	copy.onclick = async () => {
		try {
			await copyImage(imageCanvas(photo));
			notify('图片已复制');
		} catch {
			notify('复制失败，请长按或右键保存图片');
		}
	};
	if (!system) send.title = '复制图片链接';
	send.setAttribute('aria-label', send.title);
	send.onclick = async () => {
		const image = new URL(photo.src);
		const href = image.origin === location.origin && !import.meta.env.DEV ? new URL(image.pathname, url).href : image.href;
		try {
			if (files && image.origin === location.origin) await sendImage(imageCanvas(photo), photo.alt || title);
			else if (system) await navigator.share({ title: photo.alt || title, url: href });
			else {
				await writeText(href);
				notify('已复制图片链接');
			}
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
		link.onclick = async (event) => {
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
