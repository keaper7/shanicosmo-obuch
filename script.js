'use strict';

// Открытое меню не перекрывает страницу после перехода или смены ориентации.
const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('#menu');
const header = document.querySelector('header');
toggle.hidden = false;

// На телефоне та же кнопка в шапке подхватывает запись при прокрутке.
const mobile = matchMedia('(max-width: 920px)');
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
const headerAction = header.querySelector('.btn');
const primaryActions = document.querySelectorAll('.intro .btn, .trust .btn, .about .btn, .invitation .btn, .catalog .options .btn, #booking');
let actionObserver;
function observeBooking() {
    actionObserver?.disconnect();
    header.classList.remove('inline-booking', 'ready');
    if (!mobile.matches || !('IntersectionObserver' in window)) return;
    const visible = new Set();
    actionObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.intersectionRatio >= .72) visible.add(entry.target);
            else visible.delete(entry.target);
        }
        header.classList.toggle('inline-booking', visible.size > 0);
        if (!header.classList.contains('ready')) requestAnimationFrame(() => header.classList.add('ready'));
    }, { rootMargin: '-' + header.offsetHeight + 'px 0px 0px', threshold: .72 });
    primaryActions.forEach(link => actionObserver.observe(link));
}
observeBooking();
mobile.addEventListener('change', observeBooking);

function setMenu(open) {
    menu.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
    if (open) header.classList.remove('is-away');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
toggle.addEventListener('click', event => {
    const open = !menu.classList.contains('open');
    setMenu(open);
    if (open && event.detail === 0) menu.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
    }
});
document.addEventListener('click', event => {
    if (menu.classList.contains('open') && !toggle.contains(event.target) &&
        (!menu.contains(event.target) || event.target.closest('a'))) setMenu(false);
});
header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
mobile.addEventListener('change', () => setMenu(false));
window.addEventListener('pagehide', () => setMenu(false));
window.addEventListener('pageshow', () => setMenu(false));

const topLink = document.querySelector('.to-top');
let lastTop = 0;
let headerTop = Math.max(0, scrollY);
let headerTravel = 0;
let scrollFrame = 0;

function updateScrollControls() {
    scrollFrame = 0;
    const top = Math.max(0, scrollY);
    const delta = top - headerTop;
    headerTop = top;
    header.classList.toggle('is-scrolled', top > 12);

    if (top < 96 || header.classList.contains('menu-open')) {
        headerTravel = 0;
        header.classList.remove('is-away');
    } else if (delta) {
        // Небольшие колебания прокрутки не должны переключать шапку.
        headerTravel = Math.sign(delta) === Math.sign(headerTravel) ? headerTravel + delta : delta;
        if (headerTravel >= 16) header.classList.add('is-away');
        if (headerTravel <= -10) header.classList.remove('is-away');
    }

    // Не перекрываем цены и кнопки, пока посетитель листает вниз.
    if (top < innerHeight * 1.15) topLink.hidden = true;
    else if (!mobile.matches) topLink.hidden = false;
    else if (Math.abs(top - lastTop) < 8) return;
    else topLink.hidden = top > lastTop;
    lastTop = top;
}
window.addEventListener('scroll', () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollControls);
}, { passive: true });
window.addEventListener('pageshow', () => {
    headerTop = Math.max(0, scrollY);
    headerTravel = 0;
    header.classList.remove('is-away');
    updateScrollControls();
});
updateScrollControls();

// Никакой автопрокрутки во время чтения отзыва.
document.querySelectorAll('[data-carousel]').forEach(section => {
    const slides = [...section.querySelectorAll('[data-slide]')];
    const area = slides[0].parentElement;
    const controls = section.querySelector('.controls');
    const counter = controls.querySelector('b');
    controls.style.setProperty('--count', slides.length);
    let index = 0;
    function show(step) {
        index = (index + step + slides.length) % slides.length;
        slides.forEach((slide, i) => { slide.hidden = i !== index; });
        controls.style.setProperty('--current', index);
        counter.textContent = String(index + 1);
    }
    show(0);
    controls.hidden = false;
    controls.querySelector('[data-prev]').addEventListener('click', () => show(-1));
    controls.querySelector('[data-next]').addEventListener('click', () => show(1));
    controls.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') show(-1);
        if (event.key === 'ArrowRight') show(1);
    });
    let start;
    area.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    area.addEventListener('touchcancel', () => { start = null; });
    area.addEventListener('touchend', event => {
        if (!start) return;
        const dx = event.changedTouches[0].clientX - start.clientX;
        const dy = event.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) show(dx < 0 ? 1 : -1);
        start = null;
    });
});

// Список остаётся обычным details. Высоту измеряем только при нажатии на заголовок.
const folds = new Map();
function finishFolds() {
    for (const [item, { animation, open }] of folds) {
        animation.cancel();
        item.open = open;
    }
    folds.clear();
}
document.querySelectorAll('.catalog summary, .faq summary').forEach(summary => {
    const item = summary.parentElement;
    const body = summary.nextElementSibling;
    summary.addEventListener('click', event => {
        if (!motionAllowed.matches || !body.animate || event.defaultPrevented) return;
        event.preventDefault();
        const previous = folds.get(item);
        const open = !(previous?.open ?? item.open);
        const start = item.open ? body.getBoundingClientRect().height : 0;
        previous?.animation.cancel();
        item.open = true;
        const end = open ? body.getBoundingClientRect().height : 0;
        const animation = body.animate([
            { height: start + 'px', overflow: 'clip' },
            { height: end + 'px', overflow: 'clip' }
        ], { duration: open ? 340 : 245, easing: 'cubic-bezier(.22,.7,.25,1)' });
        folds.set(item, { animation, open });
        animation.onfinish = () => {
            if (folds.get(item)?.animation !== animation) return;
            item.open = open;
            folds.delete(item);
        };
    });
});
motionAllowed.addEventListener('change', finishFolds);
window.addEventListener('pagehide', finishFolds);

// В ссылках сохраняется только выбранная зона из прайса. Текст поиска остаётся на странице.
const zones = new Map([
    ['face', 'Лицо'], ['forehead', 'Лоб'], ['brows', 'Межбровье'], ['eyes', 'Вокруг глаз'],
    ['nose', 'Нос'], ['lips', 'Губы'], ['chin', 'Подбородок'], ['neck', 'Шея'],
    ['scalp', 'Кожа головы'], ['underarms', 'Подмышки'], ['palms', 'Ладони'], ['feet', 'Стопы']
]);

// В адресе передаём только известные ключи, без текста из строки поиска.
const topics = new Map([
    ['cleaning', { parent: 'aesthetics', title: 'Чистка лица' }],
    ['peeling', { parent: 'aesthetics', title: 'Пилинги' }],
    ['forehead', { parent: 'botulinum', title: 'Ботулинотерапия лба' }]
]);

// Список и диапазон цен берутся из одной и той же разметки.
const catalog = document.querySelector('.catalog');
if (catalog) {
    const normalize = value => value.toLowerCase().replace(/ё/g, 'е')
        .replace(/[^\p{L}\d]+/gu, ' ').trim();
    const search = catalog.querySelector('.search');
    const input = search.querySelector('input');
    const clear = search.querySelector('button');
    const status = catalog.querySelector('.results');
    const suggestions = catalog.querySelector('.suggestions');
    const picker = catalog.querySelector('.zone-picker');
    const trigger = picker.querySelector('.zone-trigger');
    const panel = picker.querySelector('#zones');
    const resetZone = picker.querySelector('.zone-clear');
    const resetSearch = catalog.querySelector('.reset-filters');
    let zone = '';
    for (const [id, label] of zones) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.zoneId = id;
        button.textContent = label;
        panel.append(button);
    }
    function showZones(open) {
        trigger.setAttribute('aria-expanded', String(open));
        panel.hidden = !open;
    }
    function selectZone(id) {
        zone = id;
        trigger.querySelector('span').textContent = zones.get(zone) || 'Выбрать зону';
        resetZone.hidden = !zone;
        for (const button of panel.children) {
            button.setAttribute('aria-pressed', String(button.dataset.zoneId === zone));
        }
        showZones(false);
    }
    trigger.addEventListener('click', () => showZones(panel.hidden));
    panel.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        // Быстрые запросы заменяются зоной, введённое вручную название можно уточнить.
        if (suggestions.querySelector('[aria-pressed=true]')) input.value = '';
        selectZone(zone === button.dataset.zoneId ? '' : button.dataset.zoneId);
        filter();
        trigger.focus({ preventScroll: true });
        if (trigger.getBoundingClientRect().top < header.offsetHeight) {
            trigger.scrollIntoView({ block: 'start' });
        }
    });
    resetZone.addEventListener('click', () => {
        selectZone('');
        filter();
        trigger.focus({ preventScroll: true });
    });
    resetSearch.addEventListener('click', () => {
        selectZone('');
        input.value = '';
        filter();
        input.focus();
    });
    picker.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !panel.hidden) {
            showZones(false);
            trigger.focus();
        }
    });
    selectZone('');
    picker.hidden = false;
    const money = new Intl.NumberFormat('ru-RU');
    const categories = [...catalog.querySelectorAll('details')].map(item => {
        const name = normalize(item.querySelector('.category').textContent);
        const range = document.createElement('span');
        range.className = 'range';
        item.querySelector('.disclosure').before(range);
        const rows = [...item.querySelectorAll('li')].map(row => {
            const group = row.closest('.sub-group')?.querySelector('h3')?.textContent || '';
            const product = row.querySelector('.product').textContent;
            const cost = Number(row.querySelector('.price').textContent.replace(/\D/g, ''));
            const topic = row.closest('[data-topic]')?.dataset.topic;
            const areas = row.closest('[data-zone]')?.dataset.zone.split(' ') || [];
            const text = normalize([name, group, product, topics.get(topic)?.title,
                ...areas.map(id => zones.get(id))].join(' '));
            return { row, cost, text, topic, areas };
        });
        return { item, range, rows, link: item.querySelector('.options .btn') };
    });

    const togglePrices = catalog.querySelector('.toggle-prices');
    const guide = catalog.querySelector('.price-guide');
    const visibleCategories = () => categories.filter(({ item }) => !item.hidden);
    function syncPrices() {
        const visible = visibleCategories();
        const allOpen = visible.every(({ item }) => item.open);
        guide.hidden = visible.length < 2;
        togglePrices.textContent = allOpen ? 'Свернуть всё' : 'Раскрыть всё';
        guide.querySelector('p').textContent = allOpen
            ? 'Все найденные направления раскрыты.'
            : 'Выберите направление, чтобы увидеть все процедуры и цены.';
    }
    togglePrices.hidden = false;
    togglePrices.addEventListener('click', () => {
        finishFolds();
        const visible = visibleCategories();
        const open = visible.some(({ item }) => !item.open);
        for (const { item } of visible) item.open = open;
        syncPrices();
    });
    for (const { item } of categories) item.addEventListener('toggle', syncPrices);

    // Формы слов из прайса и из разговорных запросов.
    const roots = new Map([
        ['губы', 'губ'], ['губах', 'губ'], ['чистка', 'чистк'], ['чистку', 'чистк'],
        ['чистки', 'чистк'], ['пилинги', 'пилинг'], ['волосы', 'волос'],
        ['глаза', 'глаз'], ['шеи', 'шея'], ['подбородок', 'подбород'],
        ['подмышки', 'подмыш'], ['стопы', 'стоп'], ['головы', 'голов']
    ]);
    let previouslyOpen;
    function filter() {
        finishFolds();
        const query = normalize(input.value);
        const filtering = Boolean(query || zone);
        const words = query.split(' ').map(word => roots.get(word) || word);
        clear.hidden = !input.value;
        status.hidden = !filtering;
        if (filtering && !previouslyOpen) previouslyOpen = categories.filter(c => c.item.open);
        let count = 0;
        for (const category of categories) {
            const { item, rows, range } = category;
            const costs = [];
            const matches = new Set();
            for (const { row, text, cost, topic, areas } of rows) {
                row.hidden = Boolean(zone && !areas.includes(zone)) || !words.every(word => text.includes(word));
                if (!row.hidden) {
                    costs.push(cost);
                    matches.add(topic);
                }
            }
            for (const group of item.querySelectorAll('.sub-group')) {
                group.hidden = !group.querySelector('li:not([hidden])');
            }
            item.hidden = !costs.length;
            if (filtering) item.open = !item.hidden;
            else if (previouslyOpen) item.open = previouslyOpen.includes(category);
            if (!costs.length) continue;
            const [topic] = matches;
            const id = filtering && matches.size === 1 && topics.has(topic) ? topic : item.id;
            category.link.href = 'contacts.html#' + id + (zone ? '/' + zone : '');
            const min = Math.min(...costs);
            const max = Math.max(...costs);
            range.textContent = min === max ? money.format(min) + ' ₽'
                : money.format(min) + '–' + money.format(max) + ' ₽';
            count += costs.length;
        }
        syncPrices();
        const visible = visibleCategories();
        headerAction.href = filtering && visible.length === 1 ? visible[0].link.href : 'contacts.html';
        if (!filtering) previouslyOpen = null;
        resetSearch.hidden = !filtering || (count > 0 && !(query && zone));
        status.textContent = count ? 'Найдено позиций — ' + count
            : 'Совпадений нет. Измените запрос или сбросьте фильтры.';
        for (const button of suggestions.children) {
            button.setAttribute('aria-pressed', String(query === normalize(button.textContent)));
        }
    }

    function openCategory() {
        const [id, area] = location.hash.slice(1).split('/');
        const category = categories.find(c => c.item.id === id);
        if (!category) return;
        selectZone(category.rows.some(r => r.areas.includes(area)) ? area : '');
        input.value = '';
        filter();
        category.item.open = true;
        category.item.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    input.addEventListener('input', filter);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            input.blur();
        }
    });
    suggestions.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        selectZone('');
        input.value = button.getAttribute('aria-pressed') === 'true' ? '' : button.textContent;
        filter();
    });
    clear.addEventListener('click', () => {
        input.value = '';
        filter();
        input.focus();
    });
    search.hidden = false;
    suggestions.hidden = false;
    filter();
    window.addEventListener('hashchange', openCategory);
    if (location.hash) document.fonts.ready.then(openCategory);
    window.addEventListener('pageshow', filter);
}

// Принимаем только идентификаторы разделов прайса. Ничего не сохраняем.
const draft = document.querySelector('.draft');
if (draft) {
    const titles = new Map([
        ['lips', 'Контурная пластика губ'],
        ['filler', 'Расщепление / выведение филлера'],
        ['botulinum', 'Ботулинотерапия'],
        ['biorevitalization', 'Биоревитализация и мезотерапия'],
        ['hair', 'Волосистая часть головы'],
        ['collagen', 'Коллагенотерапия'],
        ['lipolytics', 'Липолитики'],
        ['aesthetics', 'Эстетическая косметология']
    ]);
    const telegram = document.querySelector('#booking a[aria-label="Telegram"]');
    const telegramHref = telegram.href;
    const copy = draft.querySelector('.copy');
    const message = draft.querySelector('p');
    const status = draft.querySelector('[role=status]');
    const intro = document.querySelector('.contact .lead');
    function updateDraft() {
        const [id, area] = location.hash.slice(1).split('/');
        const zoneName = zones.get(area);
        const topic = topics.get(id);
        const title = topic?.title || titles.get(id);
        const description = zoneName && !['lips', 'hair', 'forehead', 'cleaning'].includes(id)
            ? title + ' — ' + zoneName.toLowerCase() : title;
        draft.hidden = !title;
        intro.hidden = Boolean(title);
        message.textContent = title
            ? 'Здравствуйте! Подскажите, пожалуйста, когда можно записаться к Лиане по направлению «' + description + '»?' : '';
        draft.querySelector('a').href = title ? 'services.html#' + (topic?.parent || id) + (zoneName ? '/' + area : '') : 'services.html';
        const telegramUrl = new URL(telegramHref);
        if (title) telegramUrl.searchParams.set('text', message.textContent);
        telegram.href = telegramUrl.href;
        status.textContent = '';
    }
    document.querySelector('.bar a[href="#booking"]').addEventListener('click', event => {
        if (draft.hidden || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        const booking = document.querySelector('#booking');
        booking.scrollIntoView({ block: 'start' });
        booking.querySelector('a').focus({ preventScroll: true });
    });
    copy.hidden = !navigator.clipboard?.writeText;
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(message.textContent);
            status.textContent = 'Скопировано';
        } catch {
            status.textContent = 'Выделите текст и скопируйте вручную.';
        }
    });
    window.addEventListener('hashchange', updateDraft);
    updateDraft();
}

// Рукописное имя раскрывается один раз, когда портрет появляется в кадре.
const lettering = document.querySelector('.lettering');
if (lettering && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        lettering.classList.add('drawn');
        observer.disconnect();
    }, { rootMargin: '0px 0px -24px 0px' });
    observer.observe(lettering);
}
