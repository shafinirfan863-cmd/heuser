/**
 * HOLO-DECK CREATURE VAULT — CLIENT-SIDE TELEMETRY ENGINE
 * Handles PokeAPI data streaming, 3D holographic tilt physics,
 * sound synthesis, search, type filtering, and error handling.
 */

document.addEventListener('DOMContentLoaded', () => {

  // ── STATE ────────────────────────────────────────────────
  let allCreatures = [];
  let displayedCreatures = [];
  let currentFilter = 'all';
  let isSimulatedError = false;
  let audioCtx = null;

  // ── DOM ELEMENTS ─────────────────────────────────────────
  const loadingState       = document.getElementById('loading-state');
  const errorState         = document.getElementById('error-state');
  const errorMessageDetail = document.getElementById('error-message-detail');
  const cardsGrid          = document.getElementById('cards-grid');
  const searchInput        = document.getElementById('creature-search');
  const searchClearBtn     = document.getElementById('search-clear-btn');
  const randomScoutBtn     = document.getElementById('random-scout-btn');
  const testErrorToggle    = document.getElementById('test-error-toggle');
  const retryBtn           = document.getElementById('retry-btn');
  const resetFilterBtn     = document.getElementById('reset-filter-btn');
  const typeChipsContainer = document.getElementById('type-chips-container');
  const quoteText          = document.getElementById('companion-quote-text');
  const refreshWisdomBtn   = document.getElementById('refresh-wisdom-btn');
  const modalBackdrop      = document.getElementById('holo-modal-backdrop');
  const modalContent       = document.getElementById('modal-content');
  const modalCloseBtn      = document.getElementById('modal-close-btn');

  // Initial curated list of popular iconic Pokémon across different types
  const FEATURED_IDS = [
    25,   // Pikachu (Electric)
    6,    // Charizard (Fire/Flying)
    9,    // Blastoise (Water)
    3,    // Venusaur (Grass/Poison)
    94,   // Gengar (Ghost/Poison)
    150,  // Mewtwo (Psychic)
    149,  // Dragonite (Dragon/Flying)
    131,  // Lapras (Water/Ice)
    133,  // Eevee (Normal)
    143,  // Snorlax (Normal)
    448,  // Lucario (Fighting/Steel)
    384,  // Rayquaza (Dragon/Flying)
    197,  // Umbreon (Dark)
    282,  // Gardevoir (Psychic/Fairy)
    658,  // Greninja (Water/Dark)
    778,  // Mimikyu (Ghost/Fairy)
    445,  // Garchomp (Dragon/Ground)
    59    // Arcanine (Fire)
  ];

  // ── WEB AUDIO SYNTHESIZER ────────────────────────────────
  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playHoloChirp(freq = 580, duration = 0.08) {
    try {
      initAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  function playLaserCry(baseFreq = 440) {
    try {
      initAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq * 1.8, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, audioCtx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch (e) {}
  }

  // ── TYPE COLOR MAPPINGS ──────────────────────────────────
  const TYPE_COLORS = {
    electric : { color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.4)' },
    fire     : { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.4)' },
    water    : { color: '#0ea5e9', glow: 'rgba(14, 165, 233, 0.4)' },
    grass    : { color: '#10b981', glow: 'rgba(16, 185, 129, 0.4)' },
    psychic  : { color: '#d946ef', glow: 'rgba(217, 70, 239, 0.4)' },
    dragon   : { color: '#6366f1', glow: 'rgba(99, 102, 241, 0.4)' },
    ghost    : { color: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.4)' },
    ice      : { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.4)' },
    normal   : { color: '#94a3b8', glow: 'rgba(148, 163, 184, 0.3)' },
    poison   : { color: '#a855f7', glow: 'rgba(168, 85, 247, 0.4)' },
    ground   : { color: '#b45309', glow: 'rgba(180, 83, 9, 0.4)' },
    rock     : { color: '#78716c', glow: 'rgba(120, 113, 108, 0.4)' },
    bug      : { color: '#84cc16', glow: 'rgba(132, 204, 22, 0.4)' },
    fighting : { color: '#e11d48', glow: 'rgba(225, 29, 72, 0.4)' },
    fairy    : { color: '#f472b6', glow: 'rgba(244, 114, 182, 0.4)' },
    steel    : { color: '#64748b', glow: 'rgba(100, 116, 139, 0.4)' },
    dark     : { color: '#475569', glow: 'rgba(71, 85, 105, 0.4)' }
  };

  // ── DATA FETCHING ────────────────────────────────────────
  async function fetchPokemonData(idOrName) {
    // Check backend cache proxy first, then fallback to direct PokeAPI
    const urls = [
      `/api/creature/${idOrName}`,
      `https://pokeapi.co/api/v2/pokemon/${idOrName}`
    ];

    for (const url of urls) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
        if (response.ok) {
          const data = await response.json();
          return data;
        }
      } catch (err) {
        // Continue to fallback
      }
    }
    throw new Error(`Creature telemetry for '${idOrName}' could not be resolved.`);
  }

  async function loadInitialRoster() {
    showLoading();

    if (isSimulatedError) {
      showError('Simulated Failure Mode: Connection to the creature API feed was intentionally interrupted to test the error state.');
      return;
    }

    try {
      // First try fetching the batch from our backend proxy endpoint
      let list = [];
      try {
        const resp = await fetch('/api/creatures?limit=18', { signal: AbortSignal.timeout(4000) });
        if (resp.ok) {
          const json = await resp.json();
          if (json.results && json.results.length > 0) {
            list = json.results;
          }
        }
      } catch (e) {
        // Fallback below
      }

      // If backend batch not populated yet, fetch our iconic list in parallel
      if (list.length === 0) {
        const promises = FEATURED_IDS.map(id => fetchPokemonData(id));
        list = await Promise.all(promises);
      }

      allCreatures = list;
      displayedCreatures = [...allCreatures];
      renderCards(displayedCreatures);
    } catch (err) {
      console.error('Fetch error:', err);
      showError(err.message || 'Unable to download creature telemetry from satellite relay.');
    }
  }

  // ── SECOND API: COMPANION ADVICE SLIP ─────────────────────
  async function loadCompanionAdvice() {
    quoteText.textContent = 'Decrypting tactical wisdom stream...';
    try {
      // Try backend proxy first, fallback to public endpoint
      let text = '';
      try {
        const res = await fetch('/api/companion-quote', { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
          const d = await res.json();
          text = d.advice || d.slip?.advice;
        }
      } catch (e) {}

      if (!text) {
        const res2 = await fetch('https://api.adviceslip.com/advice', { signal: AbortSignal.timeout(3000) });
        if (res2.ok) {
          const d2 = await res2.json();
          text = d2.slip?.advice;
        }
      }

      if (text) {
        quoteText.textContent = `"${text}"`;
      } else {
        quoteText.textContent = '"A calm mind discerns weakness before strength is ever exerted." — Field Strategist';
      }
    } catch (err) {
      quoteText.textContent = '"Every creature carries an advantage when deployed with the right strategy." — Companion Tactical AI';
    }
  }

  // ── VIEWPORT STATE CONTROLS ──────────────────────────────
  function showLoading() {
    loadingState.style.display = 'flex';
    errorState.style.display = 'none';
    cardsGrid.style.display = 'none';
  }

  function showError(msg) {
    loadingState.style.display = 'none';
    cardsGrid.style.display = 'none';
    errorState.style.display = 'flex';
    errorMessageDetail.textContent = msg;
  }

  function showGrid() {
    loadingState.style.display = 'none';
    errorState.style.display = 'none';
    cardsGrid.style.display = 'grid';
  }

  // ── CARD RENDERING & 3D PARALLAX ─────────────────────────
  function renderCards(creatures) {
    if (!creatures || creatures.length === 0) {
      showError('No creatures found matching your telemetry criteria. Try broadening your search or resetting filters.');
      return;
    }

    cardsGrid.innerHTML = '';

    creatures.forEach(pokemon => {
      const card = createCreatureCard(pokemon);
      cardsGrid.appendChild(card);
    });

    showGrid();
  }

  function createCreatureCard(pokemon) {
    const card = document.createElement('article');
    card.className = 'holo-card';

    // Primary type styling
    const types = pokemon.types.map(t => t.type.name);
    const primaryType = types[0] || 'normal';
    const typeInfo = TYPE_COLORS[primaryType] || { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.3)' };

    card.style.setProperty('--card-glow', typeInfo.glow);
    card.setAttribute('data-name', pokemon.name.toLowerCase());
    card.setAttribute('data-id', pokemon.id);
    card.setAttribute('data-types', types.join(' '));

    // Image URL resolution
    const imgUrl = pokemon.sprites?.other?.['official-artwork']?.front_default ||
                   pokemon.sprites?.front_default ||
                   `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`;

    // Stats lookup
    const statsObj = {};
    if (pokemon.stats) {
      pokemon.stats.forEach(s => {
        statsObj[s.stat.name] = s.base_stat;
      });
    }

    const hp = statsObj['hp'] || 50;
    const atk = statsObj['attack'] || 50;
    const def = statsObj['defense'] || 50;
    const spd = statsObj['speed'] || 50;

    // Build Type Badges HTML
    const typeBadges = types.map(t => `<span class="type-pill-sm type-${t}">${t}</span>`).join('');

    card.innerHTML = `
      <div class="card-shimmer"></div>
      <div class="card-top-bar">
        <span class="card-num-badge">#${String(pokemon.id).padStart(3, '0')}</span>
        <div class="card-type-tags">${typeBadges}</div>
      </div>

      <div class="card-art-box">
        <div class="card-art-halo"></div>
        <img src="${imgUrl}" alt="${pokemon.name}" class="creature-sprite" loading="lazy" onerror="this.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.id}.png'">
      </div>

      <h3 class="creature-name">${pokemon.name}</h3>

      <div class="card-stats-cluster">
        <div class="stat-bar-row">
          <span class="stat-name-label">HP</span>
          <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, (hp / 160) * 100)}%;"></div></div>
          <span class="stat-num-val">${hp}</span>
        </div>
        <div class="stat-bar-row">
          <span class="stat-name-label">ATK</span>
          <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, (atk / 160) * 100)}%;"></div></div>
          <span class="stat-num-val">${atk}</span>
        </div>
        <div class="stat-bar-row">
          <span class="stat-name-label">DEF</span>
          <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, (def / 160) * 100)}%;"></div></div>
          <span class="stat-num-val">${def}</span>
        </div>
        <div class="stat-bar-row">
          <span class="stat-name-label">SPD</span>
          <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, (spd / 160) * 100)}%;"></div></div>
          <span class="stat-num-val">${spd}</span>
        </div>
      </div>

      <div class="card-bottom-telemetry">
        <span>HT: ${(pokemon.height / 10).toFixed(1)}m &bull; WT: ${(pokemon.weight / 10).toFixed(1)}kg</span>
        <span class="scan-cue-btn">Scanner &rarr;</span>
      </div>
    `;

    // 3D Parallax Tilt Effect on Mouse Move
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = ((y - centerY) / centerY) * -12;
      const rotateY = ((x - centerX) / centerX) * 12;

      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-8px)`;

      // Dynamic Shimmer position
      const shimmer = card.querySelector('.card-shimmer');
      if (shimmer) {
        const percentX = (x / rect.width) * 100;
        const percentY = (y / rect.height) * 100;
        shimmer.style.background = `radial-gradient(circle at ${percentX}% ${percentY}%, rgba(255, 255, 255, 0.3) 0%, transparent 60%)`;
      }
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
      const shimmer = card.querySelector('.card-shimmer');
      if (shimmer) {
        shimmer.style.background = '';
      }
    });

    card.addEventListener('mouseenter', () => {
      playHoloChirp(450 + (pokemon.id % 200), 0.05);
    });

    // Click opens full scanner modal
    card.addEventListener('click', () => {
      playLaserCry(300 + (pokemon.id % 150));
      openModal(pokemon);
    });

    return card;
  }

  // ── HOLO-SCANNER DETAIL MODAL ────────────────────────────
  function openModal(pokemon) {
    const types = pokemon.types.map(t => t.type.name);
    const typeBadges = types.map(t => `<span class="type-pill-sm type-${t}">${t}</span>`).join('');
    const imgUrl = pokemon.sprites?.other?.['official-artwork']?.front_default ||
                   pokemon.sprites?.front_default ||
                   `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`;

    const abilities = pokemon.abilities ? pokemon.abilities.map(a => a.ability.name.replace('-', ' ')).join(', ') : 'Standard';

    const statsObj = {};
    if (pokemon.stats) {
      pokemon.stats.forEach(s => { statsObj[s.stat.name] = s.base_stat; });
    }

    modalContent.innerHTML = `
      <div class="modal-grid">
        <div class="modal-sprite-wrapper">
          <img src="${imgUrl}" alt="${pokemon.name}" class="modal-sprite-img">
          <button class="modal-audio-btn" id="modal-cry-btn">
            <span>&#x1F50A; Synthesize Cry</span>
          </button>
        </div>

        <div class="modal-header-zone">
          <div class="modal-badges-row">
            <span class="card-num-badge">TELEMETRY ID #${String(pokemon.id).padStart(3, '0')}</span>
            ${typeBadges}
          </div>
          <h2>${pokemon.name}</h2>
          <p style="color: #94a3b8; font-size: 0.9rem; margin-bottom: 1rem;">
            Abilities: <strong style="color: #f1f5f9; text-transform: capitalize;">${abilities}</strong>
          </p>

          <div class="modal-metrics-deck">
            <div class="metric-card">
              <div class="metric-label">Height</div>
              <div class="metric-val">${(pokemon.height / 10).toFixed(1)} m</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Weight</div>
              <div class="metric-val">${(pokemon.weight / 10).toFixed(1)} kg</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Base XP</div>
              <div class="metric-val">${pokemon.base_experience || 120}</div>
            </div>
          </div>

          <div class="modal-stat-group">
            <div class="stat-bar-row">
              <span class="stat-name-label">HP</span>
              <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, ((statsObj['hp'] || 50) / 160) * 100)}%;"></div></div>
              <span class="stat-num-val">${statsObj['hp'] || 50}</span>
            </div>
            <div class="stat-bar-row">
              <span class="stat-name-label">ATK</span>
              <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, ((statsObj['attack'] || 50) / 160) * 100)}%;"></div></div>
              <span class="stat-num-val">${statsObj['attack'] || 50}</span>
            </div>
            <div class="stat-bar-row">
              <span class="stat-name-label">DEF</span>
              <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, ((statsObj['defense'] || 50) / 160) * 100)}%;"></div></div>
              <span class="stat-num-val">${statsObj['defense'] || 50}</span>
            </div>
            <div class="stat-bar-row">
              <span class="stat-name-label">SP.ATK</span>
              <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, ((statsObj['special-attack'] || 50) / 160) * 100)}%;"></div></div>
              <span class="stat-num-val">${statsObj['special-attack'] || 50}</span>
            </div>
            <div class="stat-bar-row">
              <span class="stat-name-label">SPEED</span>
              <div class="stat-track"><div class="stat-fill" style="width: ${Math.min(100, ((statsObj['speed'] || 50) / 160) * 100)}%;"></div></div>
              <span class="stat-num-val">${statsObj['speed'] || 50}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    modalBackdrop.style.display = 'flex';

    document.getElementById('modal-cry-btn')?.addEventListener('click', () => {
      playLaserCry(250 + (pokemon.id % 200));
    });
  }

  function closeModal() {
    modalBackdrop.style.display = 'none';
  }

  modalCloseBtn.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBackdrop.style.display === 'flex') closeModal();
  });

  // ── SEARCH & FILTERING LOGIC ─────────────────────────────
  function filterAndSearch() {
    const query = searchInput.value.trim().toLowerCase();
    searchClearBtn.style.display = query.length > 0 ? 'block' : 'none';

    displayedCreatures = allCreatures.filter(pokemon => {
      const matchesSearch = !query ||
                            pokemon.name.toLowerCase().includes(query) ||
                            String(pokemon.id) === query;

      const types = pokemon.types.map(t => t.type.name);
      const matchesType = currentFilter === 'all' || types.includes(currentFilter);

      return matchesSearch && matchesType;
    });

    renderCards(displayedCreatures);
  }

  // Real-time search handler with debouncing
  let searchTimeout = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(async () => {
      const q = searchInput.value.trim().toLowerCase();
      // If single specific id/name not currently in allCreatures, try querying directly!
      if (q && !isNaN(q) && parseInt(q) > 0 && parseInt(q) <= 1025) {
        const exists = allCreatures.some(p => p.id === parseInt(q));
        if (!exists) {
          showLoading();
          try {
            const extra = await fetchPokemonData(q);
            allCreatures.unshift(extra);
          } catch (e) {}
        }
      }
      filterAndSearch();
    }, 250);
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.style.display = 'none';
    filterAndSearch();
  });

  // Type Filter Chips Click
  typeChipsContainer.addEventListener('click', (e) => {
    const chip = e.target.closest('.type-chip');
    if (!chip) return;

    playHoloChirp(600, 0.05);
    document.querySelectorAll('.type-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');

    currentFilter = chip.getAttribute('data-type');
    filterAndSearch();
  });

  // ── RANDOM SCOUT BUTTON ──────────────────────────────────
  randomScoutBtn.addEventListener('click', async () => {
    playHoloChirp(720, 0.08);
    showLoading();
    try {
      // Pick random ID between 1 and 898 (Generations 1-8)
      const randomId = Math.floor(Math.random() * 898) + 1;
      const creature = await fetchPokemonData(randomId);

      // Add to front of roster if not already there
      const idx = allCreatures.findIndex(p => p.id === creature.id);
      if (idx !== -1) {
        allCreatures.splice(idx, 1);
      }
      allCreatures.unshift(creature);

      searchInput.value = creature.name;
      searchClearBtn.style.display = 'block';
      currentFilter = 'all';
      document.querySelectorAll('.type-chip').forEach(c => c.classList.remove('active'));
      document.querySelector('.type-chip[data-type="all"]')?.classList.add('active');

      displayedCreatures = [creature];
      renderCards(displayedCreatures);
    } catch (err) {
      showError(`Random scouting radar failed to establish contact: ${err.message}`);
    }
  });

  // ── TEST ERROR STATE TOGGLE (FOR DEMO & TESTING) ──────────
  testErrorToggle.addEventListener('click', () => {
    isSimulatedError = !isSimulatedError;
    if (isSimulatedError) {
      testErrorToggle.style.background = '#f43f5e';
      testErrorToggle.style.color = '#ffffff';
      testErrorToggle.innerHTML = '<span>&#x2714; Error State Active</span>';
      showError('Simulated Failure Mode: Connection to the creature API feed was intentionally interrupted to test the error state. Click "Re-establish Downlink" or toggle the button again to restore normal operations.');
    } else {
      testErrorToggle.style.background = '';
      testErrorToggle.style.color = '';
      testErrorToggle.innerHTML = '<span>&#x26A0; Test Error State</span>';
      loadInitialRoster();
    }
  });

  // Retry Button
  retryBtn.addEventListener('click', () => {
    isSimulatedError = false;
    testErrorToggle.style.background = '';
    testErrorToggle.style.color = '';
    testErrorToggle.innerHTML = '<span>&#x26A0; Test Error State</span>';
    loadInitialRoster();
  });

  // Reset Filters Button
  resetFilterBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.style.display = 'none';
    currentFilter = 'all';
    document.querySelectorAll('.type-chip').forEach(c => c.classList.remove('active'));
    document.querySelector('.type-chip[data-type="all"]')?.classList.add('active');
    isSimulatedError = false;
    loadInitialRoster();
  });

  // Refresh Companion Wisdom
  refreshWisdomBtn.addEventListener('click', () => {
    playHoloChirp(800, 0.05);
    loadCompanionAdvice();
  });

  // ── INITIAL LAUNCH ───────────────────────────────────────
  loadInitialRoster();
  loadCompanionAdvice();
});
