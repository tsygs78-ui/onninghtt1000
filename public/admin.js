
'use strict';

/* ONNIGHTT ADMIN - FULL VERSION */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

let data = null;
let editing = null;
let busy = false;
let initialized = false;

async function api(url, options = {}) {
  const isForm = options.body instanceof FormData;

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    }
  });

  let result = {};

  try {
    result = await response.json();
  } catch {}

  if (!response.ok) {
    throw new Error(result.error || `Lỗi máy chủ (${response.status})`);
  }

  return result;
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function msg(text, error = false) {
  const el = $('#adminMsg');
  if (!el) return;
  el.textContent = text;
  el.style.color = error ? '#ff8099' : '#19d5ff';
}

function money(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function card(title, body, actions = '') {
  return `<article class="panel">
    <h3>${esc(title)}</h3>
    ${body}
    ${actions}
  </article>`;
}

function setBusy(form, value) {
  if (!form) return;

  form.querySelectorAll('button[type="submit"]').forEach(button => {
    button.disabled = value;
    button.style.opacity = value ? '.6' : '1';
  });
}

function tab(name) {
  const section = document.getElementById(name);

  if (!section) {
    msg(`Không tìm thấy mục ${name}.`, true);
    return;
  }

  $$('.admin-tabs button').forEach(button => {
    button.classList.toggle('active', button.dataset.tab === name);
  });

  $$('.admin-section').forEach(item => {
    item.hidden = item.id !== name;
  });
}

window.refreshAdmin = async () => {
  try {
    msg('Đang làm mới dữ liệu...');
    await load();
    msg('Đã làm mới dữ liệu.');
  } catch (error) {
    msg(error.message, true);
  }
};

/* TẢI DỮ LIỆU */

async function load() {
  const result = await api('/api/admin/overview');
  data = result;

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

  return data;
}

/* THỐNG KÊ */

function renderStats() {
  const target = $('#adminStats');
  if (!target) return;

  const users = data?.users || [];
  const requests = data?.requests || [];

  target.innerHTML = [
    ['Thành viên', users.length],
    ['Yêu cầu chờ', requests.filter(x => x.status === 'pending').length],
    ['Nội dung', (data?.content || []).length],
    ['Yêu cầu hỗ trợ', (data?.incidents || []).length]
  ].map(([name, value]) =>
    `<div><small>${esc(name)}</small><h2>${money(value)}</h2></div>`
  ).join('');
}

/* THÀNH VIÊN */

function renderUsers() {
  const target = $('#usersList');
  if (!target) return;

  const query = ($('#userSearch')?.value || '').toLowerCase();

  const users = (data?.users || []).filter(user =>
    `${user.id} ${user.username} ${user.full_name || ''}`
      .toLowerCase().includes(query)
  );

  target.innerHTML = users.map(user => card(
    user.full_name || user.username,
    `<p>ID: ${esc(user.id)}</p>
     <p>Tài khoản: ${esc(user.username)}</p>
     <p>Điểm: <b>${money(user.points)}</b></p>
     <p>Trạng thái: ${user.locked ? 'Đã khóa' : user.frozen ? 'Đóng băng' : 'Hoạt động'}</p>`,
    `<button class="secondary" onclick="editMember(${Number(user.id)})">Sửa đầy đủ</button>`
  )).join('') || '<p>Không có thành viên.</p>';
}

/* NGÂN HÀNG */

function renderBanks() {
  const target = $('#banksList');
  if (!target) return;

  const query = ($('#bankSearch')?.value || '').toLowerCase();

  const users = (data?.users || []).filter(user =>
    `${user.full_name || ''} ${user.username || ''} ${user.bank_name || ''} ${user.account_name || ''} ${user.account_number || ''}`
      .toLowerCase().includes(query)
  );

  target.innerHTML = users.map(user => card(
    user.full_name || user.username,
    `<p>Ngân hàng: ${esc(user.bank_name)}</p>
     <p>Chủ tài khoản: ${esc(user.account_name)}</p>
     <p>Số tài khoản: ${esc(user.account_number)}</p>`,
    `<button class="secondary" onclick="editMember(${Number(user.id)})">Chỉnh sửa</button>`
  )).join('') || '<p>Chưa có thông tin ngân hàng.</p>';
}

/* NẠP / RÚT */

function renderRequests() {
  const target = $('#requestsList');
  if (!target) return;

  const filter = $('#requestFilter')?.value || 'all';

  const requests = (data?.requests || []).filter(item =>
    filter === 'all' || item.status === filter
  );

  target.innerHTML = requests.map(item => card(
    `${item.kind || item.type || 'Yêu cầu'} #${item.id}`,
    `<p>Thành viên: ${esc(item.username || item.user_id)}</p>
     <p>Số điểm: ${money(item.amount)}</p>
     <p>Trạng thái: ${esc(item.status)}</p>
     <p>Ghi chú: ${esc(item.note || '')}</p>`,
    item.status === 'pending'
      ? `<button class="secondary" onclick="requestAction(${Number(item.id)},'approve')">Duyệt</button>
         <button class="secondary" onclick="requestAction(${Number(item.id)},'reject')">Từ chối</button>
         ${(item.kind || item.type) === 'withdraw'
           ? `<button class="primary" onclick="requestAction(${Number(item.id)},'paid')">Đã chuyển</button>`
           : ''}`
      : ''
  )).join('') || '<p>Không có yêu cầu.</p>';
}

/* VOTE */

function renderVotes() {
  const target = $('#votesList');
  if (!target) return;

  const query = ($('#voteSearch')?.value || '').toLowerCase();

  const votes = (data?.votes || []).filter(item =>
    JSON.stringify(item).toLowerCase().includes(query)
  );

  target.innerHTML = votes.map(item => card(
    `Vote #${item.id}`,
    `<p>Thành viên: ${esc(item.username || item.user_id)}</p>
     <p>Nhóm: ${esc(item.group_no)}</p>
     <p>Lựa chọn: ${esc(item.choice)}</p>
     <p>Điểm: ${money(item.points)}</p>
     <p>Thời gian: ${esc(item.created_at)}</p>`
  )).join('') || '<p>Chưa có dữ liệu vote.</p>';
}

/* LỊCH SỬ ĐIỂM */

function renderLedger() {
  const target = $('#ledgerList');
  if (!target) return;

  target.innerHTML = (data?.ledger || []).map(item => {
    const amount = Number(item.amount || 0);

    return card(
      `Giao dịch #${item.id}`,
      `<p>Thành viên: ${esc(item.username || item.user_id)}</p>
       <p>Loại: ${esc(item.kind)}</p>
       <p>Số điểm: <b>${amount < 0 ? '-' : '+'}${money(Math.abs(amount))}</b></p>
       <p>Lý do: ${esc(item.note || '')}</p>
       <p>Thời gian: ${esc(item.created_at || '')}</p>`
    );
  }).join('') || '<p>Chưa có lịch sử.</p>';
}

/* ẢNH VÀ VIDEO */

function renderContent() {
  const target = $('#contentList');
  if (!target) return;

  target.innerHTML = (data?.content || []).map(item => {
    const image = item.image_url
      ? `<img src="${esc(item.image_url)}" alt=""
          style="width:100%;max-height:190px;object-fit:cover;border-radius:12px;margin-top:8px">`
      : '';

    const video = item.video_url
      ? `<p><a href="${esc(item.video_url)}" target="_blank" rel="noopener">Xem video</a></p>`
      : '';

    return card(
      item.title,
      `${image}
       <p><b>Vị trí:</b> ${esc(item.section)}</p>
       <p>${esc(item.body)}</p>
       ${video}
       ${item.link_url ? `<p><a href="${esc(item.link_url)}" target="_blank" rel="noopener">Mở liên kết</a></p>` : ''}`,
      `<button class="secondary" onclick="editContent(${Number(item.id)})">Sửa</button>
       <button class="secondary" onclick="deleteContent(${Number(item.id)})">Xóa</button>`
    );
  }).join('') || '<p>Chưa có nội dung.</p>';
}

/* THÔNG BÁO */

function renderNotices() {
  const target = $('#noticesList');
  if (!target) return;

  target.innerHTML = (data?.notices || []).map(item => card(
    item.title,
    `<p>${esc(item.body)}</p>`,
    `<button class="secondary" onclick="deleteNotice(${Number(item.id)})">Xóa</button>`
  )).join('') || '<p>Chưa có thông báo.</p>';
}

/* HỖ TRỢ */

function renderIncidents() {
  const target = $('#incidentsList');
  if (!target) return;

  target.innerHTML = (data?.incidents || []).map(item => card(
    `Yêu cầu #${item.id}`,
    `<p>Thành viên: ${esc(item.username || item.user_id)}</p>
     <p>${esc(item.message)}</p>
     <p>Trạng thái: ${esc(item.status)}</p>`,
    `<button class="secondary" onclick="incidentStatus(${Number(item.id)},'in_progress')">Đang xử lý</button>
     <button class="primary" onclick="incidentStatus(${Number(item.id)},'resolved')">Hoàn tất</button>`
  )).join('') || '<p>Chưa có yêu cầu hỗ trợ.</p>';
}

/* YÊU CẦU MỚI NHẤT */

function renderRecent() {
  const target = $('#recentRequests');
  if (!target) return;

  target.innerHTML = (data?.requests || []).slice(0, 5).map(item =>
    `<div class="panel">
      Yêu cầu #${esc(item.id)} · ${esc(item.status)} · ${money(item.amount)} điểm
    </div>`
  ).join('') || '<p>Chưa có yêu cầu.</p>';
}

/* CỘNG / TRỪ ĐIỂM BẰNG TÊN THÀNH VIÊN */

function bindPointForm(selector, action) {
  const form = $(selector);
  if (!form || form.dataset.bound === 'yes') return;

  form.dataset.bound = 'yes';

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (busy) return;

    const fd = new FormData(form);
    const memberName = String(fd.get('user_id') || '').trim();
    const amount = Number(fd.get('amount'));
    const reason = String(fd.get('reason') || '').trim();

    if (!memberName) {
      return msg('Vui lòng nhập tên thành viên hoặc username.', true);
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return msg('Số điểm phải là số nguyên lớn hơn 0.', true);
    }

    if (!reason) {
      return msg('Vui lòng nhập lý do.', true);
    }

    if (!Array.isArray(data?.users)) {
      return msg('Chưa tải được danh sách thành viên. Hãy làm mới dữ liệu.', true);
    }

    const normalize = value =>
      String(value || '').trim().toLocaleLowerCase('vi');

    const searchName = normalize(memberName);
    const users = data.users;

    // Ưu tiên username chính xác
    let matches = users.filter(user =>
      normalize(user.username) === searchName
    );

    // Nếu không có username trùng, tìm theo họ tên
    if (matches.length === 0) {
      matches = users.filter(user =>
        normalize(user.full_name) === searchName
      );
    }

    if (matches.length === 0) {
      return msg(
        'Không tìm thấy thành viên. Hãy nhập đúng username hoặc họ tên.',
        true
      );
    }

    if (matches.length > 1) {
      return msg(
        'Có nhiều thành viên trùng họ tên. Vui lòng nhập username chính xác.',
        true
      );
    }

    const user = matches[0];
    const user_id = Number(user.id);

    if (!Number.isSafeInteger(user_id) || user_id <= 0) {
      return msg('Không xác định được ID thành viên.', true);
    }

    const actionText = action === 'add' ? 'cộng' : 'trừ';
    const displayName = user.full_name || user.username;

    const confirmed = confirm(
      `Xác nhận ${actionText} ${money(amount)} điểm?\n\n` +
      `Tên thành viên: ${displayName}\n` +
      `Username: @${user.username}\n` +
      `ID: ${user_id}\n` +
      `Lý do: ${reason}`
    );

    if (!confirmed) return;

    busy = true;
    setBusy(form, true);
    msg('Đang xử lý giao dịch...');

    try {
      const result = await api(`/api/admin/points/${action}`, {
        method: 'POST',
        body: JSON.stringify({
          user_id,
          amount,
          reason
        })
      });

      form.reset();

      await load();

      msg(
        `${result.message || 'Giao dịch thành công.'} Số dư mới: ${money(result.points)} điểm.`
      );
    } catch (error) {
      msg(error.message, true);
    } finally {
      busy = false;
      setBusy(form, false);
    }
  });
}

/* TẢI ẢNH LÊN */

async function uploadImage(file) {
  if (!file) return '';

  if (!file.type.startsWith('image/')) {
    throw new Error('File được chọn không phải ảnh.');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ảnh không được vượt quá 5 MB.');
  }

  const form = new FormData();
  form.append('image', file);

  msg('Đang tải ảnh lên máy chủ...');

  const result = await api('/api/admin/upload', {
    method: 'POST',
    body: form
  });

  if (!result.url) {
    throw new Error('Máy chủ không trả về đường dẫn ảnh.');
  }

  return result.url;
}

/* XEM TRƯỚC ẢNH */

function bindImagePreview() {
  const input = $('#contentImageFile');
  if (!input || input.dataset.bound === 'yes') return;

  input.dataset.bound = 'yes';

  input.addEventListener('change', event => {
    const file = event.target.files?.[0];
    const preview = $('#contentImagePreview');

    if (!file || !preview) return;

    if (!file.type.startsWith('image/')) {
      msg('Vui lòng chọn file ảnh hợp lệ.', true);
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      msg('Ảnh tối đa 5 MB.', true);
      event.target.value = '';
      preview.hidden = true;
      preview.innerHTML = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      preview.hidden = false;
      preview.innerHTML =
        `<img src="${reader.result}" alt="Xem trước ảnh" style="width:100%;max-height:200px;object-fit:contain;border-radius:12px">`;
    };

    reader.readAsDataURL(file);
  });
}

/* THÊM NỘI DUNG */

function bindContentForm() {
  const form = $('#contentForm');
  if (!form || form.dataset.bound === 'yes') return;

  form.dataset.bound = 'yes';

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (busy) return;

    const fd = new FormData(form);
    const file = fd.get('image_file');

    const section = String(fd.get('section') || '').trim();
    const title = String(fd.get('title') || '').trim();

    if (!section || !title) {
      msg('Vui lòng chọn vị trí và nhập tiêu đề.', true);
      return;
    }

    busy = true;
    setBusy(form, true);

    try {
      let image_url = String(fd.get('image_url') || '').trim();

      if (file && file.size > 0) {
        image_url = await uploadImage(file);
      }

      msg('Đang lưu nội dung...');

      const result = await api('/api/admin/content', {
        method: 'POST',
        body: JSON.stringify({
          section,
          title,
          body: String(fd.get('body') || ''),
          image_url,
          video_url: String(fd.get('video_url') || ''),
          link_url: String(fd.get('link_url') || '')
        })
      });

      form.reset();

      const preview = $('#contentImagePreview');

      if (preview) {
        preview.hidden = true;
        preview.innerHTML = '';
      }

      await load();

      msg(`Đã lưu nội dung thành công. Mã nội dung: ${result.id || ''}`);
    } catch (error) {
      msg(`Không lưu được: ${error.message}`, true);
    } finally {
      busy = false;
      setBusy(form, false);
    }
  });
}

/* ĐĂNG THÔNG BÁO */

function bindNoticeForm() {
  const form = $('#noticeForm');
  if (!form || form.dataset.bound === 'yes') return;

  form.dataset.bound = 'yes';

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (busy) return;

    const fd = new FormData(form);

    busy = true;
    setBusy(form, true);

    try {
      await api('/api/admin/notices', {
        method: 'POST',
        body: JSON.stringify({
          title: fd.get('title'),
          body: fd.get('body')
        })
      });

      form.reset();
      await load();

      msg('Đã đăng thông báo.');
    } catch (error) {
      msg(error.message, true);
    } finally {
      busy = false;
      setBusy(form, false);
    }
  });
}

/* HỘP CHỈNH SỬA */

function openEdit(title, fields, onSave) {
  const dialog = $('#editDialog');

  if (!dialog) {
    msg('Không tìm thấy hộp chỉnh sửa.', true);
    return;
  }

  editing = onSave;
  $('#editTitle').textContent = title;
  $('#editFields').innerHTML = fields;
  dialog.showModal();
}

window.closeEdit = () => {
  $('#editDialog')?.close();
  editing = null;
};

/* SỬA THÀNH VIÊN */

window.editMember = id => {
  const user = (data?.users || []).find(
    item => Number(item.id) === Number(id)
  );

  if (!user) return;

  openEdit('Chỉnh sửa thành viên', `
    <label>Họ tên</label>
    <input name="full_name" value="${esc(user.full_name)}">

    <label>Số điện thoại</label>
    <input name="phone" value="${esc(user.phone)}">

    <label>Email</label>
    <input name="email" value="${esc(user.email)}">

    <label>Ngân hàng</label>
    <input name="bank_name" value="${esc(user.bank_name)}">

    <label>Chủ tài khoản</label>
    <input name="account_name" value="${esc(user.account_name)}">

    <label>Số tài khoản</label>
    <input name="account_number" value="${esc(user.account_number)}">

    <p>Điểm hiện tại: <b>${money(user.points)}</b></p>

    <label>
      <input name="locked" type="checkbox" ${user.locked ? 'checked' : ''}>
      Khóa tài khoản
    </label>

    <label>
      <input name="frozen" type="checkbox" ${user.frozen ? 'checked' : ''}>
      Đóng băng tài khoản
    </label>
  `, async values => {
    await api(`/api/admin/users/${id}/profile`, {
      method: 'PUT',
      body: JSON.stringify({
        full_name: values.full_name,
        phone: values.phone,
        email: values.email
      })
    });

    await api(`/api/admin/users/${id}/bank`, {
      method: 'PUT',
      body: JSON.stringify({
        bank_name: values.bank_name,
        account_name: values.account_name,
        account_number: values.account_number
      })
    });

    await api(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        locked: values.locked === 'on',
        frozen: values.frozen === 'on'
      })
    });
  });
};

/* SỬA NỘI DUNG */

window.editContent = id => {
  const item = (data?.content || []).find(
    x => Number(x.id) === Number(id)
  );

  if (!item) return;

  openEdit('Sửa nội dung', `
    <label>Vị trí hiển thị</label>
    <select name="section" required>
      ${[
        ['home_banner', 'Banner trang chủ'],
        ['home_gallery', 'Ảnh trang chủ'],
        ['intro', 'Video giới thiệu'],
        ['city', 'Tỉnh thành'],
        ['featured', 'Thành viên nổi bật'],
        ['cinema', 'Rạp phim'],
        ['support', 'Hỗ trợ']
      ].map(([value, label]) =>
        `<option value="${value}" ${item.section === value ? 'selected' : ''}>${label}</option>`
      ).join('')}
    </select>

    <label>Tiêu đề</label>
    <input name="title" value="${esc(item.title)}" required maxlength="150">

    <label>Mô tả</label>
    <textarea name="body" rows="3">${esc(item.body)}</textarea>

    <label>Chọn ảnh mới</label>
    <input name="image_file" type="file" accept="image/jpeg,image/png,image/webp,image/gif">

    <div id="editImagePreview" class="upload-preview">
      ${item.image_url ? `<img src="${esc(item.image_url)}" alt="Ảnh hiện tại">` : ''}
    </div>

    <label>Đường dẫn ảnh</label>
    <input name="image_url" value="${esc(item.image_url)}">

    <label>Đường dẫn video</label>
    <input name="video_url" value="${esc(item.video_url)}">

    <label>Liên kết</label>
    <input name="link_url" value="${esc(item.link_url)}">
  `, async values => {
    const file = $('#editFields [name="image_file"]')?.files?.[0];

    if (file) {
      values.image_url = await uploadImage(file);
    }

    delete values.image_file;

    await api(`/api/admin/content/${id}`, {
      method: 'PUT',
      body: JSON.stringify(values)
    });
  });

  $('#editFields [name="image_file"]')?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      msg('File được chọn không phải ảnh.', true);
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      msg('Ảnh tối đa 5 MB.', true);
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const preview = $('#editImagePreview');

      if (preview) {
        preview.innerHTML =
          `<img src="${reader.result}" alt="Xem trước ảnh">`;
      }
    };

    reader.readAsDataURL(file);
  });
};

/* XÓA NỘI DUNG */

window.deleteContent = async id => {
  if (!confirm('Bạn chắc chắn muốn xóa nội dung này?')) return;

  try {
    await api(`/api/admin/content/${id}`, {
      method: 'DELETE'
    });

    await load();
    msg('Đã xóa nội dung.');
  } catch (error) {
    msg(error.message, true);
  }
};

/* XÓA THÔNG BÁO */

window.deleteNotice = async id => {
  if (!confirm('Xóa thông báo này?')) return;

  try {
    await api(`/api/admin/notices/${id}`, {
      method: 'DELETE'
    });

    await load();
    msg('Đã xóa thông báo.');
  } catch (error) {
    msg(error.message, true);
  }
};

/* XỬ LÝ YÊU CẦU */

window.requestAction = async (id, action) => {
  if (!confirm('Bạn chắc chắn muốn thực hiện thao tác này?')) return;

  try {
    await api(`/api/admin/requests/${id}`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });

    await load();
    msg('Đã xử lý yêu cầu.');
  } catch (error) {
    msg(error.message, true);
  }
};

/* CẬP NHẬT HỖ TRỢ */

window.incidentStatus = async (id, status) => {
  try {
    await api(`/api/admin/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });

    await load();
    msg('Đã cập nhật trạng thái.');
  } catch (error) {
    msg(error.message, true);
  }
};

/* TÌM KIẾM */

function bindSearch() {
  $('#userSearch')?.addEventListener('input', renderUsers);
  $('#bankSearch')?.addEventListener('input', renderBanks);
  $('#voteSearch')?.addEventListener('input', renderVotes);
  $('#requestFilter')?.addEventListener('change', renderRequests);
}

/* GẮN SỰ KIỆN */

function initAdminEvents() {
  if (initialized) return;

  initialized = true;

  $$('.admin-tabs button').forEach(button => {
    button.addEventListener('click', () => {
      tab(button.dataset.tab);
    });
  });

  $('#editForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    if (!editing || busy) return;

    const form = event.currentTarget;
    const values = Object.fromEntries(
      new FormData(form).entries()
    );

    busy = true;
    setBusy(form, true);
    msg('Đang lưu thay đổi...');

    try {
      await editing(values);

      closeEdit();
      await load();

      msg('Đã lưu thay đổi thành công.');
    } catch (error) {
      msg(error.message, true);
    } finally {
      busy = false;
      setBusy(form, false);
    }
  });

  bindImagePreview();
  bindContentForm();
  bindNoticeForm();
  bindSearch();

  bindPointForm('#addPointsForm', 'add');
  bindPointForm('#subtractPointsForm', 'subtract');
}

/* KHỞI ĐỘNG ADMIN */

async function startAdmin() {
  try {
    initAdminEvents();

    const session = await api('/api/me');

    if (session.user?.role !== 'admin') {
      location.href = '/';
      return;
    }

    await load();

    tab('dashboard');

    msg('Đã kết nối trung tâm quản trị ONNIGHTT.');
  } catch (error) {
    msg(`Không thể tải quản trị: ${error.message}`, true);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startAdmin, {
    once: true
  });
} else {
  startAdmin();
}
