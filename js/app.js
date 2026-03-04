/* ============================================
   D-Agenda — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ───── Constants ─────
  const STORAGE_KEY = 'dagenda_data';

  // ───── DOM References ─────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const navToggle = $('#navToggle');
  const navMenu = $('#navMenu');
  const sections = $$('.section');
  const navLinks = $$('.nav-link[data-section]');

  // Dashboard
  const dashboardDate = $('#dashboardDate');
  const statToday = $('#statToday');
  const statWeek = $('#statWeek');
  const statMonth = $('#statMonth');
  const statTotal = $('#statTotal');
  const todayBadge = $('#todayBadge');
  const agendaList = $('#agendaList');

  // Form Modal
  const modalForm = $('#modalForm');
  const modalFormTitle = $('#modalFormTitle');
  const agendaForm = $('#agendaForm');
  const formId = $('#formId');
  const formTitle = $('#formTitle');
  const formDate = $('#formDate');
  const formTime = $('#formTime');
  const formCreator = $('#formCreator');
  const formAttendees = $('#formAttendees');
  const formDescription = $('#formDescription');

  // Detail Modal
  const modalDetail = $('#modalDetail');
  const detailBody = $('#detailBody');

  // Confirm Dialog
  const confirmDialog = $('#confirmDialog');

  // Toast
  const toastContainer = $('#toastContainer');

  // Buttons
  const btnOpenAdd = $('#btnOpenAdd');
  const btnCloseForm = $('#btnCloseForm');
  const btnCancelForm = $('#btnCancelForm');
  const btnSaveForm = $('#btnSaveForm');
  const btnCloseDetail = $('#btnCloseDetail');
  const btnEditDetail = $('#btnEditDetail');
  const btnDeleteDetail = $('#btnDeleteDetail');
  const btnCopyAll = $('#btnCopyAll');
  const btnConfirmCancel = $('#btnConfirmCancel');
  const btnConfirmYes = $('#btnConfirmYes');
  const btnExport = $('#btnExport');
  const btnImport = $('#btnImport');
  const importInput = $('#importInput');

  // Calendar & Timepicker
  let calendar = null;
  let timepicker = null;
  let currentDetailId = null;
  let pendingDeleteId = null;

  // ───── Data Layer ─────
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  function getAgendas() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  function saveAllAgendas(agendas) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(agendas));
  }

  function addAgenda(agenda) {
    const agendas = getAgendas();
    agenda.id = generateId();
    agenda.createdAt = new Date().toISOString();
    agendas.push(agenda);
    saveAllAgendas(agendas);
    return agenda;
  }

  function updateAgenda(id, updates) {
    const agendas = getAgendas();
    const idx = agendas.findIndex(a => a.id === id);
    if (idx !== -1) {
      agendas[idx] = { ...agendas[idx], ...updates, updatedAt: new Date().toISOString() };
      saveAllAgendas(agendas);
      return agendas[idx];
    }
    return null;
  }

  function deleteAgenda(id) {
    const agendas = getAgendas().filter(a => a.id !== id);
    saveAllAgendas(agendas);
  }

  function getAgendaById(id) {
    return getAgendas().find(a => a.id === id) || null;
  }

  // ───── Date Helpers ─────
  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function formatDateShort(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function isToday(dateStr) {
    return dateStr === todayStr();
  }

  function isThisWeek(dateStr) {
    const today = new Date();
    const d = new Date(dateStr + 'T00:00:00');
    const dayOfWeek = today.getDay() || 7;
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek + 1);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    return d >= startOfWeek && d <= endOfWeek;
  }

  function isThisMonth(dateStr) {
    const today = new Date();
    const d = new Date(dateStr + 'T00:00:00');
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  }

  function getDayName() {
    return new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  // ───── Toast ─────
  function showToast(message, type = 'info') {
    const icons = { success: '✓', error: '✗', info: 'i' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // ───── Navigation ─────
  function switchSection(sectionId) {
    sections.forEach(s => s.classList.remove('active'));
    navLinks.forEach(n => n.classList.remove('active'));

    const target = $(`#section-${sectionId}`);
    const link = $(`.nav-link[data-section="${sectionId}"]`);
    if (target) target.classList.add('active');
    if (link) link.classList.add('active');

    // Init calendar when switching to calendar section
    if (sectionId === 'calendar' && calendar) {
      setTimeout(() => calendar.updateSize(), 100);
    }

    // Close mobile menu
    navMenu.classList.remove('open');
  }

  // ───── Render Dashboard ─────
  function renderDashboard() {
    const agendas = getAgendas();

    // Date
    dashboardDate.textContent = getDayName();

    // Stats
    const todayAgendas = agendas.filter(a => isToday(a.date));
    const weekAgendas = agendas.filter(a => isThisWeek(a.date));
    const monthAgendas = agendas.filter(a => isThisMonth(a.date));

    animateValue(statToday, todayAgendas.length);
    animateValue(statWeek, weekAgendas.length);
    animateValue(statMonth, monthAgendas.length);
    animateValue(statTotal, agendas.length);

    todayBadge.textContent = `${todayAgendas.length} agenda`;

    // Sort today's agendas by time
    todayAgendas.sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    // Render list
    if (todayAgendas.length === 0) {
      agendaList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="inbox"></i></div>
          <p>Belum ada agenda untuk hari ini</p>
          <button class="btn-empty" onclick="document.getElementById('btnOpenAdd').click()">
            <i data-lucide="plus" style="width:16px;height:16px;vertical-align:middle;"></i> Tambah Agenda Baru
          </button>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    agendaList.innerHTML = todayAgendas.map(a => `
      <div class="agenda-card" data-id="${a.id}">
        <div class="agenda-card-header">
          <div class="agenda-card-title">${escapeHtml(a.title)}</div>
          <div class="agenda-card-time"><i data-lucide="clock" class="inline-icon"></i> ${a.time || '-'}</div>
        </div>
        <div class="agenda-card-meta">
          <span><i data-lucide="user" class="inline-icon"></i> ${escapeHtml(a.creator || '-')}</span>
          ${a.attendees && a.attendees.length ? `<span><i data-lucide="users" class="inline-icon"></i> ${a.attendees.length} peserta</span>` : ''}
        </div>
        <div class="agenda-card-actions">
          <button class="btn-icon" title="Lihat Detail" data-action="view" data-id="${a.id}"><i data-lucide="eye"></i></button>
          <button class="btn-icon" title="Edit" data-action="edit" data-id="${a.id}"><i data-lucide="pencil"></i></button>
          <button class="btn-icon danger" title="Hapus" data-action="delete" data-id="${a.id}"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `).join('');

    lucide.createIcons();
  }

  function animateValue(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const duration = 400;
    const start = performance.now();

    function step(timestamp) {
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(current + (target - current) * eased);
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ───── Calendar ─────
  function initCalendar() {
    const calendarEl = $('#calendarContainer');

    calendar = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      locale: 'id',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,listWeek'
      },
      buttonText: {
        today: 'Hari Ini',
        month: 'Bulan',
        list: 'Daftar'
      },
      height: 'auto',
      events: getCalendarEvents(),
      dateClick: function (info) {
        openFormModal(null, info.dateStr);
      },
      eventClick: function (info) {
        info.jsEvent.preventDefault();
        openDetailModal(info.event.id);
      },
      eventDidMount: function(info) {
        info.el.title = info.event.title;
      }
    });

    calendar.render();
  }

  function getCalendarEvents() {
    return getAgendas().map(a => ({
      id: a.id,
      title: a.title,
      start: a.time ? `${a.date}T${a.time}` : a.date,
      allDay: !a.time,
      backgroundColor: 'rgba(99, 102, 241, 0.8)',
      borderColor: '#8b5cf6',
      textColor: '#fff'
    }));
  }

  function refreshCalendar() {
    if (!calendar) return;
    calendar.removeAllEvents();
    calendar.addEventSource(getCalendarEvents());
  }

  // ───── Form Modal ─────
  function openFormModal(agendaId = null, prefillDate = null) {
    agendaForm.reset();
    formId.value = '';
    if (timepicker) timepicker.clear();

    if (agendaId) {
      const agenda = getAgendaById(agendaId);
      if (!agenda) return;
      modalFormTitle.textContent = 'Edit Agenda';
      formId.value = agenda.id;
      formTitle.value = agenda.title || '';
      formDate.value = agenda.date || '';
      if (timepicker && agenda.time) timepicker.setDate(agenda.time, true);
      formCreator.value = agenda.creator || '';
      formAttendees.value = (agenda.attendees || []).join(', ');
      formDescription.value = agenda.description || '';
    } else {
      modalFormTitle.textContent = 'Tambah Agenda';
      formDate.value = prefillDate || todayStr();
    }

    modalForm.classList.add('active');
    formTitle.focus();
  }

  function closeFormModal() {
    modalForm.classList.remove('active');
  }

  function handleSaveForm() {
    // Validation
    const title = formTitle.value.trim();
    const date = formDate.value;
    const time = formTime.value;
    const creator = formCreator.value.trim();

    if (!title) {
      showToast('Judul acara harus diisi', 'error');
      formTitle.focus();
      return;
    }
    if (!date) {
      showToast('Tanggal harus diisi', 'error');
      formDate.focus();
      return;
    }
    if (!time) {
      showToast('Jam harus diisi', 'error');
      formTime.focus();
      return;
    }
    if (!creator) {
      showToast('Nama pembuat harus diisi', 'error');
      formCreator.focus();
      return;
    }

    const attendeesRaw = formAttendees.value.trim();
    const attendees = attendeesRaw
      ? attendeesRaw.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    const agendaData = {
      title,
      date,
      time,
      creator,
      attendees,
      description: formDescription.value.trim()
    };

    const editId = formId.value;
    if (editId) {
      updateAgenda(editId, agendaData);
      showToast('Agenda berhasil diperbarui', 'success');
    } else {
      addAgenda(agendaData);
      showToast('Agenda berhasil ditambahkan', 'success');
    }

    closeFormModal();
    renderDashboard();
    refreshCalendar();
  }

  // ───── Detail Modal ─────
  function openDetailModal(agendaId) {
    const agenda = getAgendaById(agendaId);
    if (!agenda) return;

    currentDetailId = agendaId;

    const attendeesHtml = (agenda.attendees && agenda.attendees.length)
      ? `<div class="attendees-list">
           ${agenda.attendees.map(a => `<span class="attendee-tag"><i data-lucide="user" class="inline-icon"></i> ${escapeHtml(a)}</span>`).join('')}
         </div>`
      : '<span style="color: var(--text-muted)">Tidak ada peserta</span>';

    detailBody.innerHTML = `
      <div class="detail-field">
        <div class="detail-label">Judul Acara</div>
        <div class="detail-value highlight">${escapeHtml(agenda.title)}</div>
      </div>
      <div class="detail-field">
        <div class="detail-label">Tanggal</div>
        <div class="detail-value"><i data-lucide="calendar" class="inline-icon"></i> ${formatDate(agenda.date)}</div>
      </div>
      <div class="detail-field">
        <div class="detail-label">Jam</div>
        <div class="detail-value"><i data-lucide="clock" class="inline-icon"></i> ${agenda.time || '-'}</div>
      </div>
      <div class="detail-field">
        <div class="detail-label">Dibuat Oleh</div>
        <div class="detail-value"><i data-lucide="user" class="inline-icon"></i> ${escapeHtml(agenda.creator || '-')}</div>
      </div>
      <div class="detail-field">
        <div class="detail-label">Peserta</div>
        <div class="detail-value">${attendeesHtml}</div>
      </div>
      ${agenda.description ? `
        <div class="detail-field">
          <div class="detail-label">Deskripsi</div>
          <div class="detail-value">${escapeHtml(agenda.description)}</div>
        </div>
      ` : ''}
      <div class="detail-field">
        <div class="detail-label">Dibuat Pada</div>
        <div class="detail-value" style="font-size:0.8rem;color:var(--text-muted)">
          ${agenda.createdAt ? new Date(agenda.createdAt).toLocaleString('id-ID') : '-'}
        </div>
      </div>
    `;

    modalDetail.classList.add('active');
    lucide.createIcons();
  }

  function closeDetailModal() {
    modalDetail.classList.remove('active');
    currentDetailId = null;
  }

  function copyAllAgendas() {
    const agendas = getAgendas();
    if (agendas.length === 0) {
      showToast('Tidak ada agenda untuk disalin', 'error');
      return;
    }

    // Sort by date then time
    const sorted = [...agendas].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.time || '').localeCompare(b.time || '');
    });

    // Group by date
    const grouped = {};
    sorted.forEach(a => {
      if (!grouped[a.date]) grouped[a.date] = [];
      grouped[a.date].push(a);
    });

    let lines = [``, ``, ''];

    Object.keys(grouped).forEach(date => {
      lines.push(` ${formatDate(date)}`);
      lines.push(`───────────────────────────`);
      grouped[date].forEach((a, i) => {
        lines.push(`${i + 1}. ${a.title}`);
        lines.push(`   ${a.time || '-'}`);
        if (a.attendees && a.attendees.length) {
          lines.push(`   ${a.attendees.join(', ')}`);
        }
        if (a.description) {
          lines.push(`   ${a.description}`);
        }
        lines.push('');
      });
    });

    lines.push(``);
    lines.push(`Total: ${agendas.length} agenda`);

    const text = lines.join('\n');

    navigator.clipboard.writeText(text).then(() => {
      showToast('Semua agenda berhasil disalin ke clipboard', 'success');
    }).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Semua agenda berhasil disalin ke clipboard', 'success');
    });
  }

  // ───── Confirm Dialog ─────
  function showConfirm(id) {
    pendingDeleteId = id;
    confirmDialog.classList.add('active');
  }

  function hideConfirm() {
    confirmDialog.classList.remove('active');
    pendingDeleteId = null;
  }

  function handleConfirmDelete() {
    if (pendingDeleteId) {
      deleteAgenda(pendingDeleteId);
      showToast('Agenda berhasil dihapus', 'success');
      hideConfirm();
      closeDetailModal();
      renderDashboard();
      refreshCalendar();
    }
  }

  // ───── Export / Import ─────
  function handleExport() {
    const agendas = getAgendas();
    if (agendas.length === 0) {
      showToast('Tidak ada data untuk di-export', 'error');
      return;
    }

    const data = JSON.stringify({ agendas, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agenda_${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data berhasil di-export', 'success');
  }

  function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
      try {
        const parsed = JSON.parse(event.target.result);
        const importedAgendas = parsed.agendas;

        if (!Array.isArray(importedAgendas)) {
          showToast('Format file JSON tidak valid', 'error');
          return;
        }

        const existing = getAgendas();
        const existingIds = new Set(existing.map(a => a.id));
        let added = 0;

        importedAgendas.forEach(a => {
          if (!existingIds.has(a.id)) {
            existing.push(a);
            added++;
          }
        });

        saveAllAgendas(existing);
        renderDashboard();
        refreshCalendar();
        showToast(`${added} agenda baru berhasil di-import`, 'success');
      } catch {
        showToast('Gagal membaca file JSON', 'error');
      }
    };
    reader.readAsText(file);
    importInput.value = '';
  }

  // ───── Event Listeners ─────
  function bindEvents() {
    // Mobile nav toggle
    navToggle.addEventListener('click', () => {
      navMenu.classList.toggle('open');
    });

    // Nav links
    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        switchSection(link.dataset.section);
      });
    });

    // Open add modal
    btnOpenAdd.addEventListener('click', () => openFormModal());

    // Close form modal
    btnCloseForm.addEventListener('click', closeFormModal);
    btnCancelForm.addEventListener('click', closeFormModal);
    modalForm.addEventListener('click', (e) => {
      if (e.target === modalForm) closeFormModal();
    });

    // Save form
    btnSaveForm.addEventListener('click', handleSaveForm);

    // Close detail modal
    btnCloseDetail.addEventListener('click', closeDetailModal);
    modalDetail.addEventListener('click', (e) => {
      if (e.target === modalDetail) closeDetailModal();
    });

    // Edit from detail
    btnEditDetail.addEventListener('click', () => {
      if (currentDetailId) {
        closeDetailModal();
        openFormModal(currentDetailId);
      }
    });

    // Delete from detail
    btnDeleteDetail.addEventListener('click', () => {
      if (currentDetailId) {
        showConfirm(currentDetailId);
      }
    });

    // Copy all agendas
    btnCopyAll.addEventListener('click', copyAllAgendas);

    // Confirm dialog
    btnConfirmCancel.addEventListener('click', hideConfirm);
    btnConfirmYes.addEventListener('click', handleConfirmDelete);
    confirmDialog.addEventListener('click', (e) => {
      if (e.target === confirmDialog) hideConfirm();
    });

    // Agenda list card actions (event delegation)
    agendaList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'view') openDetailModal(id);
      if (action === 'edit') openFormModal(id);
      if (action === 'delete') showConfirm(id);
    });

    // Export / Import
    btnExport.addEventListener('click', handleExport);
    btnImport.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', handleImport);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeFormModal();
        closeDetailModal();
        hideConfirm();
      }
    });
  }

  // ───── Timepicker ─────
  function initTimepicker() {
    timepicker = flatpickr(formTime, {
      enableTime: true,
      noCalendar: true,
      dateFormat: 'H:i',
      time_24hr: true,
      minuteIncrement: 5,
      theme: 'dark',
      appendTo: modalForm.querySelector('.modal'),
      static: true
    });
  }

  // ───── Init ─────
  function init() {
    bindEvents();
    renderDashboard();
    initCalendar();
    initTimepicker();
    lucide.createIcons();
  }

  // Start app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
