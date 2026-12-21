// ==============================
// 資料來源
// ==============================

// 填入 Google Apps Script 部署網址
// 留空則使用 data/travel.json

const API_URL = 'https://script.google.com/macros/s/AKfycbxoi1RRB44DWN6ppxnOFdn9h2VW2KGGREyJ9Jnl-6aG9V9rRpkPby0Ocy-T-NSjuL7WnA/exec';


// ==============================
// 功能一：載入導覽列
// ==============================

async function initMenu() {

    const header = document.querySelector('#header');

    if (!header) return;

    try {

        const res = await fetch('nav.html');

        if (!res.ok) {
            throw new Error('nav.html 載入失敗');
        }

        header.innerHTML = await res.text();

    } catch (err) {

        console.error(err);
        header.textContent = '導覽列載入失敗';

    }
}


// ==============================
// 功能二：建立地區介紹
// ==============================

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

                    <p class="region-number"
                       data-field="number"></p>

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

                    <div class="slider-image">
                        <img alt="">
                    </div>

                    <div class="slider-control">

                        <span class="slider-count"></span>

                        <button type="button" class="play">
                            暫停
                        </button>

                    </div>

                </div>

            </section>

        `;
    }


    // 讀取資料
    async function loadData() {

        container.textContent = '正在載入旅行照片…';

        try {

            const res = await fetch(
                API_URL.trim() || 'data/travel.json'
            );

            if (!res.ok) {
                throw new Error('HTTP ' + res.status);
            }

            const data = await res.json();

            if (
                !Array.isArray(data.regions) ||
                !Array.isArray(data.photos)
            ) {
                throw new Error('資料格式錯誤');
            }

            render(data.regions, data.photos);

        } catch (err) {

            console.error(err);

            container.textContent = API_URL.trim()
                ? '資料載入失敗，請檢查部署網址及存取權限。'
                : '請確認 data/travel.json 存在，並使用 Live Server 開啟網頁。';

        }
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

                number: pad(region.sort) + ' / ' + region.country,

                heading: [
                    region.name,
                    region.subtitle
                ].filter(Boolean).join(' — ')

            };


            // 填入文字
            card.querySelectorAll('[data-field]').forEach(el => {

                el.textContent = fields[el.dataset.field] ?? '';

            });


            // 只有京都可以進入第二頁
            if (region.region !== 'kyoto') {

                card.querySelector('.album-btn').remove();

            }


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


// ==============================
// 功能三：照片輪播與動畫
// ==============================

function initSlider(slider, slides, region) {

    const frame = slider.querySelector('.slider-image');
    const image = frame.querySelector('img');
    const count = slider.querySelector('.slider-count');
    const play = slider.querySelector('.play');


    // ------------------------------
    // 動畫設定
    // ------------------------------

    const interval = 6000;      // 輪播間隔
    const fadeDuration = 1000;   // 淡入時間

    const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    );


    // 移除舊版 HTML 的左右箭頭
    slider.querySelectorAll('.prev, .next').forEach(button => {

        button.remove();

    });


    // 設定封面照片
    let current = slides.findIndex(
        photo => photo.id === region.cover
    );

    if (current < 0) current = 0;


    // ------------------------------
    // 切換照片
    // ------------------------------

    function showPhoto(step) {

        current = (current + step + slides.length) % slides.length;

        const photo = slides[current];

        image.src = safeUrl(photo.src);

        image.alt = photo.title ||
            region.name + '旅行照片 ' + (current + 1);

        count.textContent =
            pad(current + 1) + ' / ' + pad(slides.length);

    }


    // ------------------------------
    // 照片淡入動畫
    // ------------------------------

    image.addEventListener('load', () => {

        if (!reducedMotion.matches) {

            image.animate(

                [
                    { opacity: 0 },
                    { opacity: 1 }
                ],

                {
                    duration: fadeDuration,
                    easing: 'ease-out'
                }

            );

        }

    });


    // 顯示第一張照片
    showPhoto(0);


    // 只有一張照片時不需要輪播
    if (slides.length === 1) {

        play.remove();
        return;

    }


    // ------------------------------
    // 自動輪播
    // ------------------------------

    let timer;
    let visible = false;
    let hovering = false;
    let paused = reducedMotion.matches;


    function updateTimer() {

        clearInterval(timer);

        play.textContent = paused ? '播放' : '暫停';

        if (
            visible &&
            !paused &&
            !hovering &&
            !document.hidden
        ) {

            timer = setInterval(() => {

                showPhoto(1);

            }, interval);

        }

    }


    // 手動換圖後重新計時
    function move(step) {

        showPhoto(step);
        updateTimer();

    }


    // ------------------------------
    // 播放與暫停按鈕
    // ------------------------------

    play.addEventListener('click', () => {

        paused = !paused;

        updateTimer();

    });


    // ------------------------------
    // 滑鼠移入時暫停
    // ------------------------------

    frame.addEventListener('pointerenter', event => {

        hovering = event.pointerType === 'mouse';

        updateTimer();

    });


    frame.addEventListener('pointerleave', () => {

        hovering = false;

        updateTimer();

    });


    // ------------------------------
    // 鍵盤左右方向鍵
    // ------------------------------

    frame.tabIndex = 0;

    frame.setAttribute('role', 'group');

    frame.setAttribute(
        'aria-label',
        region.name + '照片，可用左右方向鍵切換'
    );


    frame.addEventListener('keydown', event => {

        if (
            event.key !== 'ArrowLeft' &&
            event.key !== 'ArrowRight'
        ) return;

        event.preventDefault();

        move(event.key === 'ArrowRight' ? 1 : -1);

    });


    // ------------------------------
    // 手機左右滑動
    // ------------------------------

    let startX;

    frame.addEventListener('pointerdown', event => {

        if (
            event.pointerType !== 'touch' ||
            !event.isPrimary
        ) return;

        startX = event.clientX;

        frame.setPointerCapture(event.pointerId);

    });


    frame.addEventListener('pointerup', event => {

        if (startX == null || !event.isPrimary) return;

        const distance = event.clientX - startX;

        startX = null;

        if (Math.abs(distance) >= 40) {

            move(distance < 0 ? 1 : -1);

        }

    });


    frame.addEventListener('pointercancel', () => {

        startX = null;

    });


    // ------------------------------
    // 照片進入畫面才開始輪播
    // ------------------------------

    const observer = new IntersectionObserver(entries => {

        visible = entries[0].isIntersecting;

        updateTimer();

    });

    observer.observe(slider);


    // 切換瀏覽器分頁時暫停輪播
    document.addEventListener(
        'visibilitychange',
        updateTimer
    );

}


// ==============================
// 共用工具
// ==============================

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


// 數字補零，例如 1 → 01
function pad(value) {

    return String(value).padStart(2, '0');

}


// ==============================
// 啟動功能
// ==============================

initMenu();
initRegions();