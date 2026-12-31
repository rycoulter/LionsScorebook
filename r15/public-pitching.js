// Select and format the existing scorebook lines. IP sorting always uses outs.
const publicPitching = (() => {
  const columns = {
    gp:["GP","Pitching appearances. Team GP counts distinct games in the selected qualification window."],
    wins:["W","Wins credited in final games. Team wins use the final score."],
    losses:["L","Losses credited in final games. Team losses use the final score."],
    decisions:["DEC","Wins plus losses."],
    noDecision:["ND","Final appearances credited with no decision. Not a team result."],
    outs:["IP","Innings pitched from recorded outs. 5.2 means five innings and two outs."],
    h:["H","Hits allowed"], hr:["HR","Home runs allowed"], runs:["R","Runs charged"],
    earnedRuns:["ER","Earned runs charged"], bb:["BB","Walks allowed"], k:["K","Strikeouts"],
    era:["ERA","Earned runs per seven innings, using outs divided by three."],
    whip:["WHIP","Walks plus hits per inning pitched."],
    hbp:["HBP","Hit batters"], batters:["BF","Batters faced"],
    kbb:["K/BB","Strikeouts divided by walks. No walks means the ratio is undefined."],
    kRate:["K%","Strikeouts divided by batters faced."],
    bbRate:["BB%","Walks divided by batters faced."],
    strikeRate:["Str%","Recorded strikes divided by total pitches."],
    opp:["OAVG","Opponent average using the scorebook estimate of at bats (BF minus walks and hit batters)."],
    pitches:["NP","Number of pitches"], balls:["Balls","Balls thrown"], strikes:["Strikes","Strikes thrown"],
    k7:["K/7","Strikeouts per seven innings."],
    k9:["K/9","Strikeouts per nine innings."], r9:["R/9","Runs per nine innings."],
    pitchesPerInning:["P/IP","Pitches per inning pitched."]
  };
  const presets = {
    Standard:"gp wins losses outs h runs earnedRuns bb k era whip",
    Control:"outs bb k hbp kbb bbRate strikeRate pitches",
    Effectiveness:"outs era whip opp h earnedRuns kRate r9",
    "All Stats":Object.keys(columns).join(" ")
  };
  const quickColumns = {
    Standard:"era whip k", Control:"bb k kbb", Effectiveness:"era whip opp", "All Stats":"era whip k"
  };

  // Manual normalization defaults omitted fields to zero. Check the raw edits
  // before displaying a rate or ranking a player on a partial aggregate.
  function unavailable(games,playerId) {
    const ids = playerId ? playerIdAliasSet(playerId) : null;
    const missing = new Set();
    const inputs = {batters:"BF",outs:"OUTS",h:"H",hr:"HR",bb:"BB",k:"K",runs:"R",earnedRuns:"ER",hbp:"HBP",balls:"B",strikes:"S"};
    for (const game of games) {
      for (const [id,edit] of Object.entries(game.pitchingStatEdits || {})) {
        if (ids && !ids.has(id)) continue;
        const raw = manualFacts(game,id,edit,true);
        for (const [key,alias] of Object.entries(inputs)) {
          if (key==="outs" && parsePitchingOuts(raw.ip ?? raw.IP)!==null) continue;
          if (manualStatValue(raw,key,alias)===null) missing.add(key);
        }
        if (manualStatValue(raw,"pitches","NP")===null) missing.add("pitches");
      }
    }
    const dependencies = {
      era:["earnedRuns","outs"], whip:["h","bb","outs"], kbb:["k","bb"],
      opp:["h","bb","hbp","outs"], k7:["k","outs"], k9:["k","outs"], r9:["runs","outs"],
      kRate:["k","batters"], bbRate:["bb","batters"],
      strikeRate:["strikes","balls","pitches"], pitchesPerInning:["pitches","outs"]
    };
    for (const [key,fields] of Object.entries(dependencies)) {
      if (fields.some(f=>missing.has(f))) missing.add(key);
    }
    return missing;
  }

  function value({player,pit,gp,team,finals,missing},key) {
    if (missing?.has(key)) return null;
    if (key==="name") return player.name;
    if (key==="gp") return gp || null;
    if (key==="noDecision" && team) return null;
    if (["wins","losses","decisions","noDecision"].includes(key)) {
      return finals && (team || gp) ? pit[key] : null;
    }
    if (!pit.manualAppearance && !pit.outs && !pit.pitches && !pit.batters) return null;
    if (["era","whip","r9","k9","pitchesPerInning"].includes(key) && !pit.outs) return null;
    if (key==="strikeRate" && !pit.pitches) return null;
    if (key==="strikeRate" && !(pit.balls+pit.strikes)) return null;
    if (["bbRate","kRate"].includes(key) && !pit.batters) return null;
    if (key==="kbb" && !pit.bb) return null;
    if (key==="k7") return pitchingStrikeoutsPerGame(pit);
    if (key==="opp") return pitchingOpponentAverage(pit);
    return Number.isFinite(pit[key]) ? pit[key] : null;
  }

  function formatted(row,key) {
    const v = value(row,key);
    if (v == null) return "—";
    if (key==="outs") return formatInnings(v);
    if (key==="era") return formatEra(v);
    if (key==="whip") return v.toFixed(2);
    if (key==="opp") return formatRate(v);
    if (["kRate","bbRate","strikeRate"].includes(key)) return formatPercent(v);
    if (["kbb","k7","k9","r9","pitchesPerInning"].includes(key)) return v.toFixed(1);
    return String(v);
  }

  function season(games) {
    const minimum = statLeaderMinimumGames(statsSeasonFilter,statsGameTypeFilter);
    const options = games.filter(g=>Object.keys(g.pitchingStatEdits || {}).length ||
      g.events?.some(event=>event.scope==="defense")).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const rows = getSeasonPitchingRows().map(({player,pit})=>{
      const gp = gamesPitchedForPlayer(player.id,statsSeasonFilter,statsGameTypeFilter);
      const eligible = hasPitchingStats(pit) && statLeaderEligible({gp},minimum);
      const finals = gp && games.some(g=>gameIsFinal(g) && playerHasPitchingGameLine(g,player.id));
      return {player,pit,gp,eligible,finals,missing:unavailable(games,player.id)};
    });
    const pit = teamPitchingStats(statsSeasonFilter,statsGameTypeFilter);
    const team = {team:true,pit,missing:unavailable(games),gp:games.length,finals:games.some(gameIsFinal)};
    return {rows,team,options,minimum,available:rows.some(row=>row.gp && hasPitchingStats(row.pit))};
  }

  function gameRows(game) {
    return getMobilePitchingRows("all",game.id)
      .filter(row=>playerHasPitchingGameLine(game,row.player.id))
      .map(row=>({...row,gp:1,missing:unavailable([game],row.player.id),eligible:hasPitchingStats(row.pit),finals:gameIsFinal(game)}));
  }

  return createPublicAnalytics({
    title:"Pitching",unavailable,mode:"pitching",columns,presets,quickColumns,value,formatted,season,gameRows,
    initial:"era", ascending:["era","whip"], categories:{era:"ERA",whip:"WHIP",k:"Strikeouts",wins:"Wins"},
    profile:["era","whip","k","bb","outs","wins"], description:"pitching",line:"pitching line",
    note:"ERA and WHIP list qualified pitchers first. A dash indicates missing data or an undefined rate.",
    get gameId() { return mobilePitGameFilter; },
    set gameId(id) { mobilePitGameFilter = id; }
  });
})();
