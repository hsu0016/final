fetch("data/travel.json")
    .then(response => {
        if (!response.ok) {
            throw new Error("無法讀取 JSON");
        }

        return response.json();
    })
    .then(data => {

        const container = document.querySelector("#regions");

        // 依照地區排序
        data.regions.sort((a, b) => a.sort - b.sort);

        data.regions.forEach(region => {

            // 找出該地區的輪播照片
            const photos = data.photos
                .filter(photo =>
                    photo.region === region.region &&
                    photo.featured
                )
                .sort((a, b) =>
                    a.slide_order - b.slide_order
                );

            if (photos.length === 0) return;

            // 找出封面照片
            let current = photos.findIndex(photo =>
                photo.id === region.cover
            );

            if (current === -1) current = 0;

            // 建立地區區塊
            const section = document.createElement("section");

            section.className = "region";
            section.id = region.region;

            section.innerHTML = `
                <div class="region-info">

                    <p class="region-number"></p>

                    <h2></h2>

                    <h3></h3>

                    <p class="region-date"></p>

                    <p class="region-description"></p>

                </div>

                <div class="slider">

                    <div class="slider-image">
                        <img alt="">
                    </div>

                    <div class="slider-control">

                        <p class="slider-count"></p>

                        <div class="slider-buttons">
                            <button class="prev"
                                aria-label="上一張">←</button>

                            <button class="next"
                                aria-label="下一張">→</button>
                        </div>

                    </div>

                </div>
            `;

            section.querySelector(".region-number").textContent =
                `${String(region.sort).padStart(2, "0")} / ${region.country}`;

            section.querySelector("h2").textContent =
                region.name_en.toUpperCase();

            section.querySelector("h3").textContent =
                `${region.name} — ${region.subtitle}`;

            section.querySelector(".region-date").textContent =
                region.days;

            section.querySelector(".region-description").textContent =
                region.description;

            // 有內頁才新增按鈕
            if (region.page) {
                const link = document.createElement("a");

                link.href = region.page;
                link.className = "album-btn";
                link.textContent = "View Album ↗";

                section.querySelector(".region-info")
                    .appendChild(link);
            }

            container.appendChild(section);

            // 輪播功能
            const slider = section.querySelector(".slider");
            const image = slider.querySelector("img");
            const count = slider.querySelector(".slider-count");

            function updatePhoto() {

                image.src = photos[current].src;

                image.alt =
                    photos[current].title ||
                    `${region.name}旅行照片 ${current + 1}`;

                count.textContent =
                    String(current + 1).padStart(2, "0") +
                    " / " +
                    String(photos.length).padStart(2, "0");
            }

            function nextPhoto() {
                current = (current + 1) % photos.length;
                updatePhoto();
            }

            function prevPhoto() {
                current =
                    (current - 1 + photos.length) % photos.length;

                updatePhoto();
            }

            slider.querySelector(".next")
                .addEventListener("click", nextPhoto);

            slider.querySelector(".prev")
                .addEventListener("click", prevPhoto);

            updatePhoto();

            // 每五秒自動輪播
            let timer;

            function startSlider() {
                clearInterval(timer);

                if (!window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                ).matches) {
                    timer = setInterval(nextPhoto, 5000);
                }
            }

            startSlider();

            // 滑鼠移入時暫停
            slider.addEventListener("mouseenter", () => {
                clearInterval(timer);
            });

            slider.addEventListener("mouseleave", startSlider);

        });

    })
    .catch(error => {
        console.error(error);

        document.querySelector("#regions").textContent =
            "照片資料載入失敗，請檢查 JSON 路徑。";
    });