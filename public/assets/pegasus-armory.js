import { ARMOR_SETS, ARMORY_TIERS } from './pegasus-armory-data.js';

const byId = (id) => document.getElementById(id);
const numberFormat = new Intl.NumberFormat('en-US');
const searchInput = byId('armory-search');
const abilityFilter = byId('armory-ability-filter');
const sortSelect = byId('armory-sort');
const visibleCount = byId('armory-visible-count');
const emptyState = byId('armory-empty');
const dialog = byId('armory-dialog');
let activeTier = 'all';
let activeQuery = '';

function getTier(tierId) {
  return ARMORY_TIERS.find((tier) => tier.id === tierId);
}

function createAbilityTypeBadge(type) {
  const badge = document.createElement('span');
  badge.className = `armory-type-badge type-${type.toLowerCase()}`;
  badge.textContent = `${type} ability`;
  return badge;
}

function createCard(set) {
  const tier = getTier(set.tier);
  const article = document.createElement('article');
  article.className = `armory-card ${tier.className}`;
  article.dataset.setNumber = String(set.number);
  article.dataset.setName = set.name.toLowerCase();

  const cardTop = document.createElement('div');
  cardTop.className = 'armory-card-topline';
  const index = document.createElement('span');
  index.className = 'armory-card-number';
  index.textContent = `SET ${String(set.number).padStart(2, '0')}`;
  const tierLabel = document.createElement('span');
  tierLabel.className = 'armory-card-tier';
  tierLabel.textContent = `TIER ${['I', 'II', 'III', 'IV', 'V'][set.tier - 1]}`;
  cardTop.append(index, tierLabel);

  const artwork = document.createElement('img');
  artwork.className = 'armory-card-art';
  artwork.src = `/assets/armor/${String(set.number).padStart(2, '0')}-${set.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
  artwork.alt = `${set.name} Minecraft-style armor placeholder`;
  artwork.loading = 'lazy';
  artwork.decoding = 'async';

  const identity = document.createElement('div');
  identity.className = 'armory-card-identity';
  const title = document.createElement('h3');
  title.textContent = set.name;
  const tierName = document.createElement('p');
  tierName.textContent = tier.short;
  identity.append(title, tierName);

  const lore = document.createElement('p');
  lore.className = 'armory-card-lore';
  lore.textContent = set.lore;

  const abilityPreview = document.createElement('p');
  abilityPreview.className = 'armory-card-preview';
  abilityPreview.textContent = set.abilities[0];

  const typeRow = document.createElement('div');
  typeRow.className = 'armory-card-types';
  set.types.forEach((type) => typeRow.append(createAbilityTypeBadge(type)));

  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'armory-view-details';
  action.textContent = 'VIEW DETAILS';
  action.setAttribute('aria-label', `View complete ${set.name} armor abilities`);
  action.addEventListener('click', () => openDetails(set));

  const details = document.createElement('div');
  details.className = 'armory-card-details';
  details.append(identity, lore, abilityPreview, typeRow, action);
  article.append(cardTop, artwork, details);
  return article;
}

function getFilteredSets() {
  let items = ARMOR_SETS.filter((set) => {
    const tierMatch = activeTier === 'all' || String(set.tier) === activeTier;
    const typeMatch = abilityFilter.value === 'all' || set.types.includes(abilityFilter.value);
    const query = activeQuery;
    const searchable = [set.name, set.lore, ...set.abilities, ...set.types, getTier(set.tier).label].join(' ').toLowerCase();
    return tierMatch && typeMatch && (!query || searchable.includes(query));
  });

  switch (sortSelect.value) {
    case 'number-desc': items = items.sort((a, b) => b.number - a.number); break;
    case 'rarity-asc': items = items.sort((a, b) => a.tier - b.tier || a.number - b.number); break;
    case 'rarity-desc': items = items.sort((a, b) => b.tier - a.tier || b.number - a.number); break;
    default: items = items.sort((a, b) => a.number - b.number); break;
  }
  return items;
}

function renderCollection() {
  const matches = getFilteredSets();
  const order = ['number-desc', 'rarity-desc'].includes(sortSelect.value) ? [...ARMORY_TIERS].reverse() : [...ARMORY_TIERS];
  let rendered = 0;

  order.forEach((tier) => {
    const section = document.querySelector(`[data-tier-section="${tier.id}"]`);
    const grid = document.querySelector(`[data-tier-grid="${tier.id}"]`);
    const tierItems = matches.filter((set) => set.tier === tier.id);
    grid.replaceChildren(...tierItems.map(createCard));
    section.hidden = tierItems.length === 0;
    rendered += tierItems.length;
    byId('armory-tier-sections').append(section);
  });

  visibleCount.textContent = numberFormat.format(rendered);
  emptyState.hidden = rendered > 0;
}

function addMetaChip(label, value) {
  if (!value) return;
  const chip = document.createElement('div');
  chip.className = 'armory-meta-chip';
  const caption = document.createElement('span');
  caption.textContent = label;
  const strong = document.createElement('strong');
  strong.textContent = value;
  chip.append(caption, strong);
  byId('armory-dialog-meta').append(chip);
}

function openDetails(set) {
  const tier = getTier(set.tier);
  const tierRoman = ['I', 'II', 'III', 'IV', 'V'][set.tier - 1];
  byId('armory-dialog-title').textContent = set.name;
  byId('armory-dialog-tier').textContent = `SET ${String(set.number).padStart(2, '0')} · TIER ${tierRoman} · ${tier.short.toUpperCase()}`;
  byId('armory-dialog-lore').textContent = set.lore;
  byId('armory-dialog-art').src = `/assets/armor/${String(set.number).padStart(2, '0')}-${set.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
  byId('armory-dialog-art').alt = `${set.name} Minecraft-style armor placeholder`;
  byId('armory-dialog-number').textContent = `COLLECTION ${String(set.number).padStart(2, '0')} / 50`;

  const typeContainer = byId('armory-dialog-types');
  typeContainer.replaceChildren(...set.types.map(createAbilityTypeBadge));
  const meta = byId('armory-dialog-meta');
  meta.replaceChildren();
  addMetaChip('COOLDOWN', set.cooldown);
  addMetaChip('DURATION', set.duration);

  const abilityList = byId('armory-dialog-abilities');
  abilityList.replaceChildren(...set.abilities.map((ability) => {
    const item = document.createElement('li');
    item.textContent = ability;
    return item;
  }));
  dialog.showModal();
}

function configureTierTabs() {
  document.querySelectorAll('[data-tier-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTier = tab.dataset.tierTab;
      document.querySelectorAll('[data-tier-tab]').forEach((candidate) => {
        const selected = candidate === tab;
        candidate.classList.toggle('is-active', selected);
        candidate.setAttribute('aria-selected', String(selected));
      });
      renderCollection();
    });
  });
}

searchInput.addEventListener('input', () => {
  activeQuery = searchInput.value.trim().toLowerCase();
  renderCollection();
});
abilityFilter.addEventListener('change', renderCollection);
sortSelect.addEventListener('change', renderCollection);
configureTierTabs();
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

renderCollection();
