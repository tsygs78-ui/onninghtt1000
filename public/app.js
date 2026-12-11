const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let me=null, content=null, group=1, choice="SEXY";
async function api(url,opts={}){const r=await fetch(url,{headers:{"Content-Type":"application/json",...(opts.headers||{})},...opts});let j={};try{j=await r.json()}catch{}if(!r.ok)throw Error(j.error||"Có lỗi xảy ra");return j}
function money(n){return Number(n||0).toLocaleString("vi-VN")}
function card(x){return `<article class="item-card"><h3>${esc(x.title)}</h3><p>${esc(x.body||"")}</p>${x.image_url?`<img src="${attr(x.image_url)}" alt="" style="max-width:100%;max-height:220px;border-radius:9px">`:""}${x.video_url?`<p><a target="_blank" rel="noopener" href="${attr(x.video_url)}">Mở video nội dung</a></p>`:""}${x.link_url?`<p><a target="_blank" rel="noopener" href="${attr(x.link_url)}">Mở liên kết</a></p>`:""}</article>`}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function attr(s){return esc(s).replace(/javascript:/gi,"")}
function showPage(name){$$(".page").forEach(p=>p.classList.toggle("active",p.id===name));$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===name));window.scrollTo(0,0)}
// Chỉ mở một mục tài khoản tại một thời điểm; mặc định tất cả đều thu gọn.
$$('.account-option').forEach(item=>item.addEventListener('toggle',()=>{if(item.open)$$('.account-option').forEach(other=>{if(other!==item)other.open=false})}));
$$(".nav-item").forEach(b=>b.onclick=()=>showPage(b.dataset.page));
async function refresh(){
 const d=await api("/api/me");me=d.user;if(!me){location.href="/login.html";return}
 $("#hello").textContent=me.username;$("#username").textContent=me.username;$("#profileSummary").textContent=[me.full_name,me.phone,me.email].filter(Boolean).join(" · ")||"Chưa cập nhật thông tin cá nhân";$("#points").textContent=money(me.points)+" điểm";$("#available").textContent=money(me.points)+" điểm";
 $("#adminLink").hidden=me.role!=="admin";
 content=await api("/api/content");
 $("#notices").innerHTML=content.notices.map(card).join("")||'<p class="muted">Chưa có thông báo.</p>';
 $("#accountNotices").innerHTML=content.notices.map(card).join("")||'<p class="muted">Chưa có thông báo.</p>';
 $("#citiesList").innerHTML=content.cities.map(card).join("")||'<p class="muted">Chưa có nội dung tỉnh thành.</p>';
 $("#cinemaList").innerHTML=content.cinema.map(card).join("")||'<p class="muted">Chưa có nội dung phim.</p>';
 $("#featured").innerHTML=content.featured.slice(0,4).map(x=>`<article class="feature-card">${x.image_url?`<img src="${attr(x.image_url)}">`:'<div class="video-placeholder" style="height:64px">ON</div>'}<div><b>${esc(x.title)}</b><p>${esc(x.body||"")}</p>${x.link_url?`<a href="${attr(x.link_url)}" target="_blank" rel="noopener">Giao lưu</a>`:""}</div></article>`).join("")||'<p class="muted">Chưa có thành viên nổi bật.</p>';
 const intro=content.intro.find(x=>x.video_url); if(intro)$("#introVideo").innerHTML=`<a target="_blank" rel="noopener" href="${attr(intro.video_url)}">▶ Mở video giới thiệu: ${esc(intro.title)}</a>`;
 $("#supportLinks").innerHTML=content.support.map(x=>`<div class="item-card"><b>${esc(x.title)}</b><p>${esc(x.body||"")}</p>${x.link_url?`<a href="${attr(x.link_url)}" target="_blank" rel="noopener">Mở liên kết hỗ trợ</a>`:""}</div>`).join("")||"<p class=\"muted\">Admin chưa thêm liên kết hỗ trợ.</p>";
 await loadBank(); await loadHistory();
}
async function loadBank(){const b=await api("/api/bank");$("#bankName").value=b.bank_name||"";$("#accountName").value=b.account_name||"";$("#accountNumber").value=b.account_number||""}
async function loadHistory(){const h=await api("/api/history");let all=[...h.votes.map(x=>({...x,label:`Vote ${x.group_no} · ${x.choice}`,kind:"vote",amount:-x.points})),...h.requests.map(x=>({...x,label:`${x.kind==="deposit"?"Nạp điểm":"Rút điểm"} · ${x.status}`,kind:x.kind})),...h.ledger.map(x=>({...x,label:x.note||x.kind,kind:"ledger"}))].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));$("#history").innerHTML=all.filter(x=>x.kind!=="vote").map(x=>`<div class="item-card"><b>${esc(x.label)}</b><p>${money(x.amount)} · ${esc(x.created_at||"")}</p></div>`).join("")||'<p class="muted">Chưa có lịch sử giao dịch.</p>';$("#voteHistory").innerHTML=h.votes.map(x=>`<div class="item-card"><b>Vote ${esc(x.group_no)} · ${esc(x.choice)}</b><p>${money(x.points)} điểm · ${esc(x.created_at||"")}</p></div>`).join("")||'<p class="muted">Chưa có lịch sử Vote.</p>'}
$$("[data-group]").forEach(b=>b.onclick=()=>{group=Number(b.dataset.group);$$("[data-group]").forEach(x=>x.classList.toggle("selected",x===b))});
$$("[data-choice]").forEach(b=>b.onclick=()=>{choice=b.dataset.choice;$$("[data-choice]").forEach(x=>x.classList.toggle("selected",x===b))});
$("#voteAmount").oninput=()=>$("#remaining").textContent=money(Math.max(0,(me?.points||0)-Number($("#voteAmount").value||0)));
$("#confirmVote").onclick=async()=>{try{const amount=Number($("#voteAmount").value);const r=await api("/api/vote",{method:"POST",body:JSON.stringify({group,choice,amount})});$("#voteMessage").textContent="Vote thành công.";$("#voteMessage").className="message success";await refresh()}catch(e){$("#voteMessage").textContent=e.message;$("#voteMessage").className="message"}};
$("#saveBank").onclick=async()=>{try{await api("/api/bank",{method:"PUT",body:JSON.stringify({bank_name:$("#bankName").value,account_name:$("#accountName").value,account_number:$("#accountNumber").value})});$("#bankMessage").textContent="Đã lưu thông tin.";$("#bankMessage").className="message success"}catch(e){$("#bankMessage").textContent=e.message}};
async function request(kind){const amount=Number(kind==="deposit"?$("#depositAmount").value:$("#withdrawAmount").value);const note=$("#depositNote").value;try{await api("/api/request",{method:"POST",body:JSON.stringify({kind,amount,note})});alert("Đã gửi yêu cầu. Chờ Admin xử lý.");await loadHistory()}catch(e){alert(e.message)}}
$("#depositBtn").onclick=()=>request("deposit");$("#withdrawBtn").onclick=()=>request("withdraw");
$("#sendIncident").onclick=async()=>{try{await api("/api/incident",{method:"POST",body:JSON.stringify({message:$("#incidentMessage").value})});$("#incidentMessage").value="";alert("Đã gửi hỗ trợ.")}catch(e){alert(e.message)}};
$("#logout").onclick=async()=>{await api("/api/logout",{method:"POST"});location.href="/login.html"};
refresh().catch(()=>location.href="/login.html");
