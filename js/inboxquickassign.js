/* Copyright (C) 2026 Air MKG
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Inbox, affectation rapide : sur la ligne « Attribué à » du mail lu, une pastille par personne de la boîte (sauf
 * soi, qui a déjà « M'attribuer »). Un clic attribue la personne, un second clic la retire.
 *
 * Inbox ne publie pas sa fonction d'affectation. Le clic passe donc par sa propre fenêtre « Modifier », ouverte
 * cachée : la case de la personne y est cochée ou décochée, puis la fenêtre est refermée. Tout le comportement
 * d'Inbox est gardé (affichage immédiat, liste, toast « Annuler », conversations repliées, journal, droits).
 * Si une future version d'Inbox change cette fenêtre, elle s'affiche normalement au lieu de rester cachée : rien
 * n'est fait sans que l'utilisateur le voie.
 */
(function () {
	'use strict';

	const D = typeof Dolibarr !== 'undefined' ? Dolibarr : null;
	const I = D && D.tools ? D.tools.inbox : null;
	if (!I || typeof I.api !== 'function' || typeof I.esc !== 'function') {
		return;
	}

	// Pastilles au plus (les autres personnes restent dans « Modifier »)
	const MAX_CHIPS = 8;
	// Attente de la fenêtre « Modifier » (elle lit les personnes de la boîte sur le serveur avant de s'ouvrir)
	const WAIT_MS = 8000;
	const me = +(I.ctx('INBOX_USER_ID', 0) || 0);
	const T = /^en/i.test(document.documentElement.lang || '') ? {
		group: 'Quick assignment',
		add: 'Assign to %s',
		remove: 'Remove %s',
		failed: 'Quick assignment is not available here: use « Edit ».',
	} : {
		group: 'Affectation rapide',
		add: 'Affecter à %s',
		remove: 'Retirer %s',
		failed: 'Affectation rapide indisponible ici : utilisez « Modifier ».',
	};
	const tr = (key, value) => T[key].replace('%s', value || '');
	const esc = I.esc;

	// Personnes de chaque boîte (account => Promise), lues une fois par page
	const people = new Map();
	// Essais d'une ligne dont le mail n'est pas encore connu (conversation en cours de chargement)
	const tries = new WeakMap();
	// Un clic après l'autre : la fenêtre « Modifier » est modale
	let queue = Promise.resolve();
	// Pastille qui avait le focus : Inbox repeint la ligne (deux fois : tout de suite, puis à la réponse du serveur),
	// le focus revient sur la nouvelle pastille tant que l'utilisateur ne l'a pas mis ailleurs
	let wantFocus = null;

	// Mêmes initiales et même couleur que les pastilles d'Inbox (js/inbox-mail.js : initials, hue('u' + id))
	function initials(name) {
		const src = (name || '?').replace(/[<>"]/g, '').trim();
		const parts = src.split(/[\s.@_-]+/).filter(Boolean);
		return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
	}
	function hue(text) {
		let h = 0;
		for (const c of String(text || '')) {
			h = (h * 31 + c.charCodeAt(0)) % 360;
		}
		return h;
	}

	function peopleOf(account) {
		if (!people.has(account)) {
			const p = I.api('assign', 'people', { id: account })
				.then(res => (res && Array.isArray(res.people) ? res.people : []).map(x => ({ id: +x.id, name: String(x.name || ''), photo: String(x.photo || '') })))
				.catch(err => {
					people.delete(account);
					throw err;
				});
			people.set(account, p);
		}
		return people.get(account);
	}

	/** Boîte du mail de la ligne : celle du mail ouvert, quand c'est bien lui (0 = pas encore chargé) */
	function accountOf(ids) {
		const st = typeof I.mailState === 'function' ? I.mailState() : null;
		const m = st ? st.mail : null;
		return m && ids.length === 1 && +m.id === ids[0] ? (+m.account || 0) : 0;
	}

	/** Personnes attribuées affichées par la ligne : « Moi » (is-me), les autres par leur nom */
	function assignedIn(line, list) {
		const out = new Set();
		line.querySelectorAll('.ibx-assignline__person').forEach(el => {
			if (el.classList.contains('is-me')) {
				out.add(me);
				return;
			}
			const name = Array.from(el.childNodes).filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
			const p = list.find(x => x.name === name || '#' + x.id === name);
			if (p) {
				out.add(p.id);
			}
		});
		return out;
	}

	/** Prénom seul, le nom complet quand deux personnes ont le même prénom */
	function shortNames(list) {
		const first = p => (p.name.split(/\s+/)[0] || p.name || '#' + p.id);
		const count = {};
		list.forEach(p => {
			const f = first(p).toLowerCase();
			count[f] = (count[f] || 0) + 1;
		});
		return new Map(list.map(p => [p.id, count[first(p).toLowerCase()] > 1 ? (p.name || '#' + p.id) : first(p)]));
	}

	function chipHtml(p, label, on) {
		const name = p.name || '#' + p.id;
		return '<button type="button" class="ibx-btn ibx-btn--sm ibx-btn--ghost iqa-chip" data-iqa-user="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '"'
			+ ' aria-label="' + esc(name) + '" title="' + esc(tr(on ? 'remove' : 'add', name)) + '">'
			+ '<span class="ibx-avatar ibx-avatar--xs iqa-chip__avatar"' + (p.photo ? ' data-iqa-photo="' + esc(p.photo) + '"' : '')
			+ ' style="--ibx-avatar-h:' + hue('u' + p.id) + '" aria-hidden="true">' + esc(initials(name)) + '</span>'
			+ '<span class="iqa-chip__name" aria-hidden="true">' + esc(label) + '</span></button>';
	}

	function hydratePhotos(root) {
		root.querySelectorAll('[data-iqa-photo]').forEach(el => {
			const img = new Image();
			img.onload = () => {
				el.style.backgroundImage = 'url("' + img.src + '")';
				el.classList.add('has-picture');
			};
			img.src = el.dataset.iqaPhoto;
		});
	}

	/** Pastilles ajoutées à une ligne « Attribué à » (Inbox la repeint en entier après chaque changement) */
	async function enhance(line) {
		line.dataset.iqa = '1';
		const actions = line.querySelector('.ibx-assignline__actions');
		// Pas de bouton « Modifier » : mail sans Message-ID ou boîte protégée, rien à attribuer
		if (!actions || !line.querySelector('.ibx-js-assignto')) {
			return;
		}
		const ids = String(line.dataset.ids || '').split(',').map(Number).filter(Boolean);
		const account = accountOf(ids);
		if (!account) {
			const n = (tries.get(line) || 0) + 1;
			tries.set(line, n);
			if (n <= 12) {
				setTimeout(() => {
					if (line.isConnected) {
						enhance(line);
					}
				}, 250);
			}
			return;
		}
		let list;
		try {
			list = await peopleOf(account);
		} catch (err) {
			return;
		}
		if (!line.isConnected || line.querySelector('.iqa-quick')) {
			return;
		}
		const others = list.filter(p => p.id !== me).sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAX_CHIPS);
		if (!others.length) {
			return;
		}
		const on = assignedIn(line, list);
		const names = shortNames(others);
		const box = document.createElement('span');
		box.className = 'iqa-quick';
		box.setAttribute('role', 'group');
		box.setAttribute('aria-label', T.group);
		box.innerHTML = others.map(p => chipHtml(p, names.get(p.id), on.has(p.id))).join('');
		actions.parentNode.insertBefore(box, actions);
		hydratePhotos(box);
		const lost = !document.activeElement || document.activeElement === document.body;
		if (wantFocus && wantFocus.ids === line.dataset.ids && Date.now() < wantFocus.until && lost) {
			const chip = box.querySelector('.iqa-chip[data-iqa-user="' + wantFocus.uid + '"]');
			if (chip) {
				chip.focus();
			}
		}
	}

	let frame = 0;
	function scan() {
		frame = 0;
		document.querySelectorAll('.ibx-js-assignline:not([data-iqa])').forEach(line => {
			enhance(line);
		});
	}

	function waitFor(test) {
		return new Promise(resolve => {
			const end = Date.now() + WAIT_MS;
			const tick = () => {
				const v = test();
				if (v || Date.now() > end) {
					resolve(v || null);
				} else {
					setTimeout(tick, 25);
				}
			};
			tick();
		});
	}

	function lineOf(ids) {
		return Array.from(document.querySelectorAll('.ibx-js-assignline')).find(l => l.dataset.ids === ids) || null;
	}

	/** Attribuer (want) ou retirer une personne par la fenêtre « Modifier » d'Inbox, cachée le temps du clic */
	async function assign(ids, uid, want, chip) {
		const line = lineOf(ids);
		const btn = line ? line.querySelector('.ibx-js-assignto') : null;
		if (!btn) {
			return;
		}
		const before = new Set(document.querySelectorAll('dialog'));
		const root = document.documentElement;
		let done = false;
		root.classList.add('iqa-silent');
		try {
			btn.click();
			const dlg = await waitFor(() => Array.from(document.querySelectorAll('dialog[open]')).find(d => !before.has(d)) || null);
			const cb = dlg ? dlg.querySelector('input[type="checkbox"][data-user="' + uid + '"]') : null;
			if (!cb) {
				// Pas de fenêtre (mail hors de la liste...) ou une fenêtre inattendue : elle reste ouverte, visible
				if (!dlg) {
					I.toast(T.failed, { error: true });
				}
				return;
			}
			if (cb.checked !== want || cb.indeterminate) {
				cb.indeterminate = false;
				cb.checked = want;
				cb.dispatchEvent(new Event('change', { bubbles: true }));
			}
			dlg.close();
			done = true;
		} finally {
			root.classList.remove('iqa-silent');
			if (!done && chip.isConnected) {
				chip.setAttribute('aria-pressed', want ? 'false' : 'true');
			}
		}
	}

	document.addEventListener('click', e => {
		const chip = e.target.closest('.iqa-chip');
		const line = chip ? chip.closest('.ibx-js-assignline') : null;
		if (!line) {
			return;
		}
		e.preventDefault();
		const uid = +chip.dataset.iqaUser;
		const want = chip.getAttribute('aria-pressed') !== 'true';
		wantFocus = document.activeElement === chip ? { ids: line.dataset.ids, uid, until: Date.now() + 15000 } : null;
		// Tout de suite à l'écran ; la ligne repeinte par Inbox donne ensuite l'état du serveur
		chip.setAttribute('aria-pressed', want ? 'true' : 'false');
		queue = queue.then(() => assign(line.dataset.ids, uid, want, chip)).catch(err => {
			console.warn('inboxquickassign', err);
		});
	});

	new MutationObserver(() => {
		if (!frame) {
			frame = requestAnimationFrame(scan);
		}
	}).observe(document.body, { childList: true, subtree: true });
	scan();
})();
