(() => {
  'use strict';

  const LOCAL_STORAGE_KEY = 'the_pull_list_local_library_v1';
  const GITHUB_SYNC_CONFIG_KEY = 'the_pull_list_github_sync_v1';
  const OFFLINE_CACHE_KEY = 'the_pull_list_offline_cache_v1';
  const PIN_CONFIG_KEY = 'the_pull_list_pin_v1';
  const PIN_SESSION_KEY = 'the_pull_list_unlocked_v1';

  let githubWriteQueue = Promise.resolve();

  const SHELF_LABELS = {
    'top-pick': 'Top Picks',
    'mood-match': 'Mood Match',
    'deep-cut': 'Deep Cuts',
    'wildcard': 'Wildcards',
  };

  const SHELF_BADGE_CLASSES = {
    'top-pick': 'sfx-crimson',
    'mood-match': 'sfx-cobalt',
    'deep-cut': 'sfx-cyan',
    'wildcard': 'sfx-yellow',
  };

  const STATUS_LABELS = {
    read: 'Read',
    reading: 'Reading',
    'want-to-read': 'Want to Read',
    dropped: 'Dropped',
  };

  const STATUS_STAMP_CLASSES = {
    read: 'stamp-read',
    reading: 'stamp-reading',
    'want-to-read': 'stamp-want',
    dropped: 'stamp-dropped',
  };

  const VALID_MOTIFS = new Set(['burst', 'stripes', 'halftone', 'noir', 'cosmic', 'grid']);

  const EMPTY_LIBRARY = () => ({
    _meta: {
      schemaVersion: 1,
      updatedAt: '',
      workflow:
        'Update comics.json via chat, then run `python3 sync.py` to refresh comics-data.js for file:// viewing.',
    },
    profile: {
      readerName: 'Reader',
      currentCraving: '',
      editorialNote: '',
      favoriteGenres: [],
      favoriteThemes: [],
      favoriteCreators: [],
      preferredFormats: [],
      avoid: [],
    },
    recommendations: [],
    history: [],
  });

  /**
   * In-memory showcase library — never persisted to comics.json or localStorage.
   */
  const DEMO_DATA = {
    _meta: {
      schemaVersion: 1,
      updatedAt: '2026-11-22T16:00:00+01:00',
      workflow: 'Preview sample comic rack (in-memory only).',
    },
    profile: {
      readerName: 'Reader',
      currentCraving:
        'Ambitious creator-owned sci-fi or moody noir with expressive ink work, tight character stakes, and finite run lengths (no endless event tie-ins).',
      editorialNote:
        'Strong bias toward worldbuilding that trusts the reader, moral gray zones, and distinctive line art over house-style superhero crossovers.',
      favoriteGenres: ['Sci-Fi', 'Noir', 'Mystery', 'Dark Fantasy', 'Psychological Thriller'],
      favoriteThemes: ['Found Family', 'Moral Ambiguity', 'Memory & Identity', 'Fading Empires'],
      favoriteCreators: ['Brian K. Vaughan', 'Naoki Urasawa', 'Jeff Lemire', 'Sean Phillips'],
      preferredFormats: ['Complete Series', 'Oversized Hardcover', 'European Albums'],
      avoid: ['Multi-book crossover events', 'Decompressed filler arcs'],
    },
    history: [
      {
        id: 'hist-saga',
        title: 'Saga',
        creators: { writer: 'Brian K. Vaughan', artist: 'Fiona Staples' },
        publisher: 'Image Comics',
        year: 2012,
        format: 'Ongoing Series (TPBs)',
        status: 'read',
        rating: 5,
        dateRead: '2026-09',
        genres: ['Sci-Fi', 'Space Opera', 'Drama'],
        vibes: ['Found Family', 'Inventive', 'Heartbreaking'],
        notes:
          'Balances wild cosmic surrealism with deeply human family stakes. Every side character feels lived-in and expendable in the best way.',
        favoriteElement: 'Fiona Staples expressive faces & relentless emotional punches',
        cover: {
          bg: '#7A1C33',
          accent: '#FFD60A',
          ink: '#FFFFFF',
          badge: '5★ FAV',
          motif: 'cosmic',
          imageUrl: null,
        },
      },
      {
        id: 'hist-watchmen',
        title: 'Watchmen',
        creators: { writer: 'Alan Moore', artist: 'Dave Gibbons' },
        publisher: 'DC Comics',
        year: 1986,
        format: '12-Issue Limited Series',
        status: 'read',
        rating: 5,
        dateRead: '2026-07',
        genres: ['Deconstruction', 'Mystery', 'Sci-Fi'],
        vibes: ['Clockwork Plot', 'Cynical', 'Dense'],
        notes:
          'Still unmatched for panel-to-panel symmetry and layered worldbuilding. That 9-panel grid rhythm makes every page tick like a bomb.',
        favoriteElement: 'Clockwork visual symmetry & cold-war paranoia',
        cover: {
          bg: '#FFD60A',
          accent: '#E63946',
          ink: '#141414',
          badge: 'CLASSIC',
          motif: 'grid',
          imageUrl: null,
        },
      },
      {
        id: 'hist-monster',
        title: 'Monster',
        creators: { writer: 'Naoki Urasawa', artist: 'Naoki Urasawa' },
        publisher: 'VIZ Media',
        year: 1994,
        format: '18-Volume Manga (9 Perfect Editions)',
        status: 'read',
        rating: 4.5,
        dateRead: '2026-10',
        genres: ['Psychological Thriller', 'Mystery', 'Crime'],
        vibes: ['Slow Burn', 'Moral Dread', 'Humanist'],
        notes:
          'Reads like a prestige thriller novel in comic form. Even minor townfolk get unforgettable three-chapter arcs.',
        favoriteElement: 'Quiet tension & deeply humane side characters',
        cover: {
          bg: '#232931',
          accent: '#E63946',
          ink: '#FFFFFF',
          badge: '4.5★',
          motif: 'noir',
          imageUrl: null,
        },
      },
      {
        id: 'hist-blacksad',
        title: 'Blacksad',
        creators: { writer: 'Juan Díaz Canales', artist: 'Juanjo Guarnido' },
        publisher: 'Dark Horse / Dargaud',
        year: 2000,
        format: 'European Hardcover Albums',
        status: 'read',
        rating: 4.5,
        dateRead: '2026-08',
        genres: ['Noir', 'Crime', 'Mystery'],
        vibes: ['Smoky', 'Painterly', '1950s Jazz'],
        notes:
          'Watercolor lighting that makes every alleyway look like a cinema still. Short, punchy detective cases with bite.',
        favoriteElement: 'Guarnido watercolor brushwork & noir atmosphere',
        cover: {
          bg: '#1E2A38',
          accent: '#F59E0B',
          ink: '#FFFFFF',
          badge: 'NOIR',
          motif: 'stripes',
          imageUrl: null,
        },
      },
      {
        id: 'hist-monstress',
        title: 'Monstress',
        creators: { writer: 'Marjorie Liu', artist: 'Sana Takeda' },
        publisher: 'Image Comics',
        year: 2015,
        format: 'Ongoing Series',
        status: 'reading',
        rating: 4,
        dateRead: '2026-11',
        genres: ['Dark Fantasy', 'Steampunk', 'War'],
        vibes: ['Lush Art Deco', 'Brutal', 'Mythic'],
        notes:
          'Halfway through Vol. 4 — gorgeous art-deco nightmare world, though the dense political lore takes focus to track.',
        favoriteElement: 'Sana Takeda ornate linework & monster design',
        cover: {
          bg: '#3B1D4A',
          accent: '#00B4D8',
          ink: '#FFFFFF',
          badge: 'VOL. 4',
          motif: 'halftone',
          imageUrl: null,
        },
      },
      {
        id: 'hist-gideon-falls',
        title: 'Gideon Falls',
        creators: { writer: 'Jeff Lemire', artist: 'Andrea Sorrentino' },
        publisher: 'Image Comics',
        year: 2018,
        format: 'Complete Series (27 issues)',
        status: 'read',
        rating: 4,
        dateRead: '2026-06',
        genres: ['Horror', 'Mystery', 'Sci-Fi'],
        vibes: ['Uncanny', 'Experimental Layouts', 'Small-Town Dread'],
        notes:
          'Loved the fractured panel layouts and rural mystery setup, even if the cosmic finale got a little tangled.',
        favoriteElement: 'Sorrentino mind-bending page architecture',
        cover: {
          bg: '#141414',
          accent: '#E63946',
          ink: '#FFFFFF',
          badge: 'COMPLETE',
          motif: 'burst',
          imageUrl: null,
        },
      },
    ],
    recommendations: [
      {
        id: 'rec-descender',
        title: 'Descender',
        subtitle: 'Tin Stars — Complete Sci-Fi Odyssey',
        creators: { writer: 'Jeff Lemire', artist: 'Dustin Nguyen' },
        publisher: 'Image Comics',
        year: 2015,
        format: 'Complete Series (32 issues)',
        length: '6 TPBs / 2 Deluxe HCs',
        genres: ['Sci-Fi', 'Space Opera', 'Drama'],
        vibes: ['Watercolor', 'Soulful', 'Found Family'],
        matchScore: 96,
        shelf: 'top-pick',
        pitch:
          'A decade after colossal planet-sized robots nearly wiped out civilization, a companion android named TIM-21 wakes up in an abandoned mine — and every faction in the galaxy wants him.',
        whyForYou:
          'Hits the exact overlap between Saga’s emotional found-family road trip and Blacksad’s hand-painted watercolor beauty, with a tight 32-issue finish from Jeff Lemire.',
        becauseYouRead: ['hist-saga', 'hist-blacksad', 'hist-gideon-falls'],
        status: 'suggested',
        addedAt: '2026-11-22',
        cover: {
          bg: '#1D4ED8',
          accent: '#FFD60A',
          ink: '#FFFFFF',
          badge: 'PICK #1',
          motif: 'cosmic',
          imageUrl: null,
        },
      },
      {
        id: 'rec-east-of-west',
        title: 'East of West',
        subtitle: 'The Four Horsemen in a Fractured Future America',
        creators: { writer: 'Jonathan Hickman', artist: 'Nick Dragotta' },
        publisher: 'Image Comics',
        year: 2013,
        format: 'Complete Series (45 issues)',
        length: '10 TPBs / 3 Compendium HCs',
        genres: ['Sci-Fi', 'Western', 'Apocalyptic'],
        vibes: ['Grand Mythos', 'Razor Sharp', 'Clockwork Plot'],
        matchScore: 93,
        shelf: 'top-pick',
        pitch:
          'In an alternate 2064 where America fractured into seven nations after a comet strike, Death rides across a futuristic wasteland looking for the son he was told didn’t exist.',
        whyForYou:
          'If you admired Watchmen’s intricate geopolitical puzzle and Monstress’s sprawling warring factions, Hickman & Dragotta stick the landing in 45 complete issues.',
        becauseYouRead: ['hist-watchmen', 'hist-monstress'],
        status: 'suggested',
        addedAt: '2026-11-22',
        cover: {
          bg: '#B91C1C',
          accent: '#FFFDF7',
          ink: '#FFFFFF',
          badge: 'COMPLETE',
          motif: 'burst',
          imageUrl: null,
        },
      },
      {
        id: 'rec-pluto',
        title: 'Pluto',
        subtitle: 'Urasawa × Tezuka — Sci-Fi Murder Mystery',
        creators: { writer: 'Naoki Urasawa', artist: 'Naoki Urasawa' },
        publisher: 'VIZ Media',
        year: 2003,
        format: 'Complete Manga (8 Volumes)',
        length: '8 Volumes',
        genres: ['Sci-Fi', 'Mystery', 'Psychological Thriller'],
        vibes: ['Melancholic', 'Noir Detective', 'Humane'],
        matchScore: 95,
        shelf: 'mood-match',
        pitch:
          'Europol robot detective Gesicht investigates a string of murders targeting the world’s seven most advanced robots and their human allies — and finds his own name on the list.',
        whyForYou:
          'Direct bullseye off your 4.5★ Monster rating: same master storyteller, but compressed into a laser-focused 8-volume sci-fi noir about grief, war guilt, and what makes an android human.',
        becauseYouRead: ['hist-monster', 'hist-blacksad'],
        status: 'watchlist',
        addedAt: '2026-11-22',
        cover: {
          bg: '#0F172A',
          accent: '#00B4D8',
          ink: '#FFFFFF',
          badge: '8 VOLS',
          motif: 'noir',
          imageUrl: null,
        },
      },
      {
        id: 'rec-fade-out',
        title: 'The Fade Out',
        subtitle: 'Old Hollywood Noir at Its Finest',
        creators: { writer: 'Ed Brubaker', artist: 'Sean Phillips' },
        publisher: 'Image Comics',
        year: 2014,
        format: 'Complete Series (12 issues)',
        length: '1 Oversized HC / 3 TPBs',
        genres: ['Noir', 'Crime', 'Mystery'],
        vibes: ['1940s Studio Backlot', 'Paranoid', 'Character Study'],
        matchScore: 90,
        shelf: 'mood-match',
        pitch:
          'A blacklisted screenwriter in 1948 Los Angeles wakes up in a blackout beside a murdered starlet — and learns how far the studio machine will go to keep its picture on schedule.',
        whyForYou:
          'Pairs directly with your love for Blacksad’s smoky 1950s detective mood, swapping anthropomorphic animals for razor-sharp Hollywood studio intrigue in 12 crisp issues.',
        becauseYouRead: ['hist-blacksad', 'hist-watchmen'],
        status: 'suggested',
        addedAt: '2026-11-22',
        cover: {
          bg: '#27272A',
          accent: '#FFD60A',
          ink: '#FFFFFF',
          badge: '12 ISSUES',
          motif: 'stripes',
          imageUrl: null,
        },
      },
      {
        id: 'rec-seven-to-eternity',
        title: 'Seven to Eternity',
        subtitle: 'Lush Dark Fantasy About Impossible Bargains',
        creators: { writer: 'Rick Remender', artist: 'Jerome Opeña' },
        publisher: 'Image Comics',
        year: 2016,
        format: 'Complete Series (17 issues)',
        length: '1 Deluxe HC / 4 TPBs',
        genres: ['Dark Fantasy', 'Adventure', 'Sci-Fi'],
        vibes: ['Painted Worlds', 'Moral Compromise', 'Tragic'],
        matchScore: 88,
        shelf: 'deep-cut',
        pitch:
          'In a realm ruled by the Mud King — a god who grants any secret wish in exchange for eternal obedience — one disgraced knight sets out to break the bargain.',
        whyForYou:
          'Built for fans of Monstress’s opulent fantasy design and Saga’s bittersweet moral compromises, wrapped cleanly in 17 jaw-dropping issues by Jerome Opeña.',
        becauseYouRead: ['hist-monstress', 'hist-saga'],
        status: 'suggested',
        addedAt: '2026-11-22',
        cover: {
          bg: '#065F46',
          accent: '#FFD60A',
          ink: '#FFFFFF',
          badge: '17 ISSUES',
          motif: 'halftone',
          imageUrl: null,
        },
      },
      {
        id: 'rec-incal',
        title: 'The Incal',
        subtitle: 'Classic French Psychedelic Space-Noir',
        creators: { writer: 'Alejandro Jodorowsky', artist: 'Mœbius' },
        publisher: 'Humanoids',
        year: 1981,
        format: 'Complete European Graphic Novel',
        length: '1 Omnibus (~300 pages)',
        genres: ['Sci-Fi', 'Noir', 'Surreal'],
        vibes: ['Visionary Art', 'Satirical', 'Mind-Expanding'],
        matchScore: 86,
        shelf: 'wildcard',
        pitch:
          'John Difool, a cowardly Class-R detective in a dystopian vertical megacity, stumbles onto an ancient luminous pyramid that plunges him into a cosmic battle for the universe.',
        whyForYou:
          'Your wildcard curveball: it fuses Blacksad’s gritty lowlife PI energy with pure Mœbius linework that directly inspired decades of sci-fi comics including Saga.',
        becauseYouRead: ['hist-saga', 'hist-blacksad'],
        status: 'suggested',
        addedAt: '2026-11-22',
        cover: {
          bg: '#4338CA',
          accent: '#FF2E88',
          ink: '#FFFFFF',
          badge: 'WILDCARD',
          motif: 'grid',
          imageUrl: null,
        },
      },
    ],
  };

  const state = {
    mode: 'file', // 'server' | 'github' | 'static' | 'file'
    demoMode: false,
    realLibrary: EMPTY_LIBRARY(),
    demoLibrary: null,
    hasLocalUnsyncedChanges: false,
    githubConfig: null,
    githubSha: null,
    githubSyncing: false,
    githubOffline: false,
    githubConflict: false,
    activeTab: 'for-you',
    filters: {
      forYouShelf: 'all',
      forYouGenre: 'all',
      forYouSearch: '',
      forYouShowDismissed: false,
      historyStatus: 'all',
      historyGenre: 'all',
      historySort: 'recent',
      historySearch: '',
      historyView: 'grid', // 'grid' | 'list'
    },
  };

  /* -------------------- Security & Formatting Helpers -------------------- */

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeImageUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('./')
    ) {
      return trimmed;
    }
    return '';
  }

  function sanitizeCssColor(value, fallback) {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
    if (/^[a-zA-Z]{3,20}$/.test(trimmed)) return trimmed;
    return fallback;
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeLibrary(raw) {
    const base = EMPTY_LIBRARY();
    if (!raw || typeof raw !== 'object') return base;

    const meta = raw._meta && typeof raw._meta === 'object' ? raw._meta : {};
    const profile = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};

    return {
      _meta: {
        schemaVersion: Number(meta.schemaVersion) || 1,
        updatedAt: typeof meta.updatedAt === 'string' ? meta.updatedAt : '',
        workflow: typeof meta.workflow === 'string' ? meta.workflow : base._meta.workflow,
      },
      profile: {
        readerName: typeof profile.readerName === 'string' ? profile.readerName : 'Reader',
        currentCraving: typeof profile.currentCraving === 'string' ? profile.currentCraving : '',
        editorialNote: typeof profile.editorialNote === 'string' ? profile.editorialNote : '',
        favoriteGenres: Array.isArray(profile.favoriteGenres) ? profile.favoriteGenres : [],
        favoriteThemes: Array.isArray(profile.favoriteThemes) ? profile.favoriteThemes : [],
        favoriteCreators: Array.isArray(profile.favoriteCreators) ? profile.favoriteCreators : [],
        preferredFormats: Array.isArray(profile.preferredFormats) ? profile.preferredFormats : [],
        avoid: Array.isArray(profile.avoid) ? profile.avoid : [],
      },
      recommendations: Array.isArray(raw.recommendations) ? raw.recommendations : [],
      history: Array.isArray(raw.history) ? raw.history : [],
    };
  }

  function isValidLibraryShape(raw) {
    return (
      raw &&
      typeof raw === 'object' &&
      !Array.isArray(raw) &&
      raw.profile &&
      typeof raw.profile === 'object' &&
      !Array.isArray(raw.profile) &&
      Array.isArray(raw.recommendations) &&
      Array.isArray(raw.history)
    );
  }

  function getActiveLibrary() {
    if (state.demoMode) {
      if (!state.demoLibrary) state.demoLibrary = cloneData(DEMO_DATA);
      return state.demoLibrary;
    }
    return state.realLibrary;
  }

  function formatCreators(creators) {
    if (!creators || typeof creators !== 'object') return 'Unknown Creators';
    const w = (creators.writer || '').trim();
    const a = (creators.artist || '').trim();
    if (w && a && w === a) return w;
    if (w && a) return `${w} / ${a}`;
    return w || a || 'Unknown Creators';
  }

  function formatRatingStars(rating) {
    if (rating === null || rating === undefined || rating === '') return '';
    const num = Number(rating);
    if (Number.isNaN(num)) return '';
    const formatted = Number.isInteger(num) ? `${num}` : num.toFixed(1);
    return `${formatted}/5 ★`;
  }

  function formatTimestampShort(iso) {
    if (!iso) return '—';
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function showToast(sfx, message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'comic-toast';
    toast.innerHTML = `<span class="sfx-tag sfx-crimson">${escapeHtml(sfx)}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast('ZAP!', successMsg))
        .catch(() => fallbackCopyText(text, successMsg));
    } else {
      fallbackCopyText(text, successMsg);
    }
  }

  function fallbackCopyText(text, successMsg) {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      showToast('ZAP!', successMsg);
    } catch {
      showToast('OOF!', 'Could not copy automatically — please copy manually.');
    }
    area.remove();
  }

  /* -------------------- Storage & Persistence -------------------- */

  function encodeUtf8Base64(text) {
    const bytes = new TextEncoder().encode(text);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function decodeUtf8Base64(base64) {
    const cleaned = String(base64 || '').replace(/\s+/g, '');
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  function getDefaultGithubConfig() {
    let owner = 'MatteoFuscaldo';
    try {
      const host = window.location.hostname || '';
      if (host.endsWith('.github.io')) {
        owner = host.replace(/\.github\.io$/, '') || owner;
      }
    } catch {
      // use default
    }
    return {
      owner,
      repo: 'comics-private',
      branch: 'main',
      path: 'comics.json',
      token: '',
    };
  }

  function normalizeGithubConfig(raw) {
    const defaults = getDefaultGithubConfig();
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      owner: String(raw.owner || defaults.owner).trim(),
      repo: String(raw.repo || defaults.repo).trim(),
      branch: String(raw.branch || defaults.branch).trim(),
      path: String(raw.path || defaults.path).trim().replace(/^\/+/, ''),
      token: String(raw.token || '').trim(),
    };
  }

  function readGithubConfig() {
    try {
      const raw = localStorage.getItem(GITHUB_SYNC_CONFIG_KEY);
      if (!raw) return null;
      const cfg = normalizeGithubConfig(JSON.parse(raw));
      if (!cfg.owner || !cfg.repo || !cfg.branch || !cfg.path || !cfg.token) {
        return null;
      }
      return cfg;
    } catch {
      return null;
    }
  }

  function saveGithubConfig(cfg) {
    const normalized = normalizeGithubConfig(cfg);
    localStorage.setItem(GITHUB_SYNC_CONFIG_KEY, JSON.stringify(normalized));
    state.githubConfig = normalized;
    return normalized;
  }

  function clearGithubConfig() {
    try {
      localStorage.removeItem(GITHUB_SYNC_CONFIG_KEY);
    } catch {
      // ignore
    }
    state.githubConfig = null;
    state.githubSha = null;
    state.githubSyncing = false;
    state.githubOffline = false;
    state.githubConflict = false;
  }

  function clearOfflineCache() {
    try {
      localStorage.removeItem(OFFLINE_CACHE_KEY);
    } catch {
      // ignore
    }
  }

  function bytesToHex(bytes) {
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function generateSaltHex() {
    const buf = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(buf);
    } else {
      for (let i = 0; i < buf.length; i += 1) {
        buf[i] = Math.floor(Math.random() * 256);
      }
    }
    return bytesToHex(buf);
  }

  async function hashPinWithSalt(pin, saltHex) {
    const input = `${saltHex}:${String(pin)}`;
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function') {
      const data = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return bytesToHex(new Uint8Array(digest));
    }
    // Deterministic fallback only for non-secure contexts without crypto.subtle.
    let h1 = 0xdeadbeef ^ input.length;
    let h2 = 0x41c6ce57 ^ input.length;
    for (let i = 0; i < input.length; i += 1) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  function readPinConfig() {
    try {
      const raw = localStorage.getItem(PIN_CONFIG_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.salt || !parsed.hash) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async function savePinCode(pin) {
    const clean = String(pin || '').trim();
    if (!clean) return false;
    const salt = generateSaltHex();
    const hash = await hashPinWithSalt(clean, salt);
    localStorage.setItem(PIN_CONFIG_KEY, JSON.stringify({ salt, hash, updatedAt: new Date().toISOString() }));
    return true;
  }

  function clearPinConfig() {
    try {
      localStorage.removeItem(PIN_CONFIG_KEY);
    } catch {
      // ignore
    }
  }

  async function verifyPinCode(pin) {
    const cfg = readPinConfig();
    if (!cfg) return false;
    const candidate = await hashPinWithSalt(String(pin || '').trim(), cfg.salt);
    return candidate === cfg.hash;
  }

  function isSessionUnlocked() {
    try {
      return sessionStorage.getItem(PIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  }

  function markSessionUnlocked() {
    try {
      sessionStorage.setItem(PIN_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  }

  function lockSession() {
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {
      // ignore
    }
  }

  function showAccessGate(mode) {
    const gate = document.getElementById('access-gate');
    const connectView = document.getElementById('gate-connect-view');
    const pinView = document.getElementById('gate-pin-view');
    const connectErr = document.getElementById('gate-connect-error');
    const pinErr = document.getElementById('gate-pin-error');
    if (connectErr) connectErr.classList.add('hidden');
    if (pinErr) pinErr.classList.add('hidden');

    if (mode === 'pin') {
      if (connectView) connectView.classList.add('hidden');
      if (pinView) pinView.classList.remove('hidden');
      const pinInput = document.getElementById('gate-pin-input');
      if (pinInput) {
        pinInput.value = '';
        setTimeout(() => pinInput.focus(), 50);
      }
    } else {
      const defaults = state.githubConfig || getDefaultGithubConfig();
      const ownerEl = document.getElementById('gate-owner');
      const repoEl = document.getElementById('gate-repo');
      const branchEl = document.getElementById('gate-branch');
      const pathEl = document.getElementById('gate-path');
      if (ownerEl) ownerEl.value = defaults.owner;
      if (repoEl) repoEl.value = defaults.repo;
      if (branchEl) branchEl.value = defaults.branch;
      if (pathEl) pathEl.value = defaults.path;

      if (pinView) pinView.classList.add('hidden');
      if (connectView) connectView.classList.remove('hidden');
      const tokenInput = document.getElementById('gate-token');
      if (tokenInput) {
        setTimeout(() => tokenInput.focus(), 50);
      }
    }

    document.body.classList.add('is-gated');
    if (gate) gate.classList.remove('hidden');
  }

  function hideAccessGate() {
    const gate = document.getElementById('access-gate');
    document.body.classList.remove('is-gated');
    if (gate) gate.classList.add('hidden');
  }

  function loadFileModeScript() {
    if (isValidLibraryShape(window.COMICS_LIBRARY_DATA)) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = './comics-data.js';
      script.async = true;
      script.onload = () => resolve(isValidLibraryShape(window.COMICS_LIBRARY_DATA));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }

  function wipeVaultAndSession() {
    clearGithubConfig();
    clearOfflineCache();
    clearLocalOverride();
    clearPinConfig();
    lockSession();
    state.realLibrary = EMPTY_LIBRARY();
    state.mode = 'static';
  }

  function readOfflineCache() {
    try {
      const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !isValidLibraryShape(parsed.library)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function saveOfflineCache(library, sha = state.githubSha) {
    try {
      localStorage.setItem(
        OFFLINE_CACHE_KEY,
        JSON.stringify({
          library,
          sha: sha || null,
          cachedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore quota errors
    }
  }

  function buildGithubContentsUrl(config, withRef = false) {
    const encodedPath = config.path
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const base = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`;
    return withRef ? `${base}?ref=${encodeURIComponent(config.branch)}` : base;
  }

  function buildGithubHeaders(token, includeJsonContentType = false) {
    // Do NOT include Cache-Control here — GitHub API CORS preflight rejects it.
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (includeJsonContentType) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  async function fetchGithubLibrary(config) {
    const url = buildGithubContentsUrl(config, true);
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: buildGithubHeaders(config.token, false),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const msg = errBody.message || `GitHub HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }

    const json = await res.json();
    if (!json || typeof json.content !== 'string' || !json.sha) {
      throw new Error('Unexpected response from GitHub Contents API.');
    }

    const decoded = decodeUtf8Base64(json.content);
    const parsed = JSON.parse(decoded);
    if (!isValidLibraryShape(parsed)) {
      throw new Error('Remote comics.json is missing profile, recommendations, or history.');
    }

    return {
      data: parsed,
      sha: json.sha,
    };
  }

  function pushGithubLibrary(config, library, sha, commitMessage = 'Update comics.json from The Pull List') {
    const run = async () => {
      const payloadLib = cloneData(library);
      if (!payloadLib._meta || typeof payloadLib._meta !== 'object') {
        payloadLib._meta = { schemaVersion: 1 };
      }
      payloadLib._meta.updatedAt = new Date().toISOString();

      const contentStr = JSON.stringify(payloadLib, null, 2) + '\n';
      const body = {
        message: commitMessage,
        content: encodeUtf8Base64(contentStr),
        branch: config.branch,
      };
      if (sha) {
        body.sha = sha;
      }

      const url = buildGithubContentsUrl(config, false);
      const res = await fetch(url, {
        method: 'PUT',
        headers: buildGithubHeaders(config.token, true),
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody.message || `GitHub HTTP ${res.status}`;
        const err = new Error(msg);
        err.status = res.status;
        if (
          res.status === 409 ||
          (res.status === 422 && /sha|does not match|wasn't supplied/i.test(msg))
        ) {
          err.isConflict = true;
        }
        throw err;
      }

      const result = await res.json();
      const newSha = result?.content?.sha || sha || null;
      return {
        updatedLibrary: payloadLib,
        sha: newSha,
      };
    };

    const next = githubWriteQueue.then(run, run);
    githubWriteQueue = next.catch(() => {});
    return next;
  }

  function readLocalOverride(baseUpdatedAt) {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !isValidLibraryShape(parsed.library)) {
        return null;
      }
      // Automatically discard stale localStorage overrides whenever comics.json has a newer updatedAt.
      if (baseUpdatedAt !== null && (parsed.baseUpdatedAt || '') !== (baseUpdatedAt || '')) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        return null;
      }
      return parsed.library;
    } catch {
      return null;
    }
  }

  function readRawLocalOverride() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !isValidLibraryShape(parsed.library)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function saveLocalOverride(library, baseUpdatedAtOverride = null) {
    try {
      const payload = {
        baseUpdatedAt:
          baseUpdatedAtOverride !== null
            ? baseUpdatedAtOverride
            : state.realLibrary._meta.updatedAt || '',
        savedAt: new Date().toISOString(),
        library,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
      state.hasLocalUnsyncedChanges = true;
    } catch {
      showToast('WHOA!', 'Browser localStorage unavailable.');
    }
  }

  function clearLocalOverride() {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    state.hasLocalUnsyncedChanges = false;
  }

  function updateGithubModalStatus() {
    const box = document.getElementById('github-sync-status-box');
    if (!box) return;
    box.className = 'sync-status-box';

    if (state.githubConflict) {
      box.classList.add('is-conflict');
      box.innerHTML =
        '<strong>Sync conflict detected.</strong> Remote <code>comics.json</code> changed on GitHub since your last load. Tap <strong>Pull Latest</strong> to keep the remote copy, or <strong>Push Local to GitHub</strong> to overwrite it with your edits.';
    } else if (state.githubConfig && state.githubOffline) {
      box.classList.add('is-offline');
      box.innerHTML = `<strong>Offline / unreachable.</strong> Configured for <code>${escapeHtml(state.githubConfig.owner)}/${escapeHtml(state.githubConfig.repo)}</code>. Edits are saved locally and can be pushed when back online.`;
    } else if (state.githubConfig && state.mode === 'github') {
      box.classList.add('is-connected');
      const shortSha = state.githubSha ? ` (sha <code>${escapeHtml(state.githubSha.slice(0, 7))}</code>)` : '';
      box.innerHTML = `<strong>Connected!</strong> Two-way sync active with <code>${escapeHtml(state.githubConfig.owner)}/${escapeHtml(state.githubConfig.repo)}:${escapeHtml(state.githubConfig.path)}</code> on <code>${escapeHtml(state.githubConfig.branch)}</code>${shortSha}.`;
    } else {
      box.innerHTML =
        'Not connected. Reads work anywhere; paste a fine-grained token to save edits directly back to <code>comics.json</code>.';
    }

    const pullBtn = document.getElementById('btn-gh-pull');
    const pushBtn = document.getElementById('btn-gh-force-push');
    const discBtn = document.getElementById('btn-gh-disconnect');
    const removePinBtn = document.getElementById('btn-remove-pin');
    const hasCfg = Boolean(state.githubConfig?.token);
    if (pullBtn) pullBtn.classList.toggle('hidden', !hasCfg);
    if (pushBtn) pushBtn.classList.toggle('hidden', !hasCfg);
    if (discBtn) discBtn.classList.toggle('hidden', !hasCfg);
    if (removePinBtn) removePinBtn.classList.toggle('hidden', !readPinConfig());
  }

  function openGithubSyncModal() {
    const cfg = state.githubConfig || getDefaultGithubConfig();
    const ownerEl = document.getElementById('gh-owner');
    const repoEl = document.getElementById('gh-repo');
    const branchEl = document.getElementById('gh-branch');
    const pathEl = document.getElementById('gh-path');
    const tokenEl = document.getElementById('gh-token');
    if (ownerEl) ownerEl.value = cfg.owner || '';
    if (repoEl) repoEl.value = cfg.repo || '';
    if (branchEl) branchEl.value = cfg.branch || 'main';
    if (pathEl) pathEl.value = cfg.path || 'comics.json';
    if (tokenEl) tokenEl.value = cfg.token || '';
    updateGithubModalStatus();
    openModal('modal-github-sync');
  }

  async function syncPushLocalToGithub(toastPrefix = 'Synced!') {
    if (!state.githubConfig?.token) {
      openGithubSyncModal();
      return;
    }

    state.githubSyncing = true;
    updateChrome();
    try {
      const remote = await fetchGithubLibrary(state.githubConfig);
      const { updatedLibrary, sha } = await pushGithubLibrary(
        state.githubConfig,
        state.realLibrary,
        remote.sha,
        'Sync local edits from The Pull List'
      );
      state.mode = 'github';
      state.githubSha = sha;
      state.githubOffline = false;
      state.githubConflict = false;
      state.realLibrary = normalizeLibrary(updatedLibrary);
      saveOfflineCache(state.realLibrary, sha);
      clearLocalOverride();
      renderAll();
      showToast('POW!', `${toastPrefix} Pushed to GitHub.`);
    } catch (err) {
      if (err.isConflict) {
        state.githubConflict = true;
        showToast('CLASH!', 'GitHub conflict while pushing — try again.');
      } else {
        state.githubOffline = true;
        showToast('CRACK!', `GitHub push failed: ${err.message}`);
      }
      updateChrome();
    } finally {
      state.githubSyncing = false;
      updateChrome();
      updateGithubModalStatus();
    }
  }

  async function persistLibraryChange(mutatorFn, successToast) {
    if (state.demoMode) {
      const demo = getActiveLibrary();
      mutatorFn(demo);
      renderAll();
      if (successToast) showToast('BAM!', `${successToast} (Preview Mode only)`);
      return;
    }

    const prevBaseUpdatedAt = state.realLibrary._meta.updatedAt || '';
    const updated = cloneData(state.realLibrary);
    mutatorFn(updated);

    if (state.mode === 'server') {
      try {
        const res = await fetch('/api/library', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        });
        if (!res.ok) {
          const errPayload = await res.json().catch(() => ({}));
          throw new Error(errPayload.error || `HTTP ${res.status}`);
        }
        const result = await res.json();
        updated._meta.updatedAt = result.updatedAt || updated._meta.updatedAt;
        state.realLibrary = normalizeLibrary(updated);
        clearLocalOverride();
        renderAll();
        if (successToast) showToast('POW!', `${successToast} Saved to comics.json.`);
      } catch (err) {
        showToast('CRACK!', `Live sync failed: ${err.message}`);
      }
    } else if (state.mode === 'github' || state.githubConfig?.token) {
      const normalizedUpdated = normalizeLibrary(updated);
      state.realLibrary = normalizedUpdated;
      state.githubSyncing = true;
      renderAll();

      try {
        const { updatedLibrary, sha } = await pushGithubLibrary(
          state.githubConfig,
          normalizedUpdated,
          state.githubSha
        );
        state.mode = 'github';
        state.githubSha = sha;
        state.githubOffline = false;
        state.githubConflict = false;
        state.realLibrary = normalizeLibrary(updatedLibrary);
        saveOfflineCache(state.realLibrary, sha);
        clearLocalOverride();
        if (successToast) showToast('POW!', `${successToast} Synced to GitHub.`);
      } catch (err) {
        saveLocalOverride(state.realLibrary, prevBaseUpdatedAt);
        if (err.isConflict) {
          state.githubConflict = true;
          showToast('CLASH!', 'Remote comics.json changed! Saved locally — open GitHub Sync to resolve.');
        } else {
          state.githubOffline = true;
          showToast('KAPOW!', `${successToast || 'Saved'} Saved locally (offline — push when online).`);
        }
      } finally {
        state.githubSyncing = false;
        renderAll();
        updateGithubModalStatus();
      }
    } else {
      state.realLibrary = normalizeLibrary(updated);
      saveLocalOverride(state.realLibrary, prevBaseUpdatedAt);
      renderAll();
      if (successToast) showToast('KAPOW!', `${successToast} Saved locally in browser.`);
    }
  }

  async function loadInitialLibrary() {
    let loadedRaw = null;
    let detectedMode = 'file';
    state.githubConfig = readGithubConfig();

    // If a device access code is set and this tab/session is locked, gate immediately
    // before fetching or rendering any private data.
    if (readPinConfig() && !isSessionUnlocked()) {
      showAccessGate('pin');
      return;
    }

    const isFileProtocol = window.location.protocol === 'file:';
    const shouldProbeServer =
      !isFileProtocol && !window.location.hostname.endsWith('.github.io');

    if (shouldProbeServer) {
      try {
        const apiRes = await fetch('/api/library', { cache: 'no-store' });
        if (apiRes.ok) {
          const json = await apiRes.json();
          if (isValidLibraryShape(json)) {
            loadedRaw = json;
            detectedMode = 'server';
          }
        }
      } catch {
        // Not running behind server.py
      }
    }

    if (!loadedRaw && state.githubConfig?.token) {
      try {
        const remote = await fetchGithubLibrary(state.githubConfig);
        loadedRaw = remote.data;
        state.githubSha = remote.sha;
        state.githubOffline = false;
        state.githubConflict = false;
        detectedMode = 'github';
        saveOfflineCache(normalizeLibrary(remote.data), remote.sha);
      } catch (err) {
        state.githubOffline = true;
        const cached = readOfflineCache();
        if (cached) {
          loadedRaw = cached.library;
          state.githubSha = cached.sha || null;
          detectedMode = 'github';
        }
        if (err && err.status === 401) {
          showToast('OOF!', 'GitHub token rejected (401). Update it in GitHub Sync.');
        }
      }
    }

    if (!loadedRaw && isFileProtocol) {
      await loadFileModeScript();
      if (isValidLibraryShape(window.COMICS_LIBRARY_DATA)) {
        loadedRaw = window.COMICS_LIBRARY_DATA;
        detectedMode = state.githubConfig?.token ? 'github' : 'file';
      }
    }

    // On hosted web (e.g. GitHub Pages) with no local server and no GitHub token,
    // show the Private Vault unlock screen instead of fetching a non-existent public file.
    if (!loadedRaw && !isFileProtocol && !state.githubConfig?.token) {
      showAccessGate('connect');
      return;
    }

    if (!loadedRaw) {
      const cached = readOfflineCache();
      if (cached) {
        loadedRaw = cached.library;
        detectedMode = state.githubConfig?.token ? 'github' : 'static';
      }
    }

    if (!loadedRaw && state.githubConfig?.token) {
      // Token is saved but offline with no cache yet — keep user on connect screen with note.
      showAccessGate('connect');
      const errBox = document.getElementById('gate-connect-error');
      if (errBox) {
        errBox.textContent =
          'Could not reach your private GitHub repository and no offline copy is cached yet. Check your connection or token.';
        errBox.classList.remove('hidden');
      }
      return;
    }

    state.mode = detectedMode;
    const normalizedBase = normalizeLibrary(loadedRaw);
    state.realLibrary = normalizedBase;

    if (detectedMode === 'server') {
      clearLocalOverride();
    } else if (detectedMode === 'github') {
      const rawOverride = readRawLocalOverride();
      if (rawOverride) {
        if (
          state.githubOffline ||
          (rawOverride.baseUpdatedAt || '') === (normalizedBase._meta.updatedAt || '')
        ) {
          state.realLibrary = normalizeLibrary(rawOverride.library);
          state.hasLocalUnsyncedChanges = true;
        } else {
          // Remote changed while we had local edits; keep local edits visible and flag conflict.
          state.realLibrary = normalizeLibrary(rawOverride.library);
          state.hasLocalUnsyncedChanges = true;
          state.githubConflict = true;
        }
      } else {
        state.hasLocalUnsyncedChanges = false;
      }
    } else {
      const override = readLocalOverride(normalizedBase._meta.updatedAt);
      if (override) {
        state.realLibrary = normalizeLibrary(override);
        state.hasLocalUnsyncedChanges = true;
      } else {
        state.hasLocalUnsyncedChanges = false;
      }
    }

    hideAccessGate();
    renderAll();
  }

  function exportComicsJson() {
    const lib = cloneData(state.realLibrary);
    lib._meta.updatedAt = new Date().toISOString();
    const blob = new Blob([JSON.stringify(lib, null, 2) + '\n'], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'comics.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('SNAP!', 'Downloaded comics.json — replace your workspace file and run sync.py.');
  }

  /* -------------------- Bespoke Comic Cover Renderer -------------------- */

  function renderComicCover(item, options = {}) {
    const cover = item.cover && typeof item.cover === 'object' ? item.cover : {};
    const bg = sanitizeCssColor(cover.bg, '#1D4ED8');
    const accent = sanitizeCssColor(cover.accent, '#FFD60A');
    const ink = sanitizeCssColor(cover.ink, '#FFFFFF');
    const motif = VALID_MOTIFS.has(cover.motif) ? cover.motif : 'burst';
    const badge = cover.badge || (item.year ? `#${item.year}` : 'ISSUE');
    const safeUrl = sanitizeImageUrl(cover.imageUrl);
    const extraClass = options.extraClass ? ` ${options.extraClass}` : '';
    const hasImgClass = safeUrl ? ' cover-has-image' : '';

    return `
      <div class="comic-cover motif-${escapeHtml(motif)}${hasImgClass}${extraClass}"
           style="--cover-bg: ${escapeHtml(bg)}; --cover-accent: ${escapeHtml(accent)}; --cover-ink: ${escapeHtml(ink)};">
        <div class="comic-cover-art"></div>
        ${
          safeUrl
            ? `<img class="comic-cover-img" src="${escapeHtml(safeUrl)}" alt="${escapeHtml(item.title)} cover" loading="lazy" onerror="this.parentElement.classList.remove('cover-has-image'); this.remove();">`
            : ''
        }
        <div class="comic-cover-top">
          <span class="cover-publisher">${escapeHtml(item.publisher || 'Indie Press')}</span>
          <span class="cover-badge">${escapeHtml(badge)}</span>
        </div>
        <div class="comic-cover-center">
          <div class="cover-title-plate">
            <div class="cover-title">${escapeHtml(item.title || 'Untitled')}</div>
            ${item.year ? `<span class="cover-year-tag">${escapeHtml(item.year)}</span>` : ''}
          </div>
        </div>
        <div class="comic-cover-bottom">${escapeHtml(formatCreators(item.creators))}</div>
      </div>
    `;
  }

  /* -------------------- Reference & Lookup Helpers -------------------- */

  function findHistoryMatch(lib, ref) {
    if (!ref) return null;
    const needle = String(ref).trim().toLowerCase();
    return (
      lib.history.find((h) => String(h.id || '').toLowerCase() === needle) ||
      lib.history.find((h) => String(h.title || '').toLowerCase() === needle) ||
      null
    );
  }

  function renderBecauseYouReadPills(lib, refs) {
    if (!Array.isArray(refs) || refs.length === 0) return '';
    const pills = refs
      .map((ref) => {
        const match = findHistoryMatch(lib, ref);
        if (match) {
          return `<button type="button" class="comic-tag comic-tag-ref" data-open-detail="history:${escapeHtml(match.id)}">${escapeHtml(match.title)}</button>`;
        }
        return `<span class="comic-tag">${escapeHtml(ref)}</span>`;
      })
      .join('');
    return `
      <div class="because-row">
        <span class="because-label">Because You Read:</span>
        ${pills}
      </div>
    `;
  }

  function collectGenres(items) {
    const set = new Set();
    items.forEach((item) => {
      if (Array.isArray(item.genres)) {
        item.genres.forEach((g) => {
          if (g && String(g).trim()) set.add(String(g).trim());
        });
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  /* -------------------- Masthead & Banner Updates -------------------- */

  function updateChrome() {
    const lib = getActiveLibrary();
    const totalItems = lib.history.length + lib.recommendations.length;

    const issueEl = document.getElementById('masthead-issue');
    if (issueEl) {
      issueEl.textContent = `ISSUE #${String(totalItems).padStart(2, '0')}`;
    }

    const yearEl = document.getElementById('masthead-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    const pillEl = document.getElementById('sync-status-pill');
    if (pillEl) {
      pillEl.className = 'status-pill';
      if (state.demoMode) {
        pillEl.classList.add('status-demo');
        pillEl.textContent = 'Demo Mode';
        pillEl.title = 'Preview Mode — changes are not saved';
      } else if (state.mode === 'server') {
        pillEl.classList.add('status-server');
        pillEl.textContent = 'Live Sync';
        pillEl.title = 'Connected to local server.py';
      } else if (state.githubSyncing) {
        pillEl.classList.add('status-syncing', 'is-clickable');
        pillEl.textContent = 'Syncing…';
        pillEl.title = 'Saving to GitHub…';
      } else if (state.githubConflict) {
        pillEl.classList.add('status-offline', 'is-clickable');
        pillEl.textContent = 'Sync Conflict';
        pillEl.title = 'Tap to resolve GitHub sync conflict';
      } else if (state.githubConfig?.token && state.githubOffline) {
        pillEl.classList.add('status-offline', 'is-clickable');
        pillEl.textContent = 'Offline';
        pillEl.title = 'Offline — tap to open GitHub Sync';
      } else if (state.mode === 'github') {
        pillEl.classList.add('status-github', 'is-clickable');
        pillEl.textContent = 'GitHub Sync';
        pillEl.title = 'Two-way sync active via GitHub API — tap to manage';
      } else {
        pillEl.classList.add('status-static', 'is-clickable');
        pillEl.textContent = 'Static File';
        pillEl.title = 'Tap to connect GitHub Sync';
      }
    }

    const ghBtn = document.getElementById('btn-github-sync');
    if (ghBtn) {
      ghBtn.classList.toggle('hidden', state.mode === 'server');
      ghBtn.textContent = state.githubConfig?.token ? 'GitHub Sync ✓' : 'GitHub Sync';
    }

    const lockBtn = document.getElementById('btn-lock-app');
    if (lockBtn) {
      lockBtn.classList.toggle('hidden', state.demoMode || !readPinConfig());
    }

    const updatedEl = document.getElementById('updated-at-label');
    if (updatedEl) {
      updatedEl.textContent = `Updated: ${formatTimestampShort(lib._meta.updatedAt)}`;
    }

    const demoBtn = document.getElementById('btn-toggle-demo');
    if (demoBtn) {
      demoBtn.textContent = state.demoMode ? 'Exit Demo' : 'Preview Demo';
      demoBtn.classList.toggle('is-active', state.demoMode);
    }

    const demoBanner = document.getElementById('demo-banner');
    if (demoBanner) {
      demoBanner.classList.toggle('hidden', !state.demoMode);
    }

    const localBanner = document.getElementById('local-changes-banner');
    if (localBanner) {
      const showLocal = !state.demoMode && state.hasLocalUnsyncedChanges;
      localBanner.classList.toggle('hidden', !showLocal);
    }

    const pushGhBtn = document.getElementById('btn-push-github');
    if (pushGhBtn) {
      pushGhBtn.classList.toggle('hidden', !state.githubConfig?.token);
    }

    // Tab counts
    const activeRecs = lib.recommendations.filter((r) => r.status !== 'dismissed').length;
    const historyCount = lib.history.length;
    const pullCount =
      lib.recommendations.filter((r) => r.status === 'watchlist').length +
      lib.history.filter((h) => h.status === 'want-to-read').length;
    const dnaCount = collectGenres(lib.history).length;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setTxt('count-for-you', activeRecs);
    setTxt('count-history', historyCount);
    setTxt('count-pull-list', pullCount);
    setTxt('count-taste-dna', dnaCount);
  }

  /* -------------------- Issue #0 Empty State -------------------- */

  function renderOriginStory() {
    const starterPrompt =
      'Here are 3-5 comics I have already read (with what I loved or disliked about each): ... ' +
      'Right now I am craving ... Please add these to comics.json, update my taste profile, and add 5-6 personalized recommendations.';

    return `
      <div class="origin-hero">
        <div class="origin-header">
          <div>
            <span class="sfx-tag sfx-yellow">ISSUE #00 &bull; ORIGIN STORY</span>
            <h2 class="origin-title">YOUR COMIC RACK STARTS HERE</h2>
            <p class="modal-subheading">No fake reads pre-loaded. Tell Gemini Neon what you’ve read in chat and your personalized comic issue prints right here.</p>
          </div>
          <div class="action-row">
            <button type="button" class="comic-btn comic-btn-primary" data-action="enter-demo">Preview Demo Issue</button>
            <button type="button" class="comic-btn comic-btn-yellow" data-copy-prompt="${escapeHtml(starterPrompt)}">Copy Starter Chat Prompt</button>
          </div>
        </div>

        <div class="origin-strip">
          <div class="origin-panel">
            <span class="origin-panel-num">PANEL 01</span>
            <h3>Tell Gemini Neon What You Read</h3>
            <p>Drop a few comics, graphic novels, or manga you’ve read — along with quick ratings or what grabbed you (art, pacing, mood, dialogue).</p>
          </div>
          <div class="origin-panel">
            <span class="origin-panel-num">PANEL 02</span>
            <h3>Name Your Current Craving</h3>
            <p>Say what you want next: slow-burn sci-fi noir, lush fantasy, self-contained 12-issue mysteries, or wild Euro-comics — plus anything to avoid.</p>
          </div>
          <div class="origin-panel">
            <span class="origin-panel-num">PANEL 03</span>
            <h3>Browse Your Custom Rack</h3>
            <p>Gemini Neon writes your history &amp; curated picks to <code>comics.json</code> and syncs the rack. Refresh here to inspect matches, Pull List picks, and Taste DNA.</p>
          </div>
        </div>

        <div class="caption-box origin-cta-box">
          <div>
            <div class="caption-label">EDITOR'S TIP</div>
            <div>Want to see how a populated issue looks first? Click <strong>Preview Demo Issue</strong> to explore sample reads &amp; recommendations without touching your <code>comics.json</code>.</div>
          </div>
          <button type="button" class="comic-btn comic-btn-dark" data-action="enter-demo">Preview Demo Issue</button>
        </div>
      </div>
    `;
  }

  /* -------------------- Tab 1: For You -------------------- */

  function renderRecommendationCard(lib, rec, isHero = false) {
    const shelfLabel = SHELF_LABELS[rec.shelf] || 'Curated Pick';
    const shelfClass = SHELF_BADGE_CLASSES[rec.shelf] || 'sfx-yellow';
    const onWatchlist = rec.status === 'watchlist';
    const isDismissed = rec.status === 'dismissed';
    const matchScore = Math.max(0, Math.min(100, Number(rec.matchScore) || 85));

    const genresHtml = (rec.genres || [])
      .map((g) => `<span class="comic-tag">${escapeHtml(g)}</span>`)
      .join('');
    const vibesHtml = (rec.vibes || [])
      .map((v) => `<span class="comic-tag comic-tag-vibe">${escapeHtml(v)}</span>`)
      .join('');

    const actionsHtml = `
      <div class="action-row">
        <button type="button"
                class="comic-btn comic-btn-sm ${onWatchlist ? 'comic-btn-mint' : 'comic-btn-yellow'}"
                data-action="toggle-watchlist"
                data-rec-id="${escapeHtml(rec.id)}">
          ${onWatchlist ? '✓ On Pull List' : '+ Pull List'}
        </button>
        <button type="button"
                class="comic-btn comic-btn-sm comic-btn-cobalt"
                data-action="open-log-rec"
                data-rec-id="${escapeHtml(rec.id)}">
          Mark Read
        </button>
        <button type="button"
                class="comic-btn comic-btn-sm ${isDismissed ? 'comic-btn-mint' : 'comic-btn-ghost'}"
                data-action="toggle-dismiss"
                data-rec-id="${escapeHtml(rec.id)}">
          ${isDismissed ? 'Restore' : 'Pass'}
        </button>
        <button type="button"
                class="comic-btn comic-btn-sm comic-btn-white"
                data-open-detail="rec:${escapeHtml(rec.id)}">
          Details
        </button>
      </div>
    `;

    if (isHero) {
      return `
        <article class="hero-spotlight">
          <div class="hero-cover-col">
            ${renderComicCover(rec)}
          </div>
          <div class="hero-body-col">
            <div class="hero-top-row">
              <div>
                <span class="sfx-tag ${shelfClass}">HEADLINER &bull; ${escapeHtml(shelfLabel)}</span>
                <h2 class="card-title">${escapeHtml(rec.title)}</h2>
                ${rec.subtitle ? `<p class="card-subtitle">${escapeHtml(rec.subtitle)}</p>` : ''}
              </div>
              <div class="match-burst" aria-label="${matchScore}% match">
                <span class="match-burst-score">${matchScore}%</span>
                <span class="match-burst-label">MATCH</span>
              </div>
            </div>

            <div class="meta-line">
              <span><strong>Creators:</strong> ${escapeHtml(formatCreators(rec.creators))}</span>
              <span><strong>Publisher:</strong> ${escapeHtml(rec.publisher || '—')}</span>
              <span><strong>Year:</strong> ${escapeHtml(rec.year || '—')}</span>
              <span><strong>Length:</strong> ${escapeHtml(rec.length || rec.format || '—')}</span>
            </div>

            <div class="tag-row">${genresHtml}${vibesHtml}</div>

            <p class="card-pitch">${escapeHtml(rec.pitch || '')}</p>

            ${renderBecauseYouReadPills(lib, rec.becauseYouRead)}

            ${
              rec.whyForYou
                ? `<div class="speech-bubble bubble-tint">
                     <span class="bubble-speaker">WHY FOR YOU</span>
                     ${escapeHtml(rec.whyForYou)}
                   </div>`
                : ''
            }

            ${actionsHtml}
          </div>
        </article>
      `;
    }

    return `
      <article class="issue-card${isDismissed ? ' is-dismissed' : ''}">
        <div class="issue-card-header">
          <div>${renderComicCover(rec)}</div>
          <div class="issue-card-meta">
            <div class="issue-card-top-badges">
              <span class="sfx-tag ${shelfClass}">${escapeHtml(shelfLabel)}</span>
              <div class="match-burst" style="width:68px;height:68px;" aria-label="${matchScore}% match">
                <span class="match-burst-score" style="font-size:18px;">${matchScore}%</span>
                <span class="match-burst-label" style="font-size:9px;">MATCH</span>
              </div>
            </div>
            <h3 class="issue-card-title">${escapeHtml(rec.title)}</h3>
            <div class="meta-line">
              <span>${escapeHtml(formatCreators(rec.creators))}</span>
              <span>${escapeHtml(rec.length || rec.format || '')}</span>
            </div>
            <div class="tag-row">${genresHtml}${vibesHtml}</div>
          </div>
        </div>

        <p class="card-pitch">${escapeHtml(rec.pitch || '')}</p>

        ${renderBecauseYouReadPills(lib, rec.becauseYouRead)}

        ${
          rec.whyForYou
            ? `<div class="speech-bubble bubble-tint">
                 <span class="bubble-speaker">WHY FOR YOU</span>
                 ${escapeHtml(rec.whyForYou)}
               </div>`
            : ''
        }

        ${actionsHtml}
      </article>
    `;
  }

  function renderForYouTab() {
    const panel = document.getElementById('tab-for-you');
    if (!panel) return;
    const lib = getActiveLibrary();

    if (!state.demoMode && lib.history.length === 0 && lib.recommendations.length === 0) {
      panel.innerHTML = renderOriginStory();
      return;
    }

    const { currentCraving, editorialNote } = lib.profile;
    const allGenres = collectGenres(lib.recommendations);
    const { forYouShelf, forYouGenre, forYouSearch, forYouShowDismissed } = state.filters;

    const searchNeedle = forYouSearch.trim().toLowerCase();
    const filtered = lib.recommendations
      .filter((rec) => {
        if (!forYouShowDismissed && rec.status === 'dismissed') return false;
        if (forYouShelf !== 'all' && rec.shelf !== forYouShelf) return false;
        if (forYouGenre !== 'all' && !(rec.genres || []).includes(forYouGenre)) return false;
        if (searchNeedle) {
          const haystack = [
            rec.title,
            rec.subtitle,
            formatCreators(rec.creators),
            rec.publisher,
            rec.pitch,
            rec.whyForYou,
            ...(rec.genres || []),
            ...(rec.vibes || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(searchNeedle)) return false;
        }
        return true;
      })
      .sort((a, b) => (Number(b.matchScore) || 0) - (Number(a.matchScore) || 0));

    let heroItem = null;
    let gridItems = filtered;

    if ((forYouShelf === 'all' || forYouShelf === 'top-pick') && filtered.length > 0) {
      const activePool = filtered.filter((r) => r.status !== 'dismissed');
      heroItem =
        activePool.find((r) => r.shelf === 'top-pick') || activePool[0] || null;
      if (heroItem) {
        gridItems = filtered.filter((r) => r.id !== heroItem.id);
      }
    }

    const shelfPills = [
      ['all', 'All Shelves'],
      ['top-pick', 'Top Picks'],
      ['mood-match', 'Mood Match'],
      ['deep-cut', 'Deep Cuts'],
      ['wildcard', 'Wildcards'],
    ]
      .map(
        ([key, label]) =>
          `<button type="button" class="filter-pill${forYouShelf === key ? ' is-active' : ''}" data-filter-shelf="${key}">${label}</button>`
      )
      .join('');

    const genreOptions = [
      `<option value="all">All Genres</option>`,
      ...allGenres.map(
        (g) =>
          `<option value="${escapeHtml(g)}"${forYouGenre === g ? ' selected' : ''}>${escapeHtml(g)}</option>`
      ),
    ].join('');

    const cravingHtml = `
      <div class="caption-box craving-bar">
        <div class="craving-copy">
          <div class="caption-label">
            <span>CURRENTLY CRAVING...</span>
          </div>
          <p class="craving-text">${
            currentCraving
              ? escapeHtml(currentCraving)
              : 'No active craving set yet — tell Gemini Neon what mood, art style, or length you want next!'
          }</p>
          ${
            editorialNote
              ? `<p class="editorial-note"><strong>Editor’s Note:</strong> ${escapeHtml(editorialNote)}</p>`
              : ''
          }
        </div>
        <div class="action-row" style="margin-top:0;padding-top:0;">
          <button type="button" class="comic-btn comic-btn-dark comic-btn-sm" data-action="open-craving-modal">Update Craving</button>
        </div>
      </div>
    `;

    const filterHtml = `
      <div class="filter-bar">
        <div class="pill-group">${shelfPills}</div>
        <div class="filter-controls">
          <select id="filter-foryou-genre" class="comic-input" aria-label="Filter recommendations by genre">${genreOptions}</select>
          <input id="filter-foryou-search" type="search" class="comic-input" placeholder="Search title, creator, vibe..." value="${escapeHtml(forYouSearch)}" aria-label="Search recommendations">
          <label class="toggle-check">
            <input id="filter-foryou-dismissed" type="checkbox"${forYouShowDismissed ? ' checked' : ''}>
            <span>Show Dismissed</span>
          </label>
        </div>
      </div>
    `;

    let bodyHtml = '';
    if (filtered.length === 0) {
      bodyHtml = `
        <div class="comic-panel">
          <h3 class="modal-heading">NO MATCHING ISSUES ON THIS RACK</h3>
          <p>Try widening your shelf/genre filters, or ask Gemini Neon in chat for fresh recommendations tuned to your current craving.</p>
          <div class="action-row">
            <button type="button" class="comic-btn comic-btn-yellow" data-action="reset-foryou-filters">Reset Filters</button>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        ${heroItem ? renderRecommendationCard(lib, heroItem, true) : ''}
        ${
          gridItems.length > 0
            ? `<div class="comic-grid">${gridItems.map((r) => renderRecommendationCard(lib, r, false)).join('')}</div>`
            : ''
        }
      `;
    }

    panel.innerHTML = cravingHtml + filterHtml + bodyHtml;
  }

  /* -------------------- Tab 2: My History -------------------- */

  function computeHistoryStats(lib) {
    const readItems = lib.history.filter((h) => h.status === 'read');
    const readingCount = lib.history.filter((h) => h.status === 'reading').length;
    const rated = lib.history
      .map((h) => Number(h.rating))
      .filter((n) => !Number.isNaN(n) && n > 0);
    const avgRating = rated.length
      ? (rated.reduce((sum, n) => sum + n, 0) / rated.length).toFixed(1)
      : '—';

    const genreCounts = {};
    lib.history.forEach((h) => {
      (h.genres || []).forEach((g) => {
        genreCounts[g] = (genreCounts[g] || 0) + 1;
      });
    });
    const topGenreEntry = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0];

    return {
      totalRead: readItems.length,
      avgRating: avgRating === '—' ? '—' : `${avgRating} ★`,
      favoriteGenre: topGenreEntry ? topGenreEntry[0] : '—',
      currentlyReading: readingCount,
    };
  }

  function renderHistoryCard(item) {
    const statusLabel = STATUS_LABELS[item.status] || item.status || 'Read';
    const stampClass = STATUS_STAMP_CLASSES[item.status] || 'stamp-read';
    const ratingStr = formatRatingStars(item.rating);
    const similarPrompt = `I want comic recommendations similar to "${item.title}" (${formatCreators(item.creators)}). What I loved most: ${item.favoriteElement || item.notes || 'its tone and art style'}. Please suggest 3 options and add them to comics.json.`;

    return `
      <article class="issue-card">
        <div class="issue-card-header">
          <div>${renderComicCover(item)}</div>
          <div class="issue-card-meta">
            <div class="issue-card-top-badges">
              <span class="status-stamp ${stampClass}">${escapeHtml(statusLabel)}</span>
              ${ratingStr ? `<span class="star-display">${escapeHtml(ratingStr)}</span>` : ''}
            </div>
            <h3 class="issue-card-title">${escapeHtml(item.title)}</h3>
            <div class="meta-line">
              <span>${escapeHtml(formatCreators(item.creators))}</span>
              <span>${escapeHtml(item.publisher || '')}${item.year ? ` (${escapeHtml(item.year)})` : ''}</span>
              ${item.dateRead ? `<span>Logged: ${escapeHtml(item.dateRead)}</span>` : ''}
            </div>
            <div class="tag-row">
              ${(item.genres || []).map((g) => `<span class="comic-tag">${escapeHtml(g)}</span>`).join('')}
            </div>
          </div>
        </div>

        ${
          item.notes
            ? `<div class="speech-bubble">
                 <span class="bubble-speaker">MY TAKE</span>
                 ${escapeHtml(item.notes)}
               </div>`
            : ''
        }

        ${
          item.favoriteElement
            ? `<div class="tag-row"><span class="comic-tag comic-tag-vibe">★ ${escapeHtml(item.favoriteElement)}</span></div>`
            : ''
        }

        <div class="action-row">
          <button type="button" class="comic-btn comic-btn-sm comic-btn-white" data-open-detail="history:${escapeHtml(item.id)}">Details</button>
          <button type="button" class="comic-btn comic-btn-sm comic-btn-cobalt" data-action="open-log-history" data-hist-id="${escapeHtml(item.id)}">Edit Log</button>
          <button type="button" class="comic-btn comic-btn-sm comic-btn-yellow" data-copy-prompt="${escapeHtml(similarPrompt)}">Find Similar</button>
        </div>
      </article>
    `;
  }

  function renderHistoryArchiveRow(item) {
    const statusLabel = STATUS_LABELS[item.status] || item.status || 'Read';
    const stampClass = STATUS_STAMP_CLASSES[item.status] || 'stamp-read';
    const ratingStr = formatRatingStars(item.rating);
    const similarPrompt = `I want comic recommendations similar to "${item.title}" (${formatCreators(item.creators)}). Please suggest 3 options and add them to comics.json.`;

    return `
      <div class="archive-row">
        <div class="archive-thumb">${renderComicCover(item)}</div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <strong style="font-family:var(--font-condensed);font-size:20px;text-transform:uppercase;">${escapeHtml(item.title)}</strong>
            <span class="status-stamp ${stampClass}">${escapeHtml(statusLabel)}</span>
            ${ratingStr ? `<span class="star-display">${escapeHtml(ratingStr)}</span>` : ''}
          </div>
          <div class="meta-line">
            <span>${escapeHtml(formatCreators(item.creators))}</span>
            <span>${escapeHtml(item.publisher || '—')}</span>
            <span>${escapeHtml(item.format || '—')}</span>
            ${item.dateRead ? `<span>Logged ${escapeHtml(item.dateRead)}</span>` : ''}
          </div>
        </div>
        <div>
          <div class="tag-row" style="margin-bottom:4px;">
            ${(item.genres || []).map((g) => `<span class="comic-tag">${escapeHtml(g)}</span>`).join('')}
          </div>
          ${item.notes ? `<div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(item.notes)}</div>` : ''}
        </div>
        <div class="action-row" style="margin-top:0;padding-top:0;">
          <button type="button" class="comic-btn comic-btn-sm comic-btn-white" data-open-detail="history:${escapeHtml(item.id)}">Details</button>
          <button type="button" class="comic-btn comic-btn-sm comic-btn-yellow" data-copy-prompt="${escapeHtml(similarPrompt)}">Find Similar</button>
        </div>
      </div>
    `;
  }

  function renderHistoryTab() {
    const panel = document.getElementById('tab-history');
    if (!panel) return;
    const lib = getActiveLibrary();
    const stats = computeHistoryStats(lib);
    const allGenres = collectGenres(lib.history);
    const { historyStatus, historyGenre, historySort, historySearch, historyView } = state.filters;

    const statsHtml = `
      <div class="stats-grid">
        <div class="stat-panel">
          <div class="stat-label">Total Read</div>
          <div class="stat-value">${escapeHtml(stats.totalRead)}</div>
        </div>
        <div class="stat-panel">
          <div class="stat-label">Average Rating</div>
          <div class="stat-value">${escapeHtml(stats.avgRating)}</div>
        </div>
        <div class="stat-panel">
          <div class="stat-label">Favorite Genre</div>
          <div class="stat-value">${escapeHtml(stats.favoriteGenre)}</div>
        </div>
        <div class="stat-panel">
          <div class="stat-label">Currently Reading</div>
          <div class="stat-value">${escapeHtml(stats.currentlyReading)}</div>
        </div>
      </div>
    `;

    if (lib.history.length === 0) {
      panel.innerHTML =
        statsHtml +
        `
        <div class="comic-panel">
          <h3 class="modal-heading">NO READING HISTORY LOGGED YET</h3>
          <p>Tell Gemini Neon in chat about a few comics you’ve read — even 3 or 4 favorites + 1 miss is enough to build your archive and dial in recommendations.</p>
          <div class="action-row">
            <button type="button" class="comic-btn comic-btn-primary" data-action="enter-demo">Preview Demo Issue</button>
          </div>
        </div>
      `;
      return;
    }

    const searchNeedle = historySearch.trim().toLowerCase();
    const filtered = lib.history
      .filter((item) => {
        if (historyStatus !== 'all' && item.status !== historyStatus) return false;
        if (historyGenre !== 'all' && !(item.genres || []).includes(historyGenre)) return false;
        if (searchNeedle) {
          const haystack = [
            item.title,
            formatCreators(item.creators),
            item.publisher,
            item.notes,
            item.favoriteElement,
            ...(item.genres || []),
            ...(item.vibes || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(searchNeedle)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (historySort === 'rating') {
          return (Number(b.rating) || 0) - (Number(a.rating) || 0);
        }
        if (historySort === 'title') {
          return String(a.title || '').localeCompare(String(b.title || ''));
        }
        return String(b.dateRead || '').localeCompare(String(a.dateRead || ''));
      });

    const statusPills = [
      ['all', 'All'],
      ['read', 'Read'],
      ['reading', 'Reading'],
      ['dropped', 'Dropped'],
      ['want-to-read', 'Want to Read'],
    ]
      .map(
        ([key, label]) =>
          `<button type="button" class="filter-pill${historyStatus === key ? ' is-active' : ''}" data-filter-hstatus="${key}">${label}</button>`
      )
      .join('');

    const genreOptions = [
      `<option value="all">All Genres</option>`,
      ...allGenres.map(
        (g) =>
          `<option value="${escapeHtml(g)}"${historyGenre === g ? ' selected' : ''}>${escapeHtml(g)}</option>`
      ),
    ].join('');

    const filterHtml = `
      <div class="filter-bar">
        <div class="pill-group">${statusPills}</div>
        <div class="filter-controls">
          <select id="filter-history-genre" class="comic-input" aria-label="Filter history by genre">${genreOptions}</select>
          <select id="filter-history-sort" class="comic-input" aria-label="Sort history">
            <option value="recent"${historySort === 'recent' ? ' selected' : ''}>Sort: Recent</option>
            <option value="rating"${historySort === 'rating' ? ' selected' : ''}>Sort: Highest Rated</option>
            <option value="title"${historySort === 'title' ? ' selected' : ''}>Sort: Title A-Z</option>
          </select>
          <input id="filter-history-search" type="search" class="comic-input" placeholder="Search my reads..." value="${escapeHtml(historySearch)}" aria-label="Search reading history">
          <div class="pill-group">
            <button type="button" class="comic-btn comic-btn-sm${historyView === 'grid' ? ' is-active' : ''}" data-history-view="grid">Grid</button>
            <button type="button" class="comic-btn comic-btn-sm${historyView === 'list' ? ' is-active' : ''}" data-history-view="list">Archive List</button>
          </div>
        </div>
      </div>
    `;

    let listHtml = '';
    if (filtered.length === 0) {
      listHtml = `<div class="comic-panel"><p>No history issues match your current filter.</p></div>`;
    } else if (historyView === 'list') {
      listHtml = `<div class="archive-list">${filtered.map(renderHistoryArchiveRow).join('')}</div>`;
    } else {
      listHtml = `<div class="comic-grid">${filtered.map(renderHistoryCard).join('')}</div>`;
    }

    panel.innerHTML = statsHtml + filterHtml + listHtml;
  }

  /* -------------------- Tab 3: Pull List -------------------- */

  function renderPullListTab() {
    const panel = document.getElementById('tab-pull-list');
    if (!panel) return;
    const lib = getActiveLibrary();

    const watchlistRecs = lib.recommendations
      .filter((r) => r.status === 'watchlist')
      .map((item) => ({ source: 'rec', item }));
    const wantHistory = lib.history
      .filter((h) => h.status === 'want-to-read')
      .map((item) => ({ source: 'history', item }));

    const combined = [...watchlistRecs, ...wantHistory];

    if (combined.length === 0) {
      panel.innerHTML = `
        <div class="comic-panel">
          <span class="sfx-tag sfx-yellow">PULL BOX EMPTY</span>
          <h3 class="modal-heading" style="margin-top:10px;">NOTHING QUEUED IN YOUR PULL LIST YET</h3>
          <p>Click <strong>+ Pull List</strong> on any comic in your <strong>For You</strong> rack (or ask Gemini Neon to add titles you want to read) to line up your next reads here.</p>
        </div>
      `;
      return;
    }

    const cardsHtml = combined
      .map(({ source, item }) => {
        const refAttr =
          source === 'rec'
            ? `data-rec-id="${escapeHtml(item.id)}"`
            : `data-hist-id="${escapeHtml(item.id)}"`;
        return `
          <article class="issue-card">
            <div class="issue-card-header">
              <div>${renderComicCover(item)}</div>
              <div class="issue-card-meta">
                <div class="issue-card-top-badges">
                  <span class="status-stamp stamp-want">ON PULL LIST</span>
                  ${
                    item.matchScore
                      ? `<span class="star-display">${escapeHtml(item.matchScore)}% MATCH</span>`
                      : ''
                  }
                </div>
                <h3 class="issue-card-title">${escapeHtml(item.title)}</h3>
                <div class="meta-line">
                  <span>${escapeHtml(formatCreators(item.creators))}</span>
                  <span>${escapeHtml(item.length || item.format || '')}</span>
                </div>
                <div class="tag-row">
                  ${(item.genres || []).map((g) => `<span class="comic-tag">${escapeHtml(g)}</span>`).join('')}
                </div>
              </div>
            </div>
            ${item.pitch ? `<p class="card-pitch">${escapeHtml(item.pitch)}</p>` : ''}
            ${item.notes ? `<p class="card-pitch">${escapeHtml(item.notes)}</p>` : ''}
            <div class="action-row">
              <button type="button" class="comic-btn comic-btn-sm comic-btn-mint" data-action="pull-start-reading" data-source="${source}" ${refAttr}>Start Reading</button>
              <button type="button" class="comic-btn comic-btn-sm comic-btn-cobalt" data-action="pull-mark-read" data-source="${source}" ${refAttr}>Mark Read</button>
              <button type="button" class="comic-btn comic-btn-sm comic-btn-ghost" data-action="pull-remove" data-source="${source}" ${refAttr}>Remove</button>
              <button type="button" class="comic-btn comic-btn-sm comic-btn-white" data-open-detail="${source}:${escapeHtml(item.id)}">Details</button>
            </div>
          </article>
        `;
      })
      .join('');

    panel.innerHTML = `
      <div class="section-banner">
        <h2 class="section-title"><span class="sfx-tag sfx-yellow">HOLD BOX</span> UP NEXT TO READ (${combined.length})</h2>
      </div>
      <div class="comic-grid">${cardsHtml}</div>
    `;
  }

  /* -------------------- Tab 4: Taste DNA -------------------- */

  function renderTasteDnaTab() {
    const panel = document.getElementById('tab-taste-dna');
    if (!panel) return;
    const lib = getActiveLibrary();
    const { profile, history } = lib;

    // Genre breakdown
    const genreCounts = {};
    history.forEach((h) => {
      (h.genres || []).forEach((g) => {
        genreCounts[g] = (genreCounts[g] || 0) + 1;
      });
    });
    const genreEntries = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]);
    const maxGenreCount = genreEntries[0] ? genreEntries[0][1] : 1;

    const genreBarsHtml = genreEntries.length
      ? genreEntries
          .slice(0, 8)
          .map(([genre, count]) => {
            const pct = Math.round((count / maxGenreCount) * 100);
            return `
              <div class="dna-bar-row">
                <div class="dna-bar-header"><span>${escapeHtml(genre)}</span><span>${count}</span></div>
                <div class="dna-bar-track"><div class="dna-bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('')
      : '<p>Read or log comics to unlock your genre breakdown.</p>';

    // Rating distribution (1..5 buckets rounded to nearest half or integer bucket)
    const buckets = [
      { label: '5 ★ (Masterpieces)', match: (r) => r >= 4.75 },
      { label: '4–4.5 ★ (Loved)', match: (r) => r >= 3.75 && r < 4.75 },
      { label: '3–3.5 ★ (Solid)', match: (r) => r >= 2.75 && r < 3.75 },
      { label: '≤ 2.5 ★ (Misses)', match: (r) => r > 0 && r < 2.75 },
    ];
    const ratedNums = history.map((h) => Number(h.rating)).filter((n) => !Number.isNaN(n) && n > 0);
    const maxBucket = Math.max(
      1,
      ...buckets.map((b) => ratedNums.filter(b.match).length)
    );

    const ratingBarsHtml = ratedNums.length
      ? buckets
          .map((b) => {
            const count = ratedNums.filter(b.match).length;
            const pct = Math.round((count / maxBucket) * 100);
            return `
              <div class="dna-bar-row">
                <div class="dna-bar-header"><span>${escapeHtml(b.label)}</span><span>${count}</span></div>
                <div class="dna-bar-track"><div class="dna-bar-fill fill-crimson" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('')
      : '<p>Add star ratings to your reads to visualize your rating curve.</p>';

    const renderTagList = (items, emptyText, tagClass = '') =>
      items && items.length
        ? `<div class="tag-row">${items.map((i) => `<span class="comic-tag ${tagClass}">${escapeHtml(i)}</span>`).join('')}</div>`
        : `<span class="mono-meta">${escapeHtml(emptyText)}</span>`;

    const promptCards = [
      {
        title: 'Log a Comic I Just Read',
        sfx: 'LOG',
        text: `I just finished "[COMIC TITLE]" (Rating: X/5). What worked for me: ... What didn't: ... Please add it to my history in comics.json, run sync.py, and update my recommendations.`,
      },
      {
        title: 'Ask For New Recommendations',
        sfx: 'FRESH',
        text: `Based on my history and ratings in comics.json, suggest 5 new comics matching my taste right now. Mix 2 top picks, 2 mood matches, and 1 wildcard, then update comics.json and run sync.py.`,
      },
      {
        title: 'Deep Cut Wildcards',
        sfx: 'ZAP',
        text: `Give me 3 deep-cut or lesser-known comics (indie, European albums, or completed manga) tailored to my favorite themes in comics.json, and add them to the deep-cut / wildcard shelves.`,
      },
      {
        title: 'Pivot My Current Craving',
        sfx: 'SHIFT',
        text: `My mood just shifted! Right now I am craving: "[DESCRIBE NEW MOOD / LENGTH / ART STYLE]". Please update profile.currentCraving in comics.json and refresh my For You shelf.`,
      },
    ];

    panel.innerHTML = `
      <div class="dna-grid">
        <div class="comic-panel">
          <div class="caption-box caption-inline">GENRE TELEMETRY</div>
          <h3 class="modal-heading">GENRE BREAKDOWN</h3>
          ${genreBarsHtml}
        </div>
        <div class="comic-panel">
          <div class="caption-box caption-inline">CRITIC SCORE</div>
          <h3 class="modal-heading">RATING DISTRIBUTION</h3>
          ${ratingBarsHtml}
        </div>
      </div>

      <div class="comic-panel" style="margin-bottom:22px;">
        <div class="caption-box caption-inline">READER BLUEPRINT</div>
        <h3 class="modal-heading">TASTE PROFILE &amp; SIGNATURES</h3>
        <div class="dna-grid" style="margin-bottom:0;margin-top:10px;">
          <div>
            <p class="form-label" style="margin:0 0 6px;">Favorite Creators</p>
            ${renderTagList(profile.favoriteCreators, 'None noted yet')}
            <p class="form-label" style="margin:14px 0 6px;">Signature Themes</p>
            ${renderTagList(profile.favoriteThemes, 'None noted yet', 'comic-tag-vibe')}
          </div>
          <div>
            <p class="form-label" style="margin:0 0 6px;">Preferred Formats</p>
            ${renderTagList(profile.preferredFormats, 'Any format')}
            <p class="form-label" style="margin:14px 0 6px;">Avoid / Dealbreakers</p>
            ${renderTagList(profile.avoid, 'No dealbreakers set')}
          </div>
        </div>
      </div>

      <div class="comic-panel">
        <div class="section-banner">
          <h2 class="section-title"><span class="sfx-tag sfx-cyan">SIDEKICK</span> CHAT PROMPT BUILDER</h2>
          <span class="mono-meta">Click any card to copy a ready-to-paste prompt for Gemini Neon</span>
        </div>
        <div class="prompt-cards-grid">
          ${promptCards
            .map(
              (card) => `
              <div class="prompt-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <h4>${escapeHtml(card.title)}</h4>
                  <span class="sfx-tag sfx-yellow">${escapeHtml(card.sfx)}</span>
                </div>
                <pre class="prompt-preview">${escapeHtml(card.text)}</pre>
                <button type="button" class="comic-btn comic-btn-sm comic-btn-primary" data-copy-prompt="${escapeHtml(card.text)}">Copy Prompt</button>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  /* -------------------- Modals: Detail, Log Read, Craving -------------------- */

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function openDetailModal(source, itemId) {
    const lib = getActiveLibrary();
    const pool = source === 'rec' ? lib.recommendations : lib.history;
    const item = pool.find((entry) => entry.id === itemId);
    if (!item) return;

    const body = document.getElementById('modal-detail-body');
    if (!body) return;

    const askMorePrompt = `Tell me more about "${item.title}" (${formatCreators(item.creators)}) — specifically where to start reading, edition options, and spoiler-free tone notes compared to my history in comics.json.`;

    const metaRows = [
      ['Creators', formatCreators(item.creators)],
      ['Publisher', item.publisher || '—'],
      ['Year', item.year || '—'],
      ['Format', item.format || '—'],
      ...(item.length ? [['Length', item.length]] : []),
      ...(item.dateRead ? [['Logged', item.dateRead]] : []),
    ];

    const detailActions =
      source === 'rec'
        ? `
        <button type="button" class="comic-btn comic-btn-sm ${item.status === 'watchlist' ? 'comic-btn-mint' : 'comic-btn-yellow'}" data-action="toggle-watchlist" data-rec-id="${escapeHtml(item.id)}">
          ${item.status === 'watchlist' ? '✓ On Pull List' : '+ Add to Pull List'}
        </button>
        <button type="button" class="comic-btn comic-btn-sm comic-btn-cobalt" data-action="open-log-rec" data-rec-id="${escapeHtml(item.id)}">Mark Read</button>
        <button type="button" class="comic-btn comic-btn-sm comic-btn-white" data-copy-prompt="${escapeHtml(askMorePrompt)}">Copy Chat Prompt</button>
      `
        : `
        <button type="button" class="comic-btn comic-btn-sm comic-btn-cobalt" data-action="open-log-history" data-hist-id="${escapeHtml(item.id)}">Edit Log</button>
        <button type="button" class="comic-btn comic-btn-sm comic-btn-yellow" data-copy-prompt="${escapeHtml(`Suggest 3 comics similar to "${item.title}" based on my notes in comics.json.`)}">Copy Chat Prompt</button>
      `;

    body.innerHTML = `
      <div class="spread-layout">
        <div>
          ${renderComicCover(item)}
          ${
            source === 'rec' && item.matchScore
              ? `<div style="margin-top:12px;display:flex;justify-content:center;">
                   <div class="match-burst"><span class="match-burst-score">${escapeHtml(item.matchScore)}%</span><span class="match-burst-label">MATCH</span></div>
                 </div>`
              : ''
          }
        </div>
        <div>
          <span class="sfx-tag ${source === 'rec' ? SHELF_BADGE_CLASSES[item.shelf] || 'sfx-yellow' : 'sfx-mint'}">
            ${escapeHtml(source === 'rec' ? SHELF_LABELS[item.shelf] || 'Recommendation' : STATUS_LABELS[item.status] || 'History')}
          </span>
          <h2 id="detail-modal-title" class="card-title" style="margin-top:8px;">${escapeHtml(item.title)}</h2>
          ${item.subtitle ? `<p class="card-subtitle" style="margin-bottom:10px;">${escapeHtml(item.subtitle)}</p>` : ''}

          <div class="meta-line" style="margin-bottom:12px;">
            ${metaRows.map(([k, v]) => `<span><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</span>`).join('')}
            ${item.rating ? `<span><strong>Rating:</strong> ${escapeHtml(formatRatingStars(item.rating))}</span>` : ''}
          </div>

          <div class="tag-row" style="margin-bottom:12px;">
            ${(item.genres || []).map((g) => `<span class="comic-tag">${escapeHtml(g)}</span>`).join('')}
            ${(item.vibes || []).map((v) => `<span class="comic-tag comic-tag-vibe">${escapeHtml(v)}</span>`).join('')}
          </div>

          ${item.pitch ? `<p class="card-pitch" style="margin-bottom:12px;">${escapeHtml(item.pitch)}</p>` : ''}

          ${renderBecauseYouReadPills(lib, item.becauseYouRead)}

          ${
            item.whyForYou
              ? `<div class="speech-bubble bubble-tint" style="margin-top:14px;">
                   <span class="bubble-speaker">WHY FOR YOU</span>
                   ${escapeHtml(item.whyForYou)}
                 </div>`
              : ''
          }

          ${
            item.notes
              ? `<div class="speech-bubble" style="margin-top:14px;">
                   <span class="bubble-speaker">READER NOTES</span>
                   ${escapeHtml(item.notes)}
                 </div>`
              : ''
          }

          ${
            item.favoriteElement
              ? `<p style="margin-top:12px;"><strong>Favorite Element:</strong> ${escapeHtml(item.favoriteElement)}</p>`
              : ''
          }

          <div class="action-row" style="margin-top:16px;">
            ${detailActions}
          </div>
        </div>
      </div>
    `;

    openModal('modal-detail');
  }

  function renderRatingPicker(selectedValue) {
    const picker = document.getElementById('log-rating-picker');
    const hidden = document.getElementById('log-rating-value');
    if (!picker || !hidden) return;
    hidden.value = selectedValue ? String(selectedValue) : '';

    const options = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
    picker.innerHTML =
      options
        .map(
          (val) =>
            `<button type="button" class="rating-btn${Number(selectedValue) === val ? ' is-selected' : ''}" data-rating-val="${val}">${val}★</button>`
        )
        .join('') +
      `<button type="button" class="rating-btn${!selectedValue ? ' is-selected' : ''}" data-rating-val="">Unrated</button>`;
  }

  function openLogModal(source, itemId) {
    const lib = getActiveLibrary();
    const pool = source === 'rec' ? lib.recommendations : lib.history;
    const item = pool.find((entry) => entry.id === itemId);
    if (!item) return;

    document.getElementById('log-item-id').value = item.id;
    document.getElementById('log-item-source').value = source;
    document.getElementById('log-modal-title').textContent =
      source === 'rec' ? `LOG "${item.title}"` : `EDIT "${item.title}"`;
    document.getElementById('log-modal-subtitle').textContent =
      `${formatCreators(item.creators)} • ${item.publisher || ''}`;

    document.getElementById('log-status').value =
      source === 'rec' ? 'read' : item.status || 'read';
    document.getElementById('log-favorite-element').value = item.favoriteElement || '';
    document.getElementById('log-notes').value = item.notes || '';
    renderRatingPicker(item.rating || '');

    closeModal('modal-detail');
    openModal('modal-log-read');
  }

  function openCravingModal() {
    const lib = getActiveLibrary();
    document.getElementById('craving-text').value = lib.profile.currentCraving || '';
    document.getElementById('craving-avoid').value = (lib.profile.avoid || []).join(', ');
    openModal('modal-craving');
  }

  /* -------------------- Mutations -------------------- */

  function toggleWatchlist(recId) {
    let wasOnWatchlist = false;
    persistLibraryChange((lib) => {
      const rec = lib.recommendations.find((r) => r.id === recId);
      if (!rec) return;
      wasOnWatchlist = rec.status === 'watchlist';
      rec.status = wasOnWatchlist ? 'suggested' : 'watchlist';
    }, wasOnWatchlist ? 'Removed from Pull List.' : 'Added to Pull List!');
    // Re-sync detail modal if currently open
    const modal = document.getElementById('modal-detail');
    if (modal && !modal.classList.contains('hidden')) {
      openDetailModal('rec', recId);
    }
  }

  function toggleDismiss(recId) {
    let wasDismissed = false;
    persistLibraryChange((lib) => {
      const rec = lib.recommendations.find((r) => r.id === recId);
      if (!rec) return;
      wasDismissed = rec.status === 'dismissed';
      rec.status = wasDismissed ? 'suggested' : 'dismissed';
    }, wasDismissed ? 'Recommendation restored.' : 'Passed on recommendation.');
  }

  function handlePullListAction(action, source, id) {
    if (action === 'pull-mark-read') {
      openLogModal(source, id);
      return;
    }

    if (action === 'pull-start-reading') {
      persistLibraryChange((lib) => {
        if (source === 'history') {
          const h = lib.history.find((entry) => entry.id === id);
          if (h) h.status = 'reading';
        } else {
          const idx = lib.recommendations.findIndex((r) => r.id === id);
          if (idx === -1) return;
          const [rec] = lib.recommendations.splice(idx, 1);
          lib.history.unshift({
            id: `hist-${rec.id.replace(/^rec-/, '')}`,
            title: rec.title,
            creators: rec.creators || { writer: '', artist: '' },
            publisher: rec.publisher || '',
            year: rec.year || null,
            format: rec.format || rec.length || '',
            status: 'reading',
            rating: null,
            dateRead: new Date().toISOString().slice(0, 7),
            genres: rec.genres || [],
            vibes: rec.vibes || [],
            notes: '',
            favoriteElement: '',
            cover: rec.cover || {
              bg: '#1D4ED8',
              accent: '#FFD60A',
              ink: '#FFFFFF',
              badge: 'READING',
              motif: 'burst',
              imageUrl: null,
            },
          });
        }
      }, 'Moved to Currently Reading!');
      return;
    }

    if (action === 'pull-remove') {
      persistLibraryChange((lib) => {
        if (source === 'rec') {
          const rec = lib.recommendations.find((r) => r.id === id);
          if (rec) rec.status = 'suggested';
        } else {
          lib.history = lib.history.filter((h) => h.id !== id);
        }
      }, 'Removed from Pull List.');
    }
  }

  /* -------------------- Render Orchestration -------------------- */

  function renderAll() {
    updateChrome();
    renderForYouTab();
    renderHistoryTab();
    renderPullListTab();
    renderTasteDnaTab();
  }

  function setActiveTab(tabKey) {
    state.activeTab = tabKey;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tabKey);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `tab-${tabKey}`);
    });
  }

  /* -------------------- Event Wiring -------------------- */

  function bindEvents() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    // Demo Mode controls
    const toggleDemo = () => {
      state.demoMode = !state.demoMode;
      if (state.demoMode) {
        state.demoLibrary = cloneData(DEMO_DATA);
      } else {
        state.demoLibrary = null;
      }
      renderAll();
    };
    document.getElementById('btn-toggle-demo')?.addEventListener('click', toggleDemo);
    document.getElementById('btn-exit-demo')?.addEventListener('click', () => {
      state.demoMode = false;
      state.demoLibrary = null;
      renderAll();
    });

    // Local changes export, push & discard
    document.getElementById('btn-export-json')?.addEventListener('click', exportComicsJson);
    document.getElementById('btn-push-github')?.addEventListener('click', () => {
      syncPushLocalToGithub('All set!');
    });
    document.getElementById('btn-discard-local')?.addEventListener('click', () => {
      clearLocalOverride();
      state.githubConflict = false;
      loadInitialLibrary();
      showToast('POOF!', 'Local browser edits discarded.');
    });

    // GitHub Sync modal controls
    document.getElementById('btn-github-sync')?.addEventListener('click', openGithubSyncModal);
    document.getElementById('sync-status-pill')?.addEventListener('click', () => {
      if (!state.demoMode && state.mode !== 'server') {
        openGithubSyncModal();
      }
    });

    document.getElementById('form-github-sync')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const candidate = normalizeGithubConfig({
        owner: document.getElementById('gh-owner')?.value || '',
        repo: document.getElementById('gh-repo')?.value || '',
        branch: document.getElementById('gh-branch')?.value || 'main',
        path: document.getElementById('gh-path')?.value || 'comics.json',
        token: document.getElementById('gh-token')?.value || '',
      });
      if (!candidate.owner || !candidate.repo || !candidate.branch || !candidate.path || !candidate.token) {
        showToast('WHOA!', 'Please fill in all GitHub sync fields.');
        return;
      }

      const submitBtn = ev.target.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      state.githubSyncing = true;
      updateChrome();

      try {
        const remote = await fetchGithubLibrary(candidate);
        saveGithubConfig(candidate);
        state.mode = 'github';
        state.githubSha = remote.sha;
        state.githubOffline = false;
        saveOfflineCache(normalizeLibrary(remote.data), remote.sha);

        if (state.hasLocalUnsyncedChanges) {
          // Preserve pending local edits so the user can Push Local or Discard Local.
          state.githubConflict =
            (remote.data._meta?.updatedAt || '') !== (state.realLibrary._meta?.updatedAt || '');
          showToast('BAM!', 'Connected! Local edits preserved — tap Push to GitHub to sync them.');
        } else {
          state.githubConflict = false;
          state.realLibrary = normalizeLibrary(remote.data);
          showToast('POW!', 'Connected to GitHub two-way sync!');
        }
        renderAll();
        updateGithubModalStatus();
        closeModal('modal-github-sync');
      } catch (err) {
        showToast('CRACK!', `Connection failed: ${err.message}`);
      } finally {
        state.githubSyncing = false;
        if (submitBtn) submitBtn.disabled = false;
        updateChrome();
        updateGithubModalStatus();
      }
    });

    document.getElementById('btn-gh-pull')?.addEventListener('click', async () => {
      if (!state.githubConfig?.token) return;
      state.githubSyncing = true;
      updateChrome();
      try {
        const remote = await fetchGithubLibrary(state.githubConfig);
        state.mode = 'github';
        state.githubSha = remote.sha;
        state.githubOffline = false;
        state.githubConflict = false;
        state.realLibrary = normalizeLibrary(remote.data);
        saveOfflineCache(state.realLibrary, remote.sha);
        clearLocalOverride();
        renderAll();
        updateGithubModalStatus();
        showToast('SNAP!', 'Pulled latest comics.json from GitHub.');
      } catch (err) {
        state.githubOffline = true;
        showToast('CRACK!', `Pull failed: ${err.message}`);
        updateChrome();
        updateGithubModalStatus();
      } finally {
        state.githubSyncing = false;
        updateChrome();
      }
    });

    document.getElementById('btn-gh-force-push')?.addEventListener('click', async () => {
      await syncPushLocalToGithub('Force pushed!');
    });

    document.getElementById('btn-gh-disconnect')?.addEventListener('click', () => {
      wipeVaultAndSession();
      closeModal('modal-github-sync');
      loadInitialLibrary();
      showToast('POOF!', 'Signed out and wiped private cache from this browser.');
    });

    // Private Vault Gate & Device Access Code controls
    document.getElementById('btn-lock-app')?.addEventListener('click', () => {
      lockSession();
      showAccessGate('pin');
    });

    document.getElementById('form-gate-connect')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const errBox = document.getElementById('gate-connect-error');
      if (errBox) errBox.classList.add('hidden');

      const candidate = normalizeGithubConfig({
        owner: document.getElementById('gate-owner')?.value || '',
        repo: document.getElementById('gate-repo')?.value || '',
        branch: document.getElementById('gate-branch')?.value || 'main',
        path: document.getElementById('gate-path')?.value || 'comics.json',
        token: document.getElementById('gate-token')?.value || '',
      });
      const setupPin = (document.getElementById('gate-setup-pin')?.value || '').trim();

      if (!candidate.owner || !candidate.repo || !candidate.branch || !candidate.path || !candidate.token) {
        if (errBox) {
          errBox.textContent = 'Please enter your GitHub token and repository settings.';
          errBox.classList.remove('hidden');
        }
        return;
      }

      const submitBtn = ev.target.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Unlocking…';
      }

      try {
        const remote = await fetchGithubLibrary(candidate);
        saveGithubConfig(candidate);
        if (setupPin) {
          await savePinCode(setupPin);
        }
        markSessionUnlocked();
        state.mode = 'github';
        state.githubSha = remote.sha;
        state.githubOffline = false;
        state.githubConflict = false;
        state.realLibrary = normalizeLibrary(remote.data);
        saveOfflineCache(state.realLibrary, remote.sha);
        clearLocalOverride();

        const tokenInput = document.getElementById('gate-token');
        const pinInput = document.getElementById('gate-setup-pin');
        if (tokenInput) tokenInput.value = '';
        if (pinInput) pinInput.value = '';

        hideAccessGate();
        renderAll();
        showToast('POW!', setupPin ? 'Vault unlocked & access code saved!' : 'Private Vault unlocked!');
      } catch (err) {
        if (errBox) {
          errBox.textContent = `Could not unlock: ${err.message}`;
          errBox.classList.remove('hidden');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Unlock Private Vault';
        }
      }
    });

    document.getElementById('form-gate-pin')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const input = document.getElementById('gate-pin-input');
      const errBox = document.getElementById('gate-pin-error');
      const val = (input?.value || '').trim();
      if (errBox) errBox.classList.add('hidden');

      const ok = await verifyPinCode(val);
      if (!ok) {
        if (errBox) {
          errBox.textContent = 'Incorrect access code. Try again.';
          errBox.classList.remove('hidden');
        }
        if (input) {
          input.value = '';
          input.focus();
        }
        return;
      }

      markSessionUnlocked();
      if (input) input.value = '';
      hideAccessGate();
      await loadInitialLibrary();
    });

    document.getElementById('btn-gate-reset')?.addEventListener('click', () => {
      wipeVaultAndSession();
      showAccessGate('connect');
    });

    document.getElementById('form-device-pin')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pinInput = document.getElementById('device-pin-input');
      const val = (pinInput?.value || '').trim();
      if (!val) {
        showToast('WHOA!', 'Enter an access code to save.');
        return;
      }
      await savePinCode(val);
      markSessionUnlocked();
      if (pinInput) pinInput.value = '';
      updateChrome();
      updateGithubModalStatus();
      showToast('ZAP!', 'Device access code saved!');
    });

    document.getElementById('btn-remove-pin')?.addEventListener('click', () => {
      clearPinConfig();
      lockSession();
      updateChrome();
      updateGithubModalStatus();
      showToast('POOF!', 'Device access code removed.');
    });

    // Load JSON file picker
    const fileInput = document.getElementById('file-load-json');
    document.getElementById('btn-load-json')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!isValidLibraryShape(parsed)) {
            throw new Error('File must contain profile, recommendations, and history.');
          }
          state.demoMode = false;
          state.demoLibrary = null;
          persistLibraryChange((target) => {
            const normalized = normalizeLibrary(parsed);
            target._meta = normalized._meta;
            target.profile = normalized.profile;
            target.recommendations = normalized.recommendations;
            target.history = normalized.history;
          }, `Loaded ${file.name}.`);
        } catch (err) {
          showToast('CRASH!', `Invalid JSON: ${err.message}`);
        } finally {
          fileInput.value = '';
        }
      };
      reader.readAsText(file);
    });

    // Global delegated clicks inside main stage & modals
    document.addEventListener('click', (ev) => {
      const target = ev.target.closest('button, [data-open-detail]');
      if (!target) return;

      if (target.dataset.closeModal) {
        closeModal(target.dataset.closeModal);
        return;
      }

      if (target.dataset.copyPrompt) {
        copyToClipboard(target.dataset.copyPrompt, 'Prompt copied! Paste it into Gemini Neon chat.');
        return;
      }

      if (target.dataset.openDetail) {
        const [source, ...rest] = target.dataset.openDetail.split(':');
        openDetailModal(source, rest.join(':'));
        return;
      }

      if (target.dataset.filterShelf) {
        state.filters.forYouShelf = target.dataset.filterShelf;
        renderForYouTab();
        return;
      }

      if (target.dataset.filterHstatus) {
        state.filters.historyStatus = target.dataset.filterHstatus;
        renderHistoryTab();
        return;
      }

      if (target.dataset.historyView) {
        state.filters.historyView = target.dataset.historyView;
        renderHistoryTab();
        return;
      }

      if (target.dataset.ratingVal !== undefined) {
        renderRatingPicker(target.dataset.ratingVal);
        return;
      }

      const action = target.dataset.action;
      if (!action) return;

      if (action === 'enter-demo') {
        state.demoMode = true;
        state.demoLibrary = cloneData(DEMO_DATA);
        renderAll();
      } else if (action === 'open-craving-modal') {
        openCravingModal();
      } else if (action === 'reset-foryou-filters') {
        state.filters.forYouShelf = 'all';
        state.filters.forYouGenre = 'all';
        state.filters.forYouSearch = '';
        state.filters.forYouShowDismissed = false;
        renderForYouTab();
      } else if (action === 'toggle-watchlist') {
        toggleWatchlist(target.dataset.recId);
      } else if (action === 'toggle-dismiss') {
        toggleDismiss(target.dataset.recId);
      } else if (action === 'open-log-rec') {
        openLogModal('rec', target.dataset.recId);
      } else if (action === 'open-log-history') {
        openLogModal('history', target.dataset.histId);
      } else if (action.startsWith('pull-')) {
        handlePullListAction(
          action,
          target.dataset.source,
          target.dataset.recId || target.dataset.histId
        );
      }
    });

    // Backdrop click & Escape key to close modals
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((m) => {
          m.classList.add('hidden');
        });
      }
    });

    // Delegated filter inputs
    document.addEventListener('change', (ev) => {
      const id = ev.target.id;
      if (id === 'filter-foryou-genre') {
        state.filters.forYouGenre = ev.target.value;
        renderForYouTab();
      } else if (id === 'filter-foryou-dismissed') {
        state.filters.forYouShowDismissed = ev.target.checked;
        renderForYouTab();
      } else if (id === 'filter-history-genre') {
        state.filters.historyGenre = ev.target.value;
        renderHistoryTab();
      } else if (id === 'filter-history-sort') {
        state.filters.historySort = ev.target.value;
        renderHistoryTab();
      }
    });

    document.addEventListener('input', (ev) => {
      const id = ev.target.id;
      if (id === 'filter-foryou-search') {
        state.filters.forYouSearch = ev.target.value;
        const pos = ev.target.selectionStart;
        renderForYouTab();
        const fresh = document.getElementById('filter-foryou-search');
        if (fresh) {
          fresh.focus();
          if (typeof pos === 'number') fresh.setSelectionRange(pos, pos);
        }
      } else if (id === 'filter-history-search') {
        state.filters.historySearch = ev.target.value;
        const pos = ev.target.selectionStart;
        renderHistoryTab();
        const fresh = document.getElementById('filter-history-search');
        if (fresh) {
          fresh.focus();
          if (typeof pos === 'number') fresh.setSelectionRange(pos, pos);
        }
      }
    });

    // Log Read form submit + Copy prompt
    document.getElementById('form-log-read')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const id = document.getElementById('log-item-id').value;
      const source = document.getElementById('log-item-source').value;
      const status = document.getElementById('log-status').value;
      const ratingRaw = document.getElementById('log-rating-value').value;
      const rating = ratingRaw ? Number(ratingRaw) : null;
      const favoriteElement = document.getElementById('log-favorite-element').value.trim();
      const notes = document.getElementById('log-notes').value.trim();

      persistLibraryChange((lib) => {
        if (source === 'history') {
          const h = lib.history.find((entry) => entry.id === id);
          if (!h) return;
          h.status = status;
          h.rating = rating;
          h.favoriteElement = favoriteElement;
          h.notes = notes;
          if (!h.dateRead && status === 'read') {
            h.dateRead = new Date().toISOString().slice(0, 7);
          }
        } else {
          const idx = lib.recommendations.findIndex((r) => r.id === id);
          if (idx === -1) return;
          const [rec] = lib.recommendations.splice(idx, 1);
          lib.history.unshift({
            id: `hist-${rec.id.replace(/^rec-/, '')}`,
            title: rec.title,
            creators: rec.creators || { writer: '', artist: '' },
            publisher: rec.publisher || '',
            year: rec.year || null,
            format: rec.format || rec.length || '',
            status,
            rating,
            dateRead: new Date().toISOString().slice(0, 7),
            genres: rec.genres || [],
            vibes: rec.vibes || [],
            notes,
            favoriteElement,
            cover: rec.cover || {
              bg: '#1D4ED8',
              accent: '#FFD60A',
              ink: '#FFFFFF',
              badge: rating ? `${rating}★` : 'LOGGED',
              motif: 'burst',
              imageUrl: null,
            },
          });
        }
      }, 'Issue logged!');

      closeModal('modal-log-read');
    });

    document.getElementById('btn-copy-log-prompt')?.addEventListener('click', () => {
      const title = document.getElementById('log-modal-title').textContent.replace(/^LOG |^EDIT /, '');
      const status = document.getElementById('log-status').value;
      const ratingRaw = document.getElementById('log-rating-value').value;
      const fav = document.getElementById('log-favorite-element').value.trim();
      const notes = document.getElementById('log-notes').value.trim();

      const prompt = `Update ${title} in comics.json: status="${status}"${ratingRaw ? `, rating=${ratingRaw}/5` : ''}${fav ? `, favoriteElement="${fav}"` : ''}${notes ? `, notes="${notes}"` : ''}. Please refresh my recommendations based on this and run sync.py.`;
      copyToClipboard(prompt, 'Update prompt copied for Gemini Neon!');
    });

    // Craving form submit + Copy prompt
    document.getElementById('form-craving')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const craving = document.getElementById('craving-text').value.trim();
      const avoidRaw = document.getElementById('craving-avoid').value.trim();
      const avoid = avoidRaw
        ? avoidRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      persistLibraryChange((lib) => {
        lib.profile.currentCraving = craving;
        lib.profile.avoid = avoid;
      }, 'Current craving updated!');

      closeModal('modal-craving');
    });

    document.getElementById('btn-copy-craving-prompt')?.addEventListener('click', () => {
      const craving = document.getElementById('craving-text').value.trim();
      const avoid = document.getElementById('craving-avoid').value.trim();
      const prompt = `My current comic craving is: "${craving || '(surprise me based on my history)'}".${avoid ? ` Please avoid: ${avoid}.` : ''} Update profile.currentCraving in comics.json, refresh my For You recommendations, and run sync.py.`;
      copyToClipboard(prompt, 'Craving prompt copied for Gemini Neon!');
    });
  }

  /* -------------------- Bootstrap -------------------- */

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadInitialLibrary();
  });

  if (
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
