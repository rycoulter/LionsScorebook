// Public presentation only. No data fetching, scoring writes or saved preferences.
const publicBatting = (() => {
  const columns = {
    gp:["GP","Games played. Team GP counts games in the leader qualification window, including games underway with recorded data."],
    pa:["PA","Plate appearances"], ab:["AB","At bats"], h:["H","Hits"], singles:["1B","Singles"],
    doubles:["2B","Doubles"], triples:["3B","Triples"], hr:["HR","Home runs"],
    runs:["R","Player runs use recorded advances home. Team runs use the Lions game scores, which can include runs without player attribution."],
    rbi:["RBI","Runs batted in"], sb:["SB","Recorded stolen bases"],
    cs:["CS","Recorded caught stealing. A dash indicates no confirmed count. Older records may omit attempts, so steal percentages are withheld."],
    po:["PO","Picked off"], roe:["ROE","Reached on error"], errors:["E","Offensive events marked with an error on the play"],
    avg:["AVG","Hits divided by at bats"], obp:["OBP","Hits, walks and hit-by-pitches divided by AB + BB + HBP + sacrifices"],
    slg:["SLG","Total bases divided by at bats"], ops:["OPS","On-base percentage plus slugging"],
    bb:["BB","Walks"], k:["K","Strikeouts"], hbp:["HBP","Hit by pitch"],
    bbRate:["BB%","Walks per plate appearance"], kRate:["K%","Strikeouts per plate appearance"],
    ratio:["BB/K","Walks per strikeout. INF indicates walks with no strikeouts."],
    tb:["TB","Total bases from hits, counting one for a single through four for a home run"],
    sac:["SAC","Sacrifices"], dp:["DP","Double plays"], fc:["FC","Fielder’s choice"],
    go:["GO","Ground outs"], lo:["LO","Line outs"], fo:["FO","Fly outs"],
    babip:["BABIP","Hits minus home runs divided by AB − K − HR + sacrifices."],
    woba:["wOBA","Weighted on-base average. The app divides 0.69 × BB + 0.72 × HBP + 0.89 × 1B + 1.27 × 2B + 1.62 × 3B + 2.10 × HR by AB + BB + HBP + sacrifices."],
    risp:["RISP","Hits divided by at bats with runners in scoring position"]
  };
  const presets = {
    Standard:"gp ab h runs doubles triples hr rbi sb avg obp slg ops",
    "Plate Discipline":"pa bb k hbp bbRate kRate ratio",
    Power:"h doubles triples hr slg tb",
    Baserunning:"runs sb cs po",
    "All Stats":Object.keys(columns).join(" ")
  };
  const categories = {avg:"Batting AVG",obp:"On-base %",rbi:"Runs batted in",ops:"OPS"};
  const quickColumns = {
    Standard:"avg ops rbi", "Plate Discipline":"obp bb k", Power:"slg hr tb",
    Baserunning:"sb cs po", "All Stats":"avg ops rbi"
  };
  function value(row,key) {
    const {hit,player,gp} = row;
    if (key === "name") return player.name;
    if (key === "gp") return gp || null;
    if (key === "runs" && "teamScore" in row) return row.teamScore ? hit.runs : null;
    if(hit.manualAppearance){
      const inputs={risp:["rispAB","rispH"],avg:["ab","h"],pa:["ab","bb","hbp","sac"],slg:["ab","h","doubles","triples","hr"],
        obp:["ab","h","bb","hbp","sac"],ops:["ab","h","bb","hbp","sac","doubles","triples","hr"]};
      if((inputs[key]||[key]).some(k=>hit.unknown?.includes(k)))return null;
    }
    if (!hit.manualAppearance && !hit.pa && !hit.sb && !hit.cs && !hit.po && !hit.runs && !hit.rbi && !hit.errors) return null;
    if (["slg","avg"].includes(key) && !hit.ab) return null;
    if (["obp","ops","bbRate","kRate"].includes(key) && !hit.pa) return null;
    if (key === "babip" && hit.ab - hit.k - hit.hr + hit.sac <= 0) return null;
    if (key === "woba" && !hit.pa) return null;
    if (key === "risp" && !hit.rispAB) return null;
    if (key === "cs" && !hit.cs && !hit.manualAppearance) return null;
    if (key === "ratio") {
      const ratio = formatRatio(hit.bb,hit.k);
      return ratio === "--" ? null : ratio === "INF" ? Infinity : Number(ratio);
    }
    return hit[key];
  }

  function formatted(row,key) {
    const v = value(row,key);
    if (v == null) return "—";
    if (["avg","slg","obp","ops","risp","babip","woba"].includes(key)) return formatRate(v);
    if (["bbRate","kRate"].includes(key)) return formatPercent(v);
    if (key === "ratio") return formatRatio(row.hit.bb,row.hit.k);
    return String(v);
  }

  function season(games) {
    const options = statsGamesWithDataForSeason(statsSeasonFilter);
    const minimum = statLeaderMinimumGames(statsSeasonFilter,statsGameTypeFilter);
    const rows = getSeasonHittingRows().map(row => ({...row,eligible:playerHasHittingLine(row) && statLeaderEligible(row,minimum)}));
    const {hitting,scopedGames} = renderStatsSnapshot(true);
    const team = {
      gp: games.length,
      teamScore: games.some(g => g.score?.lions != null && (gameIsFinal(g) || g.events?.length || g.score.lions > 0)),
      hit: {...hitting, runs:totalTeamRuns(scopedGames)}
    };
    return {rows,team,options,minimum,available:games.length>0};
  }
  function gameRows(selected) {
    return getMobileHittingRows("all",selected.id)
      .filter(row=>playerHasHittingGameLine(selected,row.player.id))
      .map(row=>({...row,gp:1,eligible:true}));
  }
  return createPublicAnalytics({
    title:"Batting", mode:"hitting", columns, presets, categories, quickColumns, value, formatted,
    profile:["avg","obp","slg","ops","h","runs"], description:"offensive", initial:"ops",
    season, gameRows, line:"batting line",
    get gameId() { return mobileHitGameFilter; },
    set gameId(id) { mobileHitGameFilter = id; }
  });
})();
