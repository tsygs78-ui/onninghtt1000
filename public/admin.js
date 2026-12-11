
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

let data = null;
let editing = null;

async function api(url, options = {}) {
  const isForm = options.body instanceof FormData;
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {})
    }
  });

  let result = {};
  try { result = await response.json(); } catch {}
  if (!response.ok) throw new Error(result.error || "Có lỗi xảy ra");
  return result;
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function msg(text) {
  const el = $("#adminMsg");
  if (el) el.textContent = text;
}

function tab(name) {
  const section = document.getElementById(name);
  if (!section) return;

  $$(".admin-tabs button").forEach(button => {
    button.classList.toggle("active", button.dataset.tab === name);
  });

  $$(".admin-section").forEach(item => {
    item.hidden = item.id !== name;
  });
}

$$(".admin-tabs button").forEach(button => {
  button.addEventListener("click", () => tab(button.dataset.tab));
});

window.refreshAdmin = () => load().catch(error => msg(error.message));

function money(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function card(title, body, actions = "") {
  return `<article class="panel"><h3>${title}</h3>${body}${actions}</article>`;
}

async function load() {
  data = await api("/api/admin/overview");
  renderStats();
  renderUsers();
  renderBanks();
  renderRequests();
  renderVotes();
  renderLedger();
  renderContent();
  renderNotices();
  renderIncidents();
  renderRecent();
}

function renderStats() {
  const users = data.users || [];
  const requests = data.requests || [];
  const pending = requests.filter(x => x.status === "pending").length;

  $("#adminStats").innerHTML = [
    ["Thành viên", users.length],
    ["Yêu cầu chờ", pending],
    ["Nội dung", (data.content || []).length],
    ["Yêu cầu hỗ trợ", (data.incidents || []).length]
  ].map(([name, value]) =>
    `<div><small>${name}</small><h2>${money(value)}</h2></div>`
  ).join("");
}

function renderUsers() {
  const query = ($("#userSearch")?.value || "").toLowerCase();
  const users = (data.users || []).filter(user =>
    `${user.id} ${user.username} ${user.full_name}`.toLowerCase().includes(query)
  );

  $("#usersList").innerHTML = users.map(user => card(
    esc(user.full_name || user.username || "Thành viên"),
    `<p>ID: ${esc(user.id)}</p>
     <p>Tài khoản: ${esc(user.username)}</p>
     <p>Điểm: <b>${money(user.points)}</b></p>
     <p>Trạng thái: ${user.locked ? "Đã khóa" : "Hoạt động"}</p>`,
    `<button class="secondary" onclick="editMember(${Number(user.id)})">Sửa đầy đủ</button>`
  )).join("") || "<p>Không có thành viên.</p>";
}

function renderBanks() {
  const query = ($("#bankSearch")?.value || "").toLowerCase();
  const users = (data.users || []).filter(user =>
    `${user.full_name} ${user.bank_name} ${user.account_name} ${user.account_number}`
      .toLowerCase().includes(query)
  );

  $("#banksList").innerHTML = users.map(user => card(
    esc(user.full_name || user.username),
    `<p>Ngân hàng: ${esc(user.bank_name)}</p>
     <p>Chủ tài khoản: ${esc(user.account_name)}</p>
     <p>Số tài khoản: ${esc(user.account_number)}</p>`,
    `<button class="secondary" onclick="editMember(${Number(user.id)})">Chỉnh sửa</button>`
  )).join("") || "<p>Chưa có thông tin ngân hàng.</p>";
}

function renderRequests() {
  const filter = $("#requestFilter")?.value || "all";
  const requests = (data.requests || []).filter(item =>
    filter === "all" || item.status === filter
  );

  $("#requestsList").innerHTML = requests.map(item => card(
    `${esc(item.type || "Yêu cầu")} #${esc(item.id)}`,
    `<p>Thành viên: ${esc(item.user_id)}</p>
     <p>Số điểm: ${money(item.amount)}</p>
     <p>Trạng thái: ${esc(item.status)}</p>`,
    `<button class="secondary" onclick="requestAction(${Number(item.id)},'approve')">Duyệt</button>
     <button class="secondary" onclick="requestAction(${Number(item.id)},'reject')">Từ chối</button>
     ${item.type === "withdraw" ? `<button class="primary" onclick="requestAction(${Number(item.id)},'paid')">Đã chuyển</button>` : ""}`
  )).join("") || "<p>Không có yêu cầu.</p>";
}

function renderVotes() {
  const query = ($("#voteSearch")?.value || "").toLowerCase();
  const votes = (data.votes || []).filter(item =>
    JSON.stringify(item).toLowerCase().includes(query)
  );

  $("#votesList").innerHTML = votes.map(item =>
    card(`Vote #${esc(item.id)}`,
      `<p>Thành viên: ${esc(item.user_id)}</p>
       <p>${esc(item.created_at || "")}</p>`
    )
  ).join("") || "<p>Chưa có dữ liệu vote.</p>";
}

function renderLedger() {
  $("#ledgerList").innerHTML = (data.ledger || []).map(item =>
    card(
      `Biến động điểm #${esc(item.id)}`,
      `<p>Thành viên: ${esc(item.user_id)}</p>
       <p>Số điểm: ${money(item.amount)}</p>
       <p>Lý do: ${esc(item.note || item.reason || "")}</p>
       <p>Thời gian: ${esc(item.created_at || "")}</p>`
    )
  ).join("") || "<p>Chưa có lịch sử.</p>";
}

function renderContent() {
  $("#contentList").innerHTML = (data.content || []).map(item => {
    const image = item.image_url
      ? `<img src="${esc(item.image_url)}" alt="" style="width:100%;max-height:190px;object-fit:cover;border-radius:12px">`
      : "";
    const video = item.video_url
      ? `<p><a href="${esc(item.video_url)}" target="_blank" rel="noopener">Xem video</a></p>`
      : "";

    return card(
      esc(item.title),
      `${image}<p>Vị trí: ${esc(item.section)}</p>
       <p>${esc(item.body)}</p>${video}`,
      `<button class="secondary" onclick="editContent(${Number(item.id)})">Sửa</button>
       <button class="secondary" onclick="deleteContent(${Number(item.id)})">Xóa</button>`
    );
  }).join("") || "<p>Chưa có nội dung.</p>";
}

function renderNotices() {
  $("#noticesList").innerHTML = (data.notices || []).map(item =>
    card(
      esc(item.title),
      `<p>${esc(item.body)}</p>`,
      `<button class="secondary" onclick="deleteNotice(${Number(item.id)})">Xóa</button>`
    )
  ).join("") || "<p>Chưa có thông báo.</p>";
}

function renderIncidents() {
  $("#incidentsList").innerHTML = (data.incidents || []).map(item =>
    card(
      `Yêu cầu #${esc(item.id)}`,
      `<p>${esc(item.message || item.body || "")}</p>
       <p>Trạng thái: ${esc(item.status)}</p>`,
      `<button class="secondary" onclick="incidentStatus(${Number(item.id)},'in_progress')">Đang xử lý</button>
       <button class="primary" onclick="incidentStatus(${Number(item.id)},'resolved')">Hoàn tất</button>`
    )
  ).join("") || "<p>Chưa có yêu cầu hỗ trợ.</p>";
}

function renderRecent() {
  const target = $("#recentRequests");
  if (!target) return;
  target.innerHTML = (data.requests || []).slice(0, 5).map(item =>
    `<div class="panel">Yêu cầu #${esc(item.id)} · ${esc(item.status)} · ${money(item.amount)} điểm</div>`
  ).join("") || "<p>Chưa có yêu cầu.</p>";
}

function openEdit(title, fields, onSave) {
  const dialog = $("#editDialog");
  if (!dialog) return msg("Không tìm thấy hộp chỉnh sửa.");

  editing = onSave;
  $("#editTitle").textContent = title;
  $("#editFields").innerHTML = fields;
  dialog.showModal();
}

window.closeEdit = () => {
  $("#editDialog")?.close();
  editing = null;
};

$("#editForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!editing) return;

  const values = Object.fromEntries(new FormData(event.target).entries());
  try {
    await editing(values);
    closeEdit();
    await load();
    msg("Đã lưu thay đổi.");
  } catch (error) {
    msg(error.message);
  }
});

window.editMember = id => {
  const user = (data.users || []).find(item => Number(item.id) === id);
  if (!user) return;

  openEdit("Chỉnh sửa thành viên", `
    <label>Họ tên</label><input name="full_name" value="${esc(user.full_name)}">
    <label>Số điện thoại</label><input name="phone" value="${esc(user.phone)}">
    <label>Email</label><input name="email" value="${esc(user.email)}">
    <label>Ngân hàng</label><input name="bank_name" value="${esc(user.bank_name)}">
    <label>Chủ tài khoản</label><input name="account_name" value="${esc(user.account_name)}">
    <label>Số tài khoản</label><input name="account_number" value="${esc(user.account_number)}">
    <label>Điểm hiện tại</label><input name="points" type="number" value="${Number(user.points || 0)}">
    <label><input name="locked" type="checkbox" ${user.locked ? "checked" : ""}> Khóa tài khoản</label>
    <label><input name="frozen" type="checkbox" ${user.frozen ? "checked" : ""}> Đóng băng tài khoản</label>
  `, async values => {
    await api(`/api/admin/users/${id}/profile`, {
      method: "PUT",
      body: JSON.stringify({
        full_name: values.full_name,
        phone: values.phone,
        email: values.email
      })
    });

    await api(`/api/admin/users/${id}/bank`, {
      method: "PUT",
      body: JSON.stringify({
        bank_name: values.bank_name,
        account_name: values.account_name,
        account_number: values.account_number
      })
    });

    await api(`/api/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        points: Number(values.points),
        locked: values.locked === "on",
        frozen: values.frozen === "on"
      })
    });
  });
};

window.requestAction = async (id, action) => {
  if (!confirm("Bạn chắc chắn muốn thực hiện thao tác này?")) return;
  try {
    await api(`/api/admin/requests/${id}`, {
      method: "POST",
      body: JSON.stringify({ action })
    });
    await load();
    msg("Đã xử lý yêu cầu.");
  } catch (error) {
    msg(error.message);
  }
};

async function uploadImage(file) {
  if (!file) return "";
  const form = new FormData();
  form.append("image", file);
  const result = await api("/api/admin/upload", {
    method: "POST",
    body: form
  });
  return result.url;
}

window.editContent = id => {
  const item = (data.content || []).find(x => Number(x.id) === id);
  if (!item) return;

  openEdit("Sửa nội dung", `
    <label>Vị trí</label><input name="section" value="${esc(item.section)}" required>
    <label>Tiêu đề</label><input name="title" value="${esc(item.title)}" required>
    <label>Mô tả</label><textarea name="body">${esc(item.body)}</textarea>
    <label>Ảnh mới</label><input name="image_file" type="file" accept="image/*">
    <label>Đường dẫn ảnh</label><input name="image_url" value="${esc(item.image_url)}">
    <label>Video</label><input name="video_url" value="${esc(item.video_url)}">
    <label>Liên kết</label><input name="link_url" value="${esc(item.link_url)}">
  `, async values => {
    const file = $("#editFields [name=image_file]")?.files?.[0];
    if (file) values.image_url = await uploadImage(file);
    delete values.image_file;

    await api(`/api/admin/content/${id}`, {
      method: "PUT",
      body: JSON.stringify(values)
    });
  });
};

window.deleteContent = async id => {
  if (!confirm("Xóa nội dung này?")) return;
  try {
    await api(`/api/admin/content/${id}`, { method: "DELETE" });
    await load();
    msg("Đã xóa nội dung.");
  } catch (error) { msg(error.message); }
};

window.deleteNotice = async id => {
  if (!confirm("Xóa thông báo này?")) return;
  try {
    await api(`/api/admin/notices/${id}`, { method: "DELETE" });
    await load();
    msg("Đã xóa thông báo.");
  } catch (error) { msg(error.message); }
};

window.incidentStatus = async (id, status) => {
  try {
    await api(`/api/admin/incidents/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    await load();
    msg("Đã cập nhật trạng thái.");
  } catch (error) { msg(error.message); }
};

$("#contentForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const fd = new FormData(form);
  const file = fd.get("image_file");

  try {
    let image_url = fd.get("image_url") || "";
    if (file?.size) image_url = await uploadImage(file);

    await api("/api/admin/content", {
      method: "POST",
      body: JSON.stringify({
        section: fd.get("section"),

        title: fd.get("title"),
        body: fd.get("body"),
        image_url,
        video_url: fd.get("video_url"),
        link_url: fd.get("link_url")
      })
    });

    form.reset();
    $("#contentImagePreview")?.setAttribute("hidden", "");
    await load();
    msg("Đã thêm nội dung.");
  } catch (error) { msg(error.message); }
});

$("#noticeForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const fd = new FormData(event.currentTarget);

  try {
    await api("/api/admin/notices", {
      method: "POST",
      body: JSON.stringify({
        title: fd.get("title"),
        body: fd.get("body")
      })
    });
    event.currentTarget.reset();
    await load();
    msg("Đã đăng thông báo.");
  } catch (error) { msg(error.message); }
});

$("#contentImageFile")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  const preview = $("#contentImagePreview");
  if (!file || !preview) return;

  if (file.size > 5 * 1024 * 1024) {
    msg("Ảnh tối đa 5 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    preview.hidden = false;
    preview.innerHTML = `<img src="${reader.result}" alt="Xem trước ảnh">`;
  };
  reader.readAsDataURL(file);
});

$("#userSearch")?.addEventListener("input", renderUsers);
$("#bankSearch")?.addEventListener("input", renderBanks);
$("#voteSearch")?.addEventListener("input", renderVotes);
$("#requestFilter")?.addEventListener("change", renderRequests);

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const session = await api("/api/me");
    if (session.user?.role !== "admin") {
      location.href = "/";
      return;
    }
    await load();
  } catch (error) {
    msg(error.message);
    location.href = "/login.html";
  }
});


