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
