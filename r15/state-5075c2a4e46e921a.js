// ---- storage.js
if(location.origin!=="https://www.oakmontlions.com")throw Error("Wrong origin");
(function initScorebookStorage(global) {
  const LEGACY_STORAGE_KEY = "oakmont.jan15-isolated.oakmont-lions-scorebook-v1";
  const LEGACY_GAME_LIBRARY_KEY = "oakmont.jan15-isolated.oakmont-lions-game-library-v1";
  const METADATA_KEY = "oakmont.jan15-isolated.oakmont-lions-scorebook-meta-v1";
  const db = global.ScorebookDB || null;

  let appStateCache = null;
  // This QA origin may contain pre-journal state. Preserve it byte-for-value outside the UI.
  const isolatedFinance=(location.origin==="https://disabled.invalid"&&location.pathname.startsWith("/jan15-isolated/"));
  const devicePlans=()=>Array.isArray(appStateCache?.financialPlans)?appStateCache.financialPlans:[];
  async function financeRecovery(){
    if(!isolatedFinance||!global.FinanceJournal?.enabled||!global.navigator.onLine)return [];
    const auth=global.ScorebookSupabaseStorage;
    const user=(await auth.getClient().auth.getUser()).data.user;
    if(!user?.email||!(await auth.isAdminEmail(user.email)).data)return [];
    const old=readJsonItem(LEGACY_STORAGE_KEY)?.financialPlans;
    const rows=devicePlans();
    return deepClone(Array.isArray(old)&&JSON.stringify(old)!==JSON.stringify(rows)?[...rows,...old]:rows);
  }
  let libraryCache = emptyLibrary();
  let persistenceQueue = Promise.resolve();
  let indexedDbWarningShown = false;

  function deepClone(value) {
    if (value === undefined || value === null) return value;
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function emptyLibrary() {
    return {
      activeGameId: "",
      gameOrder: [],
      gamesById: {}
    };
  }

  function normalizeLibrary(library) {
    const normalized = emptyLibrary();
    if (!library || typeof library !== "object") return normalized;
    const gamesById = library.gamesById && typeof library.gamesById === "object" ? library.gamesById : {};
    const explicitOrder = Array.isArray(library.gameOrder) ? library.gameOrder : [];

    explicitOrder.forEach((gameId) => {
      const game = gamesById[gameId];
      if (!game?.id) return;
      normalized.gamesById[game.id] = deepClone(game);
      if (!normalized.gameOrder.includes(game.id)) normalized.gameOrder.push(game.id);
    });

    Object.values(gamesById).forEach((game) => {
      if (!game?.id) return;
      normalized.gamesById[game.id] = deepClone(game);
      if (!normalized.gameOrder.includes(game.id)) normalized.gameOrder.push(game.id);
    });

    normalized.activeGameId = library.activeGameId && normalized.gamesById[library.activeGameId]
      ? library.activeGameId
      : "";
    return normalized;
  }

  function buildLibraryFromGames(games = [], activeGameId = "") {
    const library = emptyLibrary();
    games.forEach((game) => {
      if (!game?.id) return;
      library.gamesById[game.id] = deepClone(game);
      if (!library.gameOrder.includes(game.id)) library.gameOrder.push(game.id);
    });
    library.activeGameId = activeGameId && library.gamesById[activeGameId] ? activeGameId : "";
    return library;
  }

  function appStateForStorage(state) {
    const next = deepClone(state || {});
    next.games = [];
    return next;
  }

  function readJsonItem(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn(`Unable to read ${key} from localStorage.`, error);
      return null;
    }
  }

  function writeMetadata(metadata) {
    try {
      const next = {
        currentGameId: metadata?.currentGameId || "",
        activeGameId: metadata?.activeGameId || metadata?.currentGameId || "",
        updatedAt: new Date().toISOString()
      };
      global.localStorage?.setItem(METADATA_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn("Unable to save scorebook metadata to localStorage.", error);
    }
  }

  function readMetadata() {
    return readJsonItem(METADATA_KEY) || {};
  }

  function removeLegacyLocalStorageCopies() {
    try {
      if(!isolatedFinance||!readJsonItem(LEGACY_STORAGE_KEY)?.financialPlans?.length)
        global.localStorage?.removeItem(LEGACY_STORAGE_KEY);
      global.localStorage?.removeItem(LEGACY_GAME_LIBRARY_KEY);
    } catch (error) {
      console.warn("Unable to remove legacy localStorage scorebook copies.", error);
    }
  }

  function warnIndexedDbFailure(action, error) {
    console.warn(`Unable to ${action} in IndexedDB; continuing with in-memory scorebook state.`, error);
    indexedDbWarningShown = true;
  }

  function queueIndexedDbWrite(action, writer) {
    if (!db) return persistenceQueue;
    persistenceQueue = persistenceQueue
      .catch(() => undefined)
      .then(() => writer())
      .catch((error) => {
        warnIndexedDbFailure(action, error);
      });
    return persistenceQueue;
  }

  function loadLegacyState() {
    const legacyAppState = readJsonItem(LEGACY_STORAGE_KEY);
    const legacyLibrary = readJsonItem(LEGACY_GAME_LIBRARY_KEY);

    if (legacyAppState) {
      appStateCache = appStateForStorage(legacyAppState);
    }

    if (legacyLibrary) {
      libraryCache = normalizeLibrary(legacyLibrary);
    } else if (Array.isArray(legacyAppState?.games)) {
      libraryCache = buildLibraryFromGames(legacyAppState.games, legacyAppState.activeGameId);
    }

    const metadata = readMetadata();
    if (!libraryCache.activeGameId && metadata.currentGameId && libraryCache.gamesById[metadata.currentGameId]) {
      libraryCache.activeGameId = metadata.currentGameId;
    }
  }

  async function hydrateFromIndexedDb() {
    if (!db) return;
    try {
      await db.ready;
      const [dbAppState, dbLibrary] = await Promise.all([
        db.loadAppState(),
        db.loadLibrary()
      ]);
      if (dbAppState) appStateCache = appStateForStorage(dbAppState);
      const normalizedDbLibrary = normalizeLibrary(dbLibrary);
      if (normalizedDbLibrary.gameOrder.length) {
        libraryCache = normalizedDbLibrary;
      } else if (libraryCache.gameOrder.length) {
        await db.saveLibrary(libraryCache);
      }
      if (appStateCache) await db.saveAppState(appStateCache);
      if (libraryCache.activeGameId) {
        writeMetadata({ currentGameId: libraryCache.activeGameId });
      }
      if (appStateCache || libraryCache.gameOrder.length) {
        removeLegacyLocalStorageCopies();
      }
    } catch (error) {
      warnIndexedDbFailure("load scorebook data", error);
    }
  }

  loadLegacyState();
  const ready = hydrateFromIndexedDb();

  function loadAppState() {
    if(!appStateCache)return null;
    return deepClone(isolatedFinance?{...appStateCache,financialPlans:[]}:appStateCache);
  }

  function saveAppState(state) {
    appStateCache = appStateForStorage(isolatedFinance?{...state,financialPlans:devicePlans()}:state);
    const activeGameId = state?.activeGameId || libraryCache.activeGameId || "";
    writeMetadata({ currentGameId: activeGameId });
    queueIndexedDbWrite("save app state", () => db.saveAppState(appStateCache));
    return deepClone(state);
  }

  function loadLibrary() {
    return normalizeLibrary(libraryCache);
  }

  function saveLibrary(library) {
    libraryCache = normalizeLibrary(library);
    writeMetadata({ currentGameId: libraryCache.activeGameId });
    queueIndexedDbWrite("save game library", () => db.saveLibrary(libraryCache));
    return normalizeLibrary(libraryCache);
  }

  function saveGame(game, setActive = true) {
    if (!game?.id) return loadLibrary();
    libraryCache.gamesById[game.id] = deepClone(game);
    if (!libraryCache.gameOrder.includes(game.id)) libraryCache.gameOrder.push(game.id);
    if (setActive) libraryCache.activeGameId = game.id;
    writeMetadata({ currentGameId: libraryCache.activeGameId });
    queueIndexedDbWrite("save game", async () => {
      await db.saveGame(game);
      await db.saveLibrary(libraryCache);
    });
    return loadLibrary();
  }

  function loadGameById(gameId) {
    return libraryCache.gamesById[gameId] ? deepClone(libraryCache.gamesById[gameId]) : null;
  }

  function getActiveGame() {
    return libraryCache.activeGameId ? loadGameById(libraryCache.activeGameId) : null;
  }

  function setActiveGame(gameId) {
    if (!libraryCache.gamesById[gameId]) return null;
    libraryCache.activeGameId = gameId;
    writeMetadata({ currentGameId: gameId });
    queueIndexedDbWrite("set active game", () => db.saveLibrary(libraryCache));
    return deepClone(libraryCache.gamesById[gameId]);
  }

  function listGames() {
    return libraryCache.gameOrder.map((gameId) => deepClone(libraryCache.gamesById[gameId])).filter(Boolean);
  }

  function deleteGame(gameId) {
    if (!libraryCache.gamesById[gameId]) return loadLibrary();
    delete libraryCache.gamesById[gameId];
    libraryCache.gameOrder = libraryCache.gameOrder.filter((id) => id !== gameId);
    if (libraryCache.activeGameId === gameId) libraryCache.activeGameId = "";
    writeMetadata({ currentGameId: libraryCache.activeGameId });
    queueIndexedDbWrite("delete game", async () => {
      await db.deleteGame(gameId);
      await db.saveLibrary(libraryCache);
    });
    return loadLibrary();
  }

  function exportGame(gameId) {
    const game = loadGameById(gameId);
    if (!game) throw new Error("Game not found.");
    return JSON.stringify(game, null, 2);
  }

  function importGameFromText(jsonText, setActive = false) {
    const payload = JSON.parse(String(jsonText || ""));
    if (payload.gamesById && payload.gameOrder) {
      const incomingLibrary = normalizeLibrary(payload);
      incomingLibrary.gameOrder.forEach((gameId) => {
        libraryCache.gamesById[gameId] = deepClone(incomingLibrary.gamesById[gameId]);
        if (!libraryCache.gameOrder.includes(gameId)) libraryCache.gameOrder.push(gameId);
      });
      if (setActive && incomingLibrary.activeGameId) {
        libraryCache.activeGameId = incomingLibrary.activeGameId;
      }
      return saveLibrary(libraryCache);
    }

    if (!payload.id) throw new Error("Imported JSON does not contain a game id.");
    saveGame(payload, setActive);
    return deepClone(payload);
  }

  function addGameEvent(gameId, event) {
    const game = libraryCache.gamesById[gameId];
    if (!game) return null;
    const nextEvent = deepClone({
      ...event,
      gameId: event?.gameId || gameId
    });
    game.events = Array.isArray(game.events) ? game.events : [];
    game.events.push(nextEvent);
    queueIndexedDbWrite("add game event", () => db.addGameEvent(gameId, nextEvent));
    return deepClone(nextEvent);
  }

  function getGameEvents(gameId) {
    return deepClone(libraryCache.gamesById[gameId]?.events || []);
  }

  global.ScorebookStorage = {
    ready,
    flush: () => persistenceQueue,
    hasIndexedDbWarning: () => indexedDbWarningShown,
    loadLibrary,
    saveLibrary,
    saveGame,
    loadGameById,
    getActiveGame,
    setActiveGame,
    listGames,
    deleteGame,
    exportGame,
    importGameFromText,
    addGameEvent,
    getGameEvents,
    financeRecovery,
    loadAppState,
    saveAppState,
    normalizeLibrary,
    emptyLibrary,
    buildLibraryFromGames
  };
})(window);

;
// ---- matchup-images.js
(function matchupImages(global) {
  const MATCHUP_IMAGE_FALLBACK = "new-lion.png";
  const TEAM_LOGO_FALLBACK = "assets/team-logos/lions.png";
  const NIGHT_MATCHUP_IMAGES = new Set([
    "lions@d2",
    "lions@devils",
    "lions@ducks",
    "lions@eagles"
  ]);
  const OPPONENT_IMAGE_KEYS = [
    { aliases: ["eagles", "eagle"], key: "eagles", label: "Eagles" },
    { aliases: ["ducks", "duck"], key: "ducks", label: "Ducks" },
    { aliases: ["devils", "devil", "south hills devils"], key: "devils", label: "Devils" },
    { aliases: ["turtles", "turtle", "bauerstown turtles"], key: "turtles", label: "Turtles" },
    { aliases: ["d2", "pittsburgh d2"], key: "d2", label: "D2" },
    { aliases: ["bandidos", "bakery square bandidos"], key: "bandidos", label: "Bandidos" }
  ];

  function normalizeOpponentName(opponentName) {
    return String(opponentName || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function opponentImageKey(opponentName) {
    const normalized = normalizeOpponentName(opponentName);
    if (!normalized) return "";

    const match = OPPONENT_IMAGE_KEYS.find((entry) =>
      entry.aliases.some((alias) => {
        const normalizedAlias = normalizeOpponentName(alias);
        return normalized === normalizedAlias || normalized.includes(normalizedAlias);
      })
    );

    return match?.key || "";
  }

  function getMatchupImage(opponentName, lionsSide = "home") {
    const key = opponentImageKey(opponentName);
    if (!key) return MATCHUP_IMAGE_FALLBACK;

    const lionsAreAway = lionsSide === "away";
    const awayKey = lionsAreAway ? "lions" : key;
    const homeKey = lionsAreAway ? key : "lions";
    return `assets/matchups/${awayKey}@${homeKey}.png`;
  }

  function getNightMatchupImage(opponentName, lionsSide = "home") {
    const key = opponentImageKey(opponentName);
    if (!key) return "";

    const lionsAreAway = lionsSide === "away";
    const awayKey = lionsAreAway ? "lions" : key;
    const homeKey = lionsAreAway ? key : "lions";
    const imageKey = `${awayKey}@${homeKey}`;
    return NIGHT_MATCHUP_IMAGES.has(imageKey) ? `assets/matchups/night/${imageKey}.png` : "";
  }

  function teamLogoKey(teamName = "", teamKey = "") {
    if (teamKey === "lions") return "lions";
    if (teamKey === "opponent") return opponentImageKey(teamName);

    const normalizedKey = normalizeOpponentName(teamKey);
    if (normalizedKey === "lions") return "lions";

    return opponentImageKey(teamName || teamKey);
  }

  function getTeamLogo(teamName = "", teamKey = "") {
    const key = teamLogoKey(teamName, teamKey);
    return key ? `assets/team-logos/${key}.png` : TEAM_LOGO_FALLBACK;
  }

  // Artwork only. The legacy matchup list, league eligibility and roster IDs
  // are independent of which marks are available for review.
  const neutral = "#17263D";
  const oakmontGold = "#D6A151";
  function artwork(file, approved = [], formats = ["svg", "png"]) {
    return Object.fromEntries(formats.map(format => [format, {
      path: "assets/branding/" + file + "." + format,
      approved: approved.includes(format)
    }]));
  }

  const brands = [
    { id: "oakmont-lions", key: "lions", name: "Oakmont Lions", shortName: "Lions", abbreviation: "OAK", aliases: ["oakmont", "ol"],
      seasons: { 2027: { primary: "#03162D", secondary: oakmontGold, atmosphere: oakmontGold,
        ...artwork("2027/lions-head", ["svg", "png"]) } } },
    { id: "pittsburgh-d2", key: "d2", name: "Pittsburgh D2", shortName: "D2", abbreviation: "D2", aliases: ["pittsburgh d 2", "pd2", "pd"],
      seasons: { 2027: { primary: "#4A90D6", secondary: "#C43737", atmosphere: "#4A90D6", tintStrength: 52,
        ...artwork("2027/opponents/D2/d2-monogram", ["svg", "png"]) } } },
    { id: "south-side-eagles", key: "eagles", name: "South Side Eagles", shortName: "Eagles", abbreviation: "SSE",
      seasons: { 2027: { primary: "#121212", secondary: "#C52232", atmosphere: "#C52232", opticalScale: 1.07,
        ...artwork("2027/opponents/Eagles/eagle-monogram", ["svg", "png"]) } } },
    { id: "south-oakland-ducks", key: "ducks", name: "South Oakland Ducks", shortName: "Ducks", abbreviation: "SOD", aliases: ["dux"],
      seasons: { 2027: { primary: "#224434", secondary: "#EFCB4C", atmosphere: "#39855A", tintStrength: 53, opticalScale: 1.08,
        ...artwork("2027/opponents/Ducks/ducks-monogram", ["svg", "png"]) } } },
    { id: "biscuitvilletownsquare-bandidos", key: "bandidos", name: "BiscuitvilleTownSquare Bandidos", shortName: "Bandidos", abbreviation: "BAN",
      aliases: ["bb", "biscuitville", "biscuitville townsquare bandidos"],
      seasons: { 2027: { primary: "#241F21", secondary: "#B10836", atmosphere: "#B10836", tintStrength: 54, opticalScale: 1.04,
        ...artwork("2027/opponents/Bandidos/Bandidos-monogram", ["svg", "png"]) } } },
    { id: "south-hills-devils", key: "devils", name: "South Hills Devils", shortName: "Devils", abbreviation: "SHD",
      seasons: { 2027: { primary: "#8A052A", secondary: "#FCBD11", atmosphere: "#8A052A", tintStrength: 35, opticalScale: 1.1,
        ...artwork("2027/opponents/Devils/devil-monogram", ["svg", "png"]) } } },
    { id: "bauerstown-turtles", key: "turtles", name: "Bauerstown Turtles", shortName: "Turtles", abbreviation: "TUR", aliases: ["bt"],
      seasons: { 2027: { primary: "#194236", secondary: "#F3CD4C", atmosphere: "#27865C", tintStrength: 35, opticalScale: 1.44, opticalShiftY: 4.5,
        ...artwork("2027/opponents/Turtles/turtles-mongram", ["svg"], ["svg"]) } } },
    { id: "sheraden-wolves", key: "wolves", name: "Sheraden Wolves", shortName: "Wolves", abbreviation: "WOL",
      seasons: { 2027: { primary: "#367CD4", secondary: "#111820", atmosphere: "#367CD4", tintStrength: 34, opticalScale: 1.12, facing: "right",
        ...artwork("2027/opponents/Wolves/wolf-monogram", ["svg", "png"]) } } },
    { id: "brookline-pythons", key: "pythons", name: "Brookline Pythons", shortName: "Pythons", abbreviation: "PYT" },
    { id: "keystone-oaks", key: "keystone-oaks", name: "Keystone Oaks", shortName: "Keystone Oaks", abbreviation: "KEY", aliases: ["keystone"] },
    { id: "butler-buccos", key: "butler-buccos", name: "Butler Buccos", shortName: "Buccos", abbreviation: "BUC", aliases: ["butler", "buccos"] },
    { id: "ross-raiders", key: "ross-raiders", name: "Ross Raiders", shortName: "Raiders", abbreviation: "RRS", aliases: ["ross", "raiders"] }
  ];
  const brandIndex = new Map();
  for (const team of brands) {
    const legacy = OPPONENT_IMAGE_KEYS.find(entry => entry.key === team.key);
    if (legacy || team.key === "lions") team.legacy ??= "assets/team-logos/" + team.key + ".png";
    const names = [team.id, team.key, team.name, team.shortName, team.abbreviation, ...(team.aliases || []), ...(legacy?.aliases || [])];
    for (const name of names) brandIndex.set(normalizeOpponentName(name), team);
  }

  function teamBrand(name, side = "opponent", season = 2027) {
    const team = brandIndex.get(side === "lions" ? "lions" : normalizeOpponentName(name));
    const year = String(season).slice(0, 4);
    const art = team?.seasons?.[year] || {};
    const atmosphere = team?.key === "lions" ? oakmontGold : art.atmosphere || neutral;
    const sources = [art.svg, art.png].filter(asset => asset?.approved).map(asset => asset.path);
    if (team?.legacy) sources.push(team.legacy);
    const initials = normalizeOpponentName(name).split(" ").map(word => word[0]).join("").slice(0, 3);
    return {
      id: team?.id || "", key: team?.key || "", name: team?.name || String(name || "Unknown"),
      abbreviation: team?.abbreviation || initials.toUpperCase() || "?",
      shortName: team?.shortName || String(name || "Unknown"),
      ...art, atmosphere, accent: atmosphere, tintStrength: art.tintStrength ?? 42,
      sources, logo: sources[0] || "", legacy: team?.legacy || "",
      fallback: !sources.length ? "initials" : sources[0] === team?.legacy ? "legacy" : ""
    };
  }

  // A surrounding label supplies the accessible name for decorative marks.
  function logoMarkup(brand, position = "") {
    if (!brand.logo) return '<span aria-hidden="true">' + brand.abbreviation + '</span>';
    const size = position && brand.opticalScale
      ? ' style="--mark-scale:' + brand.opticalScale + ';--mark-shift:' + (brand.opticalShiftY || 0) + '%"' : "";
    const mirror = brand.facing === position && position && brand.logo !== brand.legacy;
    return '<img alt=""' + size + ' class="team-mark' + (size ? " team-mark-scaled" : "") + (mirror ? ' team-mark-mirrored' : '') +
      '" src="' + brand.logo + '" data-team-id="' + brand.id +
      '" data-initials="' + brand.abbreviation + '" data-backups="' + brand.sources.slice(1).join(" ") + '">';
  }

  function fallbackLogo(img) {
    if (!img.matches?.("img.team-mark")) return false;
    const [next, ...rest] = img.dataset.backups.split(" ");
    if (next) {
      img.dataset.backups = rest.join(" ");
      if (next.startsWith("assets/team-logos/")) img.classList.remove("team-mark-mirrored");
      img.src = next;
    } else {
      const label = img.ownerDocument.createElement("span");
      label.setAttribute("aria-hidden", "true");
      label.textContent = img.dataset.initials;
      img.replaceWith(label);
    }
    return true;
  }

  global.MatchupImages = {
    directoryEntries: () => brands.map(t=>({id:t.id,aliases:[...new Set([t.key,...t.aliases||[],
      ...(OPPONENT_IMAGE_KEYS.find(item=>item.key===t.key)?.aliases||[])])]})),
    // Resolve the published directory at render time, independently of the game date.
    displayBrand(name, side) {
      const brand = global.MatchupImages.teamBrand(name, side);
      const sources = brand.sources.filter(path => !path.includes("assets/team-logos/"));
      return {...brand, sources, logo:sources[0] || "", fallback:sources.length ? "" : "initials"};
    },
    teamBrand, logoMarkup, fallbackLogo, brandIds: brands.map(team => team.id),
    fallback: MATCHUP_IMAGE_FALLBACK,
    getMatchupImage,
    getNightMatchupImage,
    getTeamLogo,
    opponentImageKey,
    knownOpponents: OPPONENT_IMAGE_KEYS.map((entry) => entry.label),
    normalizeOpponentName
  };
})(window);

;
// ---- supabase-storage.js
(function initScorebookSupabaseStorage(global) {
  const NEWS_IMAGE_BUCKET = "news-images";
  const NEWS_ARTICLE_COLUMNS = [
    "id",
    "title",
    "summary",
    "body_html",
    "category",
    "game_id",
    "article_date",
    "image_url",
    "thumbnail_url",
    "image_path",
    "thumbnail_path",
    "created_at",
    "updated_at"
  ].join(",");
  const NEWS_ARTICLE_FULL_COLUMNS = `${NEWS_ARTICLE_COLUMNS},image_data_url,metadata`;
  const NEWS_ARTICLE_LEGACY_COLUMNS = [
    "id",
    "title",
    "summary",
    "body_html",
    "category",
    "game_id",
    "article_date",
    "created_at",
    "updated_at"
  ].join(",");
  const NEWS_ARTICLE_LEGACY_FULL_COLUMNS = `${NEWS_ARTICLE_LEGACY_COLUMNS},image_data_url,metadata`;
  const FINANCIAL_PLAN_COLUMNS = [
    "id",
    "season",
    "charges",
    "custom_fees",
    "expense_payments",
    "transactions",
    "players",
    "notes",
    "metadata",
    "created_at",
    "updated_at"
  ].join(",");

  function deepClone(value) {
    if (value === undefined || value === null) return value;
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function getClient() {
    return global.ScorebookSupabase?.getClient?.() || null;
  }

  function isReady() {
    return Boolean(getClient());
  }

  function currentSeasonValue() {
    return new Date().getFullYear();
  }

  function normalizePositions(positions) {
    if (Array.isArray(positions)) {
      return positions
        .map((position) => String(position).trim().toUpperCase())
        .map((position) => (position === "UTIL" ? "UTL" : position))
        .filter(Boolean);
    }
    return String(positions || "UTL")
      .split(/[|,]/)
      .map((position) => position.trim().toUpperCase())
      .map((position) => (position === "UTIL" ? "UTL" : position))
      .filter(Boolean);
  }

  function rosterPlayerFromRow(row) {
    if (!row?.id) return null;
    const positions = normalizePositions(row.positions);
    const bats = String(row.bats || "R").trim().toUpperCase();
    return {
      id: row.id,
      name: String(row.name || "").trim(),
      number: String(row.jersey_number || "").trim(),
      positions,
      primaryPosition: String(row.primary_position || positions[0] || "UTL").trim().toUpperCase(),
      bats,
      throws: String(row.throws || bats || "R").trim().toUpperCase(),
      height: String(row.height || "").trim(),
      weight: String(row.weight || "").trim(),
      active: row.active !== false,
      grades: row.grades && typeof row.grades === "object" ? deepClone(row.grades) : {}
    };
  }

  function buildRosterPlayerRow(player, index = 0, rosterVersion = "") {
    const positions = normalizePositions(player?.positions);
    const bats = String(player?.bats || "R").trim().toUpperCase();
    return {
      id: player.id,
      team_id: "lions",
      roster_version: String(rosterVersion || ""),
      name: String(player?.name || "").trim(),
      jersey_number: String(player?.number || "").trim(),
      positions,
      primary_position: String(player?.primaryPosition || positions[0] || "UTL").trim().toUpperCase(),
      bats,
      throws: String(player?.throws || bats || "R").trim().toUpperCase(),
      height: String(player?.height || "").trim(),
      weight: String(player?.weight || "").trim(),
      active: player?.active !== false,
      grades: deepClone(player?.grades || {}),
      sort_order: index,
      metadata: {
        updated_from: "scorebook-app"
      }
    };
  }

  function isMissingTableError(error, tableName) {
    if (!error) return false;
    const text = `${error.code || ""} ${error.message || ""} ${error.details || ""}`.toLowerCase();
    const table = String(tableName || "").toLowerCase();
    return text.includes("42p01")
      || text.includes("pgrst205")
      || (table && text.includes(table) && (text.includes("could not find") || text.includes("does not exist")));
  }

  function isMissingColumnError(error, columnName) {
    if (!error) return false;
    const text = `${error.code || ""} ${error.message || ""} ${error.details || ""}`.toLowerCase();
    const column = String(columnName || "").toLowerCase();
    return Boolean(column) && text.includes(column) && (
      text.includes("could not find")
      || text.includes("column")
      || text.includes("schema cache")
      || text.includes("pgrst204")
    );
  }

  function isMissingRoutineError(error, routineName) {
    if (!error) return false;
    const text = `${error.code || ""} ${error.message || ""} ${error.details || ""}`.toLowerCase();
    const routine = String(routineName || "").toLowerCase();
    return text.includes("42883")
      || text.includes("pgrst202")
      || (routine && text.includes(routine) && (text.includes("could not find") || text.includes("does not exist")));
  }

  function isFinalGameStatus(status) {
    return status === "completed" || status === "final";
  }

  function isFinalGameData(game) {
    return Boolean(game && (isFinalGameStatus(game.status) || game.quickScored === true));
  }

  function normalizeHighlightCategoryList(categories, fallbackCategory = "") {
    const source = Array.isArray(categories)
      ? [...categories]
      : String(categories || "")
        .split(/[|,]/)
        .map((category) => category.trim())
        .filter(Boolean);
    if (fallbackCategory) source.unshift(fallbackCategory);
    const seen = new Set();
    return source
      .map((category) => String(category || "").trim())
      .filter((category) => {
        if (!category || seen.has(category)) return false;
        seen.add(category);
        return true;
      });
  }

  function isPostponedGameData(game) {
    return Boolean(game && game.status === "postponed");
  }

  function timestampValue(value) {
    const time = Date.parse(String(value || ""));
    return Number.isFinite(time) ? time : 0;
  }

  function gameResumedAfterPostponed(game, postponedGame) {
    return timestampValue(game?.resumedFromPostponedAt) > timestampValue(postponedGame?.postponedAt);
  }

  function postponedGameBlocksIncoming(existingGame, incomingGame) {
    return Boolean(
      isPostponedGameData(existingGame)
      && !isPostponedGameData(incomingGame)
      && !gameResumedAfterPostponed(incomingGame, existingGame)
    );
  }

  function shouldUseLocalGameOverRemote(localGame, remoteGame) {
    if (!remoteGame) return true;
    if (isFinalGameData(remoteGame) && !isFinalGameData(localGame)) return false;
    if (isFinalGameData(localGame) && !isFinalGameData(remoteGame)) return true;
    if (postponedGameBlocksIncoming(remoteGame, localGame)) return false;
    if (postponedGameBlocksIncoming(localGame, remoteGame)) return true;
    return localGame?.status === "active";
  }

  function rowRepresentsFinalGame(row) {
    return Boolean(row?.is_final || isFinalGameStatus(row?.status) || isFinalGameData(row?.game_data));
  }

  function hasMeaningfulPlayoffBracket(bracket = null) {
    if (!bracket || typeof bracket !== "object") return false;
    const directMatchups = Array.isArray(bracket.matchups) ? bracket.matchups : [];
    const roundMatchups = Array.isArray(bracket.rounds)
      ? bracket.rounds.flatMap((round) => Array.isArray(round?.matchups) ? round.matchups : [])
      : [];
    return [...directMatchups, ...roundMatchups].some((matchup) => {
      if (!matchup || typeof matchup !== "object") return false;
      return Boolean(
        matchup.matchupCode
        || matchup.matchup_code
        || matchup.label
        || matchup.teamA
        || matchup.team_a
        || matchup.teamB
        || matchup.team_b
        || matchup.linkedGameId
        || matchup.linked_game_id
        || matchup.isBye
        || matchup.is_bye
        || matchup.slotA
        || matchup.slotB
      );
    });
  }

  function buildAppStateRow(state) {
    const deletedGameTombstones = deepClone(state?.deletedGameTombstones || {});
    const currentGameIds = Array.isArray(state?.games)
      ? state.games.map((game) => game?.id).filter(Boolean).filter((gameId) => !deletedGameTombstones[gameId])
      : [];
    return {
      id: "primary",
      roster: deepClone(state?.roster || []),
      lineup: deepClone(state?.lineup || []),
      roster_version: state?.rosterVersion ?? null,
      active_game_id: state?.activeGameId || "",
      metadata: {
        updated_from: "scorebook-app",
        games_count: currentGameIds.length,
        current_game_ids: currentGameIds,
        deleted_game_tombstones: deletedGameTombstones,
        season_storylines: deepClone(state?.seasonStorylines || []),
        season_storyline_settings: deepClone(state?.seasonStorylineSettings || { automaticEnabled: true }),
        playoff_bracket: hasMeaningfulPlayoffBracket(state?.playoffBracket)
          ? deepClone(state.playoffBracket)
          : null
      }
    };
  }

  function buildGameRow(game) {
    return {
      id: game.id,
      opponent: game.opponent || "Opponent",
      game_date: game.date || null,
      game_time: game.time || "",
      status: isFinalGameData(game) ? "completed" : game.status || "scheduled",
      lions_side: game.lionsSide || "away",
      is_final: isFinalGameData(game),
      game_data: deepClone(game)
    };
  }

  function highlightFromRow(row) {
    if (!row?.id || !row?.game_id) return null;
    const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
    const categories = normalizeHighlightCategoryList(row.categories || metadata.categories || metadata.highlight_categories, row.category || metadata.category || metadata.highlight_category || "");
    const playerIds = Array.isArray(row.player_ids)
      ? row.player_ids.map((id) => String(id || "").trim()).filter(Boolean)
      : [];
    const hasSeasonFeaturedColumn = Object.prototype.hasOwnProperty.call(row, "season_featured");
    return {
      id: String(row.id || "").trim(),
      gameId: String(row.game_id || "").trim(),
      youtubeUrl: String(row.youtube_url || "").trim(),
      youtubeVideoId: String(row.youtube_video_id || "").trim(),
      title: String(row.title || "").trim(),
      description: String(row.description || "").trim(),
      category: categories[0] || "",
      categories,
      featured: Boolean(row.featured || metadata.featured),
      seasonFeatured: hasSeasonFeaturedColumn
        ? row.season_featured === true
        : Boolean(metadata.season_featured || metadata.seasonFeatured),
      inning: String(row.inning || "").trim(),
      playType: String(row.play_type || "").trim(),
      playerIds,
      createdAt: row.created_at || "",
      updatedAt: row.updated_at || ""
    };
  }

  function buildHighlightRow(highlight) {
    const categories = normalizeHighlightCategoryList(highlight?.categories || highlight?.highlight_categories || highlight?.tags, highlight?.category || highlight?.highlight_category || "");
    const category = categories[0] || "";
    return {
      id: String(highlight?.id || "").trim(),
      game_id: String(highlight?.gameId || highlight?.game_id || "").trim(),
      youtube_url: String(highlight?.youtubeUrl || highlight?.youtube_url || "").trim(),
      youtube_video_id: String(highlight?.youtubeVideoId || highlight?.youtube_video_id || "").trim(),
      title: String(highlight?.title || "").trim(),
      description: String(highlight?.description || "").trim(),
      category,
      categories,
      season_featured: Boolean(highlight?.seasonFeatured || highlight?.season_featured),
      inning: String(highlight?.inning || "").trim(),
      play_type: String(highlight?.playType || highlight?.play_type || "").trim(),
      player_ids: Array.isArray(highlight?.playerIds)
        ? highlight.playerIds.map((id) => String(id || "").trim()).filter(Boolean)
        : [],
      metadata: {
        updated_from: "scorebook-app",
        category,
        categories,
        season_featured: Boolean(highlight?.seasonFeatured || highlight?.season_featured)
      }
    };
  }

  function newsArticleFromRow(row) {
    if (!row?.id) return null;
    return {
      id: String(row.id || "").trim(),
      title: String(row.title || "").trim(),
      summary: String(row.summary || "").trim(),
      bodyHtml: String(row.body_html || "").trim(),
      category: String(row.category || "Team News").trim(),
      gameId: String(row.game_id || "").trim(),
      date: row.article_date || "",
      imageUrl: String(row.image_url || "").trim(),
      thumbnailUrl: String(row.thumbnail_url || "").trim(),
      imagePath: String(row.image_path || "").trim(),
      thumbnailPath: String(row.thumbnail_path || "").trim(),
      imageDataUrl: String(row.image_data_url || "").trim(),
      createdAt: row.created_at || "",
      updatedAt: row.updated_at || ""
    };
  }

  function buildNewsArticleRow(article) {
    const articleDate = String(article?.date || article?.article_date || "").trim();
    const imageUrl = String(article?.imageUrl || article?.image_url || "").trim();
    const thumbnailUrl = String(article?.thumbnailUrl || article?.thumbnail_url || imageUrl).trim();
    return {
      id: String(article?.id || "").trim(),
      title: String(article?.title || "").trim(),
      summary: String(article?.summary || "").trim(),
      body_html: String(article?.bodyHtml || article?.body_html || "").trim(),
      category: String(article?.category || "Team News").trim(),
      game_id: String(article?.gameId || article?.game_id || "").trim(),
      article_date: articleDate || null,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl,
      image_path: String(article?.imagePath || article?.image_path || "").trim(),
      thumbnail_path: String(article?.thumbnailPath || article?.thumbnail_path || "").trim(),
      image_data_url: "",
      metadata: {
        updated_from: "scorebook-app"
      }
    };
  }

  function financialPlanFromRow(row) {
    if (!row?.id) return null;
    return {
      id: String(row.id || "").trim(),
      season: String(row.season || "").trim(),
      charges: row.charges && typeof row.charges === "object" ? deepClone(row.charges) : {},
      customFees: Array.isArray(row.custom_fees) ? deepClone(row.custom_fees) : [],
      expensePayments: Array.isArray(row.expense_payments) ? deepClone(row.expense_payments) : [],
      transactions: Array.isArray(row.transactions) ? deepClone(row.transactions) : [],
      players: Array.isArray(row.players) ? deepClone(row.players) : [],
      notes: String(row.notes || "").trim(),
      metadata: row.metadata && typeof row.metadata === "object" ? deepClone(row.metadata) : {},
      createdAt: String(row.created_at || "").trim(),
      updatedAt: String(row.updated_at || "").trim()
    };
  }

  function buildFinancialPlanRow(plan = {}) {
    const season = Number.parseInt(String(plan.season || currentSeasonValue()), 10) || currentSeasonValue();
    return {
      id: String(plan.id || `finance-${season}`).trim(),
      season,
      charges: plan.charges && typeof plan.charges === "object" ? deepClone(plan.charges) : {},
      custom_fees: Array.isArray(plan.customFees || plan.custom_fees) ? deepClone(plan.customFees || plan.custom_fees) : [],
      expense_payments: Array.isArray(plan.expensePayments || plan.expense_payments) ? deepClone(plan.expensePayments || plan.expense_payments) : [],
      transactions: Array.isArray(plan.transactions || plan.transaction_history) ? deepClone(plan.transactions || plan.transaction_history) : [],
      players: Array.isArray(plan.players) ? deepClone(plan.players) : [],
      notes: String(plan.notes || "").trim(),
      metadata: {
        ...(plan.metadata && typeof plan.metadata === "object" ? deepClone(plan.metadata) : {}),
        updated_from: "scorebook-app"
      }
    };
  }

  function safeTournamentKey(value = "", fallback = "item") {
    return String(value || fallback)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || fallback;
  }

  function maybeInteger(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.trunc(number) : null;
  }

  function maybeScore(value) {
    if (value === "" || value === undefined || value === null) return null;
    return maybeInteger(value);
  }

  function normalizeTournamentSource(source = {}, fallback = {}) {
    const raw = source && typeof source === "object" ? source : {};
    const textSource = typeof source === "string" ? String(source || "").trim() : "";
    const type = String(raw.type || raw.sourceType || fallback.type || "").trim().toLowerCase();
    const seed = maybeInteger(raw.seed ?? raw.sourceSeed ?? fallback.seed);
    const matchupCode = String(raw.matchupCode || raw.sourceMatchupCode || raw.matchup_code || fallback.matchupCode || "").trim().toUpperCase();
    const teamName = String(raw.teamName || raw.displayName || raw.name || fallback.teamName || textSource || "").trim();
    const teamId = String(raw.teamId || raw.sourceTeamId || fallback.teamId || (teamName ? safeTournamentKey(teamName, "") : "")).trim();
    if (type === "seed" || seed) {
      return {
        type: "seed",
        seed,
        teamId: teamId || "",
        matchupCode: "",
        label: String(raw.label || fallback.label || (seed ? `#${seed} Seed` : "Seed")).trim()
      };
    }
    if (type === "winner" || /^winner\s+/i.test(textSource)) {
      const sourceCode = matchupCode || textSource.replace(/^winner\s+/i, "").trim().toUpperCase();
      return {
        type: "winner",
        seed: null,
        teamId: "",
        matchupCode: sourceCode,
        label: String(raw.label || fallback.label || `Winner ${sourceCode || "TBD"}`).trim()
      };
    }
    if (type === "loser" || /^loser\s+/i.test(textSource)) {
      const sourceCode = matchupCode || textSource.replace(/^loser\s+/i, "").trim().toUpperCase();
      return {
        type: "loser",
        seed: null,
        teamId: "",
        matchupCode: sourceCode,
        label: String(raw.label || fallback.label || `Loser ${sourceCode || "TBD"}`).trim()
      };
    }
    if (type === "qualifier") {
      return {
        type: "qualifier",
        seed: null,
        teamId: "",
        matchupCode: "",
        label: String(raw.label || fallback.label || "Qualifier").trim()
      };
    }
    if (teamName) {
      return {
        type: "team",
        seed: null,
        teamId: teamId || safeTournamentKey(teamName),
        matchupCode: "",
        label: String(raw.label || fallback.label || teamName).trim()
      };
    }
    return {
      type: "tbd",
      seed: null,
      teamId: "",
      matchupCode: "",
      label: String(raw.label || fallback.label || "TBD").trim()
    };
  }

  function tournamentMatchupCode(matchup = {}, index = 0) {
    return String(matchup.matchupCode || matchup.matchup_code || matchup.code || matchup.label || `G-${index + 1}`)
      .trim()
      .toUpperCase();
  }

  function tournamentMatchupRowId(tournamentId, matchup = {}, index = 0) {
    const code = tournamentMatchupCode(matchup, index);
    return `${String(tournamentId || "primary-playoff-bracket").trim()}:${safeTournamentKey(code, `game-${index + 1}`)}`;
  }

  function buildTournamentRow(bracket = {}) {
    const season = maybeInteger(bracket.season) || currentSeasonValue();
    const status = String(bracket.status || (bracket.isPublic ? "published" : "draft")).trim() || "draft";
    return {
      id: String(bracket.id || "primary-playoff-bracket").trim(),
      name: String(bracket.name || bracket.title || `${season} AA Championship Series`).trim(),
      season,
      division: String(bracket.division || "AA").trim(),
      tournament_type: String(bracket.tournamentType || bracket.tournament_type || bracket.format || "double-elimination").trim(),
      status,
      starts_at: String(bracket.startsAt || bracket.starts_at || "").trim() || null,
      ends_at: String(bracket.endsAt || bracket.ends_at || "").trim() || null,
      is_public: bracket.isPublic === undefined ? status === "published" : Boolean(bracket.isPublic),
      championship_format: String(bracket.championshipFormat || bracket.championship_format || "Best of 3").trim(),
      description: String(bracket.description || "").trim(),
      template_id: String(bracket.templateId || bracket.template_id || "").trim(),
      metadata: {
        updated_from: "scorebook-app",
        title: String(bracket.title || bracket.name || `${season} AA Championship Series`).trim(),
        subtitle: String(bracket.subtitle || "").trim(),
        format: String(bracket.format || bracket.tournamentType || bracket.tournament_type || "double-elimination").trim(),
        updatedAt: String(bracket.updatedAt || bracket.updated_at || "").trim()
      }
    };
  }

  function buildTournamentEntryRows(bracket = {}) {
    const tournamentId = String(bracket.id || "primary-playoff-bracket").trim();
    return (Array.isArray(bracket.entries) ? bracket.entries : [])
      .map((entry, index) => {
        const seed = maybeInteger(entry.seed) || index + 1;
        const teamName = String(entry.teamName || entry.name || entry.displayNameOverride || entry.display_name_override || `#${seed} Seed`).trim();
        const teamId = String(entry.teamId || entry.team_id || safeTournamentKey(teamName || `seed-${seed}`)).trim();
        return {
          id: String(entry.id || `${tournamentId}:seed-${seed}`).trim(),
          tournament_id: tournamentId,
          team_id: teamId,
          seed,
          display_name_override: String(entry.displayNameOverride || entry.display_name_override || teamName).trim(),
          entry_status: String(entry.entryStatus || entry.entry_status || "active").trim(),
          metadata: {
            updated_from: "scorebook-app",
            teamName,
            source_entry: deepClone(entry)
          }
        };
      })
      .filter((row) => row.tournament_id && row.seed);
  }

  function buildTournamentMatchupRows(bracket = {}) {
    const tournamentId = String(bracket.id || "primary-playoff-bracket").trim();
    const matchups = Array.isArray(bracket.matchups) ? bracket.matchups : [];
    const codeToRowId = new Map(matchups.map((matchup, index) => [tournamentMatchupCode(matchup, index), tournamentMatchupRowId(tournamentId, matchup, index)]));
    return matchups
      .map((matchup, index) => {
        const code = tournamentMatchupCode(matchup, index);
        const homeSource = normalizeTournamentSource(matchup.slotA || matchup.homeSource || matchup.home_source, {
          seed: matchup.seedA || matchup.seed_a,
          teamName: matchup.teamA || matchup.team_a,
          label: matchup.sourceLabelA || matchup.source_label_a
        });
        const awaySource = normalizeTournamentSource(matchup.slotB || matchup.awaySource || matchup.away_source, {
          seed: matchup.seedB || matchup.seed_b,
          teamName: matchup.teamB || matchup.team_b,
          label: matchup.sourceLabelB || matchup.source_label_b
        });
        const winnerDestinationCode = String(matchup.winnerDestination || matchup.winner_destination || "").trim().toUpperCase();
        const loserDestinationCode = String(matchup.loserDestination || matchup.loser_destination || "").trim().toUpperCase();
        return {
          id: tournamentMatchupRowId(tournamentId, matchup, index),
          tournament_id: tournamentId,
          matchup_code: code,
          bracket_section: String(matchup.bracketSection || matchup.bracket_section || matchup.bracketSide || matchup.bracket_side || "winners").trim(),
          round_number: maybeInteger(matchup.roundNumber || matchup.round_number || matchup.round || matchup.order) || 1,
          display_order: maybeInteger(matchup.displayOrder || matchup.display_order || matchup.order) || index + 1,
          scheduled_at: null,
          date_label: String(matchup.dateLabel || matchup.date_label || "").trim(),
          time_label: String(matchup.timeLabel || matchup.time_label || "").trim(),
          location: String(matchup.location || "").trim(),
          status: String(matchup.status || (matchup.isBye ? "bye" : "scheduled")).trim(),
          series_best_of: maybeInteger(matchup.seriesBestOf || matchup.series_best_of) || 1,
          series_game_number: maybeInteger(matchup.seriesGameNumber || matchup.series_game_number) || 1,
          home_source_type: homeSource.type,
          home_source_seed: homeSource.seed,
          home_source_team_id: homeSource.teamId || null,
          home_source_matchup_id: homeSource.matchupCode ? (codeToRowId.get(homeSource.matchupCode) || null) : null,
          home_source_outcome: homeSource.type === "winner" || homeSource.type === "loser" ? homeSource.type : "",
          away_source_type: awaySource.type,
          away_source_seed: awaySource.seed,
          away_source_team_id: awaySource.teamId || null,
          away_source_matchup_id: awaySource.matchupCode ? (codeToRowId.get(awaySource.matchupCode) || null) : null,
          away_source_outcome: awaySource.type === "winner" || awaySource.type === "loser" ? awaySource.type : "",
          resolved_home_team_id: homeSource.teamId || null,
          resolved_away_team_id: awaySource.teamId || null,
          home_score: maybeScore(matchup.scoreA ?? matchup.score_a),
          away_score: maybeScore(matchup.scoreB ?? matchup.score_b),
          winner_team_id: matchup.winner === "A" || matchup.winnerSide === "A" ? homeSource.teamId || null : matchup.winner === "B" || matchup.winnerSide === "B" ? awaySource.teamId || null : null,
          loser_team_id: matchup.winner === "A" || matchup.winnerSide === "A" ? awaySource.teamId || null : matchup.winner === "B" || matchup.winnerSide === "B" ? homeSource.teamId || null : null,
          winner_destination_matchup_id: winnerDestinationCode ? (codeToRowId.get(winnerDestinationCode) || null) : null,
          winner_destination_slot: String(matchup.winnerDestinationSlot || matchup.winner_destination_slot || "").trim().toUpperCase(),
          loser_destination_matchup_id: loserDestinationCode ? (codeToRowId.get(loserDestinationCode) || null) : null,
          loser_destination_slot: String(matchup.loserDestinationSlot || matchup.loser_destination_slot || "").trim().toUpperCase(),
          linked_game_id: String(matchup.linkedGameId || matchup.linked_game_id || matchup.gameId || "").trim() || null,
          notes: String(matchup.note || matchup.notes || "").trim(),
          metadata: {
            updated_from: "scorebook-app",
            matchup: deepClone(matchup),
            homeSource,
            awaySource
          }
        };
      })
      .filter((row) => row.tournament_id && row.matchup_code);
  }

  function tournamentSourceFromRow(row = {}, prefix = "home") {
    const type = String(row[`${prefix}_source_type`] || "tbd").trim();
    const seed = maybeInteger(row[`${prefix}_source_seed`]);
    const teamId = String(row[`${prefix}_source_team_id`] || "").trim();
    const outcome = String(row[`${prefix}_source_outcome`] || "").trim();
    const sourceMatchupId = String(row[`${prefix}_source_matchup_id`] || "").trim();
    const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
    const metadataSource = prefix === "home" ? metadata.homeSource : metadata.awaySource;
    if (metadataSource && typeof metadataSource === "object") return deepClone(metadataSource);
    if ((type === "winner" || outcome === "winner") && sourceMatchupId) return { type: "winner", matchupCode: sourceMatchupId.split(":").pop()?.toUpperCase() || "", label: `Winner ${sourceMatchupId}` };
    if ((type === "loser" || outcome === "loser") && sourceMatchupId) return { type: "loser", matchupCode: sourceMatchupId.split(":").pop()?.toUpperCase() || "", label: `Loser ${sourceMatchupId}` };
    if (type === "seed" || seed) return { type: "seed", seed, teamId, label: seed ? `#${seed} Seed` : "Seed" };
    if (teamId) return { type: "team", teamId, teamName: "", label: teamId };
    return { type: type || "tbd", label: "TBD" };
  }

  function playoffBracketFromTournamentRows(tournamentRow, entryRows = [], matchupRows = []) {
    if (!tournamentRow?.id) return null;
    const metadata = tournamentRow.metadata && typeof tournamentRow.metadata === "object" ? tournamentRow.metadata : {};
    const entries = (Array.isArray(entryRows) ? entryRows : [])
      .filter((row) => row?.tournament_id === tournamentRow.id)
      .map((row) => ({
        id: String(row.id || "").trim(),
        teamId: String(row.team_id || "").trim(),
        teamName: String(row.metadata?.teamName || row.display_name_override || row.team_id || "").trim(),
        seed: maybeInteger(row.seed) || 0,
        displayNameOverride: String(row.display_name_override || "").trim(),
        entryStatus: String(row.entry_status || "active").trim()
      }))
      .filter((entry) => entry.seed)
      .sort((left, right) => left.seed - right.seed);
    const entriesByTeamId = new Map(entries.map((entry) => [entry.teamId, entry]).filter(([teamId]) => Boolean(teamId)));
    const entriesBySeed = new Map(entries.map((entry) => [entry.seed, entry]));
    const teamNameForSource = (source) => {
      if (!source || typeof source !== "object") return "";
      if (source.teamName) return source.teamName;
      if (source.seed && entriesBySeed.has(source.seed)) return entriesBySeed.get(source.seed).teamName;
      if (source.teamId && entriesByTeamId.has(source.teamId)) return entriesByTeamId.get(source.teamId).teamName;
      return "";
    };
    const matchups = (Array.isArray(matchupRows) ? matchupRows : [])
      .filter((row) => row?.tournament_id === tournamentRow.id)
      .map((row, index) => {
        const rowMetadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
        const sourceMatchup = rowMetadata.matchup && typeof rowMetadata.matchup === "object" ? rowMetadata.matchup : {};
        const homeSource = tournamentSourceFromRow(row, "home");
        const awaySource = tournamentSourceFromRow(row, "away");
        const teamA = String(sourceMatchup.teamA || sourceMatchup.team_a || teamNameForSource(homeSource)).trim();
        const teamB = String(sourceMatchup.teamB || sourceMatchup.team_b || teamNameForSource(awaySource)).trim();
        const winnerSide = String(sourceMatchup.winnerSide || sourceMatchup.winner || "").trim().toUpperCase();
        return {
          ...deepClone(sourceMatchup),
          id: String(sourceMatchup.id || row.id || "").trim(),
          matchupCode: String(row.matchup_code || sourceMatchup.matchupCode || sourceMatchup.label || `G-${index + 1}`).trim(),
          label: String(sourceMatchup.label || row.matchup_code || "").trim(),
          bracketSection: String(row.bracket_section || sourceMatchup.bracketSection || sourceMatchup.bracketSide || "winners").trim(),
          bracketSide: String(row.bracket_section || sourceMatchup.bracketSide || sourceMatchup.bracketSection || "winners").trim(),
          roundNumber: maybeInteger(row.round_number) || maybeInteger(sourceMatchup.roundNumber) || 1,
          displayOrder: maybeInteger(row.display_order) || maybeInteger(sourceMatchup.displayOrder) || index + 1,
          order: maybeInteger(row.display_order) || maybeInteger(sourceMatchup.order) || index + 1,
          dateLabel: String(row.date_label || sourceMatchup.dateLabel || "").trim(),
          timeLabel: String(row.time_label || sourceMatchup.timeLabel || "").trim(),
          location: String(row.location || sourceMatchup.location || "").trim(),
          status: String(row.status || sourceMatchup.status || "scheduled").trim(),
          seriesBestOf: maybeInteger(row.series_best_of) || maybeInteger(sourceMatchup.seriesBestOf) || 1,
          seriesGameNumber: maybeInteger(row.series_game_number) || maybeInteger(sourceMatchup.seriesGameNumber) || 1,
          slotA: homeSource,
          slotB: awaySource,
          teamA,
          seedA: sourceMatchup.seedA || homeSource.seed || "",
          sourceLabelA: sourceMatchup.sourceLabelA || homeSource.label || "",
          scoreA: row.home_score === null || row.home_score === undefined ? String(sourceMatchup.scoreA || "") : String(row.home_score),
          teamB,
          seedB: sourceMatchup.seedB || awaySource.seed || "",
          sourceLabelB: sourceMatchup.sourceLabelB || awaySource.label || "",
          scoreB: row.away_score === null || row.away_score === undefined ? String(sourceMatchup.scoreB || "") : String(row.away_score),
          winner: winnerSide,
          winnerSide,
          winnerDestination: String(sourceMatchup.winnerDestination || "").trim(),
          winnerDestinationSlot: String(row.winner_destination_slot || sourceMatchup.winnerDestinationSlot || "").trim(),
          loserDestination: String(sourceMatchup.loserDestination || "").trim(),
          loserDestinationSlot: String(row.loser_destination_slot || sourceMatchup.loserDestinationSlot || "").trim(),
          linkedGameId: String(row.linked_game_id || sourceMatchup.linkedGameId || "").trim(),
          note: String(row.notes || sourceMatchup.note || "").trim()
        };
      })
      .sort((left, right) => (left.roundNumber - right.roundNumber) || (left.displayOrder - right.displayOrder));
    return {
      id: String(tournamentRow.id || "").trim(),
      name: String(tournamentRow.name || "").trim(),
      title: String(metadata.title || tournamentRow.name || "").trim(),
      subtitle: String(metadata.subtitle || tournamentRow.description || "").trim(),
      description: String(tournamentRow.description || "").trim(),
      season: String(tournamentRow.season || "").trim(),
      division: String(tournamentRow.division || "AA").trim(),
      tournamentType: String(tournamentRow.tournament_type || metadata.format || "double-elimination").trim(),
      format: String(metadata.format || tournamentRow.tournament_type || "double-elimination").trim(),
      templateId: String(tournamentRow.template_id || "").trim(),
      status: String(tournamentRow.status || "draft").trim(),
      isPublic: Boolean(tournamentRow.is_public),
      startsAt: String(tournamentRow.starts_at || "").trim(),
      endsAt: String(tournamentRow.ends_at || "").trim(),
      championshipFormat: String(tournamentRow.championship_format || "Best of 3").trim(),
      entries,
      matchups,
      updatedAt: String(tournamentRow.updated_at || metadata.updatedAt || "").trim(),
      rounds: []
    };
  }

  function mergeRemoteSnapshot(baseState, appStateRow, gamesRows, rosterRows = [], highlightRows = [], newsRows = undefined, playoffBrackets = undefined) {
    const nextState = deepClone(baseState || {});
    const remoteMetadata = appStateRow?.metadata && typeof appStateRow.metadata === "object" ? appStateRow.metadata : {};
    const remoteDeletedGameTombstones = remoteMetadata.deleted_game_tombstones && typeof remoteMetadata.deleted_game_tombstones === "object"
      ? deepClone(remoteMetadata.deleted_game_tombstones)
      : {};
    nextState.deletedGameTombstones = deepClone(remoteDeletedGameTombstones);
    if (Array.isArray(playoffBrackets) && playoffBrackets.length) {
      const metadataBracketId = String(remoteMetadata.playoff_bracket?.id || "").trim();
      nextState.playoffBracket = deepClone(playoffBrackets.find((bracket) => bracket.id === metadataBracketId) || playoffBrackets[0]);
    } else if (remoteMetadata.playoff_bracket && typeof remoteMetadata.playoff_bracket === "object") {
      nextState.playoffBracket = deepClone(remoteMetadata.playoff_bracket);
    }
    nextState.seasonStorylines = Array.isArray(remoteMetadata.season_storylines)
      ? deepClone(remoteMetadata.season_storylines)
      : deepClone(nextState.seasonStorylines || []);
    nextState.seasonStorylineSettings = remoteMetadata.season_storyline_settings && typeof remoteMetadata.season_storyline_settings === "object"
      ? deepClone(remoteMetadata.season_storyline_settings)
      : deepClone(nextState.seasonStorylineSettings || { automaticEnabled: true });
    if (Array.isArray(newsRows)) {
      nextState.newsArticles = newsRows.map(newsArticleFromRow).filter((article) => article?.id);
    } else {
      nextState.newsArticles = Array.isArray(remoteMetadata.news_articles)
        ? deepClone(remoteMetadata.news_articles)
        : deepClone(nextState.newsArticles || []);
    }
    const rosterFromRows = Array.isArray(rosterRows)
      ? rosterRows.map(rosterPlayerFromRow).filter((player) => player?.id)
      : [];
    if (rosterFromRows.length) {
      nextState.roster = rosterFromRows;
    }
    if (appStateRow) {
      if (!rosterFromRows.length && Array.isArray(appStateRow.roster) && appStateRow.roster.length) {
        nextState.roster = deepClone(appStateRow.roster);
      }
      if (Array.isArray(appStateRow.lineup) && appStateRow.lineup.length) {
        nextState.lineup = deepClone(appStateRow.lineup);
      }
      if (appStateRow.roster_version !== undefined && appStateRow.roster_version !== null) {
        nextState.rosterVersion = appStateRow.roster_version;
      }
      if (typeof appStateRow.active_game_id === "string") {
        nextState.activeGameId = appStateRow.active_game_id;
      }
    }
    if (Array.isArray(gamesRows)) {
      const localGames = Array.isArray(nextState.games) ? nextState.games.map((game) => deepClone(game)).filter(Boolean) : [];
      const remoteGamesById = new Map(
        gamesRows
          .map((row) => {
            const game = deepClone(row.game_data || null);
            const id = row.id || game?.id || "";
            return id && game ? [id, game] : null;
          })
          .filter(Boolean)
      );
      const mergedGames = [];
      const seenIds = new Set();
      localGames.forEach((game) => {
        const gameId = game?.id || "";
        if (!gameId || seenIds.has(gameId)) return;
        const remoteGame = remoteGamesById.get(gameId);
        if (!remoteGame && nextState.deletedGameTombstones?.[gameId]) {
          seenIds.add(gameId);
          return;
        }
        if (shouldUseLocalGameOverRemote(game, remoteGame)) {
          mergedGames.push(game);
          seenIds.add(gameId);
          remoteGamesById.delete(gameId);
          return;
        }
        if (remoteGame) {
          mergedGames.push(remoteGame);
          seenIds.add(gameId);
          remoteGamesById.delete(gameId);
          return;
        }
        seenIds.add(gameId);
      });
      remoteGamesById.forEach((game, gameId) => {
        if (!gameId || seenIds.has(gameId)) return;
        mergedGames.push(game);
        seenIds.add(gameId);
      });
      nextState.games = mergedGames;
    }
    if (Array.isArray(highlightRows)) {
      nextState.highlights = highlightRows.map(highlightFromRow).filter((highlight) => highlight?.id);
    }
    return nextState;
  }

  async function fetchAppState() {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const response = await client
      .from("app_state")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();
    return response;
  }

  async function fetchGames() {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const response = await client
      .from("games")
      .select("*")
      .order("game_date", { ascending: true, nullsFirst: false })
      .order("updated_at", { ascending: false });
    return response;
  }

  async function fetchRosterPlayers() {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const response = await client
      .from("roster_players")
      .select("*")
      .eq("team_id", "lions")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true });
    if (isMissingTableError(response.error, "roster_players")) {
      return { data: [], error: null, missingTable: true };
    }
    return response;
  }

  async function fetchHighlights() {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const response = await client
      .from("game_highlights")
      .select("*")
      .order("game_id", { ascending: true })
      .order("created_at", { ascending: false });
    if (isMissingTableError(response.error, "game_highlights")) {
      return { data: [], error: null, missingTable: true };
    }
    return response;
  }

  async function fetchNewsArticles(options = {}) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const columns = options.includeLegacyImageData ? NEWS_ARTICLE_FULL_COLUMNS : NEWS_ARTICLE_COLUMNS;
    let response = await client
      .from("news_articles")
      .select(columns)
      .order("article_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (
      isMissingColumnError(response.error, "image_url")
      || isMissingColumnError(response.error, "thumbnail_url")
      || isMissingColumnError(response.error, "image_path")
      || isMissingColumnError(response.error, "thumbnail_path")
    ) {
      const legacyColumns = options.includeLegacyImageData ? NEWS_ARTICLE_LEGACY_FULL_COLUMNS : NEWS_ARTICLE_LEGACY_COLUMNS;
      response = await client
        .from("news_articles")
        .select(legacyColumns)
        .order("article_date", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
    }
    if (isMissingTableError(response.error, "news_articles")) {
      return { data: [], error: null, missingTable: true };
    }
    return response;
  }

  async function fetchFinancialPlans() {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const response = await client
      .from("season_financial_plans")
      .select(FINANCIAL_PLAN_COLUMNS)
      .order("season", { ascending: false });
    if (isMissingTableError(response.error, "season_financial_plans")) {
      return { data: [], error: null, missingTable: true };
    }
    return {
      ...response,
      data: (response.data || []).map(financialPlanFromRow).filter((plan) => plan?.id)
    };
  }

  async function fetchPlayoffBrackets() {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const tournamentsResponse = await client
      .from("tournaments")
      .select("*")
      .order("season", { ascending: false })
      .order("updated_at", { ascending: false });
    if (isMissingTableError(tournamentsResponse.error, "tournaments")) {
      return { data: [], error: null, missingTable: true };
    }
    if (tournamentsResponse.error) return { data: [], error: tournamentsResponse.error };
    const tournamentIds = (tournamentsResponse.data || []).map((row) => row.id).filter(Boolean);
    if (!tournamentIds.length) return { data: [], error: null };
    const [entriesResponse, matchupsResponse] = await Promise.all([
      client
        .from("tournament_entries")
        .select("*")
        .in("tournament_id", tournamentIds)
        .order("seed", { ascending: true }),
      client
        .from("tournament_matchups")
        .select("*")
        .in("tournament_id", tournamentIds)
        .order("bracket_section", { ascending: true })
        .order("round_number", { ascending: true })
        .order("display_order", { ascending: true })
    ]);
    const error = entriesResponse.error || matchupsResponse.error || null;
    if (isMissingTableError(error, "tournament_entries") || isMissingTableError(error, "tournament_matchups")) {
      return { data: [], error: null, missingTable: true };
    }
    if (error) return { data: [], error };
    return {
      data: (tournamentsResponse.data || [])
        .map((tournament) => playoffBracketFromTournamentRows(tournament, entriesResponse.data || [], matchupsResponse.data || []))
        .filter((bracket) => bracket?.id),
      error: null
    };
  }

  async function fetchBootstrap() {
    const [appStateResponse, rosterPlayersResponse, gamesResponse, highlightsResponse, newsArticlesResponse, playoffBracketsResponse] = await Promise.all([
      fetchAppState(),
      fetchRosterPlayers(),
      fetchGames(),
      fetchHighlights(),
      fetchNewsArticles(),
      fetchPlayoffBrackets()
    ]);
    const error = appStateResponse.error || rosterPlayersResponse.error || gamesResponse.error || highlightsResponse.error || newsArticlesResponse.error || playoffBracketsResponse.error || null;
    return {
      data: {
        appState: appStateResponse.data || null,
        rosterPlayers: rosterPlayersResponse.data || [],
        rosterPlayersMissingTable: Boolean(rosterPlayersResponse.missingTable),
        games: gamesResponse.data || [],
        highlights: highlightsResponse.data || [],
        highlightsMissingTable: Boolean(highlightsResponse.missingTable),
        newsArticles: newsArticlesResponse.data || [],
        newsArticlesMissingTable: Boolean(newsArticlesResponse.missingTable),
        playoffBrackets: playoffBracketsResponse.data || [],
        playoffBracketsMissingTable: Boolean(playoffBracketsResponse.missingTable)
      },
      error
    };
  }

  async function fetchLeagueStandings(division = "AA", season = currentSeasonValue()) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const response = await client
      .from("league_standings")
      .select("*")
      .eq("division", String(division || "AA").toUpperCase())
      .eq("season", Number(season) || currentSeasonValue())
      .order("rank", { ascending: true, nullsFirst: false })
      .order("points", { ascending: false });
    return response;
  }

  async function recordSiteVisit(visit = {}) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const response = await client.rpc("record_site_visit", {
      p_visitor_id: String(visit.visitorId || visit.visitor_id || "").trim(),
      p_session_id: String(visit.sessionId || visit.session_id || "").trim(),
      p_page_path: String(visit.pagePath || visit.page_path || "").trim(),
      p_view_name: String(visit.viewName || visit.view_name || "").trim(),
      p_device_type: String(visit.deviceType || visit.device_type || "").trim(),
      p_is_admin: Boolean(visit.isAdmin || visit.is_admin),
      p_metadata: visit.metadata && typeof visit.metadata === "object" ? visit.metadata : {}
    });
    if (isMissingRoutineError(response.error, "record_site_visit")) {
      return {
        data: null,
        error: new Error("Supabase record_site_visit function is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingFunction: true
      };
    }
    return response;
  }

  async function fetchSiteVisitSummary() {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const response = await client.rpc("get_site_visit_summary");
    if (isMissingRoutineError(response.error, "get_site_visit_summary")) {
      return {
        data: null,
        error: new Error("Supabase get_site_visit_summary function is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingFunction: true
      };
    }
    const row = Array.isArray(response.data) ? response.data[0] : response.data;
    return {
      ...response,
      data: row || {
        total_visits: 0,
        today_visits: 0,
        unique_visitors: 0,
        last_visit_at: null
      }
    };
  }

  async function upsertAppState(state) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const row = buildAppStateRow(state);
    return client
      .from("app_state")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();
  }

  async function upsertRosterPlayers(roster = [], rosterVersion = "") {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const rows = (Array.isArray(roster) ? roster : [])
      .filter((player) => player?.id)
      .map((player, index) => buildRosterPlayerRow(player, index, rosterVersion));
    if (!rows.length) return { data: [], error: null };
    const response = await client
      .from("roster_players")
      .upsert(rows, { onConflict: "id" })
      .select("id, updated_at");
    if (isMissingTableError(response.error, "roster_players")) {
      return {
        data: [],
        error: new Error("Supabase roster_players table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return response;
  }

  // Existing row only. A missing or stale version must never become an insert.
  async function saveCompletedRow(game, expected, authorized) {
    const client = getClient();
    const read = async () => {
      const {data, error} = await client.from("games").select("*").eq("id", game.id).maybeSingle();
      if (error) throw error;
      if (!data || data.id !== game.id || !data.game_data) throw Error("Game unavailable. Review the schedule.");
      return data;
    };
    const before = await read();
    // Use the stored JSON as the base. App hydration may add pitch IDs,
    // timestamps and other defaults that were never part of this correction.
    const target = game.manualRecord ? deepClone(before.game_data) : game;
    if (game.manualRecord) {
      for (const key of ["score","status","completedAt","scoringSource","manualRecord",
          "boxScoreLineEdits","pitchingStatEdits","hittingStatEdits","sync"]) target[key]=game[key];
    }
    const same = row => row.is_final && row.status === "completed" &&
      seasonControl.canonical(row.game_data) === seasonControl.canonical(target);
    // A prior attempt may have committed even if its response was lost.
    if (same(before) && before.updated_at && before.updated_at !== expected) return before;
    if (!expected || before.updated_at !== expected || postponedGameBlocksIncoming(before.game_data, game))
      throw Error("Game version changed or unavailable. Review before retrying.");
    if (!authorized()) throw Error("Session or local game changed.");
    const id=game.id;
    const payload={status:"completed",is_final:true,game_data:target};
    const {data,error} = await client.from("games").update(payload)
      .eq("id",id).eq("updated_at",expected).select("id,updated_at");
    if (error) throw error;
    if (data?.length !== 1 || data[0].id !== id) throw Error("Game update unconfirmed. Review or retry.");
    const after = await read();
    if (!same(after) || !after.updated_at || after.updated_at === expected || data[0].updated_at !== after.updated_at)
      throw Error("Game readback or revision mismatch. Review before retrying.");
    return after;
  }

  async function upsertGames(games = []) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const rows = games.filter((game) => game?.id).map(buildGameRow);
    if (!rows.length) return { data: [], error: null };
    const ids = rows.map((row) => row.id).filter(Boolean);
    const existingResponse = await client
      .from("games")
      .select("id,status,is_final,game_data")
      .in("id", ids);
    if (existingResponse.error) {
      return { data: [], error: existingResponse.error };
    }
    const finalRemoteIds = new Set(
      (existingResponse.data || [])
        .filter(rowRepresentsFinalGame)
        .map((row) => row.id)
        .filter(Boolean)
    );
    const existingGamesById = new Map(
      (existingResponse.data || [])
        .map((row) => [row.id, row.game_data])
        .filter(([id, game]) => Boolean(id && game))
    );
    const skippedFinalGameIds = [];
    const skippedPostponedGameIds = [];
    const safeRows = rows.filter((row) => {
      const blocked = finalRemoteIds.has(row.id) && !isFinalGameData(row.game_data);
      if (blocked) {
        skippedFinalGameIds.push(row.id);
        return false;
      }
      const existingGame = existingGamesById.get(row.id);
      const postponedBlocked = postponedGameBlocksIncoming(existingGame, row.game_data);
      if (postponedBlocked) {
        skippedPostponedGameIds.push(row.id);
        return false;
      }
      return true;
    });
    if (!safeRows.length) {
      return { data: [], error: null, skippedFinalGameIds, skippedPostponedGameIds };
    }
    const response = await client
      .from("games")
      .upsert(safeRows, { onConflict: "id" })
      .select("id, updated_at");
    return {
      ...response,
      skippedFinalGameIds,
      skippedPostponedGameIds
    };
  }

  async function upsertPlayoffBracket(bracket) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    if (!bracket?.id) return { data: null, error: null };
    const tournamentRow = buildTournamentRow(bracket);
    const entryRows = buildTournamentEntryRows(bracket);
    const matchupRows = buildTournamentMatchupRows(bracket);
    const missingTournamentTableError = () => ({
      data: null,
      error: new Error("Supabase tournament tables are not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
      missingTable: true
    });
    const clearReferencesResponse = await client
      .from("tournament_matchups")
      .update({
        home_source_matchup_id: null,
        away_source_matchup_id: null,
        winner_destination_matchup_id: null,
        loser_destination_matchup_id: null
      })
      .eq("tournament_id", tournamentRow.id);
    if (isMissingTableError(clearReferencesResponse.error, "tournament_matchups")) return missingTournamentTableError();
    if (clearReferencesResponse.error) return { data: null, error: clearReferencesResponse.error };
    const deleteMatchupsResponse = await client
      .from("tournament_matchups")
      .delete()
      .eq("tournament_id", tournamentRow.id);
    if (deleteMatchupsResponse.error) return { data: null, error: deleteMatchupsResponse.error };
    const deleteEntriesResponse = await client
      .from("tournament_entries")
      .delete()
      .eq("tournament_id", tournamentRow.id);
    if (isMissingTableError(deleteEntriesResponse.error, "tournament_entries")) return missingTournamentTableError();
    if (deleteEntriesResponse.error) return { data: null, error: deleteEntriesResponse.error };
    const tournamentResponse = await client
      .from("tournaments")
      .upsert(tournamentRow, { onConflict: "id" })
      .select("*")
      .single();
    if (isMissingTableError(tournamentResponse.error, "tournaments")) return missingTournamentTableError();
    if (tournamentResponse.error) return { data: null, error: tournamentResponse.error };
    const entriesResponse = entryRows.length
      ? await client.from("tournament_entries").insert(entryRows).select("*")
      : { data: [], error: null };
    if (entriesResponse.error) return { data: null, error: entriesResponse.error };
    const matchupsResponse = matchupRows.length
      ? await client.from("tournament_matchups").insert(matchupRows).select("*")
      : { data: [], error: null };
    if (matchupsResponse.error) return { data: null, error: matchupsResponse.error };
    return {
      data: playoffBracketFromTournamentRows(tournamentResponse.data, entriesResponse.data || [], matchupsResponse.data || []),
      error: null
    };
  }

  async function pushSnapshot(state) {
    const [appStateResponse, rosterPlayersResponse, gamesResponse] = await Promise.all([
      upsertAppState(state),
      upsertRosterPlayers(state?.roster || [], state?.rosterVersion || ""),
      upsertGames(state?.games || [])
    ]);
    const baseWriteError = appStateResponse.error || rosterPlayersResponse.error || gamesResponse.error || null;
    const playoffBracketResponse = !baseWriteError && hasMeaningfulPlayoffBracket(state?.playoffBracket)
      ? await upsertPlayoffBracket(state.playoffBracket)
      : { data: null, error: null };
    return {
      data: {
        appState: appStateResponse.data || null,
        rosterPlayers: rosterPlayersResponse.data || [],
        rosterPlayersMissingTable: Boolean(rosterPlayersResponse.missingTable),
        games: gamesResponse.data || [],
        playoffBracket: playoffBracketResponse.data || null,
        playoffBracketsMissingTable: Boolean(playoffBracketResponse.missingTable)
      },
      error: baseWriteError || playoffBracketResponse.error || null
    };
  }

  async function replaceGamesSnapshot(games = []) {
    return upsertGames(games);
  }

  async function deleteGames(gameIds = []) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const ids = [...new Set(gameIds.filter(Boolean))];
    if (!ids.length) return { data: [], error: null };
    return client
      .from("games")
      .delete()
      .in("id", ids)
      .select("id");
  }

  async function upsertHighlight(highlight) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const row = buildHighlightRow(highlight);
    if (!row.id || !row.game_id) return { data: null, error: new Error("Highlight is missing an id or game id.") };
    let response = await client
      .from("game_highlights")
      .upsert(row, { onConflict: "id" })
      .select("*")
      .single();
    if (isMissingColumnError(response.error, "categories")) {
      const { categories, ...legacyRow } = row;
      response = await client
        .from("game_highlights")
        .upsert(legacyRow, { onConflict: "id" })
        .select("*")
        .single();
    }
    if (isMissingColumnError(response.error, "category")) {
      const { category, categories, ...legacyRow } = row;
      response = await client
        .from("game_highlights")
        .upsert(legacyRow, { onConflict: "id" })
        .select("*")
        .single();
    }
    if (isMissingColumnError(response.error, "season_featured")) {
      const { season_featured, ...legacyRow } = row;
      response = await client
        .from("game_highlights")
        .upsert(legacyRow, { onConflict: "id" })
        .select("*")
        .single();
      if (response.data) {
        response.data.metadata = {
          ...(response.data.metadata && typeof response.data.metadata === "object" ? response.data.metadata : {}),
          season_featured: Boolean(row.season_featured)
        };
      }
    }
    if (isMissingTableError(response.error, "game_highlights")) {
      return {
        data: null,
        error: new Error("Supabase game_highlights table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return {
      ...response,
      data: highlightFromRow(response.data)
    };
  }

  async function clearSeasonFeaturedHighlights(exceptHighlightId = "") {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    let query = client
      .from("game_highlights")
      .update({ season_featured: false })
      .eq("season_featured", true);
    const exceptId = String(exceptHighlightId || "").trim();
    if (exceptId) query = query.neq("id", exceptId);
    const response = await query.select("id");
    if (isMissingColumnError(response.error, "season_featured")) {
      return { data: [], error: response.error, missingColumn: true };
    }
    if (isMissingTableError(response.error, "game_highlights")) {
      return {
        data: [],
        error: new Error("Supabase game_highlights table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return response;
  }

  async function deleteHighlight(highlightId) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const id = String(highlightId || "").trim();
    if (!id) return { data: [], error: null };
    const response = await client
      .from("game_highlights")
      .delete()
      .eq("id", id)
      .select("id");
    if (isMissingTableError(response.error, "game_highlights")) {
      return {
        data: [],
        error: new Error("Supabase game_highlights table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return response;
  }

  async function upsertNewsArticle(article) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const row = buildNewsArticleRow(article);
    if (!row.id || !row.title) return { data: null, error: new Error("News article is missing an id or title.") };
    const response = await client
      .from("news_articles")
      .upsert(row, { onConflict: "id" })
      .select(NEWS_ARTICLE_FULL_COLUMNS)
      .single();
    if (isMissingTableError(response.error, "news_articles")) {
      return {
        data: null,
        error: new Error("Supabase news_articles table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return {
      ...response,
      data: newsArticleFromRow(response.data)
    };
  }

  async function deleteNewsArticle(articleId) {
    const client = getClient();
    if (!client) return { data: [], error: new Error("Supabase client not ready.") };
    const id = String(articleId || "").trim();
    if (!id) return { data: [], error: null };
    const response = await client
      .from("news_articles")
      .delete()
      .eq("id", id)
      .select("id");
    if (isMissingTableError(response.error, "news_articles")) {
      return {
        data: [],
        error: new Error("Supabase news_articles table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return response;
  }

  async function upsertFinancialPlan(plan) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const row = buildFinancialPlanRow(plan);
    if (!row.id || !row.season) return { data: null, error: new Error("Financial plan is missing a season.") };
    const response = await client
      .from("season_financial_plans")
      .upsert(row, { onConflict: "season" })
      .select(FINANCIAL_PLAN_COLUMNS)
      .single();
    if (isMissingTableError(response.error, "season_financial_plans")) {
      return {
        data: null,
        error: new Error("Supabase season_financial_plans table is not available to the app. Run supabase-schema.sql in this environment or refresh the Supabase API schema cache."),
        missingTable: true
      };
    }
    return {
      ...response,
      data: financialPlanFromRow(response.data)
    };
  }

  function parseImageDataUrl(dataUrl = "") {
    const match = String(dataUrl || "").match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,([\s\S]+)$/i);
    if (!match) return null;
    const mimeType = match[1].toLowerCase();
    const extension = mimeType.includes("png")
      ? "png"
      : mimeType.includes("webp")
        ? "webp"
        : mimeType.includes("gif")
          ? "gif"
          : "jpg";
    const binary = global.atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return {
      blob: new Blob([bytes], { type: mimeType }),
      extension,
      mimeType
    };
  }

  function safeStoragePathSegment(value = "") {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "article";
  }

  async function uploadNewsImageAsset(articleId, dataUrl, options = {}) {
    const client = getClient();
    if (!client) return { data: null, error: new Error("Supabase client not ready.") };
    const parsed = parseImageDataUrl(dataUrl);
    if (!parsed) return { data: null, error: new Error("News image is not a supported image data URL.") };
    const kind = safeStoragePathSegment(options.kind || "image");
    const articleKey = safeStoragePathSegment(articleId || "article");
    const path = `articles/${articleKey}/${kind}-${Date.now()}.${parsed.extension}`;
    const bucket = client.storage.from(NEWS_IMAGE_BUCKET);
    const uploadResponse = await bucket.upload(path, parsed.blob, {
      cacheControl: "31536000",
      contentType: parsed.mimeType,
      upsert: true
    });
    if (uploadResponse.error) {
      return {
        data: null,
        error: uploadResponse.error
      };
    }
    const publicResponse = bucket.getPublicUrl(path);
    return {
      data: {
        bucket: NEWS_IMAGE_BUCKET,
        path,
        publicUrl: publicResponse?.data?.publicUrl || ""
      },
      error: null
    };
  }

  async function isAdminEmail(email) {
    const client = getClient();
    if (!client) return { data: false, error: new Error("Supabase client not ready.") };
    const normalized = String(email || "").trim().toLowerCase();
    if (!normalized) return { data: false, error: null };
    const response = await client
      .from("app_admins")
      .select("email")
      .eq("email", normalized)
      .maybeSingle();
    return {
      data: Boolean(response.data?.email),
      error: response.error || null
    };
  }

  global.ScorebookSupabaseStorage = {
    getClient,
    isReady,
    buildAppStateRow,
    buildGameRow,
    saveCompletedRow,
    buildHighlightRow,
    buildNewsArticleRow,
    buildRosterPlayerRow,
    highlightFromRow,
    newsArticleFromRow,
    rosterPlayerFromRow,
    mergeRemoteSnapshot,
    fetchAppState,
    fetchRosterPlayers,
    fetchGames,
    fetchHighlights,
    fetchNewsArticles,
    fetchFinancialPlans,
    fetchPlayoffBrackets,
    fetchBootstrap,
    fetchLeagueStandings,
    recordSiteVisit,
    fetchSiteVisitSummary,
    upsertAppState,
    upsertRosterPlayers,
    upsertGames,
    upsertPlayoffBracket,
    pushSnapshot,
    replaceGamesSnapshot,
    deleteGames,
    upsertHighlight,
    clearSeasonFeaturedHighlights,
    deleteHighlight,
    upsertNewsArticle,
    deleteNewsArticle,
    upsertFinancialPlan,
    uploadNewsImageAsset,
    isAdminEmail
  };
})(window);

;
// ---- bracket-engine.js
(function initScorebookBracketEngine(global) {
  const SECTION_LABELS = {
    bye: "Bye Round",
    winners: "Winners Bracket",
    losers: "Elimination Bracket",
    championship: "Championship Series"
  };

  const TEMPLATE_LABELS = {
    "pittsburgh-naba-aa": "Pittsburgh NABA AA Playoffs",
    "single-4": "Four-team single elimination",
    "single-8": "Eight-team single elimination",
    "double-8": "Eight-team double elimination"
  };

  function clone(value) {
    if (value === undefined || value === null) return value;
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function createId(prefix = "tournament") {
    return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
  }

  function normalizeText(value = "") {
    return String(value || "").trim();
  }

  function normalizeKey(value = "") {
    return normalizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function normalizeSection(value = "winners") {
    const key = normalizeKey(value);
    if (["bye", "byes", "advance"].includes(key)) return "bye";
    if (["loser", "losers", "losers-bracket", "elimination", "elimination-bracket"].includes(key)) return "losers";
    if (["championship", "championship-series", "final", "finals"].includes(key)) return "championship";
    return "winners";
  }

  function sectionLabel(section = "winners") {
    return SECTION_LABELS[normalizeSection(section)] || SECTION_LABELS.winners;
  }

  function normalizeStatus(value = "scheduled") {
    const key = normalizeKey(value);
    if (["final", "completed", "complete"].includes(key)) return "final";
    if (["live", "active", "in-progress"].includes(key)) return "live";
    if (["postponed", "ppd"].includes(key)) return "postponed";
    if (["bye", "advance", "advanced"].includes(key)) return "bye";
    return "scheduled";
  }

  function normalizeSlot(value = "") {
    const slot = normalizeText(value).toUpperCase();
    if (slot === "A" || slot === "HOME" || slot === "TEAM 1") return "A";
    if (slot === "B" || slot === "AWAY" || slot === "TEAM 2") return "B";
    return "";
  }

  function sourceLabel(source = {}) {
    const normalized = normalizeSource(source);
    if (normalized.type === "seed") return `#${normalized.seed} Seed`;
    if (normalized.type === "team") return normalized.teamName || "Team";
    if (normalized.type === "winner") return `Winner ${normalized.matchupCode || "TBD"}`;
    if (normalized.type === "loser") return `Loser ${normalized.matchupCode || "TBD"}`;
    if (normalized.type === "qualifier") return normalized.label || "Championship qualifier";
    return normalized.label || "TBD";
  }

  function normalizeSource(source = {}, fallback = {}) {
    if (typeof source === "string") {
      const text = normalizeText(source);
      const winner = text.match(/^winner\s+(.+)$/i);
      const loser = text.match(/^loser\s+(.+)$/i);
      const seed = text.match(/^#?(\d+)\s*seed$/i);
      if (winner) return { type: "winner", matchupCode: normalizeText(winner[1]).toUpperCase() };
      if (loser) return { type: "loser", matchupCode: normalizeText(loser[1]).toUpperCase() };
      if (seed) return { type: "seed", seed: Number(seed[1]), label: `#${seed[1]} Seed` };
      if (!text || /^tbd$/i.test(text)) return { type: "tbd", label: "TBD" };
      return { type: "team", teamName: text, teamId: normalizeKey(text), label: text };
    }

    const type = normalizeKey(source.type || source.sourceType || fallback.type || "tbd");
    const seed = Number(source.seed ?? source.sourceSeed ?? fallback.seed ?? 0) || 0;
    const matchupCode = normalizeText(source.matchupCode || source.sourceMatchupCode || source.matchup || fallback.matchupCode).toUpperCase();
    const normalized = {
      type: ["seed", "team", "winner", "loser", "qualifier", "tbd"].includes(type) ? type : "tbd",
      seed,
      teamId: normalizeText(source.teamId || source.sourceTeamId || fallback.teamId),
      teamName: normalizeText(source.teamName || source.displayName || source.name || fallback.teamName),
      matchupCode,
      label: normalizeText(source.label || fallback.label)
    };
    if (normalized.type === "seed" && normalized.seed) normalized.label = normalized.label || `#${normalized.seed} Seed`;
    if (normalized.type === "winner") normalized.label = normalized.label || `Winner ${normalized.matchupCode || "TBD"}`;
    if (normalized.type === "loser") normalized.label = normalized.label || `Loser ${normalized.matchupCode || "TBD"}`;
    if (normalized.type === "team") normalized.label = normalized.label || normalized.teamName;
    if (normalized.type === "tbd") normalized.label = normalized.label || "TBD";
    return normalized;
  }

  function seedSource(seed) {
    return { type: "seed", seed: Number(seed), label: `#${Number(seed)} Seed` };
  }

  function winnerSource(matchupCode) {
    return { type: "winner", matchupCode: normalizeText(matchupCode).toUpperCase(), label: `Winner ${normalizeText(matchupCode).toUpperCase()}` };
  }

  function loserSource(matchupCode) {
    return { type: "loser", matchupCode: normalizeText(matchupCode).toUpperCase(), label: `Loser ${normalizeText(matchupCode).toUpperCase()}` };
  }

  function tbdSource(label = "TBD") {
    return { type: "tbd", label };
  }

  function normalizeEntry(entry = {}, index = 0) {
    const seed = Number(entry.seed || index + 1) || index + 1;
    const teamName = normalizeText(entry.teamName || entry.name || entry.displayNameOverride || entry.display_name_override || `#${seed} Seed`);
    return {
      id: normalizeText(entry.id || entry.entryId || `seed-${seed}`),
      teamId: normalizeText(entry.teamId || entry.team_id || normalizeKey(teamName)),
      teamName,
      seed,
      displayNameOverride: normalizeText(entry.displayNameOverride || entry.display_name_override),
      entryStatus: normalizeText(entry.entryStatus || entry.entry_status || "active")
    };
  }

  function seedEntries(teamCount = 7, teams = []) {
    const safeCount = Math.max(1, Number(teamCount || teams.length || 7) || 7);
    return Array.from({ length: safeCount }, (_, index) => {
      const team = teams[index];
      if (typeof team === "string") {
        return normalizeEntry({ seed: index + 1, teamName: team }, index);
      }
      return normalizeEntry({
        seed: index + 1,
        teamId: team?.teamId || team?.id || "",
        teamName: team?.teamName || team?.name || `#${index + 1} Seed`
      }, index);
    });
  }

  function normalizeMatchup(raw = {}, index = 0) {
    const matchupCode = normalizeText(raw.matchupCode || raw.matchup_code || raw.code || raw.label || raw.gameCode || raw.game_code || `G-${index + 1}`).toUpperCase();
    const bracketSection = normalizeSection(raw.bracketSection || raw.bracket_section || raw.bracketSide || raw.bracket_side || raw.side);
    const roundNumber = Number(raw.roundNumber || raw.round_number || raw.round || raw.order || index + 1) || index + 1;
    const displayOrder = Number(raw.displayOrder || raw.display_order || raw.order || index + 1) || index + 1;
    const slotA = normalizeSource(raw.slotA || raw.homeSource || raw.home_source || raw.teamASource || raw.teamA || raw.team_a || tbdSource());
    const slotB = normalizeSource(raw.slotB || raw.awaySource || raw.away_source || raw.teamBSource || raw.teamB || raw.team_b || tbdSource());
    const status = normalizeStatus(raw.status);
    const isBye = Boolean(raw.isBye || raw.is_bye || raw.bye || status === "bye");
    return {
      id: normalizeText(raw.id || matchupCode || createId("matchup")),
      matchupCode,
      code: matchupCode,
      label: matchupCode,
      bracketSection,
      bracketSide: bracketSection === "losers" ? "losers" : bracketSection === "championship" ? "championship" : bracketSection === "bye" ? "bye" : "winners",
      roundNumber,
      round: roundNumber,
      displayOrder,
      order: displayOrder,
      dateLabel: normalizeText(raw.dateLabel || raw.date_label),
      timeLabel: normalizeText(raw.timeLabel || raw.time_label || raw.time),
      location: normalizeText(raw.location || raw.locationName || raw.location_name),
      note: normalizeText(raw.note || raw.notes),
      seriesBestOf: Number(raw.seriesBestOf || raw.series_best_of || 1) || 1,
      seriesGameNumber: Number(raw.seriesGameNumber || raw.series_game_number || 1) || 1,
      resetGame: Boolean(raw.resetGame || raw.reset_game),
      linkedGameId: normalizeText(raw.linkedGameId || raw.linked_game_id || raw.gameId || raw.game_id),
      status,
      isBye,
      slotA,
      slotB,
      homeSource: slotA,
      awaySource: slotB,
      scoreA: normalizeText(raw.scoreA ?? raw.score_a),
      scoreB: normalizeText(raw.scoreB ?? raw.score_b),
      winner: normalizeSlot(raw.winner || raw.winnerSide || raw.winner_side),
      winnerSide: normalizeSlot(raw.winner || raw.winnerSide || raw.winner_side),
      winnerDestination: normalizeText(raw.winnerDestination || raw.winner_destination || raw.winnerDestinationMatchupId || raw.winner_destination_matchup_id).toUpperCase(),
      winnerDestinationSlot: normalizeSlot(raw.winnerDestinationSlot || raw.winner_destination_slot),
      loserDestination: normalizeText(raw.loserDestination || raw.loser_destination || raw.loserDestinationMatchupId || raw.loser_destination_matchup_id).toUpperCase(),
      loserDestinationSlot: normalizeSlot(raw.loserDestinationSlot || raw.loser_destination_slot),
      resolvedHomeTeamId: normalizeText(raw.resolvedHomeTeamId || raw.resolved_home_team_id),
      resolvedAwayTeamId: normalizeText(raw.resolvedAwayTeamId || raw.resolved_away_team_id),
      winnerTeamId: normalizeText(raw.winnerTeamId || raw.winner_team_id),
      loserTeamId: normalizeText(raw.loserTeamId || raw.loser_team_id)
    };
  }

  function matchupRoundName(matchup) {
    if (matchup.bracketSection === "bye") return "Byes";
    if (matchup.bracketSection === "championship") return "Championship Series";
    if (matchup.bracketSection === "losers") return `Elimination Round ${matchup.roundNumber}`;
    return `Winners Round ${matchup.roundNumber}`;
  }

  function applyPittsburghNabaAaPodRouting(matchups = []) {
    const codes = new Set(matchups.map((matchup) => matchup.matchupCode));
    const requiredCodes = ["AA-4", "AA-5", "AA-7", "AA-8", "AA-9", "AA-10", "AAPNC-1"];
    if (!requiredCodes.every((code) => codes.has(code))) return matchups;
    return matchups.map((matchup) => {
      if (matchup.matchupCode === "AA-4") {
        return { ...matchup, winnerDestination: "AA-10", winnerDestinationSlot: "A" };
      }
      if (matchup.matchupCode === "AA-5") {
        return { ...matchup, winnerDestination: "AA-9", winnerDestinationSlot: "A" };
      }
      if (matchup.matchupCode === "AA-7") {
        return { ...matchup, winnerDestination: "AA-10", winnerDestinationSlot: "B" };
      }
      if (matchup.matchupCode === "AA-8") {
        return { ...matchup, winnerDestination: "AA-9", winnerDestinationSlot: "B" };
      }
      if (matchup.matchupCode === "AA-10") {
        return {
          ...matchup,
          bracketSection: "winners",
          bracketSide: "winners",
          roundNumber: 3,
          round: 3,
          displayOrder: 1,
          order: 1,
          slotA: winnerSource("AA-4"),
          slotB: winnerSource("AA-7"),
          homeSource: winnerSource("AA-4"),
          awaySource: winnerSource("AA-7"),
          winnerDestination: "AAPNC-1",
          winnerDestinationSlot: "A",
          note: matchup.note || "AA-12 if needed"
        };
      }
      if (matchup.matchupCode === "AA-9") {
        return {
          ...matchup,
          bracketSection: "winners",
          bracketSide: "winners",
          roundNumber: 3,
          round: 3,
          displayOrder: 2,
          order: 2,
          slotA: winnerSource("AA-5"),
          slotB: winnerSource("AA-8"),
          homeSource: winnerSource("AA-5"),
          awaySource: winnerSource("AA-8"),
          winnerDestination: "AAPNC-1",
          winnerDestinationSlot: "B",
          note: matchup.note || "AA-11 if needed"
        };
      }
      if (/^AAPNC-[123]$/.test(matchup.matchupCode)) {
        return {
          ...matchup,
          slotA: winnerSource("AA-10"),
          slotB: winnerSource("AA-9"),
          homeSource: winnerSource("AA-10"),
          awaySource: winnerSource("AA-9")
        };
      }
      return matchup;
    });
  }

  function normalizeTournament(raw = {}) {
    const season = normalizeText(raw.season || new Date().getFullYear());
    const flatLegacy = Array.isArray(raw.rounds) && !Array.isArray(raw.matchups)
      ? raw.rounds.flatMap((round) => (Array.isArray(round.matchups) ? round.matchups : []).map((matchup, index) => ({
        ...matchup,
        bracketSection: matchup.bracketSection || matchup.bracketSide || round.bracketSection || round.bracketSide,
        roundNumber: matchup.roundNumber || round.order || 1,
        displayOrder: matchup.displayOrder || matchup.order || index + 1,
        matchupCode: matchup.matchupCode || matchup.label
      })))
      : [];
    let matchups = (Array.isArray(raw.matchups) ? raw.matchups : flatLegacy)
      .map((matchup, index) => normalizeMatchup(matchup, index))
      .sort((left, right) => (left.roundNumber - right.roundNumber) || (left.displayOrder - right.displayOrder));
    const templateId = normalizeText(raw.templateId || raw.template_id || "");
    if (templateId === "pittsburgh-naba-aa") {
      matchups = applyPittsburghNabaAaPodRouting(matchups)
        .sort((left, right) => (left.roundNumber - right.roundNumber) || (left.displayOrder - right.displayOrder));
    }
    return {
      id: normalizeText(raw.id || "primary-playoff-bracket"),
      name: normalizeText(raw.name || raw.title || `${season} AA Championship Series`),
      title: normalizeText(raw.title || raw.name || `${season} AA Championship Series`),
      subtitle: normalizeText(raw.subtitle || raw.description || "Double Elimination Tournament"),
      description: normalizeText(raw.description),
      season,
      division: normalizeText(raw.division || "AA"),
      tournamentType: normalizeText(raw.tournamentType || raw.tournament_type || raw.format || "double-elimination"),
      format: normalizeText(raw.format || raw.tournamentType || raw.tournament_type || "double-elimination"),
      templateId,
      status: normalizeText(raw.status || (raw.isPublic ? "published" : "draft")),
      isPublic: raw.isPublic === undefined ? raw.status === "published" : Boolean(raw.isPublic),
      startsAt: normalizeText(raw.startsAt || raw.starts_at || raw.startDate || raw.start_date),
      endsAt: normalizeText(raw.endsAt || raw.ends_at || raw.endDate || raw.end_date),
      championshipFormat: normalizeText(raw.championshipFormat || raw.championship_format || "Best of 3"),
      updatedAt: normalizeText(raw.updatedAt || raw.updated_at),
      entries: (Array.isArray(raw.entries) ? raw.entries : seedEntries(Number(raw.teamCount || raw.numberOfTeams || 7) || 7))
        .map((entry, index) => normalizeEntry(entry, index))
        .sort((left, right) => left.seed - right.seed),
      matchups,
      validation: Array.isArray(raw.validation) ? raw.validation : []
    };
  }

  function sourceParticipant(source, context, stack = []) {
    const normalized = normalizeSource(source);
    if (normalized.type === "seed") {
      const entry = context.entriesBySeed.get(Number(normalized.seed));
      return {
        teamId: entry?.teamId || "",
        teamName: entry?.displayNameOverride || entry?.teamName || normalized.label || `#${normalized.seed} Seed`,
        seed: normalized.seed,
        sourceLabel: normalized.label || `#${normalized.seed} Seed`,
        resolved: Boolean(entry?.teamName && !/^#\d+\s*seed$/i.test(entry.teamName))
      };
    }
    if (normalized.type === "team") {
      return {
        teamId: normalized.teamId || normalizeKey(normalized.teamName),
        teamName: normalized.teamName || normalized.label || "Team",
        seed: normalized.seed || "",
        sourceLabel: normalized.label || normalized.teamName || "Team",
        resolved: Boolean(normalized.teamName)
      };
    }
    if (normalized.type === "winner" || normalized.type === "loser") {
      const matchup = context.matchupsByCode.get(normalized.matchupCode);
      if (!matchup) {
        return { teamId: "", teamName: sourceLabel(normalized), seed: "", sourceLabel: sourceLabel(normalized), resolved: false };
      }
      if (stack.includes(matchup.matchupCode)) {
        context.errors.push({
          type: "circular",
          matchupCode: matchup.matchupCode,
          message: `${matchup.matchupCode} has a circular participant source.`
        });
        return { teamId: "", teamName: sourceLabel(normalized), seed: "", sourceLabel: sourceLabel(normalized), resolved: false };
      }
      const result = resolveMatchupResult(matchup, context, [...stack, matchup.matchupCode]);
      const participant = normalized.type === "winner" ? result.winnerParticipant : result.loserParticipant;
      return participant || {
        teamId: "",
        teamName: sourceLabel(normalized),
        seed: "",
        sourceLabel: sourceLabel(normalized),
        resolved: false
      };
    }
    return { teamId: "", teamName: normalized.label || "TBD", seed: "", sourceLabel: normalized.label || "TBD", resolved: false };
  }

  function scoreNumber(value) {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function inferWinnerSide(matchup) {
    const explicit = normalizeSlot(matchup.winnerSide || matchup.winner);
    if (explicit) return explicit;
    if (matchup.isBye || matchup.status === "bye") return "A";
    const scoreA = scoreNumber(matchup.scoreA);
    const scoreB = scoreNumber(matchup.scoreB);
    if (scoreA === null || scoreB === null || scoreA === scoreB) return "";
    return scoreA > scoreB ? "A" : "B";
  }

  function resolveMatchupResult(matchup, context, stack = []) {
    const participantA = sourceParticipant(matchup.slotA, context, stack);
    const participantB = matchup.isBye ? null : sourceParticipant(matchup.slotB, context, stack);
    const winnerSide = inferWinnerSide(matchup);
    const loserSide = winnerSide === "A" ? "B" : winnerSide === "B" ? "A" : "";
    const winnerParticipant = winnerSide === "A" ? participantA : winnerSide === "B" ? participantB : null;
    const loserParticipant = loserSide === "A" ? participantA : loserSide === "B" ? participantB : null;
    return { participantA, participantB, winnerSide, loserSide, winnerParticipant, loserParticipant };
  }

  function matchupHasDecision(matchup = {}) {
    const explicit = normalizeSlot(matchup.winnerSide || matchup.winner);
    if (explicit) return true;
    const scoreA = scoreNumber(matchup.scoreA);
    const scoreB = scoreNumber(matchup.scoreB);
    return scoreA !== null && scoreB !== null && scoreA !== scoreB;
  }

  function summarizeChampionshipSeries(matchups = []) {
    const championshipMatchups = matchups
      .filter((matchup) => normalizeSection(matchup.bracketSection || matchup.bracketSide) === "championship")
      .sort((left, right) => (Number(left.seriesGameNumber || 0) - Number(right.seriesGameNumber || 0)) || (Number(left.displayOrder || 0) - Number(right.displayOrder || 0)));
    const first = championshipMatchups[0] || {};
    const bestOf = Math.max(1, ...championshipMatchups.map((matchup) => Number(matchup.seriesBestOf || 1) || 1));
    const winsNeeded = Math.floor(bestOf / 2) + 1;
    const wins = { A: 0, B: 0 };
    championshipMatchups.forEach((matchup) => {
      const winnerSide = inferWinnerSide(matchup);
      if (!winnerSide || !matchupHasDecision(matchup)) return;
      wins[winnerSide] += 1;
    });
    const championSide = wins.A >= winsNeeded ? "A" : wins.B >= winsNeeded ? "B" : "";
    const championTeamName = championSide === "A" ? first.teamA : championSide === "B" ? first.teamB : "";
    const championTeamId = championSide === "A" ? first.resolvedHomeTeamId || first.slotA?.teamId || first.winnerTeamId : championSide === "B" ? first.resolvedAwayTeamId || first.slotB?.teamId || first.winnerTeamId : "";
    const championSeed = championSide === "A" ? first.seedA : championSide === "B" ? first.seedB : "";
    return {
      bestOf,
      winsNeeded,
      winsA: wins.A,
      winsB: wins.B,
      teamA: first.teamA || "",
      teamB: first.teamB || "",
      seedA: first.seedA || "",
      seedB: first.seedB || "",
      championSide,
      championTeamId: normalizeText(championTeamId),
      championTeamName: normalizeText(championTeamName),
      championSeed: normalizeText(championSeed),
      isComplete: Boolean(championSide),
      gamesPlayed: championshipMatchups.filter(matchupHasDecision).length,
      games: championshipMatchups.map((matchup) => ({
        matchupCode: matchup.matchupCode,
        seriesGameNumber: matchup.seriesGameNumber,
        scoreA: matchup.scoreA,
        scoreB: matchup.scoreB,
        winnerSide: inferWinnerSide(matchup),
        status: matchup.status
      }))
    };
  }

  function validateTournament(tournament) {
    const errors = [];
    const seedCounts = new Map();
    const teamCounts = new Map();
    tournament.entries.forEach((entry) => {
      seedCounts.set(entry.seed, (seedCounts.get(entry.seed) || 0) + 1);
      const teamKey = normalizeKey(entry.teamId || entry.teamName);
      if (teamKey && !/^seed-\d+$/.test(teamKey)) teamCounts.set(teamKey, (teamCounts.get(teamKey) || 0) + 1);
    });
    seedCounts.forEach((count, seed) => {
      if (count > 1) errors.push({ type: "duplicate-seed", message: `Seed ${seed} is assigned more than once.` });
    });
    teamCounts.forEach((count) => {
      if (count > 1) errors.push({ type: "duplicate-team", message: "The same team is selected more than once." });
    });

    const matchupsByCode = new Map(tournament.matchups.map((matchup) => [matchup.matchupCode, matchup]));
    tournament.matchups.forEach((matchup) => {
      [matchup.slotA, matchup.slotB].forEach((slot) => {
        const source = normalizeSource(slot);
        if ((source.type === "winner" || source.type === "loser") && source.matchupCode === matchup.matchupCode) {
          errors.push({
            type: "self-reference",
            matchupCode: matchup.matchupCode,
            message: `${matchup.matchupCode} cannot feed itself.`
          });
        }
        if ((source.type === "winner" || source.type === "loser") && source.matchupCode && !matchupsByCode.has(source.matchupCode)) {
          errors.push({
            type: "missing-source",
            matchupCode: matchup.matchupCode,
            message: `${matchup.matchupCode} references ${sourceLabel(source)}, but that matchup does not exist.`
          });
        }
      });
    });
    return errors;
  }

  function resolveTournament(raw = {}) {
    const tournament = normalizeTournament(raw);
    const errors = validateTournament(tournament);
    const context = {
      entriesBySeed: new Map(tournament.entries.map((entry) => [entry.seed, entry])),
      matchupsByCode: new Map(tournament.matchups.map((matchup) => [matchup.matchupCode, matchup])),
      errors
    };

    const resolvedMatchups = tournament.matchups.map((matchup) => {
      const result = resolveMatchupResult(matchup, context, [matchup.matchupCode]);
      const sameResolvedTeam = result.participantA?.teamId && result.participantB?.teamId && result.participantA.teamId === result.participantB.teamId;
      if (sameResolvedTeam && !matchup.isBye) {
        context.errors.push({
          type: "same-team",
          matchupCode: matchup.matchupCode,
          message: `${matchup.matchupCode} has the same team in both slots.`
        });
      }
      return {
        ...matchup,
        teamA: result.participantA?.teamName || "TBD",
        seedA: result.participantA?.seed ? String(result.participantA.seed) : "",
        sourceLabelA: result.participantA?.sourceLabel || sourceLabel(matchup.slotA),
        resolvedHomeTeamId: result.participantA?.teamId || "",
        teamB: matchup.isBye ? "" : (result.participantB?.teamName || "TBD"),
        seedB: matchup.isBye ? "" : (result.participantB?.seed ? String(result.participantB.seed) : ""),
        sourceLabelB: matchup.isBye ? "BYE" : (result.participantB?.sourceLabel || sourceLabel(matchup.slotB)),
        resolvedAwayTeamId: result.participantB?.teamId || "",
        winner: result.winnerSide,
        winnerSide: result.winnerSide,
        winnerTeamId: result.winnerParticipant?.teamId || "",
        loserTeamId: result.loserParticipant?.teamId || ""
      };
    });

    const roundMap = new Map();
    resolvedMatchups.forEach((matchup) => {
      const key = `${matchup.bracketSection}-${matchup.roundNumber}`;
      if (!roundMap.has(key)) {
        roundMap.set(key, {
          id: `round-${key}`,
          name: matchupRoundName(matchup),
          order: matchup.roundNumber,
          bracketSide: matchup.bracketSection,
          bracketSection: matchup.bracketSection,
          matchups: []
        });
      }
      roundMap.get(key).matchups.push(matchup);
    });

    const rounds = [...roundMap.values()]
      .sort((left, right) => (left.order - right.order) || sectionSort(left.bracketSection) - sectionSort(right.bracketSection))
      .map((round, index) => ({
        ...round,
        order: index + 1,
        matchups: round.matchups.sort((left, right) => left.displayOrder - right.displayOrder)
      }));

    return {
      ...tournament,
      matchups: resolvedMatchups,
      rounds,
      championshipResult: summarizeChampionshipSeries(resolvedMatchups),
      validation: context.errors
    };
  }

  function sectionSort(section) {
    return ["bye", "winners", "losers", "championship"].indexOf(normalizeSection(section));
  }

  function applyMatchupResult(rawTournament, matchupCode, result = {}) {
    const tournament = normalizeTournament(rawTournament);
    const code = normalizeText(matchupCode).toUpperCase();
    tournament.matchups = tournament.matchups.map((matchup) => {
      if (matchup.matchupCode !== code) return matchup;
      const explicitWinner = normalizeSlot(result.winnerSide || result.winner);
      const next = {
        ...matchup,
        scoreA: normalizeText(result.scoreA ?? matchup.scoreA),
        scoreB: normalizeText(result.scoreB ?? matchup.scoreB),
        status: normalizeStatus(result.status || matchup.status || "final"),
        winnerSide: explicitWinner,
        winner: explicitWinner
      };
      if (!next.winnerSide) next.winnerSide = inferWinnerSide(next);
      next.winner = next.winnerSide;
      return next;
    });
    return resolveTournament(tournament);
  }

  function createPittsburghNabaAaTemplate(options = {}) {
    const season = normalizeText(options.season || new Date().getFullYear());
    const entries = seedEntries(7, options.teams || options.entries || []);
    const base = {
      id: normalizeText(options.id || "primary-playoff-bracket"),
      name: normalizeText(options.name || options.title || `${season} AA Championship Series`),
      title: normalizeText(options.title || `${season} AA Championship Series`),
      subtitle: "Pittsburgh NABA AA Playoffs | Double Elimination",
      description: normalizeText(options.description),
      season,
      division: normalizeText(options.division || "AA"),
      tournamentType: "custom-bracket",
      format: "double-elimination",
      templateId: "pittsburgh-naba-aa",
      status: normalizeText(options.status || "published"),
      isPublic: options.isPublic === undefined ? true : Boolean(options.isPublic),
      championshipFormat: normalizeText(options.championshipFormat || "Best of 3"),
      entries
    };
    const m = (matchup) => normalizeMatchup(matchup);
    base.matchups = [
      m({ matchupCode: "BYE-1", bracketSection: "bye", roundNumber: 1, displayOrder: 1, slotA: seedSource(1), slotB: tbdSource("BYE"), status: "bye", isBye: true, winnerSide: "A", winnerDestination: "AA-4", winnerDestinationSlot: "A", note: "#1 seed advances" }),
      m({ matchupCode: "AA-1", bracketSection: "winners", roundNumber: 1, displayOrder: 1, dateLabel: "7/18", slotA: seedSource(4), slotB: seedSource(5), winnerDestination: "AA-4", winnerDestinationSlot: "B", loserDestination: "AA-8", loserDestinationSlot: "A" }),
      m({ matchupCode: "AA-2", bracketSection: "winners", roundNumber: 1, displayOrder: 2, dateLabel: "7/18", slotA: seedSource(3), slotB: seedSource(6), winnerDestination: "AA-5", winnerDestinationSlot: "B", loserDestination: "AA-6", loserDestinationSlot: "A" }),
      m({ matchupCode: "AA-3", bracketSection: "winners", roundNumber: 1, displayOrder: 3, dateLabel: "7/18", slotA: seedSource(2), slotB: seedSource(7), winnerDestination: "AA-5", winnerDestinationSlot: "A", loserDestination: "AA-6", loserDestinationSlot: "B" }),
      m({ matchupCode: "AA-4", bracketSection: "winners", roundNumber: 2, displayOrder: 1, dateLabel: "7/18", slotA: winnerSource("BYE-1"), slotB: winnerSource("AA-1"), winnerDestination: "AA-10", winnerDestinationSlot: "A", loserDestination: "AA-7", loserDestinationSlot: "A" }),
      m({ matchupCode: "AA-5", bracketSection: "winners", roundNumber: 2, displayOrder: 2, dateLabel: "7/20", slotA: winnerSource("AA-3"), slotB: winnerSource("AA-2"), winnerDestination: "AA-9", winnerDestinationSlot: "A", loserDestination: "AA-8", loserDestinationSlot: "B" }),
      m({ matchupCode: "AA-6", bracketSection: "losers", roundNumber: 1, displayOrder: 1, dateLabel: "7/19", slotA: loserSource("AA-2"), slotB: loserSource("AA-3"), winnerDestination: "AA-7", winnerDestinationSlot: "B" }),
      m({ matchupCode: "AA-7", bracketSection: "losers", roundNumber: 2, displayOrder: 1, dateLabel: "7/25", slotA: loserSource("AA-4"), slotB: winnerSource("AA-6"), winnerDestination: "AA-10", winnerDestinationSlot: "B" }),
      m({ matchupCode: "AA-8", bracketSection: "losers", roundNumber: 2, displayOrder: 2, dateLabel: "7/25", slotA: loserSource("AA-1"), slotB: loserSource("AA-5"), winnerDestination: "AA-9", winnerDestinationSlot: "B" }),
      m({ matchupCode: "AA-10", bracketSection: "winners", roundNumber: 3, displayOrder: 1, dateLabel: "7/25", slotA: winnerSource("AA-4"), slotB: winnerSource("AA-7"), winnerDestination: "AAPNC-1", winnerDestinationSlot: "A", note: "AA-12 if needed" }),
      m({ matchupCode: "AA-9", bracketSection: "winners", roundNumber: 3, displayOrder: 2, dateLabel: "7/25", slotA: winnerSource("AA-5"), slotB: winnerSource("AA-8"), winnerDestination: "AAPNC-1", winnerDestinationSlot: "B", note: "AA-11 if needed" }),
      m({ matchupCode: "AAPNC-1", bracketSection: "championship", roundNumber: 1, displayOrder: 1, slotA: winnerSource("AA-10"), slotB: winnerSource("AA-9"), seriesBestOf: 3, seriesGameNumber: 1, note: "Best of 3" }),
      m({ matchupCode: "AAPNC-2", bracketSection: "championship", roundNumber: 1, displayOrder: 2, slotA: winnerSource("AA-10"), slotB: winnerSource("AA-9"), seriesBestOf: 3, seriesGameNumber: 2, note: "If needed" }),
      m({ matchupCode: "AAPNC-3", bracketSection: "championship", roundNumber: 1, displayOrder: 3, slotA: winnerSource("AA-10"), slotB: winnerSource("AA-9"), seriesBestOf: 3, seriesGameNumber: 3, note: "If needed" })
    ];
    return resolveTournament(base);
  }

  function createSingleEliminationTemplate(teamCount = 4, options = {}) {
    const season = normalizeText(options.season || new Date().getFullYear());
    const entries = seedEntries(teamCount, options.teams || options.entries || []);
    const opening = teamCount === 4
      ? [[1, 4], [2, 3]]
      : [[1, 8], [4, 5], [2, 7], [3, 6]];
    const matchups = opening.map(([seedA, seedB], index) => normalizeMatchup({
      matchupCode: `SE-${index + 1}`,
      bracketSection: "winners",
      roundNumber: 1,
      displayOrder: index + 1,
      slotA: seedSource(seedA),
      slotB: seedSource(seedB),
      winnerDestination: teamCount === 4 ? "SE-FINAL" : `SE-SF-${index < 2 ? 1 : 2}`,
      winnerDestinationSlot: index % 2 === 0 ? "A" : "B"
    }));
    if (teamCount === 8) {
      matchups.push(
        normalizeMatchup({ matchupCode: "SE-SF-1", bracketSection: "winners", roundNumber: 2, displayOrder: 1, slotA: winnerSource("SE-1"), slotB: winnerSource("SE-2"), winnerDestination: "SE-FINAL", winnerDestinationSlot: "A" }),
        normalizeMatchup({ matchupCode: "SE-SF-2", bracketSection: "winners", roundNumber: 2, displayOrder: 2, slotA: winnerSource("SE-3"), slotB: winnerSource("SE-4"), winnerDestination: "SE-FINAL", winnerDestinationSlot: "B" })
      );
    }
    matchups.push(normalizeMatchup({
      matchupCode: "SE-FINAL",
      bracketSection: "championship",
      roundNumber: teamCount === 4 ? 2 : 3,
      displayOrder: 1,
      slotA: teamCount === 4 ? winnerSource("SE-1") : winnerSource("SE-SF-1"),
      slotB: teamCount === 4 ? winnerSource("SE-2") : winnerSource("SE-SF-2")
    }));
    return resolveTournament({
      id: normalizeText(options.id || "primary-playoff-bracket"),
      title: normalizeText(options.title || `${season} Single Elimination Bracket`),
      subtitle: TEMPLATE_LABELS[`single-${teamCount}`],
      season,
      division: normalizeText(options.division || "AA"),
      tournamentType: "single-elimination",
      format: "single-elimination",
      templateId: `single-${teamCount}`,
      status: normalizeText(options.status || "published"),
      isPublic: options.isPublic === undefined ? true : Boolean(options.isPublic),
      entries,
      matchups
    });
  }

  function createTemplate(templateId, options = {}) {
    const key = normalizeKey(templateId || "pittsburgh-naba-aa");
    if (key === "single-4") return createSingleEliminationTemplate(4, options);
    if (key === "single-8") return createSingleEliminationTemplate(8, options);
    if (key === "double-8") {
      const template = createPittsburghNabaAaTemplate({ ...options, entries: seedEntries(8, options.teams || options.entries || []) });
      template.templateId = "double-8";
      template.subtitle = TEMPLATE_LABELS["double-8"];
      return template;
    }
    return createPittsburghNabaAaTemplate(options);
  }

  global.ScorebookBracketEngine = {
    TEMPLATE_LABELS,
    sectionLabel,
    sourceLabel,
    normalizeSource,
    normalizeEntry,
    normalizeMatchup,
    normalizeTournament,
    resolveTournament,
    applyMatchupResult,
    summarizeChampionshipSeries,
    validateTournament,
    seedEntries,
    seedSource,
    winnerSource,
    loserSource,
    tbdSource,
    createPittsburghNabaAaTemplate,
    createSingleEliminationTemplate,
    createTemplate
  };
})(window);

