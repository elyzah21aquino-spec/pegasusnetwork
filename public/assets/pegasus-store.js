import { ARMOR_SETS, ARMORY_TIERS } from './pegasus-armory-data.js';
import { STORE_PRICE_TIERS } from './pegasus-store-catalog.js';

(() => {
  'use strict';

  const tiers = STORE_PRICE_TIERS;

  const roman = ['I', 'II', 'III', 'IV', 'V'];
  const number = new Intl.NumberFormat('en-US');
  const armorByName = new Map(ARMOR_SETS.map((set) => [set.name, set]));
  const products = tiers.flatMap((tier) => tier.names.map((name) => ({
    name,
    rarity: tier.rarity,
    price: tier.price,
    armor: armorByName.get(name),
  })));

  const search = document.getElementById('store-search');
  const count = document.getElementById('visible-count');
  const empty = document.getElementById('store-empty');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const progressionFilters = [...document.querySelectorAll('[data-progression-filter]')];
  const abilityFilter = document.getElementById('store-ability-filter');
  const dialog = document.getElementById('set-dialog');
  let activeRarity = 'all';
  let activeProgression = 'all';
  let activeQuery = '';

  function armorImagePath(set) {
    if (!set) return '/assets/pegasus-armor-set.webp';
    const slug = set.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return `/assets/armor/${String(set.number).padStart(2, '0')}-${slug}.svg`;
  }

  function createAbilityTypeBadge(type) {
    const badge = document.createElement('span');
    badge.className = `store-ability-badge ability-${type.toLowerCase()}`;
    badge.textContent = `${type} ability`;
    return badge;
  }

  function makeCard(product) {
    const set = product.armor;
    const tier = set ? ARMORY_TIERS.find((item) => item.id === set.tier) : null;
    const card = document.createElement('article');
    card.className = `set-card rarity-${product.rarity.toLowerCase()}`;
    card.dataset.name = product.name.toLowerCase();
    card.dataset.rarity = product.rarity;
    if (set) card.dataset.progression = String(set.tier);

    const art = document.createElement('img');
    art.className = 'set-thumbnail';
    art.src = armorImagePath(set);
    art.alt = `${product.name} Minecraft-style armor illustration`;
    art.loading = 'lazy';
    art.decoding = 'async';

    const details = document.createElement('div');
    details.className = 'set-card-details';

    const meta = document.createElement('div');
    meta.className = 'set-card-meta';
    const badge = document.createElement('span');
    badge.className = 'set-rarity';
    badge.textContent = product.rarity;
    const indexLabel = document.createElement('span');
    indexLabel.className = 'set-index';
    indexLabel.textContent = `COLLECTION ${String(set?.number || 0).padStart(2, '0')}`;
    meta.append(badge, indexLabel);

    const title = document.createElement('h3');
    title.className = 'set-name';
    title.textContent = product.name;
    title.setAttribute('aria-label', `${product.name} armor set`);

    const progression = document.createElement('p');
    progression.className = 'set-progression';
    progression.textContent = tier ? `TIER ${roman[tier.id - 1]} · ${tier.short}` : 'LEGENDARY ARMOR SET';

    const preview = document.createElement('p');
    preview.className = 'set-card-preview';
    preview.textContent = set?.abilities?.[0] || 'A signature PEGASUSPVP armor set.';

    const footer = document.createElement('div');
    footer.className = 'set-card-footer';
    const price = document.createElement('div');
    price.className = 'set-price';
    const priceLabel = document.createElement('small');
    priceLabel.textContent = 'PRICE';
    const priceValue = document.createElement('strong');
    priceValue.textContent = number.format(product.price);
    const gold = document.createElement('span');
    gold.textContent = 'GOLD';
    price.append(priceLabel, priceValue, gold);

    const inspect = document.createElement('button');
    inspect.className = 'set-inspect';
    inspect.type = 'button';
    inspect.textContent = 'DETAILS';
    inspect.setAttribute('aria-label', `View ${product.name} set details and abilities`);
    inspect.addEventListener('click', () => openDetails(product));
    footer.append(price, inspect);
    details.append(meta, title, progression, preview, footer);
    card.append(art, details);
    return card;
  }

  function matchesFilters(product) {
    const set = product.armor;
    const tierMatch = activeProgression === 'all' || String(set?.tier) === activeProgression;
    const rarityMatch = activeRarity === 'all' || activeRarity === product.rarity;
    const abilityMatch = abilityFilter.value === 'all' || (set?.types || []).includes(abilityFilter.value);
    const query = activeQuery;
    const searchable = [
      product.name,
      product.rarity,
      set?.lore || '',
      ...(set?.abilities || []),
      ...(set?.types || []),
      set ? ARMORY_TIERS.find((tier) => tier.id === set.tier)?.label || '' : '',
    ].join(' ').toLowerCase();
    return tierMatch && rarityMatch && abilityMatch && (!query || searchable.includes(query));
  }

  function render() {
    let visible = 0;
    tiers.forEach((tier) => {
      const section = document.querySelector(`[data-rarity-section="${tier.rarity}"]`);
      const grid = document.querySelector(`[data-set-grid="${tier.rarity}"]`);
      const matching = products.filter((product) => product.rarity === tier.rarity && matchesFilters(product));
      grid.replaceChildren(...matching.map(makeCard));
      section.hidden = matching.length === 0;
      visible += matching.length;
    });
    count.textContent = String(visible);
    empty.hidden = visible !== 0;
  }

  function openDetails(product) {
    const set = product.armor;
    const tier = set ? ARMORY_TIERS.find((item) => item.id === set.tier) : null;
    const tierLabel = tier ? `TIER ${roman[tier.id - 1]} · ${tier.short.toUpperCase()}` : 'ARMOR SET';
    document.getElementById('dialog-set-rarity').textContent = `${product.rarity.toUpperCase()} · ${tierLabel}`;
    document.getElementById('dialog-set-name').textContent = product.name;
    document.getElementById('dialog-set-price').textContent = `${number.format(product.price)} GOLD`;

    const art = document.getElementById('dialog-set-art');
    art.src = armorImagePath(set);
    art.alt = `${product.name} Minecraft-style armor illustration`;
    document.getElementById('dialog-set-number').textContent = set ? `COLLECTION ${String(set.number).padStart(2, '0')} / 50` : '';
    document.getElementById('dialog-set-lore').textContent = set?.lore || '';

    const types = document.getElementById('dialog-set-types');
    types.replaceChildren(...(set?.types || []).map(createAbilityTypeBadge));

    const meta = document.getElementById('dialog-set-meta');
    meta.replaceChildren();
    if (set?.cooldown) meta.append(makeMetaChip('COOLDOWN', set.cooldown));
    if (set?.duration) meta.append(makeMetaChip('DURATION', set.duration));

    const abilities = document.getElementById('dialog-set-abilities');
    abilities.replaceChildren(...(set?.abilities || []).map((ability) => {
      const item = document.createElement('li');
      item.textContent = ability;
      return item;
    }));
    dialog.showModal();
  }

  function makeMetaChip(label, value) {
    const chip = document.createElement('div');
    chip.className = 'store-meta-chip';
    const caption = document.createElement('span');
    caption.textContent = label;
    const strong = document.createElement('strong');
    strong.textContent = value;
    chip.append(caption, strong);
    return chip;
  }

  filters.forEach((button) => {
    button.addEventListener('click', () => {
      activeRarity = button.dataset.filter;
      filters.forEach((candidate) => {
        const selected = candidate === button;
        candidate.classList.toggle('active', selected);
        candidate.setAttribute('aria-pressed', String(selected));
      });
      render();
    });
  });

  progressionFilters.forEach((button) => {
    button.addEventListener('click', () => {
      activeProgression = button.dataset.progressionFilter;
      progressionFilters.forEach((candidate) => {
        const selected = candidate === button;
        candidate.classList.toggle('active', selected);
        candidate.setAttribute('aria-pressed', String(selected));
      });
      render();
    });
  });

  search.addEventListener('input', () => {
    activeQuery = search.value.trim().toLowerCase();
    render();
  });
  abilityFilter.addEventListener('change', render);

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  render();
})();
