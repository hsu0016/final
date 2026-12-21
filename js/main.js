// =========================================
// 設定區
// =========================================

const API_URL = 'https://script.google.com/macros/s/AKfycbxoi1RRB44DWN6ppxnOFdn9h2VW2KGGREyJ9Jnl-6aG9V9rRpkPby0Ocy-T-NSjuL7WnA/exec';


// =========================================
// 功能一：載入導覽列
// =========================================

function initMenu(){

    const menu = document.querySelector('.menu');
    const nav = document.querySelector('nav');

    if(!menu || !nav) return;


    // 載入nav.html

    fetch('nav.html')

        .then(res => {

            if(!res.ok){
                throw new Error('nav.html載入失敗');
            }

            return res.text();

        })

        .then(data => {

            nav.innerHTML = data;

        })

        .catch(err => {

            console.error(err);

        });


    // 手機版選單

    menu.addEventListener('click', () => {

        nav.classList.toggle('open');

        menu.setAttribute(
            'aria-expanded',
            nav.classList.contains('open')
        );

    });


    // 點擊連結後關閉選單

    nav.addEventListener('click', () => {

        nav.classList.remove('open');

        menu.setAttribute('aria-expanded', 'false');

    });

}


// =========================================
// 功能二：Google Sheet 地區資料
// =========================================

function initCards(){

    const container = document.querySelector('#content');

    const template = document.querySelector('#card-template');


    // 這一頁沒有卡片區塊就結束

    if(!container || !template) return;


    let allData = [];

    let allPhotos = [];


    // ---------- 抓資料（只抓一次）----------

async function loadData(){

    try{

        const res = await fetch(API_URL);

        if(!res.ok){

            throw new Error('API載入失敗');

        }


        const data = await res.json();


        // 讀取工作表

        allData = data.regions;

        allPhotos = data.photos;


        // 地區排序

        allData.sort((a,b) => a.sort - b.sort);


        // 首頁隨機大圖

        initHero(allPhotos, allData);


        // 下方地區展示

        render();


    }catch(err){

        container.textContent =
            '資料載入失敗，請稍後再試';

        console.error(err);

    }

}


    // ---------- 畫出地區卡片 ----------

    function render(){

        container.innerHTML = '';


        if(allData.length === 0){

            container.textContent = '目前沒有旅遊資料';

            return;

        }


        allData.forEach(en => {

            const card = template.content.cloneNode(true);


            // 設定地區id

            const cardBox = card.querySelector('.card');

            cardBox.id = en.region;


            // ---------- 填入文字資料 ----------

            card.querySelectorAll('[data-field]').forEach(el => {

                const value = en[el.dataset.field] ?? '';


                if(el.tagName === 'A'){

                    // 有內頁才顯示按鈕

                    if(value){

                        el.href = safeUrl(value);

                    }else{

                        el.remove();

                    }

                }else if(el.dataset.field === 'sort'){

                    // 地區編號改為01、02、03

                    el.textContent =
                        String(value).padStart(2,'0');

                }else{

                    el.textContent = value;

                }

            });


            // ---------- 篩選輪播照片 ----------

            const photos = allPhotos

                .filter(photo =>
                    photo.region === en.region &&
                    photo.featured === true
                )

                .sort((a,b) =>
                    a.slide_order - b.slide_order
                );


            // ---------- 加入照片 ----------

            const wrapper =
                card.querySelector('.swiper-wrapper');


            photos.forEach(photo => {

                const slide = document.createElement('div');

                slide.classList.add('swiper-slide');


                const img = document.createElement('img');

                img.src = safeUrl(photo.src);

                img.alt = photo.title || en.name;


                slide.appendChild(img);

                wrapper.appendChild(slide);

            });


            // ---------- 找出封面照片 ----------

            let coverIndex = photos.findIndex(photo =>
                photo.id === en.cover
            );

            if(coverIndex < 0){

                coverIndex = 0;

            }


            // ---------- 將卡片加入網頁 ----------

            container.appendChild(card);


            // ---------- 啟動輪播 ----------

            if(photos.length > 0){

                initSwiper(cardBox, coverIndex);

            }

        });


        // 從其他頁面返回指定地區

        if(window.location.hash){

            const target = document.getElementById(
                window.location.hash.slice(1)
            );

            if(target){

                target.scrollIntoView();

            }

        }

    }


    loadData();

}


// =========================================
// 功能三：3D Swiper照片輪播
// =========================================

function initSwiper(cardBox, coverIndex){

    const swiper = cardBox.querySelector('.swiper');

    const pagination =
        cardBox.querySelector('.swiper-pagination');


    if(typeof Swiper === 'undefined'){

        console.error('Swiper載入失敗');

        return;

    }


    new Swiper(swiper, {

        // 指定封面照片

        initialSlide:coverIndex,


        // 循環播放

        loop:true,


        // 使用3D輪播效果

        effect:'coverflow',


        // 目前播放的照片置中

        centeredSlides:true,


        // 同時顯示中間及左右部分照片

        slidesPerView:1.6,


        // 滑鼠拖曳效果

        grabCursor:true,


        // 點擊左右照片切換

        slideToClickedSlide:true,


        // 切換速度

        speed:900,


        // 3D效果設定

        coverflowEffect:{

            rotate:12,

            stretch:35,

            depth:120,

            modifier:1,

            slideShadows:false

        },


        // 自動播放

        autoplay:{

            delay:5000,

            disableOnInteraction:false,

            pauseOnMouseEnter:true

        },


        // 下方圓點

        pagination:{

            el:pagination,

            type:'bullets',

            clickable:true

        },


        // 不同螢幕尺寸

        breakpoints:{

            0:{

                slidesPerView:1.4

            },

            768:{

                slidesPerView:1.5

            },

            1200:{

                slidesPerView:1.6

            }

        }

    });

}


// =========================================
// 共用工具：檢查網址
// =========================================

function safeUrl(url){

    if(!url) return '#';

    try{

        const u = new URL(url, document.baseURI);

        return ['http:','https:'].includes(u.protocol)
            ? u.href
            : '#';

    }catch{

        return '#';

    }

}


// =========================================
// 啟動
// =========================================

initMenu();

// =========================================
// 功能：隨機首頁大圖
// =========================================

function initHero(photos, regions){

    const heroImg =
        document.querySelector('#hero-img');

    const heroRegion =
        document.querySelector('#hero-region');

    const heroDate =
        document.querySelector('#hero-date');


    // 沒有首頁大圖就跳過

    if(!heroImg) return;


    // 篩選所有首頁輪播照片

    const featuredPhotos = photos.filter(photo =>
        photo.featured === true && photo.src
    );


    if(featuredPhotos.length === 0) return;


    // 取得上一次顯示的照片

    let lastPhoto = null;

    try{

        lastPhoto = sessionStorage.getItem('lastHero');

    }catch(err){

        console.warn(err);

    }


    // 避免連續出現同一張照片

    let availablePhotos = featuredPhotos.filter(photo =>
        photo.id !== lastPhoto
    );


    if(availablePhotos.length === 0){

        availablePhotos = featuredPhotos;

    }


    // 隨機選擇一張照片

    const randomIndex = Math.floor(
        Math.random() * availablePhotos.length
    );

    const selectedPhoto =
        availablePhotos[randomIndex];


    // 記錄本次照片

    try{

        sessionStorage.setItem(
            'lastHero',
            selectedPhoto.id
        );

    }catch(err){

        console.warn(err);

    }


    // 照片載入後淡入

    heroImg.onload = function(){

        heroImg.classList.add('loaded');

    };


    heroImg.src = safeUrl(selectedPhoto.src);

    heroImg.alt =
        selectedPhoto.title || selectedPhoto.region;


    // 找出照片對應的地區資料

    const region = regions.find(en =>
        en.region === selectedPhoto.region
    );


    // 顯示地區名稱及旅遊日期

    if(region){

        heroRegion.textContent =
            region.name_en.toUpperCase();

        heroDate.textContent = region.days;

    }

}


initCards();