// Public team analytics. No scorer handlers, draft or storage references.
const publicSpray = (() => {
  const esc = value => escapeHtml(String(value));
  const modes = {spray:"Spray Chart",heat:"Heatmap"};
  const kinds = {hit:"Hits",out:"Outs",sac:"Sacrifices",other:"Other"};
  function describe({event,game},id) {
    const player = canonicalRosterPlayerForId(event.playerId);
    const rule = eventRules[event.result] || {};
    const {x,y} = event.spray;
    const type = ["gb","ld","fb","pu"].includes(event.launch) ? launchLabels[event.launch] : "Unknown";
    const team = window.MatchupImages.displayBrand(game.opponent,"opponent");
    const name = player?.name || "Lions hitter";
    const result = rule.label || event.result || "Unknown";
    const date = formatArchiveDate(game.date);
    return {id, x:Number(x), y:Number(y), name, player:player?.id || event.playerId || "",
      game:game.id, date, opponent:team.shortName || game.opponent, team,
      result, type, isOut:Boolean(rule.out && !rule.hit), kind:event.result==="SAC" ? "sac" : rule.hit ? "hit" : rule.out ? "out" : "other",
      direction:({pull:"Left",center:"Center",oppo:"Right"})[sprayTendencyLane(event)],
      detail:[name,date,game.opponent,result,type].filter(Boolean).join(" · ")};
  }

  function summary(rows) {
    const count = kind => rows.filter(r => r.kind === kind).length;
    const percent = n => rows.length ? Math.round(100*n/rows.length)+"%" : "—";
    const metrics = {"Tracked balls":rows.length,Hits:count("hit"),Outs:rows.filter(r=>r.isOut).length,"Tracked Hit %":percent(count("hit"))};
    function bars(key,values) {
      return values.map(value => {
        const n = rows.filter(r => r[key] === value).length;
        return `<div class="sf-bar" title="${n} of ${rows.length}"><span>${esc(value)}</span><i><i style="width:${n ? percent(n) : '0%'}"></i></i><b>${percent(n)}</b></div>`;
      }).join("");
    }
    return `<h2>Hitting tendencies</h2><div class="sf-totals">${Object.entries(metrics).map(([title,n]) =>
      `<div>${title}<strong>${n}</strong></div>`).join("")}</div>
      <p>Hits as a share of all tracked balls, including other outcomes.</p>
      <h3>Field direction</h3>${bars("direction",["Left","Center","Right"])}
      <h3>Batted-ball type</h3>${bars("type",[...new Set(rows.map(r=>r.type))]) || "<p>No recorded types.</p>"}`;
  }

  function mount(content, profile = null) {
    const aliases = profile && playerIdAliasSet(profile.id);
    const source = profile ? teamSprayDashboardEvents(profile.season,profile.scope)
      .filter(({event})=>playerIdMatches(aliases,event.playerId)) : teamSprayDashboardEvents();
    const all = source.filter(({event}) => [event.spray.x,event.spray.y].every(v =>
      v != null && String(v).trim() && Number.isFinite(+v) && +v>=0 && +v<=100)).map(describe);
    let rows = all, mode = "spray", selected = null;
    const hidden = new Set();
    const root = document.createElement("section");
    root.className = "sf";
    content.append(root);
    const find = selector => root.querySelector(selector);
    function filter(key,label,text) {
      const options = new Map(all.map(r=>[r[key],text ? text(r) : r[key]]));
      return `<select aria-label="${label}" data-sf="${key}"><option value="">All ${label.toLowerCase()}s</option>${[...options].filter(([key])=>key).map(([key,label]) =>
        `<option value="${esc(key)}">${esc(label)}</option>`).join("")}</select>`;
    }
    root.innerHTML = `<h2>Spray Chart Analytics</h2>
      <div class="sf-filters">${filter("player","Player",r=>r.name)}
        <button class="sf-open">Filters</button>
        <div class="sf-extra">${filter("game","Game",r=>r.date+" · "+r.opponent)}${filter("result","Result")}${filter("type","Batted-ball type")}</div>
      </div>
      <dialog class="sf-sheet" aria-label="Spray filters"><h2>Filters</h2><button>Done</button></dialog>
      <div class="sf-grid">
        <section class="panel sf-chart">
          <div class="sf-tools"><div class="sf-modes">${Object.entries(modes).map(([key,text]) =>
            `<button data-view="${key}">${text}</button>`).join("")}</div>
            <button class="sf-expand">Expand Chart ↗</button></div>
          <div class="sf-box" role="group" aria-label="Field. Use the history below for keyboard selection."><div class="sf-field"></div></div>
          <div class="sf-options"><div class="sf-legend"></div>

          </div>
          <small>Tracked Hit % = hits / all tracked balls, including other outcomes.</small><div class="sf-detail" role="status"></div>
        </section>
        <aside class="panel"></aside>
      </div>
      <details open class="sf-log panel"><summary>Batted-ball history</summary>
        <div><table><thead><tr><th>Player</th><th>Game date</th><th>Opponent</th><th>Result</th><th>Type</th></tr></thead><tbody></tbody></table></div>
      </details>
      <dialog class="sf-full" aria-label="Expanded spray chart">
        <div class="sf-controls"><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button><button>Reset</button><button>Close</button></div>
      </dialog>`;
    const stage = find(".sf-field"), box = find(".sf-box"), view = sprayField.viewport(stage);
    const full = find(".sf-full"), sheet = find(".sf-sheet"), log = find(".sf-log");
    const detail = find(".sf-detail"), legend = find(".sf-legend");
    if (profile) {
      find("h2").textContent = "Spray Chart";
      find('[data-sf="player"]').remove();
      find(".sf-filters").prepend(find('[data-sf="result"]'));
      find(".sf-expand").textContent = "Expand ↗";
      log.open = false;
    }
    const controls = [...root.querySelectorAll("select")];
    const instructions = () => !rows.length ? (all.length ? "No matching balls in play." :
      publicHistoryStatus === "loading" ? "Loading statistics…" :
      publicHistoryStatus === "ready" || source.length ? "No plottable locations for this selection." : "Spray data unavailable.") :
      mode === "heat" ? "Relative contact density within this selection, not success." :
      "Select a marker for details. Tap again to cycle nearby plays.";
    function message(row = selected) {
      const text = (row?.detail || instructions()) +
        (source.length > all.length ? " · "+(source.length-all.length)+" invalid locations excluded." : "");
      if (detail.textContent !== text) detail.textContent = text;
    }
    function highlight() {
      root.querySelectorAll(".sf-picked").forEach(el=>el.classList.remove("sf-picked"));
      if (selected) {
        find('[data-row="'+selected.id+'"]')?.classList.add("sf-picked");
        find('[data-point="'+selected.id+'"]')?.classList.add("sf-picked");
      }
      message();
    }

    function draw() {
      root.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===mode));
      sprayField.paint(stage,rows,mode,true);
      stage.querySelectorAll("[data-point]").forEach(el=>el.hidden=hidden.has(all[el.dataset.point].kind));
      legend.innerHTML = mode==="heat" ? `<strong>Contact density · ${rows.length} tracked</strong><span class="sf-low">Low</span><span class="sf-mid">Moderate</span><span class="sf-high">High</span>` : Object.entries(kinds).map(([key,label]) => {
        const count = rows.filter(r=>r.kind===key).length;
        if (!count && key==="other") return "";
        return `<button data-kind="${key}" aria-pressed="${mode!=="spray" || !hidden.has(key)}" ${mode!=="spray"?"disabled":""}><i class="sf-pin ${key}"></i>${label} (${count})</button>`;
      }).join("");
      if (mode!=="spray") legend.insertAdjacentHTML("beforeend","<small>All filtered outcomes</small>");
      highlight();
    }
    function refresh() {
      selected = null;
      rows = all.filter(r=>controls.every(c=>!c.value || String(r[c.dataset.sf])===c.value));
      const n = controls.slice(1).filter(c=>c.value).length;
      find(".sf-open").textContent = n ? "Filters ("+n+")" : "Filters";
      controls.forEach(c=>c.classList.toggle("sf-active",!!c.value));
      find("aside").innerHTML = summary(rows);
      find("summary").textContent = "Batted-ball history · "+rows.length;
      find("tbody").innerHTML = rows.map(r =>
        `<tr data-row="${r.id}"><td><button aria-label="${esc(r.detail)}">${esc(r.name)}</button></td>
        <td>${esc(r.date)}</td><td>${r.team.logo ? window.MatchupImages.logoMarkup(r.team) : ""} ${esc(r.opponent)}</td>
        <td><i class="sf-pin ${r.kind}"></i>${esc(r.result)}</td><td>${esc(r.type)}</td></tr>`).join("");
      draw();
    }
    function nearby(e) {
      if (mode!=="spray") return [];
      const rect = stage.getBoundingClientRect();
      const pos = sprayField.inverse({x:e.clientX,y:e.clientY},rect);
      const distance = r=>Math.hypot((r.x-pos.x)*rect.width/100,(r.y-pos.y)*rect.height/100);
      return rows.filter(r=>!hidden.has(r.kind) && distance(r)<= (e.pointerType==="touch"?22:10))
        .sort((a,b)=>distance(a)-distance(b) || a.id-b.id);
    }
    box.addEventListener("pointermove", e=>{ if (e.pointerType === "mouse" && !e.buttons) message(nearby(e)[0]); });
    box.onpointerleave = ()=>message();
    box.onclick = e=>{
      if (view.dragged()) return;
      const hits = nearby(e);
      if (!hits.length) return;
      selected = hits[(hits.indexOf(selected)+1)%hits.length];
      highlight();
      if (log.open) {
        const tr = find('[data-row="'+selected.id+'"]');
        log.lastElementChild.scrollTop = tr.offsetTop-48;
      }
    };
    root.onchange = e=>{
      refresh();
    };
    root.onclick = e=>{
      const target = e.target.closest("[data-row], [data-kind], [data-view]");
      if (!target) return;
      const {row,kind,view:next} = target.dataset;
      if (row!=null) {
        selected = all[row];
        mode = "spray";
        hidden.delete(selected.kind);
        view.reset();
        box.scrollIntoView({block:"center"});
      } else if (kind) {
        if (hidden.has(kind)) hidden.delete(kind);
        else hidden.add(kind);
        if (selected?.kind===kind) selected = null;
      } else {
        mode = next;
        selected = null;
      }
      draw();
      if (kind) find('[data-kind="'+kind+'"]').focus({preventScroll:true});
    };
    find(".sf-open").onclick = ()=>{
      sheet.insertBefore(find(".sf-extra"),sheet.lastElementChild);
      sheet.showModal();
    };
    sheet.querySelector("button").onclick = ()=>sheet.close();
    sheet.onclose = ()=>find(".sf-filters").append(find(".sf-extra"));
    const chart = find(".sf-chart");
    let wasOpen;
    find(".sf-expand").onclick = ()=>{
      wasOpen = log.open;
      log.open = false;
      full.append(chart,log);
      full.showModal();
      full.scrollTop = 0;
    };
    full.onclose = ()=>{
      view.reset();
      find(".sf-grid").prepend(chart);
      root.insertBefore(log,full);
      log.open = wasOpen;
      find(".sf-expand").focus({preventScroll:true});
    };
    const actions = [()=>view.zoom(.8),()=>view.zoom(1.25),()=>view.reset(),()=>full.close()];
    find(".sf-controls").querySelectorAll("button").forEach((b,i)=>b.onclick=actions[i]);
    full.onkeydown = e=>{
      const pan = {ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48]}[e.key];
      if (pan) { e.preventDefault(); view.pan(...pan); }
    };
    if (!profile) {
      const link = document.createElement("button");
      link.className = "sf-profile";
      link.textContent = "View player profile →";
      link.hidden = true;
      link.onclick = ()=>openPlayerStats(controls[0].value,statsSeasonFilter,"hitting");
      find(".sf-filters").after(link);
      controls[0].addEventListener("change",()=>{ link.hidden = !canonicalRosterPlayerForId(controls[0].value); });
    }
    refresh();
  }
  return {mount};
})();
