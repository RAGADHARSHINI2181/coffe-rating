(() => {
  'use strict';

  const coffeeGrid = document.getElementById('coffeeGrid');
  const loadingState = document.getElementById('loadingState');
  const connectionStatus = document.getElementById('connectionStatus');
  const connectionLabel = document.getElementById('connectionLabel');
  const onlineCountEl = document.getElementById('onlineCount');
  const totalVotesCountEl = document.getElementById('totalVotesCount');
  const toastRegion = document.getElementById('toastRegion');
  const steamField = document.getElementById('steamField');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cardRegistry = new Map();
  const inFlightVotes = new Set();

  let coffeesState = [];
  let hasLoadedOnce = false;
  let totalDisplayedVotes = 0;
  let activeFetchPromise = null;

  const COFFEE_ICONS = {
    Espresso: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 10h11v4a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5v-4z" />
        <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M8 6c0-1 .8-1.6.8-2.5" />
        <path d="M12 6c0-1 .8-1.6.8-2.5" />
        <path d="M4 21h14" />
      </svg>`,
    Latte: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 8h10l-1.2 10.5A2 2 0 0 1 12.8 20H9.2a2 2 0 0 1-2-1.5L6 8z" />
        <path d="M16 10h2a2 2 0 0 1 0 4h-2.3" />
        <path d="M8.5 5c1-1.2 2-1.2 3 0" />
        <path d="M11.5 5c1-1.2 2-1.2 3 0" />
      </svg>`,
    Cappuccino: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 11h13v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6v-3z" />
        <path d="M17 12h1.5a2.5 2.5 0 0 1 0 5H17" />
        <path d="M5.5 11C6 8.2 8.2 7 10.5 7s4.5 1.2 5 4" />
        <circle cx="10.5" cy="5.5" r="0.6" fill="currentColor" />
      </svg>`,
    Americano: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 6h10v11a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4V6z" />
        <path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2" />
        <path d="M7 10h8" />
        <path d="M11 3v1.5" />
      </svg>`,
    'Flat White': `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4.5 9.5h12v4.5a5.5 5.5 0 0 1-5.5 5.5h-1a5.5 5.5 0 0 1-5.5-5.5V9.5z" />
        <path d="M16.5 11h1.5a2.2 2.2 0 0 1 0 4.4h-1.5" />
        <path d="M8.5 13c1.2-1.4 2.8-1.4 4 0" />
      </svg>`,
    Mocha: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 9h10l-1 9.5a2.2 2.2 0 0 1-2.2 2H9.2a2.2 2.2 0 0 1-2.2-2L6 9z" />
        <path d="M16 11h1.7a2.3 2.3 0 0 1 0 4.6H15.6" />
        <path d="M7.5 9c.8-2.2 2.5-3.2 3.5-3.2S13.7 6.8 14.5 9" />
        <path d="M9.5 13.5c1 .8 2 .8 3 0" />
      </svg>`,
  };

  const DEFAULT_COFFEE_ICON = COFFEE_ICONS.Espresso;

  function initAmbientParticles() {
    if (!steamField || prefersReducedMotion.matches) {
      return;
    }

    const fragment = document.createDocumentFragment();
    const count = 12;

    for (let i = 0; i < count; i += 1) {
      const mote = document.createElement('span');
      mote.className = 'steam-particle';
      const size = 18 + (i % 4) * 14;
      const left = 5 + ((i * 8.3) % 90);
      const duration = 15 + (i % 5) * 3.5;
      const delay = -(i * 2.1);
      const drift = (i % 2 === 0 ? 1 : -1) * (16 + (i % 3) * 12);

      mote.style.width = `${size}px`;
      mote.style.height = `${size}px`;
      mote.style.left = `${left}%`;
      mote.style.setProperty('--particle-duration', `${duration}s`);
      mote.style.setProperty('--particle-delay', `${delay}s`);
      mote.style.setProperty('--particle-drift', `${drift}px`);
      mote.style.setProperty('--particle-opacity', i % 2 === 0 ? '0.07' : '0.045');
      fragment.appendChild(mote);
    }

    steamField.appendChild(fragment);
  }

  function setConnectionState(isConnected) {
    connectionStatus.classList.toggle('is-live', isConnected);
    connectionStatus.classList.toggle('is-reconnecting', !isConnected);
    connectionLabel.textContent = isConnected ? 'Live' : 'Reconnecting';
  }

  function showToast(message, variant = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast${variant === 'error' ? ' is-error' : ''}`;
    toast.setAttribute('role', 'status');

    const dot = document.createElement('span');
    dot.className = 'toast-dot';
    dot.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.textContent = message;

    toast.append(dot, text);
    toastRegion.appendChild(toast);

    while (toastRegion.children.length > 3) {
      toastRegion.removeChild(toastRegion.firstElementChild);
    }

    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      window.setTimeout(() => {
        toast.remove();
      }, 240);
    }, 2600);
  }

  function animateNumber(element, fromValue, toValue, duration = 360) {
    if (prefersReducedMotion.matches || fromValue === toValue) {
      element.textContent = String(toValue);
      return;
    }

    if (element._rafId) {
      window.cancelAnimationFrame(element._rafId);
    }

    const startTime = performance.now();
    const diff = toValue - fromValue;

    function tick(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(fromValue + diff * eased);
      element.textContent = String(current);

      if (progress < 1) {
        element._rafId = window.requestAnimationFrame(tick);
      } else {
        element.textContent = String(toValue);
        element._rafId = null;
      }
    }

    element._rafId = window.requestAnimationFrame(tick);
  }

  function pulseCard(cardEl) {
    if (prefersReducedMotion.matches) {
      return;
    }
    cardEl.classList.remove('is-pulsing');
    void cardEl.offsetWidth;
    cardEl.classList.add('is-pulsing');
  }

  function createButtonRipple(button, event) {
    if (prefersReducedMotion.matches) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';

    const hasCoords = event.clientX !== 0 || event.clientY !== 0;
    const x = hasCoords ? event.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = hasCoords ? event.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;

    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    button.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 600);
  }

  function buildCoffeeCard(coffee, index) {
    const article = document.createElement('article');
    article.className = 'coffee-card is-entering';
    article.dataset.coffeeId = String(coffee.id);
    article.style.setProperty('--stagger-index', String(index));
    article.addEventListener(
      'animationend',
      (e) => {
        if (e.animationName === 'cardFadeUp') {
          article.classList.remove('is-entering');
        } else if (e.animationName === 'goldCardPulse') {
          article.classList.remove('is-pulsing');
        }
      }
    );

    const topRow = document.createElement('div');
    topRow.className = 'card-top-row';

    const rankCluster = document.createElement('div');
    rankCluster.className = 'rank-cluster';

    const rankBadge = document.createElement('span');
    rankBadge.className = 'rank-badge';

    const leaderTag = document.createElement('span');
    leaderTag.className = 'leader-tag';
    leaderTag.textContent = 'Crowd Favorite';
    leaderTag.hidden = true;

    rankCluster.append(rankBadge, leaderTag);

    const iconWrap = document.createElement('div');
    iconWrap.className = 'coffee-icon-wrap';
    iconWrap.innerHTML = COFFEE_ICONS[coffee.name] || DEFAULT_COFFEE_ICON;

    topRow.append(rankCluster, iconWrap);

    const identity = document.createElement('div');
    identity.className = 'card-identity';

    const origin = document.createElement('p');
    origin.className = 'coffee-origin';
    origin.textContent = coffee.origin;

    const title = document.createElement('h3');
    title.className = 'coffee-name';
    title.textContent = coffee.name;

    identity.append(origin, title);

    const description = document.createElement('p');
    description.className = 'coffee-description';
    description.textContent = coffee.description;

    const notesList = document.createElement('ul');
    notesList.className = 'tasting-notes';
    notesList.setAttribute('aria-label', `${coffee.name} tasting notes`);
    coffee.tasting_notes
      .split(',')
      .map((note) => note.trim())
      .filter(Boolean)
      .forEach((note) => {
        const li = document.createElement('li');
        li.className = 'note-chip';
        li.textContent = note;
        notesList.appendChild(li);
      });

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const metrics = document.createElement('div');
    metrics.className = 'vote-metrics';

    const countGroup = document.createElement('div');
    countGroup.className = 'vote-number-group';

    const voteCountEl = document.createElement('span');
    voteCountEl.className = 'vote-count';
    voteCountEl.setAttribute('aria-live', 'polite');
    voteCountEl.textContent = String(coffee.votes);

    const voteUnitEl = document.createElement('span');
    voteUnitEl.className = 'vote-unit';
    voteUnitEl.textContent = coffee.votes === 1 ? 'vote' : 'votes';

    countGroup.append(voteCountEl, voteUnitEl);

    const shareEl = document.createElement('span');
    shareEl.className = 'vote-share';
    shareEl.textContent = '0%';

    metrics.append(countGroup, shareEl);

    const progressTrack = document.createElement('div');
    progressTrack.className = 'progress-track';
    progressTrack.setAttribute('role', 'progressbar');
    progressTrack.setAttribute('aria-valuemin', '0');
    progressTrack.setAttribute('aria-valuemax', '100');
    progressTrack.setAttribute('aria-label', `${coffee.name} vote share`);

    const progressFill = document.createElement('div');
    progressFill.className = 'progress-fill';
    progressTrack.appendChild(progressFill);

    const voteBtn = document.createElement('button');
    voteBtn.type = 'button';
    voteBtn.className = 'vote-button';
    voteBtn.setAttribute('aria-label', `Vote for ${coffee.name}`);

    const btnIcon = document.createElement('span');
    btnIcon.className = 'btn-icon';
    btnIcon.setAttribute('aria-hidden', 'true');
    btnIcon.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19V5" />
        <path d="m5 12 7-7 7 7" />
      </svg>`;

    const btnSpinner = document.createElement('span');
    btnSpinner.className = 'btn-spinner';
    btnSpinner.setAttribute('aria-hidden', 'true');

    const btnText = document.createElement('span');
    btnText.textContent = `Vote ${coffee.name}`;

    voteBtn.append(btnIcon, btnSpinner, btnText);
    voteBtn.addEventListener('click', (event) => {
      createButtonRipple(voteBtn, event);
      submitVote(coffee.id, voteBtn);
    });

    footer.append(metrics, progressTrack, voteBtn);
    article.append(topRow, identity, description, notesList, footer);

    return {
      id: coffee.id,
      element: article,
      rankBadge,
      leaderTag,
      voteCountEl,
      voteUnitEl,
      shareEl,
      progressTrack,
      progressFill,
      voteBtn,
      displayedVotes: coffee.votes,
    };
  }

  function sortCoffees(list) {
    return [...list].sort((a, b) => {
      if (b.votes !== a.votes) {
        return b.votes - a.votes;
      }
      return a.id - b.id;
    });
  }

  function renderLeaderboard(coffees, options = {}) {
    const { updatedCoffeeId = null } = options;
    const sorted = sortCoffees(coffees);
    coffeesState = sorted;

    if (loadingState && loadingState.parentNode) {
      loadingState.remove();
    }
    coffeeGrid.setAttribute('aria-busy', 'false');

    const totalVotes = sorted.reduce((sum, item) => sum + item.votes, 0);
    animateNumber(totalVotesCountEl, totalDisplayedVotes, totalVotes, 360);
    totalDisplayedVotes = totalVotes;

    // FLIP Step 1 (First): capture current visual positions before DOM changes
    const prevRects = new Map();
    if (hasLoadedOnce && !prefersReducedMotion.matches) {
      for (const [id, entry] of cardRegistry.entries()) {
        if (entry.element.isConnected) {
          prevRects.set(id, entry.element.getBoundingClientRect());
        }
      }
    }

    const fragment = document.createDocumentFragment();
    const orderChanged =
      hasLoadedOnce &&
      sorted.some((coffee, idx) => {
        const existingEl = coffeeGrid.children[idx];
        return !existingEl || Number(existingEl.dataset.coffeeId) !== coffee.id;
      });

    sorted.forEach((coffee, index) => {
      const rank = index + 1;
      const isLeader = rank === 1 && coffee.votes > 0;
      const sharePct = totalVotes > 0 ? Math.round((coffee.votes / totalVotes) * 100) : 0;
      const barWidth = totalVotes > 0 ? (coffee.votes / totalVotes) * 100 : 0;

      let entry = cardRegistry.get(coffee.id);
      if (!entry) {
        entry = buildCoffeeCard(coffee, index);
        cardRegistry.set(coffee.id, entry);
      }

      entry.rankBadge.textContent = `#${rank}`;
      entry.rankBadge.className = `rank-badge${rank <= 3 ? ` rank-${rank}` : ''}`;

      entry.element.classList.toggle('is-leader', isLeader);
      entry.leaderTag.hidden = !isLeader;

      if (entry.displayedVotes !== coffee.votes) {
        animateNumber(entry.voteCountEl, entry.displayedVotes, coffee.votes, 360);
        entry.displayedVotes = coffee.votes;
      } else {
        entry.voteCountEl.textContent = String(coffee.votes);
      }

      entry.voteUnitEl.textContent = coffee.votes === 1 ? 'vote' : 'votes';
      entry.shareEl.textContent = `${sharePct}%`;
      entry.progressTrack.setAttribute('aria-valuenow', String(sharePct));
      entry.progressFill.style.width = `${barWidth.toFixed(2)}%`;

      if (updatedCoffeeId === coffee.id) {
        pulseCard(entry.element);
      }

      if (!hasLoadedOnce || orderChanged || !entry.element.isConnected) {
        fragment.appendChild(entry.element);
      }
    });

    if (!hasLoadedOnce || orderChanged) {
      coffeeGrid.appendChild(fragment);
    }

    // FLIP Step 2-4 (Last, Invert, Play)
    if (orderChanged && prevRects.size > 0 && !prefersReducedMotion.matches) {
      const movedCards = [];

      for (const coffee of sorted) {
        const entry = cardRegistry.get(coffee.id);
        const prevRect = prevRects.get(coffee.id);
        if (!entry || !prevRect) {
          continue;
        }
        const nextRect = entry.element.getBoundingClientRect();
        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;

        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          entry.element.classList.remove('is-entering');
          entry.element.style.transition = 'none';
          entry.element.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          movedCards.push(entry.element);
        }
      }

      if (movedCards.length > 0) {
        void coffeeGrid.offsetHeight;
        window.requestAnimationFrame(() => {
          for (const el of movedCards) {
            el.style.transition = 'transform 540ms cubic-bezier(0.22, 1, 0.36, 1)';
            el.style.transform = '';
            const onEnd = () => {
              el.style.transition = '';
              el.removeEventListener('transitionend', onEnd);
            };
            el.addEventListener('transitionend', onEnd);
          }
        });
      }
    }

    hasLoadedOnce = true;
  }

  async function fetchCoffees() {
    if (activeFetchPromise) {
      return activeFetchPromise;
    }

    activeFetchPromise = (async () => {
      try {
        const response = await fetch('/api/coffees', {
          headers: { Accept: 'application/json' },
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch coffees (${response.status})`);
        }

        const data = await response.json();
        if (Array.isArray(data.coffees)) {
          renderLeaderboard(data.coffees);
        }
      } catch (error) {
        console.error('Error loading coffees:', error);
        if (!hasLoadedOnce && loadingState) {
          loadingState.textContent = 'Unable to load coffees right now. Retrying when connected...';
        }
        showToast('Could not refresh tasting board.', 'error');
      } finally {
        activeFetchPromise = null;
      }
    })();

    return activeFetchPromise;
  }

  function applySingleCoffeeUpdate(updatedCoffee) {
    if (!updatedCoffee || typeof updatedCoffee.id !== 'number') {
      return;
    }

    const existing = coffeesState.find((item) => item.id === updatedCoffee.id);
    if (!existing) {
      fetchCoffees();
      return;
    }

    if (updatedCoffee.votes <= existing.votes) {
      return;
    }

    const nextList = coffeesState.map((item) =>
      item.id === updatedCoffee.id
        ? { ...item, ...updatedCoffee, votes: Math.max(item.votes, updatedCoffee.votes) }
        : item
    );
    renderLeaderboard(nextList, { updatedCoffeeId: updatedCoffee.id });
  }

  async function submitVote(coffeeId, buttonEl) {
    if (inFlightVotes.has(coffeeId)) {
      return;
    }

    inFlightVotes.add(coffeeId);
    buttonEl.disabled = true;
    buttonEl.classList.add('is-loading');
    buttonEl.setAttribute('aria-busy', 'true');

    try {
      const headers = {
        Accept: 'application/json',
      };
      if (socket && socket.connected && socket.id) {
        headers['X-Socket-Id'] = socket.id;
      }

      const response = await fetch(`/api/coffees/${coffeeId}/vote`, {
        method: 'POST',
        headers,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          response.status === 429
            ? 'Slow down slightly — up to 5 votes per second.'
            : payload.error || 'Unable to count vote.';
        showToast(message, 'error');
        return;
      }

      if (payload.coffee) {
        applySingleCoffeeUpdate(payload.coffee);
        showToast(`Vote counted for ${payload.coffee.name}`);
      }
    } catch (error) {
      console.error('Vote failed:', error);
      showToast('Network error while casting vote.', 'error');
    } finally {
      inFlightVotes.delete(coffeeId);
      buttonEl.disabled = false;
      buttonEl.classList.remove('is-loading');
      buttonEl.removeAttribute('aria-busy');
    }
  }

  const socket = window.io({
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });

  socket.on('connect', () => {
    setConnectionState(true);
    fetchCoffees();
  });

  socket.on('disconnect', () => {
    setConnectionState(false);
  });

  socket.on('connect_error', () => {
    setConnectionState(false);
  });

  socket.io.on('reconnect_attempt', () => {
    setConnectionState(false);
  });

  socket.on('users:online', (payload) => {
    if (payload && typeof payload.count === 'number') {
      onlineCountEl.textContent = String(payload.count);
    }
  });

  socket.on('vote:update', (payload) => {
    if (payload && payload.coffee) {
      applySingleCoffeeUpdate(payload.coffee);
    }
  });

  initAmbientParticles();
  fetchCoffees();
})();
