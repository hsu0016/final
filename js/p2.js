const gallery = document.querySelector("#gallery");

const lightbox = document.querySelector("#lightbox");

const filters = document.querySelectorAll(".filter button");

let photos = [];

// 讀取照片資料
fetch("data/travel.json")
    .then(response => {

        if (!response.ok) {
            throw new Error("無法讀取 JSON");
        }

        return response.json();
    })
    .then(data => {

        photos = data.photos
            .filter(photo =>
                photo.region === "kyoto" &&
                photo.gallery
            )
            .sort((a, b) => a.sort - b.sort);

        showPhotos(photos);

    })
    .catch(error => {
        console.error(error);
        gallery.textContent = "照片資料載入失敗";
    });

// 顯示照片
function showPhotos(list) {

    gallery.innerHTML = "";

    list.forEach(photo => {

        const item = document.createElement("button");

        item.className = "photo-item";

        const img = document.createElement("img");

        img.src = photo.src;
        img.alt = photo.title;
        img.loading = "lazy";

        item.appendChild(img);

        gallery.appendChild(item);

        // 點擊照片放大
        item.addEventListener("click", () => {
            openPhoto(photo);
        });

    });
}

// 分類篩選
filters.forEach(button => {

    button.addEventListener("click", () => {

        filters.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        const category = button.dataset.category;

        if (category === "all") {

            showPhotos(photos);

        } else {

            const filtered = photos.filter(photo =>
                photo.category === category
            );

            showPhotos(filtered);
        }

    });

});

// 開啟照片
function openPhoto(photo) {

    const image = document.querySelector("#large-image");

    image.src = photo.src;
    image.alt = photo.title;

    document.querySelector("#photo-title").textContent =
        photo.title;

    document.querySelector("#photo-location").textContent =
        photo.location;

    document.querySelector("#photo-date").textContent =
        photo.date;

    document.querySelector("#photo-description").textContent =
        photo.description;

    lightbox.showModal();

    document.body.style.overflow = "hidden";
}

// 關閉視窗
document.querySelector(".close")
    .addEventListener("click", () => {

        lightbox.close();

    });

// 點擊背景關閉
lightbox.addEventListener("click", event => {

    if (event.target === lightbox) {
        lightbox.close();
    }

});

// 恢復頁面滑動
lightbox.addEventListener("close", () => {

    document.body.style.overflow = "";

});