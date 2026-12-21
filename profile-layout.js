/* Smart Chat Profile — media tabs and compact detail behavior */
const mediaHost=document.querySelector("#profile-featured-status-list");
const mediaEmpty=document.querySelector("#profile-media-empty");
const mediaTabs=[...document.querySelectorAll("[data-media-tab]")];
function safeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showMediaTab(tab){
  if(!mediaHost||!mediaEmpty)return;
  mediaTabs.forEach(button=>{const active=button.dataset.mediaTab===tab;button.classList.toggle("is-active",active);button.setAttribute("aria-selected",String(active));});
  mediaEmpty.hidden=true;mediaHost.hidden=false;
  const cards=[...mediaHost.querySelectorAll(".featured-status-card")];
  if(tab==="photos"){
    let count=0;
    cards.forEach(card=>{const kind=(card.dataset.mediaKind||"").toLowerCase();const show=["image","photo","video"].includes(kind);card.hidden=!show;if(show)count++;});
    mediaHost.querySelectorAll(".featured-category").forEach(group=>{group.hidden=!group.querySelector(".featured-status-card:not([hidden])");});
    if(!count){mediaHost.hidden=true;mediaEmpty.hidden=false;mediaEmpty.textContent="Hakuna picha au video zilizobandikwa kwenye Profile kwa sasa. Bandika Status yenye picha au video ili zionekane hapa.";}
    return;
  }
  if(tab==="links"){
    const found=[];
    cards.forEach(card=>{const body=card.dataset.statusBody||"";const matches=body.match(/https?:\/\/[^\s<>"']+/g)||[];matches.forEach(url=>found.push(url.replace(/[),.;!?]+$/,"")));});
    mediaHost.hidden=true;
    if(!found.length){mediaEmpty.hidden=false;mediaEmpty.textContent="Hakuna viungo vilivyopatikana kwenye Featured Status zako kwa sasa.";}
    else{mediaEmpty.hidden=false;mediaEmpty.innerHTML=found.map(url=>'<a class="profile-media-link" href="'+safeText(url)+'" target="_blank" rel="noopener noreferrer">'+safeText(url)+'</a>').join("");}
    return;
  }
  const docs=cards.filter(card=>["document","file","pdf"].includes((card.dataset.mediaKind||"").toLowerCase()));
  cards.forEach(card=>card.hidden=true);mediaHost.querySelectorAll(".featured-category").forEach(group=>group.hidden=true);
  if(!docs.length){mediaHost.hidden=true;mediaEmpty.hidden=false;mediaEmpty.textContent="Hakuna nyaraka zilizohifadhiwa kwenye Featured Status zako kwa sasa.";}
  else{mediaHost.hidden=false;mediaEmpty.hidden=true;docs.forEach(card=>{card.hidden=false;const group=card.closest(".featured-category");if(group)group.hidden=false;});}
}
mediaTabs.forEach(button=>button.addEventListener("click",()=>showMediaTab(button.dataset.mediaTab)));
if(mediaTabs.length)showMediaTab("photos");
