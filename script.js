const API_KEY = "KjCTevbr1TmkGZ2vBNgkzB8Kyo798G8i";
const BASE_URL = "https://app.ticketmaster.com/discovery/v2/events.json";
const PAGE_SIZE = 16;

let state = {
  page: 0,
  size: 20,
  totalPages: 0,
  keyword: "",
  countryCode: "",
  category: "",
  currentEvents: [],
  favorites: JSON.parse(localStorage.getItem("fav_events") || "[]"),
  showOnlyFav: false,
  timers: [],
};

const countries = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "Great Britain" },
  { code: "DE", name: "Germany" },
  { code: "ES", name: "Spain" },
  { code: "FR", name: "France" },
  { code: "IT", name: "Italy" },
  { code: "AU", name: "Australia" },
  { code: "PL", name: "Poland" },
  { code: "UA", name: "Ukraine" },
];

const countrySelect = document.getElementById("country-select");
const sizeSelect = document.getElementById("size-select");
const loader = document.getElementById("loader");
const eventsContainer = document.getElementById("events-container");
const paginationContainer = document.getElementById("pagination");
const searchInput = document.getElementById("search-input");
const searchBtn = document.getElementById("search-btn");
const categorySelect = document.getElementById("category-select");

const backdrop = document.getElementById("backdrop");
const closeModalBtn = document.getElementById("close-modal");
const modalImg = document.getElementById("modal-img");
const modalTitle = document.getElementById("modal-title");
const modalDate = document.getElementById("modal-date");
const modalTime = document.getElementById("modal-time");
const modalVenue = document.getElementById("modal-venue");
const modalPrices = document.getElementById("modal-prices");
const modalDesc = document.getElementById("modal-desc");
const modalLink = document.getElementById("modal-link");
const modalMapBtn = document.getElementById("modal-map-btn");

countries.forEach((country) => {
  const option = document.createElement("option");
  option.value = country.code;
  option.innerHTML = country.name;
  countrySelect.appendChild(option);
});

closeModalBtn.addEventListener("click", closeModal);
backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && backdrop.classList.contains("open"))
    closeModal();
});

searchInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter") handleSearch();
});

sizeSelect.addEventListener("change", (event) => {
  state.size = parseInt(event.target.value);
  state.page = 0;
  fetchEvents();
});

searchBtn.addEventListener("click", handleSearch);

function handleSearch() {
  state.keyword = searchInput.value.trim();
  state.countryCode = countrySelect.value;
  state.category = categorySelect.value;
  state.page = 0;
  state.showOnlyFav = false;
  document.getElementById("fav-toggle").classList.remove("active");
  fetchEvents();
}

async function fetchEvents() {
  renderSkeletons();
  clearTimers();

  try {
    let url = `${BASE_URL}?apikey=${API_KEY}&size=${state.size}&page=${state.page}`;

    if (state.keyword) {
      url += `&keyword=${encodeURIComponent(state.keyword)}`;
    }

    if (state.countryCode) {
      url += `&countryCode=${state.countryCode}`;
    }

    if (state.category) {
      url += `&classificationName=${state.category}`;
    }
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Network error");
    }

    const data = await response.json();
    if (data._embedded && data._embedded.events) {
      const apiTotalPages = data.page.totalPages;
      const maxAllowedPages = Math.floor(1000 / state.size);
      state.totalPages = Math.min(maxAllowedPages, apiTotalPages);

      state.currentEvents = data._embedded.events;

      renderEvents(data._embedded.events);
      renderPagination();
    } else {
      state.totalPages = 0;
      state.currentEvents = [];
      eventsContainer.innerHTML =
        '<p style="grid-column: 1/-1; text-align: center;">Евентів за ваши запитом не знайдено</p>';
      paginationContainer.innerHTML = "";
    }
  } catch (error) {
    console.error(error);
    eventsContainer.innerHTML =
      '<p style="grid-column: 1/-1; text-align: center;">Помилка при завантаженні</p>';
  } finally {
    window.scrollTo({ top: 0 });
  }
}

window.openModal = function (index) {
  const event = state.currentEvents[index];

  if (!event) return;

  const bigImage = event.images.sort((a, b) => b.width - a.width)[0]?.url || "";
  modalImg.src = bigImage;

  modalTitle.textContent = event.name;
  modalDate.textContent = event.dates?.start?.localDate || "No Date";
  modalTime.textContent = event.dates?.start?.localDate
    ? event.dates.start.localTime.slice(0, 5)
    : "";
  modalVenue.textContent =
    event._embedded?.venues?.[0]?.name || "Unknown Venue";

  modalDesc.textContent = event.info || event.pleaseNote || "No description";
  modalLink.href = event.url;

  const venue = event._embedded?.venues?.[0];
  const location = venue?.location;

  if (location && location.latitude && location.longitude) {
    modalMapBtn.style.display = "inline-block";
    modalMapBtn.onclick = () => {
      const query = encodeURIComponent(
        `${location.latitude},${location.longitude}(${venue.name})`
      );
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${query}`,
        "_blank"
      );
    };
  } else {
    modalMapBtn.style.display = "none";
  }

  backdrop.classList.add("open");
  document.body.style.overflow = "hidden";
};

window.toggleFav = function (event, id) {
  event.stopPropagation();
  const allPossible = [...state.currentEvents, ...state.favorites];
  const eventData = allPossible.find((ev) => ev.id === id);
  const index = state.favorites.findIndex((ev) => ev.id === id);

  if (index === -1) {
    state.favorites.push(eventData);
  } else {
    state.favorites.splice(index, 1);
  }

  localStorage.setItem("fav_events", JSON.stringify(state.favorites));
  state.showOnlyFav
    ? renderEvents(state.favorites)
    : renderEvents(state.currentEvents);
};

document.getElementById("fav-toggle").addEventListener("click", function () {
  state.showOnlyFav = !state.showOnlyFav;
  this.classList.toggle("active");
  if (state.showOnlyFav) {
    renderEvents(state.favorites);
    document.getElementById("pagination").innerHTML = "";
  } else {
    fetchEvents();
  }
});

function renderEvents(events) {
  eventsContainer.innerHTML = "";

  events.forEach((event, index) => {
    const isFav = state.favorites.some((f) => f.id === event.id);
    const image =
      event.images.find((img) => img.width > 400)?.url || event.images[0].url;
    const date = event.dates.start.localDate || "Дата уточнюється";
    const location = event._embedded?.venues?.[0]?.name || "Місце уточнюється";
    const eventDate = event.dates.start.dateTime || event.dates.start.localDate;

    const cardHTML = `
  <div class="card" onclick="openModal(${index})">
  <button class="fav-btn ${isFav ? "in-fav" : ""}" onclick="toggleFav(event, '${
      event.id
    }')">♥</button>
  <div class="image-container">
    <img src="${image}" alt="${event.name}" class="card-img">
    <div class="countdown" id="timer-${
      event.id
    }" data-date="${eventDate}">--:--:--</div>
  </div>
  <div class="event-info">
    <h3>${event.name}</h3>
    <div class="event-date">${date}</div>
    <div class="event-venue">📍 ${location}</div>
  </div>
</div>
  `;

    eventsContainer.insertAdjacentHTML("beforeend", cardHTML);
  });

  startCountdowns();
}

function startCountdowns() {
  const updateTimers = () => {
    document.querySelectorAll(".countdown").forEach((el) => {
      const targetDate = new Date(el.dataset.date).getTime();
      const diff = targetDate - new Date().getTime();
      if (diff < 0) {
        el.innerText = "Live/Ended";
        return;
      }

      const days = Math.floor(diff / 864e5);
      const hours = Math.floor((diff % 864e5)/36e5);
      const minutes = Math.floor((diff % 36e5)/6e4);
      const seconds = Math.floor((diff % 6e4)/1000);

      el.innerText = `${days}d ${hours}h ${minutes}m ${seconds}s`; 
    });
  };
  updateTimers();
  state.timers.push(setInterval(updateTimers,1000));
}

function clearTimers() {
  state.timers.forEach(clearInterval);
  state.timers = [];
}

function renderPagination() {
  paginationContainer.innerHTML = "";

  const { page, totalPages } = state;

  if (totalPages <= 1) return;

  const pages = [];
  const range = 1;

  for (let i = 0; i < totalPages; i++) {
    if (
      i === 0 ||
      i === totalPages - 1 ||
      (i >= page - range && i <= page + range)
    ) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== "...") {
      pages.push("...");
    }
  }

  paginationContainer.appendChild(createPageBtn("Prev", page - 1, page > 0));
  pages.forEach((pageEl) => {
    if (pageEl === "...") {
      paginationContainer.appendChild(createDots());
    } else {
      const btn = createPageBtn(pageEl + 1, pageEl, true);
      if (pageEl === page) btn.classList.add("active");
      paginationContainer.appendChild(btn);
    }
  });
  paginationContainer.appendChild(
    createPageBtn("Next", page + 1, page < totalPages - 1)
  );
}

function createPageBtn(text, targetPage, isEnabled) {
  const btn = document.createElement("button");
  btn.innerText = text;
  btn.className = "page-btn";
  btn.disabled = !isEnabled;
  if (isEnabled) {
    btn.onclick = () => {
      state.page = targetPage;
      fetchEvents();
    };
  }
  return btn;
}

function createDots() {
  const span = document.createElement("span");
  span.innerText = "...";
  span.style.alignSelf = "center";
  return span;
}

function closeModal() {
  backdrop.classList.remove("open");
  document.body.style.overflow = "";
  setTimeout(() => {
    modalImg.src = "";
  }, 300);
}

function renderSkeletons() {
  eventsContainer.innerHTML = Array(state.size)
    .fill(0)
    .map(
      () => `
  <div class="skeleton">
  <div class="skeleton-img"></div>
  <div class="skeleton-text"></div>
  <div class="skeleton-text" style="width: 50;"></div>
</div>
  `
    )
    .join("");
}

fetchEvents();
