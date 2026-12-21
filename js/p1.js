// 載入共用導覽列
fetch("nav.html")
    .then(response => {

        if (!response.ok) {
            throw new Error("導覽列載入失敗");
        }

        return response.text();
    })

    .then(data => {

        document.querySelector("#header").innerHTML = data;

    })

    .catch(error => {

        console.log(error);

    });

   
   
    // 讀取旅遊資料
fetch("data/travel.json")

    .then(response => {

        if (!response.ok) {
            throw new Error("JSON 載入失敗");
        }

        return response.json();

    })

    .then(data => {

        const regions = data.regions;
        const photos = data.photos;

        console.log(regions);
        console.log(photos);

        const container = document.querySelector("#regions");

        regions.forEach(region => {

            const section = document.createElement("section");

            section.className = "region";
            section.id = region.region;

            const title = document.createElement("h2");

            title.textContent = region.name_en;

            section.appendChild(title);

            container.appendChild(section);

        });

    })

    .catch(error => {

        console.log(error);

    });