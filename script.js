const API = "https://api.tvmaze.com";

const searchForm = document.querySelector("#searchForm");
const searchInput = document.querySelector("#searchInput");
const resultsGrid = document.querySelector("#resultsGrid");
const statusBox = document.querySelector("#status");
const resultsCount = document.querySelector("#resultsCount");
const catalogTitle = document.querySelector("#catalogTitle");
const heroBackdrop = document.querySelector("#heroBackdrop");
const detailsDialog = document.querySelector("#detailsDialog");
const detailsContent = document.querySelector("#detailsContent");
const dialogClose = document.querySelector("#dialogClose");

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) {
    showStatus("Digite o nome de uma série", "Use a busca para encontrar um título.", true);
    return;
  }
  searchSeries(query);
});

dialogClose.addEventListener("click", () => detailsDialog.close());
detailsDialog.addEventListener("click", (event) => {
  if (event.target === detailsDialog) detailsDialog.close();
});

async function searchSeries(query) {
  showStatus("Buscando séries...", "Consultando o catálogo da TVMaze", false, true);
  resultsGrid.innerHTML = "";
  resultsCount.textContent = "";
  catalogTitle.textContent = `Resultados para “${query}”`;

  try {
    const response = await fetch(`${API}/search/shows?q=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error("Falha na conexão com a API");

    const data = await response.json();
    if (!data.length) {
      showStatus("Nenhuma série encontrada", `Não encontramos resultados para “${query}”. Tente outro título.`, true);
      return;
    }

    statusBox.classList.add("hidden");
    resultsCount.textContent = `${data.length} resultado${data.length === 1 ? "" : "s"}`;
    resultsGrid.innerHTML = data.map(({ show }) => createCard(show)).join("");

    document.querySelectorAll(".series-card").forEach((card) => {
      card.addEventListener("click", () => openDetails(Number(card.dataset.id)));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") openDetails(Number(card.dataset.id));
      });
    });

    const firstShow = data[0].show;
    setHeroImage(firstShow.image?.original || firstShow.image?.medium);
  } catch (error) {
    showStatus("Erro ao carregar", error.message || "Não foi possível acessar a TVMaze. Verifique sua conexão.", true);
  }
}

function createCard(show) {
  const image = show.image?.medium || "https://via.placeholder.com/210x295/222/aaa?text=Sem+imagem";
  const rating = show.rating?.average;
  const year = show.premiered ? show.premiered.slice(0, 4) : "—";
  const genre = show.genres?.[0] || "Sem gênero";
  const status = show.status || "—";

  return `
    <article class="series-card" tabindex="0" role="button" aria-label="Ver detalhes de ${escapeHtml(show.name)}" data-id="${show.id}">
      <div class="card-image">
        <img src="${image}" alt="Pôster de ${escapeHtml(show.name)}" loading="lazy">
        ${rating ? `<div class="card-rating"><span>★</span> ${rating}</div>` : ""}
      </div>
      <div class="card-body">
        <h3 title="${escapeHtml(show.name)}">${escapeHtml(show.name)}</h3>
        <div class="card-meta">
          <span>${escapeHtml(genre)}</span><i></i><span>${year}</span><i></i><span>${escapeHtml(show.language || "—")}</span>
        </div>
        <div class="card-meta" style="margin-top:5px"><span>${escapeHtml(status)}</span></div>
      </div>
    </article>`;
}

async function openDetails(id) {
  detailsContent.innerHTML = `<div class="status"><div class="spinner"></div><div><strong>Carregando detalhes</strong><p>Preparando informações da série...</p></div></div>`;
  if (typeof detailsDialog.showModal === "function") detailsDialog.showModal();

  try {
    const [showResponse, seasonsResponse, castResponse] = await Promise.all([
      fetch(`${API}/shows/${id}`),
      fetch(`${API}/shows/${id}/seasons`),
      fetch(`${API}/shows/${id}/cast`)
    ]);

    if (!showResponse.ok || !seasonsResponse.ok || !castResponse.ok) throw new Error("Não foi possível carregar todos os dados da série");

    const [show, seasons, cast] = await Promise.all([
      showResponse.json(), seasonsResponse.json(), castResponse.json()
    ]);

    setHeroImage(show.image?.original || show.image?.medium);
    detailsContent.innerHTML = createDetails(show, seasons, cast);

    const seasonSelect = document.querySelector("#seasonSelect");
    if (seasonSelect) {
      seasonSelect.addEventListener("change", () => loadEpisodes(id, seasonSelect.value));
      if (seasons.length) loadEpisodes(id, seasons[0].id);
    }
  } catch (error) {
    detailsContent.innerHTML = `<div class="status error"><div class="status-icon">!</div><div><strong>Erro ao carregar detalhes</strong><p>${escapeHtml(error.message)}</p></div></div>`;
  }
}

function createDetails(show, seasons, cast) {
  const backdrop = show.image?.original || show.image?.medium;
  const year = show.premiered ? show.premiered.slice(0, 4) : "—";
  const genres = show.genres?.join(" • ") || "Sem gênero";
  const network = show.network?.name || show.webChannel?.name || "Independente";

  const seasonOptions = seasons.map((season, index) =>
    `<option value="${season.id}">Temporada ${season.number || index + 1}${season.episodeOrder ? ` · ${season.episodeOrder} episódios` : ""}</option>`
  ).join("");

  const castHtml = cast.slice(0, 12).map(({ person, character }) => {
    const photo = person.image?.medium || "https://via.placeholder.com/150/222/aaa?text=Sem+foto";
    return `<article class="cast-card">
      <img src="${photo}" alt="${escapeHtml(person.name)}" loading="lazy">
      <strong>${escapeHtml(person.name)}</strong>
      <small>${escapeHtml(character?.name || "Elenco")}</small>
    </article>`;
  }).join("");

  return `
    <div class="detail-hero" ${backdrop ? `style="background-image:url('${backdrop}')"` : ""}>
      <div class="detail-title">
        <h2>${escapeHtml(show.name)}</h2>
        <div class="detail-tags">
          <span>${escapeHtml(show.language || "—")}</span>
          <span>${year}</span>
          <span>${escapeHtml(show.status || "—")}</span>
          ${show.rating?.average ? `<span>★ ${show.rating.average}</span>` : ""}
          <span>${escapeHtml(network)}</span>
        </div>
      </div>
    </div>
    <div class="detail-body">
      <div class="detail-summary">
        ${show.summary || `<p>Sinopse não disponível.</p>`}
        <p><strong>Gêneros:</strong> ${escapeHtml(genres)}</p>
      </div>

      <section class="detail-section">
        <h3>Temporadas e episódios</h3>
        ${seasons.length ? `
          <div class="season-select">
            <label class="sr-only" for="seasonSelect">Escolha uma temporada</label>
            <select id="seasonSelect">${seasonOptions}</select>
          </div>
          <div class="episodes-list" id="episodesList"><div class="status"><div class="spinner"></div><p>Carregando episódios...</p></div></div>
        ` : `<p class="status" style="min-height:80px">Nenhuma temporada disponível.</p>`}
      </section>

      ${castHtml ? `
        <section class="detail-section">
          <h3>Elenco principal</h3>
          <div class="cast-grid">${castHtml}</div>
        </section>` : ""}
    </div>`;
}

async function loadEpisodes(showId, seasonId) {
  const episodesList = document.querySelector("#episodesList");
  if (!episodesList) return;
  episodesList.innerHTML = `<div class="status" style="min-height:100px"><div class="spinner"></div><p>Carregando episódios...</p></div>`;

  try {
    const response = await fetch(`${API}/seasons/${seasonId}/episodes`);
    if (!response.ok) throw new Error("Erro ao buscar episódios");
    const episodes = await response.json();

    if (!episodes.length) {
      episodesList.innerHTML = `<p>Nenhum episódio disponível para esta temporada.</p>`;
      return;
    }

    episodesList.innerHTML = episodes.map((episode) => `
      <article class="episode">
        <span class="episode-number">${episode.number || "—"}</span>
        <div>
          <strong>${escapeHtml(episode.name)}</strong>
          <small>${episode.airdate ? formatDate(episode.airdate) : "Data não informada"}${episode.runtime ? ` · ${episode.runtime} min` : ""}</small>
        </div>
      </article>`).join("");
  } catch (error) {
    episodesList.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
  }
}

function setHeroImage(image) {
  if (!image) return;
  heroBackdrop.style.backgroundImage = `linear-gradient(90deg, rgba(8,8,8,.9) 0%, rgba(8,8,8,.35) 58%, rgba(8,8,8,.08) 100%), url("${image}")`;
}

function showStatus(title, message, isError = false, loading = false) {
  statusBox.className = `status${isError ? " error" : ""}`;
  statusBox.innerHTML = loading
    ? `<div class="spinner"></div><div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></div>`
    : `<div class="status-icon">${isError ? "!" : "✦"}</div><div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></div>`;
}

function formatDate(date) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
