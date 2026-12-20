/* ============================================================================
   PEGASUSPVP — WEBSITE CONFIG
   ----------------------------------------------------------------------------
   This is the ONLY file you need to edit to change prices, items, plans,
   staff and links. Everything on the page is generated from the CONFIG
   object below. After editing, save the file and refresh the page.

   QUICK EDIT INDEX
     CONFIG.server .......... server name, IP, Discord, status API
     CONFIG.sale ............ Christmas Sale label + discount percent
     CONFIG.downloads ....... Pegasus Guard download URL + Pegasus Client status
     CONFIG.store ........... STORE = Minecraft in-game items  (checkoutUrl, items[])
     CONFIG.shop ............ SHOP  = Pegasus Guard SOFTWARE only (checkoutUrl, plans[])
     CONFIG.guardFeatures ... "Pegasus Guard Features" cards
     CONFIG.gamemodes ....... Server gamemodes / features
     CONFIG.rules ........... Rules accordion
     CONFIG.staff ........... Staff team cards
     CONFIG.voteSites ....... Vote buttons
     CONFIG.socials ......... Social links
     CONFIG.faq ............. FAQ (server + guard question lists)

   REMEMBER: STORE (in-game items) and SHOP (software licences) are two
   completely separate stores with separate checkout URLs.
   ============================================================================ */

const CONFIG = {

  /* ==========================================================================
     1. SERVER / BRAND
     ========================================================================== */
  server: {
    name: "PegasusPvP",
    network: "Pegasus Network",
    tagline: "A New Era of Classic PvP",
    ip: "play.pegasuspvp.net",
    discord: "https://discord.gg/eZhw6eMF7N",
    discordInviteCode: "eZhw6eMF7N", // used for the live Discord community card
    siteUrl: "https://pegasusnetwork.net", // used for SEO / social share tags
    // Public Minecraft status API. Returns { online, players:{online,max}, version:{name_clean} }
    statusApi: "https://api.mcstatus.io/v2/status/java/{address}",
    statusPollSeconds: 60
  },

  /* ==========================================================================
     2. CHRISTMAS SALE
     ========================================================================== */
  sale: {
    label: "Christmas Sale",
    percent: 30 // used for the "-30% Christmas Sale" badges
  },

  /* ==========================================================================
     3. DOWNLOADS
     ========================================================================== */
  downloads: {
    pegasusGuard: {
      name: "PEGASUS GUARD",
      version: "1.0.0",
      meta: "Windows 10 / 11 (64-bit) · Installer (.msi) · ~79 MB",
      // Local file that ships in this folder. Replace with a Google Drive /
      // GitHub Releases / CDN link if you prefer to host it elsewhere.
      url: "downloads/PegasusGuard-1.0.0-Setup.msi",
      description:
        "The real performance toolkit for your PC: live monitoring, the Ultimate Performance Engine, FPS Boost with honest PresentMon A/B measurement, Pegasus Cleaner and a read-only Security Center. No fake scores, no invented gains.",
      features: [
        "Live Dashboard, Hardware Monitor & Memory Control",
        "Ultimate Performance Engine — real powercfg changes, previewed & reversible",
        "FPS Boost + Intel PresentMon A/B measurement",
        "Pegasus Cleaner with protected paths",
        "Security Center + Network Guard (read-only)",
        "Every change snapshotted — one-click rollback"
      ],
      note: "Installs per-user. No administrator rights needed to install."
    },
    pegasusClient: {
      name: "PEGASUS CLIENT",
      // "coming_soon"  → ribbon + greyed-out disabled button + Discord link
      // "available"    → shows the url below as a working DOWNLOAD button
      status: "coming_soon",
      meta: "Windows 10 / 11 (64-bit) · In development",
      url: "", // set this when the client is released
      description:
        "Our companion client for PegasusPvP is being built. Join the Discord to be notified the moment it is released — no date has been announced yet.",
      features: [
        "One-click server join",
        "Server news & events inside the client",
        "More to be revealed"
      ],
      notifyUrl: "https://discord.gg/eZhw6eMF7N"
    }
  },

  /* ==========================================================================
     4. STORE — MINECRAFT IN-GAME ITEMS (Gold, Pets, Ranks, Crates, Keys,
        Cosmetics, Bundles). Nothing in here is software.
        - price     = what the buyer pays today (Christmas Sale price)
        - oldPrice  = regular price shown struck through (set equal to price for no sale)
        - badge     = optional: "Best Seller" | "Best Value" | "Most Popular"
        - rarity    = pets only: "Common" | "Rare" | "Epic" | "Legendary" | "Mythic"
        - icon      = coin | pet | rank | crate | key | tag | cape | trail | hat | gift
        - contents  = optional list shown on bundles
        - bonus     = optional gold-pack bonus badge, e.g. "+15% Bonus Gold"
        - maxQty    = optional max quantity per order (default 10)
     ========================================================================== */
  store: {
    // Your Minecraft store checkout URL. Example:
    // checkoutUrl: "https://store.pegasuspvp.net/checkout"
    // The cart appends ?username=<MC name>&items=<id:qty,...>&total=<amount>
    checkoutUrl: "",
    currency: "$",
    categories: ["All", "Gold", "Pets", "Ranks", "Crates", "Keys", "Cosmetics", "Bundles"],
    items: [
      /* ---------------- GOLD ---------------- */
      { id: "gold-1300", category: "Gold", name: "1,300 Gold", icon: "coin", price: 7.00, oldPrice: 10.00,
        desc: "A starter pouch of Pegasus Gold for the in-game shop." },
      { id: "gold-3000", category: "Gold", name: "3,000 Gold", icon: "coin", price: 14.00, oldPrice: 20.00, bonus: "+15% Bonus Gold",
        desc: "More Gold, plus a 15% bonus on top." },
      { id: "gold-7500", category: "Gold", name: "7,500 Gold", icon: "coin", price: 31.50, oldPrice: 45.00, bonus: "+28% Bonus Gold",
        desc: "A generous stack of Gold with a 28% bonus." },
      { id: "gold-16000", category: "Gold", name: "16,000 Gold", icon: "coin", price: 63.00, oldPrice: 90.00, bonus: "+37% Bonus Gold",
        desc: "Serious Gold for serious shoppers — 37% bonus included." },
      { id: "gold-35000", category: "Gold", name: "35,000 Gold", icon: "coin", price: 126.00, oldPrice: 180.00, bonus: "+50% Bonus Gold",
        desc: "Half again as much Gold — a 50% bonus on every pack." },
      { id: "gold-65000", category: "Gold", name: "65,000 Gold", icon: "coin", price: 227.50, oldPrice: 325.00, bonus: "+54% Bonus Gold",
        desc: "A huge Gold reserve with a 54% bonus." },
      { id: "gold-100000", category: "Gold", name: "100,000 Gold", icon: "coin", price: 315.00, oldPrice: 450.00, bonus: "+71% Bonus Gold", badge: "Best Value",
        desc: "The biggest Gold pack: 100,000 Gold with the largest bonus." },

      /* ---------------- PETS ---------------- */
      { id: "pet-snow-bunny", category: "Pets", name: "Snow Bunny", icon: "pet", rarity: "Common", price: 2.10, oldPrice: 3.00,
        desc: "A festive winter bunny companion that hops through the snow beside you." },
      { id: "pet-slime-king", category: "Pets", name: "Slime King", icon: "pet", rarity: "Rare", price: 3.50, oldPrice: 5.00,
        desc: "A bouncy royal slime companion with a green particle trail." },
      { id: "pet-fire-fox", category: "Pets", name: "Fire Fox", icon: "pet", rarity: "Epic", price: 4.20, oldPrice: 6.00,
        desc: "A cosmetic companion with a fire-themed particle trail." },
      { id: "pet-ice-bear", category: "Pets", name: "Ice Bear", icon: "pet", rarity: "Epic", price: 4.20, oldPrice: 6.00, badge: "Best Seller",
        desc: "A cosmetic companion with ice-themed particle effects." },
      { id: "pet-unicorn", category: "Pets", name: "Unicorn", icon: "pet", rarity: "Legendary", price: 8.40, oldPrice: 12.00,
        desc: "A magical companion featuring sparkling effects and graceful movement." },
      { id: "pet-golden-golem", category: "Pets", name: "Golden Golem", icon: "pet", rarity: "Legendary", price: 9.80, oldPrice: 14.00,
        desc: "A golden companion with a metallic appearance and glowing gold particles." },
      { id: "pet-dragon-whelp", category: "Pets", name: "Dragon Whelp", icon: "pet", rarity: "Legendary", price: 10.50, oldPrice: 15.00,
        desc: "A young dragon companion with fiery visual effects and an ember particle trail." },
      { id: "pet-griffin", category: "Pets", name: "Griffin", icon: "pet", rarity: "Legendary", price: 10.50, oldPrice: 15.00,
        desc: "A mythical companion featuring elegant wings and a wind-inspired particle trail." },
      { id: "pet-shadow", category: "Pets", name: "Shadow Pet", icon: "pet", rarity: "Legendary", price: 12.60, oldPrice: 18.00,
        desc: "Limited Edition Shadow companion that stalks beside you in the dark." },
      { id: "pet-pegasus", category: "Pets", name: "Pegasus Pet", icon: "pet", rarity: "Legendary", price: 14.00, oldPrice: 20.00,
        desc: "Limited Edition Pegasus companion — a celestial steed that follows you across the realm." },
      { id: "pet-phoenix", category: "Pets", name: "Phoenix Pet", icon: "pet", rarity: "Legendary", price: 17.50, oldPrice: 25.00,
        desc: "Limited Edition Phoenix companion wreathed in rebirth flames." },
      { id: "pet-celestial-angel", category: "Pets", name: "Celestial Angel", icon: "pet", rarity: "Mythic", price: 21.00, oldPrice: 30.00,
        desc: "A celestial companion with radiant wings and a heavenly particle effect." },
      { id: "pet-void-dragon", category: "Pets", name: "Void Dragon", icon: "pet", rarity: "Mythic", price: 24.50, oldPrice: 35.00,
        desc: "A mysterious dragon companion featuring dark void particles." },
      { id: "pet-demon-lord", category: "Pets", name: "Demon Lord", icon: "pet", rarity: "Mythic", price: 24.50, oldPrice: 35.00,
        desc: "A dark mythical companion featuring crimson flames." },
      { id: "pet-ender-titan", category: "Pets", name: "Ender Titan", icon: "pet", rarity: "Mythic", price: 28.00, oldPrice: 40.00,
        desc: "A companion with dark dimensional effects and an End-themed appearance." },
      { id: "pet-cosmic-phoenix", category: "Pets", name: "Cosmic Phoenix", icon: "pet", rarity: "Mythic", price: 31.50, oldPrice: 45.00,
        desc: "A celestial bird with cosmic flames and colorful visual particles." },

      /* ---------------- RANKS (placeholder perks — edit freely) ---------------- */
      { id: "rank-vip", category: "Ranks", name: "VIP Rank", icon: "rank", price: 4.89, oldPrice: 6.99,
        desc: "Colored chat prefix, /kit vip and 2 extra homes.", contents: ["Colored chat prefix", "/kit vip", "2 extra homes"] },
      { id: "rank-mvp", category: "Ranks", name: "MVP Rank", icon: "rank", price: 6.99, oldPrice: 9.99, badge: "Best Seller",
        desc: "Everything in VIP plus a bigger kit and join priority.", contents: ["All VIP perks", "/kit mvp", "4 homes", "Join queue priority"] },
      { id: "rank-pegasus", category: "Ranks", name: "Pegasus Rank", icon: "rank", price: 13.99, oldPrice: 19.99, badge: "Best Value",
        desc: "The top rank: every perk plus exclusive cosmetics.", contents: ["All MVP perks", "Exclusive cosmetics", "/fly in hub", "6 homes", "Custom chat tag"] },

      /* ---------------- CRATES ---------------- */
      { id: "crate-seasonal", category: "Crates", name: "Seasonal Crate", icon: "crate", price: 2.79, oldPrice: 3.99,
        desc: "One spin of the winter crate with seasonal loot." },
      { id: "crate-legendary", category: "Crates", name: "Legendary Crate", icon: "crate", price: 5.59, oldPrice: 7.99,
        desc: "Higher-tier crate with a guaranteed Legendary drop." },
      { id: "crate-mythic", category: "Crates", name: "Mythic Crate", icon: "crate", price: 9.09, oldPrice: 12.99,
        desc: "A chance at Mythic pets and the rarest cosmetics." },

      /* ---------------- KEYS ---------------- */
      { id: "key-pet", category: "Keys", name: "Pet Key", icon: "key", price: 1.74, oldPrice: 2.49,
        desc: "Unlocks one Pet Crate roll." },
      { id: "key-seasonal", category: "Keys", name: "Seasonal Key", icon: "key", price: 2.44, oldPrice: 3.49,
        desc: "Opens one Seasonal Crate during the holiday event." },
      { id: "key-legendary", category: "Keys", name: "Legendary Key", icon: "key", price: 4.19, oldPrice: 5.99, badge: "Best Seller",
        desc: "Opens a Legendary Crate — guaranteed Legendary or better." },

      /* ---------------- COSMETICS ---------------- */
      { id: "cosmetic-santa-hat", category: "Cosmetics", name: "Santa Hat", icon: "hat", price: 2.79, oldPrice: 3.99,
        desc: "Seasonal hat cosmetic to get you in the holiday spirit." },
      { id: "cosmetic-winter-cape", category: "Cosmetics", name: "Winter Cape", icon: "cape", price: 3.49, oldPrice: 4.99,
        desc: "A festive snowflake cape cosmetic for your character." },
      { id: "cosmetic-frost-trail", category: "Cosmetics", name: "Frost Trail", icon: "trail", price: 3.49, oldPrice: 4.99,
        desc: "An icy particle trail that follows you in the arena." },
      { id: "cosmetic-custom-tag", category: "Cosmetics", name: "Custom Tag", icon: "tag", price: 3.50, oldPrice: 5.00,
        desc: "Create your own chat tag with custom text, a color you pick, and a live preview." },

      /* ---------------- BUNDLES ---------------- */
      { id: "bundle-starter", category: "Bundles", name: "Starter Pack", icon: "gift", price: 8.40, oldPrice: 12.00, maxQty: 1,
        desc: "A little of everything to get started.", contents: ["1,500 Gold", "1 Pet Key", "1 Custom Tag"] },
      { id: "bundle-adventurer", category: "Bundles", name: "Adventurer Pack", icon: "gift", price: 17.50, oldPrice: 25.00, maxQty: 1,
        desc: "More Gold, more keys, one seasonal spin.", contents: ["3,500 Gold", "3 Pet Keys", "1 Seasonal Key", "1 Custom Tag"] },
      { id: "bundle-champion", category: "Bundles", name: "Champion Pack", icon: "gift", price: 42.00, oldPrice: 60.00, maxQty: 1, badge: "Best Seller",
        desc: "A Legendary pet and a pile of keys.", contents: ["9,000 Gold", "6 Pet Keys", "3 Seasonal Keys", "1 Legendary Pet", "1 Custom Tag"] },
      { id: "bundle-overlord", category: "Bundles", name: "Overlord Pack", icon: "gift", price: 84.00, oldPrice: 120.00, maxQty: 1, badge: "Best Value",
        desc: "The ultimate bundle: a Mythic pet, keys, Gold and more.", contents: ["20,000 Gold", "12 Pet Keys", "6 Seasonal Keys", "1 Mythic Pet", "1 Custom Tag", "1 Exclusive Cosmetic"] }
    ]
  },

  /* ==========================================================================
     5. SHOP — PEGASUS GUARD SOFTWARE ONLY. No in-game items in here.
        - prices   = what the buyer pays today, per billing option
        - original = regular price shown struck through (same as prices = no sale)
        - highlight: true → gold "Best Value" glow
        - comparison rows use the plan ids as keys (basic / pro / premium)
     ========================================================================== */
  shop: {
    // Your software checkout URL. Example:
    // checkoutUrl: "https://pegasusnetwork.net/shop/checkout"
    // Buy buttons append ?plan=<id>&billing=<monthly|yearly|lifetime>&price=<amount>
    checkoutUrl: "",
    currency: "$",
    billingLabels: { monthly: "Monthly", yearly: "Yearly", lifetime: "Lifetime" },
    plans: [
      {
        id: "basic", name: "Basic", badge: null, highlight: false,
        tagline: "Free forever — see what real tuning feels like.",
        prices:   { monthly: 0, yearly: 0, lifetime: 0 },
        original: { monthly: 0, yearly: 0, lifetime: 0 },
        cta: "Download Free",
        features: [
          "Live Dashboard & hardware monitor",
          "Memory Control — real per-process view",
          "Clean Desk & Startup Manager",
          "System Diagnostics & Restore safety",
          "Activity log + redacted support bundle"
        ]
      },
      {
        id: "pro", name: "Pro", badge: "Best Value", highlight: true,
        tagline: "The full performance suite for serious gamers.",
        prices:   { monthly: 4.89, yearly: 34.99, lifetime: 83.99 },
        original: { monthly: 6.99, yearly: 49.99, lifetime: 119.99 },
        cta: "Buy Pro License",
        features: [
          "Everything in Basic",
          "Ultimate Performance Engine",
          "FPS Boost + PresentMon A/B measurement",
          "Pegasus Cleaner with protected paths",
          "Security Center + Network Guard",
          "Battery Center (laptops)",
          "2 device activations · e-mail + Discord support"
        ]
      },
      {
        id: "premium", name: "Premium", badge: null, highlight: false,
        tagline: "Maximum devices, priority support, early access.",
        prices:   { monthly: 9.09, yearly: 62.99, lifetime: 139.99 },
        original: { monthly: 12.99, yearly: 89.99, lifetime: 199.99 },
        cta: "Buy Premium License",
        features: [
          "Everything in Pro",
          "5 device activations",
          "Priority support — a human replies first",
          "Early access to new modules",
          "Pegasus Client beta access when it ships"
        ]
      }
    ],
    comparison: {
      rows: [
        { label: "Live Dashboard & Hardware Monitor",              basic: true,  pro: true,  premium: true },
        { label: "Memory Control, Clean Desk, Startup Manager",     basic: true,  pro: true,  premium: true },
        { label: "System Diagnostics & Restore safety",             basic: true,  pro: true,  premium: true },
        { label: "Ultimate Performance Engine",                     basic: false, pro: true,  premium: true },
        { label: "FPS Boost + PresentMon A/B measurement",          basic: false, pro: true,  premium: true },
        { label: "Pegasus Cleaner (protected paths)",               basic: false, pro: true,  premium: true },
        { label: "Security Center + Network Guard",                 basic: false, pro: true,  premium: true },
        { label: "Battery Center (laptops)",                        basic: false, pro: true,  premium: true },
        { label: "Device activations",                              basic: "—",   pro: "2",   premium: "5" },
        { label: "Offline grace period",                            basic: "—",   pro: "7 days", premium: "7 days" },
        { label: "Updates",                                         basic: "Free", pro: "Included", premium: "Priority + early access" },
        { label: "Support",                                         basic: "Community Discord", pro: "E-mail + Discord", premium: "Priority support" }
      ]
    },
    afterPurchase: [
      { icon: "key", title: "Licence key delivery",
        text: "After your payment is verified you receive your Order ID and activation code. Redeem them in the app under License & Account to bind the licence to your PC." },
      { icon: "refresh", title: "Updates included",
        text: "Every licence includes updates for its billing period — fixes and new modules arrive automatically with new releases." },
      { icon: "support", title: "Real support",
        text: "Stuck on activation or a setting? Reach us on Discord or by e-mail and a human replies — no bots pretending to help." }
    ],
    paymentMethods: ["GCash", "Maya", "PayPal", "Visa", "Mastercard", "Crypto"],
    paymentNote: "Payment icons shown are placeholders — edit CONFIG.shop.paymentMethods to match what you accept.",
    termsNote: "Digital licence: your key is delivered after payment verification and binds to the number of devices in your plan. Because a licence is delivered instantly, all sales are final except where required by law — if something is wrong with your order, contact support on Discord and we will make it right. Prices are in USD; the Christmas Sale is a limited-time promotion.",
    client: {
      name: "PEGASUS CLIENT",
      status: "COMING SOON",
      text: "The PegasusPvP companion client is not for sale yet — there is no purchase button here on purpose. Join the Discord to be notified when it launches.",
      linkText: "Notify me on Discord"
    }
  },

  /* ==========================================================================
     6. PEGASUS GUARD FEATURES  (icon: bolt | chart | broom | shield | eye |
        history | battery | monitor)
     ========================================================================== */
  guardFeatures: [
    { icon: "bolt", title: "Ultimate Performance Engine",
      text: "Real Windows power plans and powercfg settings — every change is previewed, risk-rated, snapshotted, verified and reversible." },
    { icon: "chart", title: "FPS Boost — honestly measured",
      text: "Raises your game's priority, applies Windows-side presets and measures real A/B frame times with Intel PresentMon: mean FPS, 1% lows and a confidence interval." },
    { icon: "broom", title: "Pegasus Cleaner",
      text: "Cleans only allow-listed temporary files. Personal folders sit on a fixed deny-list the cleaner can never override — and it tells you so." },
    { icon: "shield", title: "Security Center + Network Guard",
      text: "Read-only status of Microsoft Defender, Firewall, Update, SmartScreen and BitLocker, plus an observational network anomaly monitor. It never disables anything." },
    { icon: "eye", title: "No fake numbers. Ever.",
      text: "Every reading and benchmark is a real measurement with its source shown — or it says “Unavailable on this system” and explains why." },
    { icon: "history", title: "Restore & System Safety",
      text: "Every applied change keeps a snapshot of the original values for one-click rollback, with a hash-chained activity log." },
    { icon: "battery", title: "Battery Center",
      text: "Real charge, wear, charge rate and time remaining on laptops. Hidden automatically on desktops — never faked." },
    { icon: "monitor", title: "Built for Windows 10 & 11",
      text: "Native, fast and signed. Installs per-user without admin rights and keeps working offline with a 7-day licence grace." }
  ],

  /* ==========================================================================
     7. SERVER GAMEMODES / FEATURES  (status: "featured" | "planned")
     ========================================================================== */
  gamemodes: [
    { name: "KitPvP", status: "featured", tag: "Featured game mode",
      text: "Custom PegasusPvP KitPvP — pick your kit, fight in the arena, grind, improve your skills and dominate the battlefield." },
    { name: "Classic PvP", status: "planned", tag: "Planned",
      text: "A gameplay foundation inspired by the fast, skill-based feel of Minecraft 1.8.9 combat." },
    { name: "Quests & Progression", status: "planned", tag: "Planned",
      text: "Challenges and rewards designed to give every battle a purpose and every session a next goal." },
    { name: "Unique Armor Abilities", status: "planned", tag: "Planned",
      text: "Special set abilities planned as part of the progression experience — gear that changes how you fight." }
  ],
  comingSoon: ["New Adventures", "More Challenges", "More to Explore"],

  /* ==========================================================================
     8. RULES (accordion)
     ========================================================================== */
  rules: [
    { title: "Fair Play", tag: "Competitive integrity", items: [
      { title: "No cheating or unfair modifications", text: "Do not use software, exploits, scripts, or modifications that provide an unfair advantage or bypass intended gameplay restrictions." },
      { title: "Do not exploit bugs", text: "Report reproducible exploits to staff rather than using them to gain items, access, rank, or competitive advantage." },
      { title: "Respect competitive play", text: "Do not manipulate matches, abuse systems, or coordinate activity intended to undermine fair competition." }
    ]},
    { title: "Community", tag: "Respect and communication", items: [
      { title: "No harassment or threats", text: "Do not target, threaten, intimidate, or repeatedly harass other players." },
      { title: "No hate or discriminatory abuse", text: "Slurs, hateful conduct, and attacks on protected or personal characteristics are not acceptable." },
      { title: "Keep public spaces useful", text: "Avoid spam, impersonation, disruptive advertising, and content unrelated to the channel or discussion." }
    ]},
    { title: "Account Safety", tag: "Protect your account", items: [
      { title: "Never share passwords or verification codes", text: "Staff should not need your password. Keep credentials private and use only the official account flow." },
      { title: "No impersonation or scams", text: "Do not pose as staff, make deceptive offers, or attempt to steal another player's account or items." },
      { title: "Use the right channel for reports", text: "Keep sensitive evidence and private player information out of public discussions. Use the designated support process when available." }
    ]},
    { title: "Staff & Moderation", tag: "Follow legitimate staff directions", items: [
      { title: "Do not obstruct moderation", text: "Do not evade a moderation action, interfere with an investigation, or submit intentionally false reports." },
      { title: "Staff must act responsibly", text: "Staff roles are a position of trust. Do not misuse permissions, disclose private reports, or show favoritism." },
      { title: "Appeal respectfully", text: "Use the punishment lookup and appeal information when the service is connected. Include relevant context without publishing private information." }
    ]},
    { title: "Privacy & Preferences", tag: "Your data, your choice", items: [
      { title: "One choice, stored in your browser", text: "This site stores only what it needs to work: your cart, your Minecraft username and your snow toggle are kept in this browser's local storage. No analytics or advertising scripts are loaded." },
      { title: "Keep private things private", text: "Do not publish passwords, recovery codes, private evidence, or sensitive account details in public channels. Use private support routes for account or moderation matters." },
      { title: "Official punishment schedule", text: "Penalty lengths and escalation values are not invented or published on this page. Contact support on Discord if you have a question about a punishment." }
    ]}
  ],

  /* ==========================================================================
     9. STAFF TEAM  (skin = Minecraft username used for the head avatar)
     ========================================================================== */
  staff: [
    { name: "Makemenicer", role: "Owner", tag: "PegasusPvP Leadership", skin: "Makemenicer",
      desc: "Leads the network vision and oversees the future of PegasusPvP." },
    { name: "Raizukennn", role: "Developer", tag: "Network Developer", skin: "Raizukennn",
      desc: "Builds and maintains the systems powering the server and website." }
  ],
  recruitment: {
    open: true,
    title: "Recruitment open",
    roles: ["Helper", "Moderator", "Administrator", "Media"],
    text: "The Owner and Developer are the currently announced leadership. More team members will be announced as the network grows — apply on Discord to join as a Helper, Moderator, Administrator or Media."
  },

  /* ==========================================================================
     10. VOTE & COMMUNITY
         Replace each url with your server's real vote page when the server opens.
     ========================================================================== */
  voteSites: [
    { name: "Planet Minecraft", note: "Server listing & voting", url: "https://www.planetminecraft.com/servers/" },
    { name: "Minecraft-MP", note: "Vote for PegasusPvP", url: "https://minecraft-mp.com/" },
    { name: "TopG", note: "Daily vote rewards", url: "https://topg.org/minecraft-servers" }
  ],
  socials: [
    { name: "Discord", url: "https://discord.gg/eZhw6eMF7N" }
    // { name: "YouTube", url: "https://youtube.com/@yourchannel" },
    // { name: "TikTok",  url: "https://tiktok.com/@yourhandle" }
  ],

  /* ==========================================================================
     11. FAQ — split into "Server & Store" and "Pegasus Guard & License"
     ========================================================================== */
  faq: {
    server: [
      { q: "When does PegasusPvP open?",
        a: "The network is currently under development and no opening date has been announced yet. Follow the Discord for confirmed announcements — we will only post news when it is official." },
      { q: "What version and gamemode is the server?",
        a: "The featured game mode is a custom PegasusPvP KitPvP experience built on a classic PvP foundation inspired by Minecraft 1.8.9 combat. Quests, progression and unique armor abilities are planned." },
      { q: "How do I join the server?",
        a: "Copy the IP play.pegasuspvp.net, open Minecraft → Multiplayer → Add Server, paste it and connect. The server is not open yet, so keep an eye on Discord for the opening reveal." },
      { q: "What is Gold and what can I use it for?",
        a: "Pegasus Gold is the in-game currency you spend inside the server. Bigger Gold packs include bonus Gold (for example +15% on the 3,000 pack up to +71% on the 100,000 pack)." },
      { q: "How are Store purchases delivered?",
        a: "Everything in the Store is an in-game item for your Minecraft account — Gold, pets, ranks, crates, keys, cosmetics and bundles. Enter your Minecraft username before checkout and the item is delivered to that account." },
      { q: "What is the difference between the Store and the Shop?",
        a: "The Store sells in-game items for the Minecraft server (Gold, pets, ranks, crates, keys, cosmetics, bundles). The Shop sells Pegasus Guard software licences only — no in-game items are sold there, and no software is sold in the Store." },
      { q: "Are the sale prices real?",
        a: "Yes. Each sale price is shown next to the regular price with a strikethrough, so you can see exactly what the Christmas Sale saves you." }
    ],
    guard: [
      { q: "What is Pegasus Guard?",
        a: "A Windows 10/11 desktop app for real performance tuning, monitoring and maintenance: live hardware monitoring, the Ultimate Performance Engine, FPS Boost, Pegasus Cleaner, Security Center and more. If Windows or the hardware does not report something, it says “Unavailable on this system” instead of inventing a number." },
      { q: "How does licensing work?",
        a: "Premium features unlock when you activate a licence in the app (License & Account) using your Order ID and activation code. Licences are device-bound: Basic has no licence, Pro allows 2 devices and Premium allows 5. You can deactivate a device to move the licence to another PC." },
      { q: "Can I use Pegasus Guard offline?",
        a: "Yes. After activation the app re-verifies your licence online about once a day. If the licence server cannot be reached, the app keeps working for 7 days of offline grace. After 7 days offline, reconnect to refresh." },
      { q: "Does FPS Boost cheat, inject into games or touch anti-cheat?",
        a: "Never. Pegasus Guard never terminates, injects into, hooks, overlays or reads the memory of a game, and never touches anti-cheat software. It adjusts Windows-side settings and measures real frame times with Intel PresentMon so you can see an honest verdict." },
      { q: "Does it disable Windows Defender or any security feature?",
        a: "Never. Security Center is read-only status from Windows — real-time protection, firewall, updates, SmartScreen and BitLocker — and the only buttons start Microsoft Defender scans that you choose to run." },
      { q: "How do I receive my licence after buying?",
        a: "After your payment is verified you receive your Order ID and activation code. Enter them in the app under License & Account → Activate this device. The licence is verified and saved on your PC." },
      { q: "Where do I download Pegasus Guard?",
        a: "Use the DOWNLOAD button in the Downloads section above. The installer is a per-user install and needs no administrator rights. Pegasus Client is coming soon — join the Discord to be notified." }
    ]
  }
};

// Make the config reachable from main.js and the browser console
window.CONFIG = CONFIG;
