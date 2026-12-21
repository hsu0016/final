// 與首頁共用同一份 Google Sheet 資料
// 留空則直接使用 data/travel.json
const API_URL = 'https://script.google.com/macros/s/AKfycbxoi1RRB44DWN6ppxnOFdn9h2VW2KGGREyJ9Jnl-6aG9V9rRpkPby0Ocy-T-NSjuL7WnA/exec';
const DEFAULT_REGION = 'kyoto';
const CATEGORY_NAMES = {
    architecture: 'Architecture',
    landscape: 'Landscape',
    street: 'Street',
    details: 'Details'
};

const $ = selector => document.querySelector(selector);
const viewer = $('#photo-viewer');
const p2Gallery = $('#p2-gallery');
const status = $('#p2-status');

let region = null;
let p2Photos = [];
let currentPhotos = [];
let currentIndex = 0;
let activeCategory = 'all';
let lastFocused = null;

// 01. 共用導覽列
async function initMenu() {
    const nav = $('#site-nav');
    const menu = $('.menu');

    try {
        // 使用 jQuery AJAX 載入共用導覽列；若 CDN 無法載入，保留原生 fetch 備援。
        if (window.jQuery) {
            nav.innerHTML = await window.jQuery.ajax({
                url: 'nav.html',
                dataType: 'text',
                timeout: 10000
            });
        } else {
            const response = await fetch('nav.html');
            if (!response.ok) throw new Error('nav.html 載入失敗');
            nav.innerHTML = await response.text();
        }
    } catch (error) {
        console.warn(error);
        nav.innerHTML = '<a href="index.html#fukuoka">Fukuoka</a><a href="index.html#kyoto">Kyoto</a><a href="index.html#vienna">Vienna</a>';
    }

    function toggle(open) {
        nav.classList.toggle('open', open);
        menu.setAttribute('aria-expanded', String(open));
        menu.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
    }

    menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
    document.addEventListener('click', event => {
        if (!menu.contains(event.target)) toggle(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
            toggle(false);
            menu.focus();
        }
    });
}

// 02. 取得試算表資料；無法連線時使用本機備份
async function loadData() {
    for (const url of [API_URL.trim(), 'data/travel.json'].filter(Boolean)) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data.regions) || !Array.isArray(data.photos)) {
                throw new Error('資料格式不符');
            }
            return data;
        } catch (error) {
            console.warn('相簿資料載入失敗：', error);
        } finally {
            clearTimeout(timeout);
        }
    }
    throw new Error('沒有可用的相簿資料');
}

function safeUrl(value) {
    if (!value) return '';
    try {
        const u = new URL(value, document.baseURI);
        return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
    } catch {
        return '';
    }
}

function isSelected(value) {
    return ['true', '1'].includes(String(value).trim().toLowerCase());
}

function categoryKey(photo) {
    return String(photo.category || '').trim().toLowerCase();
}

function categoryName(key) {
    return CATEGORY_NAMES[key] || key;
}

// 03. 根據 region 及 gallery 欄位選出完整相簿
async function initP2() {
    try {
        const data = await loadData();
        const requestedRegion = new URLSearchParams(location.search).get('region') || DEFAULT_REGION;

        region = data.regions.find(item => item.region === requestedRegion)
            || data.regions.find(item => item.region === DEFAULT_REGION)
            || data.regions[0];

        if (!region) {
            status.textContent = '目前沒有地區相簿。';
            return;
        }

        // 只顯示勾選 gallery 的照片，不把首頁精選照誤當成完整相簿
        p2Photos = data.photos.filter(photo =>
            photo.region === region.region && isSelected(photo.gallery) && safeUrl(photo.src)
        );

        // 每次開啟或重新整理頁面皆亂數重排，不改變 Sheet 順序
        p2Photos = shufflePhotos(p2Photos);

        document.title = (region.name_en || region.name) + ' | WanderIng';
        $('#p2-name').textContent = region.name_en || region.name;
        $('#p2-country').textContent = region.country || '';
        $('#p2-date').textContent = region.days || '';
        $('#p2-description').textContent = region.description || '';

        if (!p2Photos.length) {
            status.textContent = '這個地區的詳細相簿尚未開放。';
            return;
        }

        status.textContent = '';
        renderFilters();
        renderP2Gallery();
    } catch (error) {
        console.warn(error);
        status.textContent = '無法載入相簿，請確認試算表部署網址與 data/travel.json。';
    }
}

// 04. 自動依 category 欄位建立分類按鈕
function renderFilters() {
    const filters = $('.p2-filters');
    const keys = [...new Set(p2Photos.map(categoryKey).filter(Boolean))];
    const ordered = [
        ...Object.keys(CATEGORY_NAMES).filter(key => keys.includes(key)),
        ...keys.filter(key => !(key in CATEGORY_NAMES))
    ];

    // 計算目前地區的每個分類張數，包含 All
    const counts = new Map();
    for (const photo of p2Photos) {
        const key = categoryKey(photo);
        counts.set(key, (counts.get(key) || 0) + 1);
    }

    filters.replaceChildren();
    for (const key of ['all', ...ordered]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.category = key;
        // 名稱與張數分別放在按鈕內，使用 Flex 讓張數靠齊右側
        const label = key === 'all' ? 'All' : categoryName(key);
        const count = key === 'all' ? p2Photos.length : (counts.get(key) || 0);

        const name = document.createElement('span');
        name.className = 'p2-filter-name';
        name.textContent = label;

        const number = document.createElement('span');
        number.className = 'p2-filter-count';
        number.textContent = String(count);

        button.append(name, number);
        button.setAttribute('aria-label', label + '，' + count + ' 張照片');
        button.setAttribute('aria-pressed', String(key === activeCategory));
        button.addEventListener('click', () => {
            activeCategory = key;
            filters.querySelectorAll('button').forEach(item => {
                item.setAttribute('aria-pressed', String(item.dataset.category === key));
            });
            renderP2Gallery();
        });
        filters.append(button);
    }

    $('.p2-toolbar').hidden = false;
}

// 05. 每次載入只洗牌一次，分類時保留這次的隨機順序
function shufflePhotos(photos) {
    const shuffled = [...photos];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// 每 8 張照片使用一組固定拼貼版型；剩餘 1～7 張也有專屬版型
const PHOTOS_PER_COLLAGE = 8;

function createCollage(count) {
    const collage = document.createElement('div');
    collage.className = 'p2-collage';
    collage.dataset.count = String(count);
    return collage;
}

// 將隨機排序後的照片填入固定格位
function renderP2Gallery() {
    currentPhotos = activeCategory === 'all' ? p2Photos
        : p2Photos.filter(photo => categoryKey(photo) === activeCategory);

    p2Gallery.replaceChildren();
    let collage;

    currentPhotos.forEach((photo, index) => {
        // 開啟新的一組；依實際剩餘照片數量選擇版型
        if (index % PHOTOS_PER_COLLAGE === 0) {
            collage = createCollage(Math.min(PHOTOS_PER_COLLAGE, currentPhotos.length - index));
            p2Gallery.append(collage);
        }
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'p2-photo';
        card.setAttribute('aria-label', '查看照片：' + (photo.title || photo.location || '旅行照片'));
        card.addEventListener('click', () => openViewer(index, card));

        const img = document.createElement('img');
        img.alt = photo.title || photo.location || (region.name + '旅行照片');
        img.loading = index < 8 ? 'eager' : 'lazy';
        img.decoding = 'async';
        img.draggable = false;

        const caption = document.createElement('span');
        caption.className = 'p2-caption';
        caption.setAttribute('aria-hidden', 'true');
        const title = document.createElement('strong');
        title.textContent = photo.title || photo.location || '';
        const location = document.createElement('small');
        location.textContent = photo.location || '';
        caption.append(title, location);

        img.addEventListener('error', () => {
            card.classList.add('is-error');
            const error = document.createElement('span');
            error.className = 'image-error';
            error.textContent = '照片載入失敗';
            card.append(error);
        }, { once: true });

        card.append(img, caption);
        img.src = safeUrl(photo.src);
        collage.append(card);
    });
}

// 06. 照片放大以及照片資訊
function setMeta(id, value) {
    const element = $('#' + id);
    element.textContent = value || '';
    $('#' + id + '-row').hidden = !value;
}

function showPhoto(index) {
    if (!currentPhotos.length) return;
    currentIndex = (index + currentPhotos.length) % currentPhotos.length;
    const photo = currentPhotos[currentIndex];
    const image = $('#viewer-image');
    image.hidden = false;
    $('#viewer-error').hidden = true;
    image.alt = photo.title || photo.location || '旅行照片';
    image.src = safeUrl(photo.src);

    $('#viewer-region').textContent = region.name_en || region.name;
    $('#viewer-title').textContent = photo.title || photo.location || '旅行照片';
    setMeta('viewer-location', photo.location);
    setMeta('viewer-date', photo.date);
    $('#viewer-description').textContent = photo.description || '';
    $('#viewer-count').textContent = (currentIndex + 1) + ' / ' + currentPhotos.length;

    $('.viewer-prev').disabled = currentPhotos.length < 2;
    $('.viewer-next').disabled = currentPhotos.length < 2;
}

function openViewer(index, trigger) {
    lastFocused = trigger;
    showPhoto(index);
    if (!viewer.open) {
        viewer.showModal();
        document.body.classList.add('viewer-open');
        $('.viewer-close').focus({ preventScroll: true });
    }
}

function closeViewer() {
    if (viewer.open) viewer.close();
}

function initViewer() {
    $('#viewer-image').addEventListener('error', () => {
        $('#viewer-image').hidden = true;
        $('#viewer-error').hidden = false;
    });

    $('.viewer-close').addEventListener('click', closeViewer);
    $('.viewer-prev').addEventListener('click', () => showPhoto(currentIndex - 1));
    $('.viewer-next').addEventListener('click', () => showPhoto(currentIndex + 1));

    // 點視窗外或按 Esc 關閉，左右方向鍵切換照片
    viewer.addEventListener('click', event => {
        if (event.target === viewer) closeViewer();
    });
    viewer.addEventListener('close', () => {
        document.body.classList.remove('viewer-open');
        lastFocused?.focus({ preventScroll: true });
        lastFocused = null;
    });
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            showPhoto(currentIndex + (event.key === 'ArrowLeft' ? -1 : 1));
        }
    });

    // 手機左右滑動切換照片
    const photoArea = $('.viewer-image-wrap');
    let swipe = null;
    photoArea.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.pointerType !== 'touch') return;
        swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    photoArea.addEventListener('pointerup', event => {
        if (!swipe || swipe.id !== event.pointerId) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        swipe = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            showPhoto(currentIndex + (dx < 0 ? 1 : -1));
        }
    });
    photoArea.addEventListener('pointercancel', () => { swipe = null; });
}

// 啟動
initMenu();
initViewer();
initP2();
