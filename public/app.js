

'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

let me = null;
let content = {};
let group = 1;
let choice = 'SEXY';

async function api(url, opts = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...opts,
    headers: {
      ...(opts.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(opts.headers || {})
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

function money(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function safeUrl(value) {
  const url = String(value || '').trim();

  if (/^https?:\/\/[^\s]+$/i.test(url) ||
      /^\/uploads\/[a-zA-Z0-9._-]+$/.test(url)) {
    return esc(url);
  }

  return '';
}

function itemLink(item) {
  if (Number(item.link_enabled) === 0) return '';
  return safeUrl(item.link_url);
}

function card(item) {
  const image = safeUrl(item.image_url);
  const video = safeUrl(item.video_url);
  const link = itemLink(item);

  return `
    <article class="item-card">
      <h3>${esc(item.title)}</h3>
      ${image ? `<img src="${image}" alt="${esc(item.title)}"
        loading="lazy" style="width:100%;max-height:240px;object-fit:cover;border-radius:12px">` : ''}
      ${item.body ? `<p>${esc(item.body)}</p>` : ''}
      ${video ? `<p><a href="${video}" target="_blank" rel="noopener">▶ Xem video</a></p>` : ''}
      ${link ? `<p><a href="${link}" target="_blank" rel="noopener">Xem chi tiết</a></p>` : ''}
    </article>
  `;
}

function renderHomeBanner(items) {
  const target = $('#homeBanner');
  if (!target) return;

  target.innerHTML = (items || []).map(item => {
    const image = safeUrl(item.image_url);
    const link = itemLink(item);

    const picture = image
      ? `<img src="${image}" alt="${esc(item.title)}"
          loading="lazy" style="width:100%;max-height:360px;object-fit:cover;display:block">`
      : '';

    return `
      <article class="panel" style="overflow:hidden;padding:0;margin-bottom:15px">
        ${link && picture
          ? `<a href="${link}" target="_blank" rel="noopener">${picture}</a>`
          : picture}
        <div style="padding:15px">
          <h2>${esc(item.title)}</h2>
          ${item.body ? `<p>${esc(item.body)}</p>` : ''}
          ${link ? `<a href="${link}" target="_blank" rel="noopener">Xem thêm</a>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

function renderHomeGallery(items) {
  const target = $('#homeGallery');
  if (!target) return;

  if (!items?.length) {
    target.innerHTML = '';
    return;
  }

  target.innerHTML = `
    <div class="section-head"><h2>Khám phá ONNIGHTT</h2></div>
    <div class="four-grid">
      ${items.map(item => {
        const image = safeUrl(item.image_url);
        const link = itemLink(item);

        const picture = image
          ? `<img src="${image}" alt="${esc(item.title)}" loading="lazy">`
          : '';

        return `
          <article class="feature-card">
            ${link && picture
              ? `<a href="${link}" target="_blank" rel="noopener">${picture}</a>`
              : picture}
            <div>
              <b>${esc(item.title)}</b>
              <p>${esc(item.body || '')}</p>
              ${link ? `<a href="${link}" target="_blank" rel="noopener">Xem thêm</a>` : ''}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function videoEmbed(url) {
  const value = String(url || '').trim();
  let id = '';

  const youtube = value.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );

  if (youtube) id = youtube[1];

  if (id) {
    return `https://www.youtube-nocookie.com/embed/${id}`;
  }

  const vimeo = value.match(/vimeo\.com\/(?:video\/)?(\d+)/);

  if (vimeo) {
    return `https://player.vimeo.com/video/${vimeo[1]}`;
  }

  return '';
}

function renderIntro(items) {
  const target = $('#introVideo');
  if (!target) return;

  const item = (items || []).find(x => x.video_url);

  if (!item) {
    target.textContent = 'Admin có thể cập nhật video giới thiệu.';
    return;
  }

  const embed = videoEmbed(item.video_url);
  const link = itemLink(item);

  if (embed) {
    target.innerHTML = `
      <h3>${esc(item.title)}</h3>
      <div style="position:relative;width:100%;padding-top:56.25%">
        <iframe src="${esc(embed)}"
          title="${esc(item.title)}"
          allowfullscreen
          loading="lazy"
          style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px">
        </iframe>
      </div>
      ${item.body ? `<p>${esc(item.body)}</p>` : ''}
      ${link ? `<p><a href="${link}" target="_blank" rel="noopener">Mở liên kết</a></p>` : ''}
    `;
  } else {
    const url = safeUrl(item.video_url);
    target.innerHTML = `
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.body || '')}</p>
      ${url ? `<a href="${url}" target="_blank" rel="noopener">▶ Mở video giới thiệu</a>` : ''}
      ${link ? `<p><a href="${link}" target="_blank" rel="noopener">Mở liên kết</a></p>` : ''}
    `;
  }
}

function showPage(name) {
  $$('.page').forEach(page => {
    page.classList.toggle('active', page.id === name);
  });

  $$('.nav-item').forEach(button => {
    button.classList.toggle('active', button.dataset.page === name);
  });

  window.scrollTo(0, 0);
}

$$('.nav-item').forEach(button => {
  button.addEventListener('click', () => showPage(button.dataset.page));
});

$$('.account-option').forEach(item => {
  item.addEventListener('toggle', () => {
    if (item.open) {
      $$('.account-option').forEach(other => {
        if (other !== item) other.open = false;
      });
    }
  });
});

/* HIỂN THỊ NỘI DUNG TỪ ADMIN */

function renderContent() {
  renderHomeBanner(content.home_banner);
  renderHomeGallery(content.home_gallery);
  renderIntro(content.intro);

  const notices = content.notices || [];
  const cities = content.cities || [];
  const cinema = content.cinema || [];
  const featured = content.featured || [];
  const support = content.support || [];

  if ($('#notices')) {
    $('#notices').innerHTML =
      notices.map(card).join('') || '<p class="muted">Chưa có thông báo.</p>';
  }

  if ($('#accountNotices')) {
    $('#accountNotices').innerHTML =
      notices.map(card).join('') || '<p class="muted">Chưa có thông báo.</p>';
  }

  if ($('#citiesList')) {
    $('#citiesList').innerHTML =
      cities.map(card).join('') || '<p class="muted">Chưa có nội dung tỉnh thành.</p>';
  }

  if ($('#cinemaList')) {
    $('#cinemaList').innerHTML =
      cinema.map(card).join('') || '<p class="muted">Chưa có nội dung rạp phim.</p>';
  }

  if ($('#featured')) {
    $('#featured').innerHTML = featured.slice(0, 4).map(item => {
      const image = safeUrl(item.image_url);
      const link = itemLink(item);

      return `
        <article class="feature-card">
          ${image
            ? `<img src="${image}" alt="${esc(item.title)}" loading="lazy">`
            : '<div class="video-placeholder" style="height:64px">ON</div>'}
          <div>
            <b>${esc(item.title)}</b>
            <p>${esc(item.body || '')}</p>
            ${link ? `<a href="${link}" target="_blank" rel="noopener">Giao lưu</a>` : ''}
          </div>
        </article>
      `;
    }).join('') || '<p class="muted">Chưa có thành viên nổi bật.</p>';
  }

  if ($('#supportLinks')) {
    $('#supportLinks').innerHTML =
      support.map(card).join('') ||
      '<p class="muted">Admin chưa thêm nội dung hỗ trợ.</p>';
  }
}

/* TÀI KHOẢN */

async function loadBank() {
  const bank = await api('/api/bank');

  $('#bankName').value = bank.bank_name || '';
  $('#accountName').value = bank.account_name || '';
  $('#accountNumber').value = bank.account_number || '';
}

async function loadHistory() {
  const history = await api('/api/history');

  const votes = history.votes || [];
  const requests = history.requests || [];
  const ledger = history.ledger || [];

  const all = [
    ...votes.map(item => ({
      ...item,
      label: `Vote ${item.group_no} · ${item.choice}`,
      kind: 'vote',
      amount: -item.points
    })),
    ...requests.map(item => ({
      ...item,
      label: `${item.kind === 'deposit' ? 'Nạp điểm' : 'Rút điểm'} · ${item.status}`,
      kind: item.kind
    })),
    ...ledger.map(item => ({
      ...item,
      label: item.note || item.kind,
      kind: 'ledger'
    }))
  ].sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || ''))
  );

  $('#history').innerHTML = all
    .filter(item => item.kind !== 'vote')
    .map(item => `
      <div class="item-card">
        <b>${esc(item.label)}</b>
        <p>${money(item.amount)} · ${esc(item.created_at || '')}</p>
      </div>
    `).join('') || '<p class="muted">Chưa có lịch sử giao dịch.</p>';

  $('#voteHistory').innerHTML = votes.map(item => `
    <div class="item-card">
      <b>Vote ${esc(item.group_no)} · ${esc(item.choice)}</b>
      <p>${money(item.points)} điểm · ${esc(item.created_at || '')}</p>
    </div>
  `).join('') || '<p class="muted">Chưa có lịch sử Vote.</p>';
}

/* TẢI TOÀN BỘ DỮ LIỆU */

async function refresh() {
  const session = await api('/api/me');

  me = session.user;

  if (!me) {
    location.href = '/login.html';
    return;
  }

  $('#hello').textContent = me.username || '';
  $('#username').textContent = me.username || '';
  $('#profileSummary').textContent =
    [me.full_name, me.phone, me.email].filter(Boolean).join(' · ') ||
    'Chưa cập nhật thông tin cá nhân';

  $('#points').textContent = money(me.points) + ' điểm';
  $('#available').textContent = money(me.points) + ' điểm';

  $('#adminLink').hidden = me.role !== 'admin';

  content = await api('/api/content');

  content.home_banner ||= [];
  content.home_gallery ||= [];
  content.intro ||= [];
  content.notices ||= [];
  content.cities ||= [];
  content.cinema ||= [];
  content.featured ||= [];
  content.support ||= [];

  renderContent();

  await loadBank();
  await loadHistory();
}

/* VOTE */

$$('[data-group]').forEach(button => {
  button.addEventListener('click', () => {
    group = Number(button.dataset.group);

    $$('[data-group]').forEach(item => {
      item.classList.toggle('selected', item === button);
    });
  });
});

$$('[data-choice]').forEach(button => {
  button.addEventListener('click', () => {
    choice = button.dataset.choice;

    $$('[data-choice]').forEach(item => {
      item.classList.toggle('selected', item === button);
    });
  });
});

$('#voteAmount')?.addEventListener('input', () => {
  $('#remaining').textContent = money(
    Math.max(0, (me?.points || 0) - Number($('#voteAmount').value || 0))
  );
});

$('#confirmVote')?.addEventListener('click', async () => {
  try {
    const amount = Number($('#voteAmount').value);

    await api('/api/vote', {
      method: 'POST',
      body: JSON.stringify({ group, choice, amount })
    });

    $('#voteMessage').textContent = 'Vote thành công.';
    $('#voteMessage').className = 'message success';

    await refresh();
  } catch (error) {
    $('#voteMessage').textContent = error.message;
    $('#voteMessage').className = 'message';
  }
});

/* NGÂN HÀNG */

$('#saveBank')?.addEventListener('click', async () => {
  try {
    await api('/api/bank', {
      method: 'PUT',
      body: JSON.stringify({
        bank_name: $('#bankName').value,
        account_name: $('#accountName').value,
        account_number: $('#accountNumber').value
      })
    });

    $('#bankMessage').textContent = 'Đã lưu thông tin.';
    $('#bankMessage').className = 'message success';
  } catch (error) {
    $('#bankMessage').textContent = error.message;
  }
});

/* NẠP / RÚT */

async function request(kind) {
  const amount = Number(
    kind === 'deposit'
      ? $('#depositAmount').value
      : $('#withdrawAmount').value
  );

  const note = $('#depositNote').value;

  try {
    await api('/api/request', {
      method: 'POST',
      body: JSON.stringify({ kind, amount, note })
    });

    alert('Đã gửi yêu cầu. Chờ Admin xử lý.');
    await loadHistory();
  } catch (error) {
    alert(error.message);
  }
}

$('#depositBtn')?.addEventListener('click', () => request('deposit'));
$('#withdrawBtn')?.addEventListener('click', () => request('withdraw'));

/* HỖ TRỢ */

$('#sendIncident')?.addEventListener('click', async () => {
  try {
    const message = $('#incidentMessage').value.trim();

    if (!message) {
      alert('Vui lòng nhập nội dung cần hỗ trợ.');
      return;
    }

    await api('/api/incident', {
      method: 'POST',
      body: JSON.stringify({ message })
    });

    $('#incidentMessage').value = '';
    alert('Đã gửi hỗ trợ.');
  } catch (error) {
    alert(error.message);
  }
});

/* ĐĂNG XUẤT */

$('#logout')?.addEventListener('click', async () => {
  try {
    await api('/api/logout', { method: 'POST' });
  } finally {
    location.href = '/login.html';
  }
});

/* KHỞI ĐỘNG */

document.addEventListener('DOMContentLoaded', () => {
  refresh().catch(error => {
    console.error('ONNIGHTT:', error);
    location.href = '/login.html';
  });
});
