// Shared mobile statistics controls. The sport-specific adapter supplies the
// columns, row renderer and scoped select options. No statistics live here.
const mobileStatistics = (() => {
  const phone = matchMedia("(max-width:700px), (max-width:950px) and (max-height:520px)");
  let active;
  phone.addEventListener("change", () => active?.resize());

  function attach({root,title,presets,read,update,definitions,game,qualification,scope}) {
    const panel = root.querySelector(".ms-panel");
    const scroll = panel.querySelector(".ba-scroll");
    const find = selector => root.querySelector(selector);
    const icon = (path) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${path}</svg>`;
    panel.insertAdjacentHTML("afterbegin",`<div class="ms-tools">
      <div class="ms-title"><button class="ms-close" type="button">× Close</button>
        <h2 class="ba-title"><span>Player </span>${title} Statistics</h2>
        <button class="ms-info" aria-label="Stat definitions">ⓘ</button></div>
      <div class="ms-search"><label>${icon('<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>')}<input type="search" placeholder="Search" aria-label="Search players by name or number"></label>
        <button class="ms-filter">${icon('<path d="M2 5h20M6 11h12M10 17h4"/>')} Filters<span></span></button></div>
      <div class="ms-modes" role="group" aria-label="Table view"><button data-mode-key="quick">Quick Stats</button><button data-mode-key="full">Full Stats</button></div>
      <select class="ms-preset" aria-label="Statistical preset">${presets.map(name=>`<option value="${name}">${name==="Standard"?"Standard Stats":name}</option>`).join("")}</select>
      <div class="ms-summary"><span role="status"></span><button class="ms-expand">⛶ Expand</button></div>
      </div>`);
    panel.insertAdjacentHTML("beforeend",'<div class="ms-hint" hidden>← &nbsp; Swipe to see more statistics &nbsp; →</div>');
    root.insertAdjacentHTML("beforeend",`<dialog class="ms-sheet" aria-label="Filters">
      <div class="ms-title"><h2>Filters</h2><button aria-label="Close filters">×</button></div>
      <label>Show<select>${qualification.innerHTML}</select></label>
      <label>Game<select>${game.innerHTML}</select></label>
      <div class="ms-actions"><button>Reset</button><button>Apply Filters</button></div></dialog>
      <dialog class="ms-expanded" aria-label="Expanded ${title} statistics"></dialog>`);
    const expanded = find(".ms-expanded"), sheet = find(".ms-sheet");
    const [players,games] = sheet.querySelectorAll("select");
    const [close,reset,apply] = sheet.querySelectorAll("button");
    const search = find(".ms-search input");
    const expand = find(".ms-expand");
    const hint = find(".ms-hint");
    const anchor = document.createComment("Inline statistics");
    panel.before(anchor);
    let saved;
    function guidance() {
      hint.hidden = !phone.matches || scroll.scrollWidth <= scroll.clientWidth+1;
      panel.style.setProperty("--ms-progress",100*(scroll.scrollLeft+scroll.clientWidth)/Math.max(1,scroll.scrollWidth)+"%");
      panel.classList.toggle("ms-more",!hint.hidden && scroll.scrollLeft+scroll.clientWidth < scroll.scrollWidth-2);
    }
    function sync(count) {
      root.classList.toggle("ms-phone",phone.matches);
      if (!phone.matches) return;
      const state = read();
      const small = state.mode==="quick";
      panel.classList.toggle("ms-quick",small);
      panel.querySelectorAll("[data-mode-key]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.modeKey===state.mode)));
      find(".ms-preset").hidden = !small;
      find(".ms-preset").value = state.quickPreset;
      if (search.value!==state.query) search.value = state.query;
      const filters = Number(state.qualified)+Number(game.value!=="all");
      find(".ms-filter span").textContent = filters ? " ("+filters+")" : "";
      find(".ms-summary span").textContent = [
        count ? count+(count===1?" player":" players") : "No matching players",
        state.pitchersOnly ? "Pitchers Only" : state.qualified ? "Qualified" : "", game.value!=="all" ? game.selectedOptions[0].text : scope,
        small ? "" : scroll.querySelector('th[aria-sort]:not([aria-sort="none"]) button')?.textContent
      ].filter(Boolean).join(" · ");
      requestAnimationFrame(guidance);
    }

    function open(push) {
      if (expanded.open || !phone.matches) return;
      saved = {y:window.scrollY,top:scroll.scrollTop,left:scroll.scrollLeft,preset:read().preset};
      if (push) history.pushState({...history.state,expandedStats:true},"",location.href);
      expanded.append(panel);
      expanded.showModal();
      find(".ms-close").focus({preventScroll:true});
      scroll.scrollLeft = saved.left;
      scroll.scrollTop = saved.top;
      guidance();
    }
    function collapse() {
      if (!expanded.open) return;
      if (sheet.open) sheet.close();
      if (definitions.open) definitions.close();
      expanded.close();
      anchor.after(panel);
      scroll.scrollTop = saved.top;
      scroll.scrollLeft = saved.preset===read().preset ? saved.left : 0;
      expand.focus({preventScroll:true});
      window.scrollTo({top:saved.y,behavior:"instant"});
      guidance();
    }
    function dismiss() {
      if (history.state?.expandedStats) history.back();
      else collapse();
    }
    expand.onclick = ()=>open(true);
    find(".ms-close").onclick = dismiss;
    expanded.oncancel = e => { e.preventDefault(); dismiss(); };
    find(".ms-info").onclick = ()=>definitions.showModal();
    find(".ms-filter").onclick = ()=>{
      players.value = qualification.value;
      games.value = game.value;
      sheet.showModal();
    };
    close.onclick = ()=>sheet.close();
    reset.onclick = ()=>{ players.value="all"; games.value="all"; };
    apply.onclick = ()=>{
      sheet.close();
      update({pitchersOnly:players.value==="pitchers",qualified:players.value==="qualified",game:games.value});
    };
    search.oninput = ()=>update({query:search.value});
    find(".ms-preset").onchange = e=>update({quickPreset:e.target.value});
    panel.querySelectorAll("[data-mode-key]").forEach(b=>b.onclick=()=>update({mode:b.dataset.modeKey}));
    scroll.addEventListener("scroll",guidance,{passive:true});
    panel.addEventListener("click",e=>{
      if (expanded.open && e.target.closest("[data-stat-player]")) {
        collapse();
        history.replaceState({...history.state,expandedStats:false},"");
      }
    });
    const observer = new ResizeObserver(guidance);
    observer.observe(scroll);
    active = {
      resize() {
        if (!phone.matches) {
          if (sheet.open) sheet.close();
          if (expanded.open) dismiss();
        }
        update({});
      },
      pop() {
        if (expanded.open && !history.state?.expandedStats) { collapse(); return true; }
        if (history.state?.expandedStats && phone.matches) { update({mode:"full"}); open(false); return true; }
        return false;
      },
      destroy() { observer.disconnect(); }
    };
    if (history.state?.expandedStats && phone.matches) {
      requestAnimationFrame(()=>{
        if (!root.isConnected || !history.state?.expandedStats) return;
        update({mode:"full"});
        open(false);
      });
    }
    return sync;
  }
  return {
    attach, isPhone:()=>phone.matches, pop:()=>active?.pop(),
    detach() { active?.destroy(); active = null; }
  };
})();
