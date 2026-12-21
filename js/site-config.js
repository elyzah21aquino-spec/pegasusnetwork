/* Site configuration (edit values here; no code changes needed). Loaded before theme.js. */
window.PEGASUS_SITE_CONFIG = {
  siteName: 'PEGASUSNETWORK',
  tagline: 'Minecraft PvP',
  /* 'christmas' | 'none' | 'auto' (auto = date-window based) */
  activeSeason: 'christmas',
  seasons: {
    christmas: {
      enabled: true,
      startDate: '2026-12-01',
      endDate: '2027-01-06',
      snow: { enabled: true, density: 'normal' },
      lights: true,
      audio: { enabled: true, defaultVolume: 0.15, ambient: true },
      banner: {
        tag: '\u2744 Christmas on PegasusPvP',
        text: 'Winter has come to the network \u2014 festive theme, <strong>Pegasus Gold</strong> packs and Pegasus Guard.',
        linkLabel: 'Visit the Store',
        href: '/store'
      },
      badges: ['CHRISTMAS SPECIAL', 'HOLIDAY OFFER', 'FESTIVE DEAL']
    },
    none: { enabled: false }
  },
  /* Real, active promotions only. Example entry:
     { id: 'holiday-gold', title: 'Holiday Gold', badge: 'HOLIDAY OFFER', discountPercent: 15,
       startAt: '2026-12-20T00:00:00Z', endAt: '2027-01-05T23:59:59Z', active: true, products: ['gold-3000'] }
     Leave empty when no promotion is configured: the store then shows no previous price and no discount badge. */
  promotions: []
};
