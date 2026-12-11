
'use strict';

/* =========================================
   ONNIGHTT ADMIN - COMPLETE ADMIN.JS
   Compatible with the supplied server.js
========================================= */

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

let data = null;
let editing = null;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

function money(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function date(value) {
  if (!value) return '-';
  const d = new Date(String(value).replace(' ', 'T') + 'Z');
  return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleString('vi-VN');
}

function msg(text) {
  const el = $('#adminMsg');
  if (el) el.textContent = text || '';
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers
  });

  let result = {};
  try {
    result = await response.json();
  } catch (_) {}

  if (!response.ok) {
    throw new Error(result.error || 'Có lỗi xảy ra.');
  }

  return result;
}

function section(id) {
  return document.getElementById(id);
}

function mount(id, heading) {
  const parent = section(id);
  if (!parent) return null;

  let box = document.getElementById('onn-admin-' + id);

  if (!box) {
    box = document.createElement('div');
    box.id = 'onn-admin-' + id;
    box.className = 'onn-admin-generated';
    parent.appendChild(box);
  }

  box.innerHTML = `
    <div class="onn-admin-heading">${esc(heading)}</div>
    <div class="onn-admin-table-wrap">
      <div class="onn-admin-table-content"></div>
    </div>
  `;

  return $('.onn-admin-table-content', box);
}

function table(headers, rows) {
  return `
    <table class="onn-admin-table">
      <thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.length ? rows.join('') : `
          <tr><td colspan="${headers.length}" class="onn-empty">Chưa có dữ liệu.</td></tr>
        `}
      </tbody>
    </table>
  `;
}

function injectStyle() {
  if ($('#onnAdminStyle')) return;

  const style = document.createElement('style');
  style.id = 'onnAdminStyle';
  style.textContent = `
    .onn-admin-generated{margin-top:18px;color:#e8efff}
    .onn-admin-heading{font-size:18px;font-weight:800;margin:12px 0;color:#7db8ff}
    .onn-admin-table-wrap{width:100%;overflow-x:auto;border:1px solid #263958;border-radius:12px;background:#101a2b}
    .onn-admin-table{width:100%;min-width:720px;border-collapse:collapse;font-size:13px}
    .onn-admin-table th,.onn-admin-table td{padding:12px 10px;text-align:left;border-bottom:1px solid #263958;vertical-align:middle}
    .onn-admin-table th{background:#172943;color:#9dc9ff;white-space:nowrap}
    .onn-admin-table tr:last-child td{border-bottom:0}
    .onn-admin-table button,.onn-btn{border:1px solid #3768a5;border-radius:7px;padding:7px 10px;margin:2px;background:#173b67;color:white;cursor:pointer}
    .onn-admin-table button.danger{background:#652b3a;border-color:#a64a60}
    .onn-admin-table button.success{background:#15543f;border-color:#258866}
    .onn-admin-table button:disabled{opacity:.5;cursor:not-allowed}
    .onn-empty{text-align:center!important;color:#9aaac1;padding:24px!important}
    .onn-status{display:inline-block;padding:4px 8px;border-radius:20px;background:#263958}
    .onn-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:12px 0}
    .onn-stat{background:#14243b;border:1px solid #29476d;padding:14px;border-radius:12px}
    .onn-stat small{display:block;color:#a9bdd8}
    .onn-stat strong{display:block;font-size:21px;margin-top:7px;color:#80bdff}
    #onnEditDialog{width:min(92%,520px);max-height:85vh;overflow:auto;background:#101b2c;color:#eef5ff;border:1px solid #426b9d;border-radius:14px;padding:20px}
    #onnEditDialog::backdrop{background:#000b}
    #onnEditDialog label{display:block;margin:12px 0 5px}
    #onnEditDialog input,#onnEditDialog textarea,#onnEditDialog select{width:100%;box-sizing:border-box;padding:11px;border:1px solid #385477;border-radius:8px;background:#0b1422;color:white}
    #onnEditDialog textarea{min-height:90px}
    .onn-edit-actions{display:flex;gap:8px;margin-top:18px}
    .onn-edit-actions button{flex:1;padding:11px;border:0;border-radius:8px;background:#1766b1;color:white}
    .onn-edit-actions button:last-child{background:#39485c}
    .onn-actions{min-width:180px}
  `;
  document.head.appendChild(style);
}

function tab(name) {
  const target = section(name);
  if (!target || !target.classList.contains('admin-section')) return;

  $$('.admin-section').forEach(item => {
    item.hidden = item.id !== name;
  });

  $$('.admin-tabs button').forEach(button => {
    const active = button.dataset.tab === name;
    button.classList.toggle('active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
  });

  msg('');
}

function renderStats() {
  const el = $('#adminStats');
  if (!el || !data) return;

  const users = data.users || [];
  const requests = data.requests || [];

  const pending = requests.filter(x => x.status === 'pending').length;
  const locked = users.filter(x => Number(x.locked) === 1).length;

  el.innerHTML = `
    <div class="onn-stats">
      <div class="onn-stat"><small>Tổng thành viên</small><strong>${users.length}</strong></div>
      <div class="onn-stat"><small>Yêu cầu chờ xử lý</small><strong>${pending}</strong></div>
      <div class="onn-stat"><small>Tài khoản bị khóa</small><strong>${locked}</strong></div>
      <div class="onn-stat"><small>Tổng lượt Vote</small><strong>${(data.votes || []).length}</strong></div>
    </div>
  `;
}

function renderUsers() {
  const el = mount('users', 'QUẢN LÝ THÀNH VIÊN');
  if (!el) return;

  const rows = (data.users || []).map(u => `
    <tr>
      <td>${u.id}</td>
      <td><b>${esc(u.username)}</b><br>${esc(u.full_name)}</td>
      <td>${esc(u.phone)}<br>${esc(u.email)}</td>
      <td>${money(u.points)}</td>
      <td>${u.role === 'admin' ? 'Admin' : 'Thành viên'}</td>
      <td>${u.locked ? 'Đã khóa' : u.frozen ? 'Đóng băng' : 'Hoạt động'}</td>
      <td class="onn-actions">
        <button onclick="editMember(${u.id})">Sửa đầy đủ</button>
        <button onclick="editBank(${u.id})">Ngân hàng</button>
        <button onclick="resetPassword(${u.id})">Đổi mật khẩu</button>
      </td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Tài khoản', 'Liên hệ', 'Điểm', 'Vai trò', 'Trạng thái', 'Thao tác'],
    rows
  );
}

function renderBanks() {
  const el = mount('banks', 'QUẢN LÝ TÀI KHOẢN NGÂN HÀNG');
  if (!el) return;

  const rows = (data.users || []).map(u => `
    <tr>
      <td>${esc(u.username)}</td>
      <td>${esc(u.bank_name)}</td>
      <td>${esc(u.account_name)}</td>
      <td>${esc(u.account_number)}</td>
      <td><button onclick="editBank(${u.id})">Chỉnh sửa</button></td>
    </tr>
  `);

  el.innerHTML = table(
    ['Thành viên', 'Ngân hàng', 'Chủ tài khoản', 'Số tài khoản', 'Thao tác'],
    rows
  );
}

function requestStatus(status) {
  const names = {
    pending: 'Đang chờ',
    approved: 'Đã duyệt',
    rejected: 'Đã từ chối',
    paid: 'Đã xử lý'
  };
  return names[status] || status;
}

function renderRequests() {
  const el = mount('requests', 'QUẢN LÝ NẠP TIỀN VÀ RÚT TIỀN');
  if (!el) return;

  const rows = (data.requests || []).map(r => `
    <tr>
      <td>${r.id}</td>
      <td>${esc(r.username)}</td>
      <td>${r.kind === 'deposit' ? 'Nạp tiền' : 'Rút tiền'}</td>
      <td>${money(r.amount)}</td>
      <td>${esc(r.note)}</td>
      <td>${requestStatus(r.status)}</td>
      <td class="onn-actions">
        ${r.status === 'pending' ? `
          ${r.kind === 'deposit'
            ? `<button class="success" onclick="requestAction(${r.id},'approve')">Duyệt nạp</button>`
            : `<button class="success" onclick="requestAction(${r.id},'paid')">Xác nhận đã chuyển</button>`
          }
          <button class="danger" onclick="requestAction(${r.id},'reject')">Từ chối</button>
        ` : '-'}
      </td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Thành viên', 'Loại', 'Số tiền/điểm', 'Ghi chú', 'Trạng thái', 'Thao tác'],
    rows
  );
}

function renderVotes() {
  const el = mount('votes', 'LỊCH SỬ VOTE');
  if (!el) return;

  const rows = (data.votes || []).map(v => `
    <tr>
      <td>${v.id}</td>
      <td>${esc(v.username)}</td>
      <td>Vote ${v.group_no}</td>
      <td>${esc(v.choice)}</td>
      <td>${money(v.points)}</td>
      <td>${date(v.created_at)}</td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Thành viên', 'Nhóm', 'Lựa chọn', 'Điểm', 'Thời gian'],
    rows
  );
}

function renderLedger() {
  const el = mount('ledger', 'LỊCH SỬ GIAO DỊCH');
  if (!el) return;

  const rows = (data.ledger || []).map(v => `
    <tr>
      <td>${v.id}</td>
      <td>${esc(v.username)}</td>
      <td>${esc(v.kind)}</td>
      <td>${money(v.amount)}</td>
      <td>${esc(v.note)}</td>
      <td>${date(v.created_at)}</td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Thành viên', 'Loại giao dịch', 'Số điểm', 'Ghi chú', 'Thời gian'],
    rows
  );
}

function renderContent() {
  const el = mount('content', 'QUẢN LÝ HÌNH ẢNH VÀ NỘI DUNG');
  if (!el) return;

  const rows = (data.content || []).map(c => `
    <tr>
      <td>${c.id}</td>
      <td>${esc(c.section)}</td>
      <td>${esc(c.title)}</td>
      <td>${esc(c.body)}</td>
      <td>${c.image_url ? `<a href="${esc(c.image_url)}" target="_blank" rel="noopener">Xem ảnh</a>` : '-'}</td>
      <td>${c.video_url ? `<a href="${esc(c.video_url)}" target="_blank" rel="noopener">Xem video</a>` : '-'}</td>
      <td class="onn-actions">
        <button onclick="editContent(${c.id})">Sửa</button>
        <button class="danger" onclick="deleteContent(${c.id})">Xóa</button>
      </td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Danh mục', 'Tiêu đề', 'Mô tả', 'Hình ảnh', 'Video', 'Thao tác'],
    rows
  );
}

function renderNotices() {
  const el = mount('notices', 'QUẢN LÝ THÔNG BÁO');
  if (!el) return;

  const rows = (data.notices || []).map(n => `
    <tr>
      <td>${n.id}</td>
      <td>${esc(n.title)}</td>
      <td>${esc(n.body)}</td>
      <td>${date(n.created_at)}</td>
      <td><button class="danger" onclick="deleteNotice(${n.id})">Xóa</button></td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Tiêu đề', 'Nội dung', 'Ngày tạo', 'Thao tác'],
    rows
  );
}

function renderIncidents() {
  const el = mount('incidents', 'YÊU CẦU HỖ TRỢ');
  if (!el) return;

  const rows = (data.incidents || []).map(i => `
    <tr>
      <td>${i.id}</td>
      <td>${esc(i.username)}</td>
      <td>${esc(i.message)}</td>
      <td>${esc(i.status)}</td>
      <td class="onn-actions">
        <button onclick="incidentStatus(${i.id},'in_progress')">Đang xử lý</button>
        <button class="success" onclick="incidentStatus(${i.id},'resolved')">Đã giải quyết</button>
      </td>
    </tr>
  `);

  el.innerHTML = table(
    ['ID', 'Thành viên', 'Nội dung', 'Trạng thái', 'Thao tác'],
    rows
  );
}

function renderRecent() {
  const el = $('#adminRecent');
  if (!el) return;

  const items = [
    ...(data.requests || []).map(x => ({
      title: 'Yêu cầu ' + x.kind,
      detail: x.username + ' - ' + money(x.amount),
      time: x.created_at
    })),
    ...(data.votes || []).map(x => ({
      title: 'Vote ' + x.group_no,
      detail: x.username + ' - ' + x.choice,
      time: x.created_at
    }))
  ].sort((a, b) => String(b.time).localeCompare(String(a.time))).slice(0, 10);

  el.innerHTML = items.map(x => `
    <p><b>${esc(x.title)}</b> — ${esc(x.detail)}
    <small>${date(x.time)}</small></p>
  `).join('') || 'Chưa có hoạt động.';
}

async function load() {
  data = await api('/api/admin/overview');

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

window.refreshAdmin = async function() {
  try {
    msg('Đang tải dữ liệu...');
    await load();
    msg('Đã cập nhật dữ liệu.');
  } catch (error) {
    msg(error.message);
  }
};

/* =========================================
   FORM EDITOR
========================================= */

function createEditor() {
  if ($('#onnEditDialog')) return;

  const dialog = document.createElement('dialog');
  dialog.id = 'onnEditDialog';
  dialog.innerHTML = `
    <form id="onnEditForm">
      <h3 id="onnEditTitle">Chỉnh sửa</h3>
      <div id="onnEditFields"></div>
      <div class="onn-edit-actions">
        <button type="submit">Lưu thay đổi</button>
        <button type="button" id="onnEditCancel">Đóng</button>
      </div>
    </form>
  `;

  document.body.appendChild(dialog);

  $('#onnEditCancel', dialog).addEventListener('click', () => dialog.close());

  $('#onnEditForm', dialog).addEventListener('submit', async event => {
    event.preventDefault();
    if (!editing) return;

    const form = event.target;
    const values = {};

    for (const field of editing.fields) {
      const input = form.elements[field.name];
      values[field.name] = field.type === 'checkbox'
        ? input.checked
        : input.value;
    }

    const save = editing.save;
    const button = $('button[type="submit"]', form);

    try {
      button.disabled = true;
      button.textContent = 'Đang lưu...';

      await save(values);
      dialog.close();
      editing = null;
      await load();
      msg('Đã lưu thay đổi thành công.');
    } catch (error) {
      msg(error.message);
    } finally {
      button.disabled = false;
      button.textContent = 'Lưu thay đổi';
    }
  });
}

function openEdit(title, fields, onSave) {
  createEditor();

  editing = { fields, save: onSave };

  $('#onnEditTitle').textContent = title;

  $('#onnEditFields').innerHTML = fields.map(f => {
    const label = `<label>${esc(f.label)}</label>`;

    if (f.type === 'checkbox') {
      return `
        <label>
          <input type="checkbox" name="${esc(f.name)}"
            ${f.value ? 'checked' : ''}>
          ${esc(f.label)}
        </label>
      `;
    }

    if (f.type === 'select') {
      return label + `
        <select name="${esc(f.name)}">
          ${(f.options || []).map(o => `
            <option value="${esc(o.value)}"
              ${String(o.value) === String(f.value) ? 'selected' : ''}>
              ${esc(o.label)}
            </option>
          `).join('')}
        </select>
      `;
    }

    if (f.type === 'textarea') {
      return label + `
        <textarea name="${esc(f.name)}">${esc(f.value)}</textarea>
      `;
    }

    return label + `
      <input
        name="${esc(f.name)}"
        type="${esc(f.type || 'text')}"
        value="${esc(f.value)}"
        ${f.required ? 'required' : ''}
        ${f.min !== undefined ? `min="${f.min}"` : ''}
      >
    `;
  }).join('');

  $('#onnEditDialog').showModal();
}

/* =========================================
   MEMBER ACTIONS
========================================= */

window.editMember = function(id) {
  const u = (data.users || []).find(x => Number(x.id) === Number(id));
  if (!u) return msg('Không tìm thấy thành viên.');

  openEdit('SỬA THÔNG TIN THÀNH VIÊN', [
    { name: 'full_name', label: 'Họ và tên', value: u.full_name },
    { name: 'phone', label: 'Số điện thoại', value: u.phone },
    { name: 'email', label: 'Email', value: u.email, type: 'email' },
    { name: 'points', label: 'Điểm hiện tại', value: u.points, type: 'number', min: 0 },
    { name: 'locked', label: 'Khóa tài khoản', type: 'checkbox', value: !!u.locked },
    { name: 'frozen', label: 'Đóng băng tài khoản', type: 'checkbox', value: !!u.frozen }
  ], async v => {
    await api(`/api/admin/users/${id}/profile`, {
      method: 'PUT',
      body: JSON.stringify({
        full_name: v.full_name,
        phone: v.phone,
        email: v.email
      })
    });

    await api(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        points: Number(v.points),
        locked: v.locked,
        frozen: v.frozen
      })
    });
  });
};

window.editBank = function(id) {
  const u = (data.users || []).find(x => Number(x.id) === Number(id));
  if (!u) return msg('Không tìm thấy thành viên.');

  openEdit('THÔNG TIN NGÂN HÀNG', [
    { name: 'bank_name', label: 'Tên ngân hàng', value: u.bank_name },
    { name: 'account_name', label: 'Chủ tài khoản', value: u.account_name },
    { name: 'account_number', label: 'Số tài khoản', value: u.account_number }
  ], async v => {
    await api(`/api/admin/users/${id}/bank`, {
      method: 'PUT',
      body: JSON.stringify(v)
    });
  });
};

window.resetPassword = function(id) {
  openEdit('ĐẶT LẠI MẬT KHẨU', [
    { name: 'password', label: 'Mật khẩu mới (ít nhất 10 ký tự)', type: 'password', value: '', required: true }
  ], async v => {
    await api(`/api/admin/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password: v.password })
    });
  });
};

/* =========================================
   DEPOSIT / WITHDRAW
========================================= */

window.requestAction = async function(id, action) {
  const names = {
    approve: 'duyệt yêu cầu nạp',
    reject: 'từ chối yêu cầu',
    paid: 'xác nhận đã xử lý rút'
  };

  if (!confirm(`Bạn có chắc muốn ${names[action] || 'xử lý yêu cầu'} này?`)) return;

  try {
    await api(`/api/admin/requests/${id}`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });

    await load();
    msg('Đã xử lý yêu cầu.');
  } catch (error) {
    msg(error.message);
  }
};

/* =========================================
   CONTENT ACTIONS
========================================= */

window.editContent = function(id) {
  const c = (data.content || []).find(x => Number(x.id) === Number(id));
  if (!c) return msg('Không tìm thấy nội dung.');

  openEdit('CHỈNH SỬA NỘI DUNG', [
    { name: 'title', label: 'Tiêu đề', value: c.title, required: true },
    { name: 'body', label: 'Mô tả', value: c.body, type: 'textarea' },
    { name: 'image_url', label: 'Đường dẫn ảnh', value: c.image_url },
    { name: 'video_url', label: 'Đường dẫn video', value: c.video_url },
    { name: 'link_url', label: 'Đường dẫn liên kết', value: c.link_url }
  ], async v => {
    await api(`/api/admin/content/${id}`, {
      method: 'PUT',
      body: JSON.stringify(v)
    });
  });
};

window.deleteContent = async function(id) {
  if (!confirm('Bạn có chắc muốn xóa nội dung này?')) return;

  try {
    await api(`/api/admin/content/${id}`, { method: 'DELETE' });
    await load();
    msg('Đã xóa nội dung.');
  } catch (error) {
    msg(error.message);
  }
};

window.deleteNotice = async function(id) {
  if (!confirm('Bạn có chắc muốn xóa thông báo này?')) return;

  try {
    await api(`/api/admin/notices/${id}`, { method: 'DELETE' });
    await load();
    msg('Đã xóa thông báo.');
  } catch (error) {
    msg(error.message);
  }
};

window.incidentStatus = async function(id, status) {
  try {
    await api(`/api/admin/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });

    await load();
    msg('Đã cập nhật trạng thái hỗ trợ.');
  } catch (error) {
    msg(error.message);
  }
};

/* =========================================
   IMAGE UPLOAD
========================================= */

async function uploadImage(file) {
  const fd = new FormData();
  fd.append('image', file);

  const result = await api('/api/admin/upload', {
    method: 'POST',
    body: fd
  });

  return result.url;
}

/* =========================================
   ADD CONTENT FORM
========================================= */

const contentForm = $('#contentForm');

if (contentForm) {
  contentForm.addEventListener('submit', async event => {
    event.preventDefault();

    const form = event.target;
    const button = form.querySelector('button[type="submit"], button:not([type])');

    try {
      if (button) {
        button.disabled = true;
        button.textContent = 'Đang lưu...';
      }

      const fd = new FormData(form);
      const file = fd.get('image_file');
      const payload = Object.fromEntries(fd.entries());

      delete payload.image_file;

      if (!payload.title || !payload.title.trim()) {
        throw new Error('Vui lòng nhập tiêu đề nội dung.');
      }

      if (file && file.size > 0) {
        payload.image_url = await uploadImage(file);
      }

      await api('/api/admin/content', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      form.reset();

      const preview = $('#contentImagePreview');
      if (preview) {
        preview.hidden = true;
        preview.innerHTML = '';
      }

      await load();
      msg('Đã thêm nội dung thành công.');
    } catch (error) {
      msg(error.message || 'Không thể thêm nội dung.');
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Thêm nội dung';
      }
    }
  });
}

/* =========================================
   ADD NOTICE FORM
========================================= */

const noticeForm = $('#noticeForm');

if (noticeForm) {
  noticeForm.addEventListener('submit', async event => {
    event.preventDefault();

    const form = event.target;
    const button = form.querySelector('button[type="submit"], button:not([type])');

    try {
      if (button) {
        button.disabled = true;
        button.textContent = 'Đang gửi...';
      }

      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());

      await api('/api/admin/notices', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      form.reset();
      await load();
      msg('Đã đăng thông báo.');
    } catch (error) {
      msg(error.message);
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Đăng thông báo';
      }
    }
  });
}

/* =========================================
   IMAGE PREVIEW
========================================= */

const imageInput = $('input[name="image_file"]');

if (imageInput) {
  imageInput.addEventListener('change', () => {
    const file = imageInput.files && imageInput.files[0];
    const preview = $('#contentImagePreview');

    if (!preview) return;

    if (!file) {
      preview.hidden = true;
      preview.innerHTML = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      msg('Vui lòng chọn tệp hình ảnh.');
      imageInput.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      preview.hidden = false;
      preview.innerHTML = `
        <img src="${reader.result}"
          alt="Ảnh xem trước"
          style="max-width:220px;max-height:160px;border-radius:10px">
      `;
    };

    reader.readAsDataURL(file);
  });
}

/* =========================================
   START ADMIN
========================================= */

document.addEventListener('DOMContentLoaded', async () => {
  injectStyle();

  $$('.admin-tabs button').forEach(button => {
    button.addEventListener('click', () => {
      tab(button.dataset.tab);
    });
  });

  try {
    const result = await api('/api/me');

    if (result.user?.role !== 'admin') {
      location.href = '/';
      return;
    }

    await load();

    const first = $('.admin-tabs button[data-tab="dashboard"]');
    if (first) tab('dashboard');

    msg('Quản trị ONNIGHTT đã sẵn sàng.');
  } catch (error) {
    msg(error.message || 'Không thể tải trang quản trị.');
    if (error.message.includes('đăng nhập')) {
      location.href = '/login.html';
    }
  }
});

