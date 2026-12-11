
$('#contentForm').addEventListener('submit', async e => {
  e.preventDefault();

  const form = e.target;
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
