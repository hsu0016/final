// 首頁大圖只從這份清單隨機抽取。使用 photos 工作表的 id，無須副檔名。
const HERO_IDS = ['fukuoka_05', 'fukuoka_10', 'fukuoka_11', 'kyoto_05', 'kyoto_07', 'kyoto_08', 'kyoto_10', 'kyoto_18', 'kyoto_22', 'vienna_05', 'vienna_07', 'vienna_11'];
const AUTO_MS = 6000;
const SLIDE_MS = 1000;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// 資料來源

// 填入 Google Apps Script 部署網址
// 留空則使用 data/travel.json
const API_URL = 'https://script.google.com/macros/s/AKfycbxoi1RRB44DWN6ppxnOFdn9h2VW2KGGREyJ9Jnl-6aG9V9rRpkPby0Ocy-T-NSjuL7WnA/exec';

// 功能一：載入導覽列

async function initMenu() {
    const nav = document.querySelector('header nav');
    const menu = document.querySelector('.menu');
    try {
        // 使用 jQuery AJAX 載入共用導覽列；若 CDN 無法載入，保留原生 fetch 備援。
        if (window.jQuery) {
            nav.innerHTML = await window.jQuery.ajax({
                url: 'nav.html',
                dataType: 'text',
                timeout: 10000
            });
        } else {
            const res = await fetch('nav.html');
            if (!res.ok) throw new Error('nav.html 載入失敗');
            nav.innerHTML = await res.text();
        }
    } catch (error) {
        console.warn(error);
        nav.innerHTML = '<a href="#fukuoka">Fukuoka</a><a href="#kyoto">Kyoto</a><a href="#vienna">Vienna</a><a href="p2.html">View Album ↗</a>';
    }
    function toggle(open) {
        nav.classList.toggle('open', open);
        menu.setAttribute('aria-expanded', String(open));
        menu.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
    }
    menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
    document.addEventListener('click', e => {
        if (!menu.contains(e.target)) toggle(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) {
            toggle(false);
            menu.focus();
        }
    });
    nav.querySelectorAll('a[href^="index.html#"]').forEach(a => {
        a.href = a.hash;
    });
}
// 從首頁精選照片隨機挑選主視覺

function initHero(regions, photos) {
    const hero = document.querySelector('#hero-img');
    const choices = photos.filter(p => HERO_IDS.includes(p.id) && safeUrl(p.src));
    function pick() {
        if (!choices.length) return;
        const index = Math.floor(Math.random() * choices.length);
        const [photo] = choices.splice(index, 1);
        const place = regions.find(r => r.region === photo.region);
        hero.onerror = pick;
        hero.onload = () => {
            hero.hidden = false;
            document.querySelector('#hero-region').textContent = place?.name_en || photo.region;
            document.querySelector('#hero-date').textContent = photo.date || place?.days || '';
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                hero.animate([{opacity: 0}, {opacity: 1}], {duration: 800});
            }
        };
        hero.alt = photo.title || place?.name || '旅行照片';
        hero.src = safeUrl(photo.src);
    }
    pick();
}
// 功能二：建立地區介紹

function initRegions() {
    const container = document.querySelector('#regions');
    if (!container) return;
    let template = document.querySelector('#region-template');
    // 建立地區 HTML 結構
    if (!template) {
        template = document.createElement('template');
        template.innerHTML = `
            <section class="region">
                <div class="region-info">
                    <p class="region-country"
                       data-field="country"></p>
                    <h2 data-field="name_en"></h2>
                    <h3 data-field="heading"></h3>
                    <p class="region-date"
                       data-field="days"></p>
                    <p class="region-description"
                       data-field="description"></p>
                    <a class="album-btn" href="p2.html">
                        View Album ↗
                    </a>
                </div>
                <div class="slider">
                    <div class="stage" role="group" tabindex="0"></div>
                    <div class="dots"></div>
                </div>
            </section>
        `;
    }
    // 優先讀試算表，連線失敗時改讀本機備份
    async function loadData() {
        container.textContent = '正在載入旅行照片…';
        for (const url of [API_URL.trim(), 'data/travel.json'].filter(Boolean)) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 10000);
            try {
                const res = await fetch(url, {signal: controller.signal});
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const data = await res.json();
                if (!Array.isArray(data.regions) || !Array.isArray(data.photos)) {
                    throw new Error('資料格式錯誤');
                }
                initHero(data.regions, data.photos);
                render(data.regions, data.photos);
                return;
            } catch (error) {
                console.warn('資料載入失敗', error);
            } finally {
                clearTimeout(timeout);
            }
        }
        container.textContent = '請檢查試算表部署網址及 data/travel.json。';
    }
    // 將資料放入網頁
    function render(regions, photos) {
        container.replaceChildren();
        // 地區排序
        regions.sort((a, b) => a.sort - b.sort);
        regions.forEach(region => {
            // 篩選該地區的輪播照片
            const slides = photos.filter(photo =>
                photo.region === region.region &&
                isSelected(photo.featured) &&
                safeUrl(photo.src)
            ).sort((a, b) => a.slide_order - b.slide_order);
            // 複製地區模板
            const card = template.content.cloneNode(true);
            const section = card.querySelector('.region');
            section.id = region.region;
            // 整理地區文字
            const fields = {
                ...region,
                heading: [
                    region.subtitle
                ].filter(Boolean).join(' — ')
            };
            // 填入文字
            card.querySelectorAll('[data-field]').forEach(el => {
                el.textContent = fields[el.dataset.field] ?? '';
            });
            // 三個地區共用同一頁，按鈕依地區顯示當地語言
            const album = card.querySelector('.album-btn');
            const german = region.region === 'vienna';
            album.lang = german ? 'de' : 'ja';
            album.textContent = german ? 'Album ansehen ↗' : 'アルバムを見る ↗';
            album.href = 'p2.html';
            // 建立照片輪播
            const slider = card.querySelector('.slider');
            container.appendChild(card);
            if (slides.length) {
                initSlider(slider, slides, region);
            } else {
                slider.textContent = '這個地區還沒有輪播照片';
            }
        });
        if (!regions.length) {
            container.textContent = '目前沒有地區資料';
        }
        // 從第二頁返回首頁時定位
        const target = document.getElementById(
            location.hash.slice(1)
        );
        if (target && container.contains(target)) {
            target.scrollIntoView();
        }
    }
    loadData();
}

// Explore 使用瀏覽器的平滑捲動，保留固定導覽列的距離
document.querySelector('.explore').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.querySelector('#regions').scrollIntoView({
        behavior: reduced.matches ? 'instant' : 'smooth',
        block: 'start'
    });
});

// 每個地區的輪播獨立計時，中央與兩側照片隨手勢一起移動
function initSlider(slider, slides, region) {
    const stage = slider.querySelector('.stage');
    const dots = slider.querySelector('.dots');
    const total = slides.length;
    const wrap = i => ((i % total) + total) % total;
    let current = Math.max(0, slides.findIndex(p => p.id === region.cover));
    let position = current;
    let timer, animation, drag;
    let visible = false;
    let hover = false;
    let focus = false;

    stage.setAttribute('aria-label', region.name + '照片，可左右拖曳或使用方向鍵');
    const buttons = total === 1 ? [] : slides.map((photo, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', region.name + '第 ' + (i + 1) + ' 張');
        button.addEventListener('click', () => {
            const delta = wrap(i - current);
            go(current + (delta > total / 2 ? delta - total : delta));
        });
        dots.append(button);
        return button;
    });

    // 前後各預留一張，跨越首尾時重用畫面外的圖片
    const cards = Array.from({length: total === 1 ? 1 : 5}, () => {
        const img = document.createElement('img');
        img.draggable = false;
        stage.append(img);
        return img;
    });

    function draw(value) {
        position = value;
        const middle = Math.round(value);
        for (let offset = -Math.floor(cards.length / 2); offset <= Math.floor(cards.length / 2); offset++) {
            const slot = middle + offset;
            const img = cards[((slot % cards.length) + cards.length) % cards.length];
            const index = wrap(slot);
            if (img.dataset.index !== String(index)) {
                const photo = slides[index];
                img.dataset.index = String(index);
                img.alt = photo.title || region.name + '旅行照片 ' + (index + 1);
                img.src = safeUrl(photo.src);
            }
            const x = slot - value;
            const distance = Math.abs(x);
            const depth = Math.min(distance, 1);
            const opacity = (1 - .56 * depth) * Math.min(1, Math.max(0, 2 - distance));
            img.style.transform = 'translateX(' + (x * 39) + '%) scale(' + (1 - .22 * depth) + ')';
            img.style.zIndex = String(100 - Math.round(distance * 30));
            img.style.opacity = opacity;
            img.setAttribute('aria-hidden', String(slot !== middle));
            img.classList.toggle('front', slot === middle);
        }
        buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === wrap(middle))));
    }

    draw(current);
    if (total === 1) {
        dots.remove();
        stage.removeAttribute('tabindex');
        stage.classList.add('single');
        return;
    }

    function schedule() {
        clearTimeout(timer);
        if (visible && !document.hidden && !reduced.matches && !hover && !focus && !drag) {
            timer = setTimeout(() => go(current + 1), AUTO_MS);
        }
    }

    function go(target) {
        cancelAnimationFrame(animation);
        current = target;
        const from = position;
        const start = performance.now();
        function step(now) {
            const t = Math.min(1, Math.max(0, (now - start) / SLIDE_MS));
            draw(from + (target - from) * (1 - (1 - t) ** 3));
            if (t < 1) animation = requestAnimationFrame(step);
        }
        if (reduced.matches || from === target) draw(target);
        else animation = requestAnimationFrame(step);
        schedule();
    }

    stage.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || drag) return;
        cancelAnimationFrame(animation);
        drag = {id: e.pointerId, x: e.clientX, from: position};
        stage.setPointerCapture(e.pointerId);
        schedule();
    });

    stage.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const delta = (drag.x - e.clientX) / (stage.clientWidth * .29);
        draw(drag.from + Math.max(-1, Math.min(1, delta)));
    });

    function release(e) {
        if (drag?.id !== e.pointerId) return;
        const dx = drag.x - e.clientX;
        const base = Math.round(drag.from);
        drag = null;
        if (e.type !== 'pointerup') return go(base);
        if (Math.abs(dx) > Math.min(42, stage.clientWidth * .09)) {
            go(base + Math.sign(dx));
        } else if (Math.abs(dx) < 6) {
            const fraction = (e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth;
            go(base + (fraction < .14 ? -1 : fraction > .86 ? 1 : 0));
        } else go(base);
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        stage.addEventListener(name, release);
    }
    stage.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        go(current + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    slider.addEventListener('pointerenter', e => { hover = e.pointerType === 'mouse'; schedule(); });
    slider.addEventListener('pointerleave', () => { hover = false; schedule(); });
    slider.addEventListener('focusin', e => { focus = e.target.matches(':focus-visible'); schedule(); });
    slider.addEventListener('focusout', () => { focus = false; schedule(); });
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        schedule();
    }).observe(slider);
}

// 共用工具

// 確認照片網址

function safeUrl(url) {
    if (!url) return '';
    try {
        const u = new URL(url, document.baseURI);
        return ['http:', 'https:'].includes(u.protocol)
            ? u.href
            : '';
    } catch {
        return '';
    }
}
// 判斷是否為首頁輪播照片

function isSelected(value) {
    return ['true', '1'].includes(
        String(value).trim().toLowerCase()
    );
}
// 首頁互動：滑鼠移入、觸控點按或鍵盤聚焦
function initHeroMotion() {
    const hero = document.querySelector('.hero');
    const title = hero.querySelector('.hero-title');
    const overlay = hero.querySelector('.hero-overlay');
    const duration = 1500; // 淡入時間，單位為毫秒

    // 將原本的連結移到副標題，保留點擊捲動事件
    const subtitle = title.querySelector('p');
    const explore = hero.querySelector('.explore');
    const arrow = explore.querySelector('span');
    arrow.setAttribute('aria-hidden', 'true');
    explore.replaceChildren(subtitle.textContent.trim(), arrow);
    subtitle.replaceChildren(explore);
    hero.querySelector('.hero-text')?.remove();

    let hovered = false;
    let tapped = false;
    let focused = false;

    function update() {
        const show = hovered || tapped || focused;
        if (show === hero.classList.contains('revealed')) return;
        const start = {
            opacity: getComputedStyle(title).opacity,
            transform: getComputedStyle(title).transform
        };
        const shade = Number(getComputedStyle(overlay).opacity);
        for (const layer of [title, overlay]) {
            layer.getAnimations().forEach(animation => animation.cancel());
        }
        hero.classList.toggle('revealed', show);
        if (reduced.matches) return;

        const timing = {duration: show ? duration : 850, easing: 'ease-in-out'};
        title.animate([start, {
            transform: getComputedStyle(title).transform,
            opacity: getComputedStyle(title).opacity
        }], timing);

        // 遮罩與標題同步淡入、淡出，停留期間維持深色
        overlay.animate([
            {opacity: shade},
            {opacity: getComputedStyle(overlay).opacity}
        ], timing);
    }
    function enter(e) {
        if (e.pointerType !== 'mouse' || hovered) return;
        hovered = true;
        tapped = false;
        update();
    }
    hero.addEventListener('pointerenter', enter);
    hero.addEventListener('pointermove', enter);
    hero.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse') return;
        hovered = false;
        update();
    });
    hero.addEventListener('click', e => {
        if (e.target.closest('a, button') || hovered) return;
        tapped = !tapped;
        update();
    });
    hero.addEventListener('focusin', e => {
        focused = e.target.matches(':focus-visible');
        update();
    });
    hero.addEventListener('focusout', () => {
        focused = false;
        update();
    });
    document.querySelector('.totopbt a').setAttribute('aria-label', '回到頁首');
}

initHeroMotion();
// 啟動功能

initMenu();
initRegions();
