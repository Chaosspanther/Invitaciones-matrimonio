/**
 * Panel admin RSVP — Enzo & Katherine
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'invitacion_admin_token';
  const URL_PARAM = 'clave';

  const MESSAGES = {
    CONFIG_ERROR: 'Falta configurar Supabase en js/config.js',
    LOGIN_ERROR: 'Clave incorrecta. Revisa tu enlace o token.',
    LOAD_ERROR: 'No pudimos cargar las respuestas. Intenta de nuevo.',
    NO_DATA: 'Aún no hay familias registradas.',
    EMPTY_FILTER: 'No hay familias en este filtro.'
  };

  const LABELS = {
    attend: 'Asiste',
    decline: 'No asiste',
    pending: 'Sin responder',
    yes: 'Sí',
    no: 'No',
    meat: 'Carnívoro',
    vegetarian: 'Vegetariano',
    notApplicable: '—'
  };

  let dashboardData = null;
  let currentFilter = 'all';
  let currentSideFilter = 'all';
  let adminToken = null;

  const SIDE_LABELS = {
    novia: 'Parte de la novia (Katherine)',
    novio: 'Parte del novio (Enzo)'
  };

  const els = {
    loginSection: document.getElementById('login-section'),
    dashboardSection: document.getElementById('dashboard-section'),
    loginForm: document.getElementById('login-form'),
    loginError: document.getElementById('login-error'),
    adminTokenInput: document.getElementById('admin-token'),
    summaryCards: document.getElementById('summary-cards'),
    sideSummary: document.getElementById('side-summary'),
    familiesList: document.getElementById('families-list'),
    dashboardError: document.getElementById('dashboard-error'),
    sideFilterButtons: document.getElementById('side-filter-buttons'),
    filterButtons: document.getElementById('filter-buttons'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnExport: document.getElementById('btn-export'),
    btnLogout: document.getElementById('btn-logout')
  };

  function initSupabase() {
    const cfg = window.INVITACION_CONFIG || {};

    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      return null;
    }

    return window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );
  }

  function getTokenFromUrl() {
    return new URLSearchParams(window.location.search).get(URL_PARAM);
  }

  function saveToken(token) {
    try {
      sessionStorage.setItem(STORAGE_KEY, token);
    } catch (err) {
      /* sessionStorage no disponible */
    }
  }

  function loadSavedToken() {
    try {
      return sessionStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return null;
    }
  }

  function clearToken() {
    adminToken = null;

    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      /* sessionStorage no disponible */
    }
  }

  function showLogin(message) {
    els.dashboardSection.classList.add('hidden');
    els.loginSection.classList.remove('hidden');
    els.loginError.textContent = message || '';
    els.loginError.classList.toggle('hidden', !message);
  }

  function showDashboard() {
    els.loginSection.classList.add('hidden');
    els.dashboardSection.classList.remove('hidden');
    els.loginError.classList.add('hidden');
  }

  function getFamilyStatus(family) {
    if (!family.rsvp) {
      return 'pending';
    }

    return family.rsvp.will_attend ? 'confirmed' : 'declined';
  }

  function formatDate(iso) {
    if (!iso) {
      return '';
    }

    return new Date(iso).toLocaleString('es-CL', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  function dietLabel(member, familyStatus) {
    if (familyStatus !== 'confirmed' || !member.attending) {
      return LABELS.notApplicable;
    }

    if (member.vegetarian === true) {
      return LABELS.vegetarian;
    }

    if (member.vegetarian === false) {
      return LABELS.meat;
    }

    return LABELS.notApplicable;
  }

  function renderSummary(summary) {
    const cards = [
      { num: summary.total_families, label: 'Familias' },
      { num: summary.confirmed, label: 'Confirman' },
      { num: summary.declined, label: 'No asisten' },
      { num: summary.pending, label: 'Pendientes' },
      { num: summary.attending_members, label: 'Personas' }
    ];

    els.summaryCards.innerHTML = cards.map(function (card) {
      return (
        '<div class="col-6 col-md">' +
          '<div class="stat-card">' +
            '<div class="stat-card__num">' + card.num + '</div>' +
            '<div class="stat-card__label">' + card.label + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    if (summary.novia && summary.novio && els.sideSummary) {
      els.sideSummary.classList.remove('hidden');
      els.sideSummary.innerHTML =
        '<p class="side-summary__text">' +
          '<strong>Novia:</strong> ' +
          summary.novia.confirmed + ' confirman · ' +
          summary.novia.declined + ' no asisten · ' +
          summary.novia.pending + ' pendientes · ' +
          summary.novia.attending_members + ' personas' +
        '</p>' +
        '<p class="side-summary__text">' +
          '<strong>Novio:</strong> ' +
          summary.novio.confirmed + ' confirman · ' +
          summary.novio.declined + ' no asisten · ' +
          summary.novio.pending + ' pendientes · ' +
          summary.novio.attending_members + ' personas' +
        '</p>';
    }
  }

  function renderStatusBadge(status) {
    if (status === 'confirmed') {
      return '<span class="badge badge-attend">Asisten</span>';
    }

    if (status === 'declined') {
      return '<span class="badge badge-decline">No asisten</span>';
    }

    return '<span class="badge badge-pending">Pendiente</span>';
  }

  function renderFamilyCard(family) {
    const status = getFamilyStatus(family);
    const attendingMembers = (family.members || []).filter(function (m) {
      return m.attending;
    });

    let bodyHtml = '';

    if (status === 'declined') {
      bodyHtml =
        '<div class="family-notes">' +
          'La familia indicó que <strong>no podrá asistir</strong>.' +
        '</div>';
    } else if (status === 'pending') {
      bodyHtml =
        '<div class="family-notes">' +
          'Aún <strong>no confirma</strong> su asistencia.' +
        '</div>';
    } else {
      const rows = (family.members || []).map(function (member) {
        const attendClass = member.attending ? 'tag-yes' : 'tag-no';
        const attendText = member.attending ? LABELS.yes : LABELS.no;

        return (
          '<tr>' +
            '<td data-label="Integrante">' +
              escapeHtml(member.full_name) +
            '</td>' +
            '<td data-label="Asiste" class="' + attendClass + '">' +
              attendText +
            '</td>' +
            '<td data-label="Alimentación">' +
              dietLabel(member, status) +
            '</td>' +
          '</tr>'
        );
      }).join('');

      bodyHtml =
        '<div class="family-card__body">' +
          '<table class="member-table">' +
            '<thead><tr>' +
              '<th>Integrante</th>' +
              '<th>Asiste</th>' +
              '<th>Alimentación</th>' +
            '</tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>';

      if (attendingMembers.length === 0) {
        bodyHtml +=
          '<div class="family-notes">' +
            'Confirmaron asistencia pero no marcaron integrantes.' +
          '</div>';
      }
    }

    if (family.rsvp && family.rsvp.dietary_notes) {
      bodyHtml +=
        '<div class="family-notes">' +
          '<strong>Comentario:</strong> ' +
          escapeHtml(family.rsvp.dietary_notes) +
        '</div>';
    }

    const updated = family.rsvp
      ? '<span class="updated-at">Actualizado: ' +
        formatDate(family.rsvp.updated_at) +
        '</span>'
      : '';

    return (
      '<article class="family-card" data-status="' + status + '">' +
        '<div class="family-card__head">' +
          '<div>' +
            '<h3 class="family-card__title">' +
              escapeHtml(family.name) +
            '</h3>' +
            updated +
          '</div>' +
          renderStatusBadge(status) +
        '</div>' +
        bodyHtml +
      '</article>'
    );
  }

  function filterFamilies(families) {
    return families.filter(function (family) {
      if (
        currentSideFilter !== 'all' &&
        family.side !== currentSideFilter
      ) {
        return false;
      }

      if (currentFilter === 'all') {
        return true;
      }

      return getFamilyStatus(family) === currentFilter;
    });
  }

  function renderSideBlock(title, families) {
    if (!families.length) {
      return '';
    }

    return (
      '<h2 class="side-heading">' + escapeHtml(title) + '</h2>' +
      families.map(renderFamilyCard).join('')
    );
  }

  function renderFamilies(families) {
    const filtered = filterFamilies(families);

    if (!families.length) {
      els.familiesList.innerHTML =
        '<p class="text-muted">' + MESSAGES.NO_DATA + '</p>';
      return;
    }

    if (!filtered.length) {
      els.familiesList.innerHTML =
        '<p class="text-muted">' + MESSAGES.EMPTY_FILTER + '</p>';
      return;
    }

    if (currentSideFilter === 'all') {
      const novia = filtered.filter(function (f) {
        return f.side === 'novia';
      });
      const novio = filtered.filter(function (f) {
        return f.side === 'novio';
      });

      els.familiesList.innerHTML =
        renderSideBlock(SIDE_LABELS.novia, novia) +
        renderSideBlock(SIDE_LABELS.novio, novio);
      return;
    }

    els.familiesList.innerHTML = filtered.map(renderFamilyCard).join('');
  }

  function renderDashboard(data) {
    dashboardData = data;
    renderSummary(data.summary || {});
    renderFamilies(data.families || []);
    els.dashboardError.classList.add('hidden');
  }

  async function fetchDashboard(token) {
    const client = initSupabase();

    if (!client) {
      throw new Error(MESSAGES.CONFIG_ERROR);
    }

    const { data, error } = await client.rpc(
      'get_admin_rsvp_dashboard',
      { p_token: token }
    );

    if (error) {
      if (
        error.message &&
        error.message.toLowerCase().includes('unauthorized')
      ) {
        throw new Error(MESSAGES.LOGIN_ERROR);
      }

      throw new Error(MESSAGES.LOAD_ERROR);
    }

    return data;
  }

  async function enterDashboard(token) {
    const data = await fetchDashboard(token);
    adminToken = token;
    saveToken(token);
    showDashboard();
    renderDashboard(data);
  }

  function sideLabel(side) {
    return side === 'novia' ? 'Novia' : 'Novio';
  }

  function buildCsvRows(families) {
    const rows = [[
      'Lado',
      'Familia',
      'Estado',
      'Integrante',
      'Asiste',
      'Alimentación',
      'Comentario familia',
      'Actualizado'
    ]];

    families.forEach(function (family) {
      const status = getFamilyStatus(family);
      const statusText =
        status === 'confirmed'
          ? LABELS.attend
          : status === 'declined'
            ? LABELS.decline
            : LABELS.pending;
      const notes = (family.rsvp && family.rsvp.dietary_notes) || '';
      const updated = family.rsvp
        ? formatDate(family.rsvp.updated_at)
        : '';
      const side = sideLabel(family.side || '');

      if (status === 'pending' || status === 'declined') {
        rows.push([
          side,
          family.name,
          statusText,
          '',
          '',
          '',
          notes,
          updated
        ]);
        return;
      }

      (family.members || []).forEach(function (member) {
        rows.push([
          side,
          family.name,
          statusText,
          member.full_name,
          member.attending ? LABELS.yes : LABELS.no,
          dietLabel(member, status),
          notes,
          updated
        ]);
      });
    });

    return rows;
  }

  function downloadCsv() {
    if (!dashboardData || !dashboardData.families) {
      return;
    }

    const rows = buildCsvRows(dashboardData.families);
    const csv = rows.map(function (row) {
      return row.map(function (cell) {
        const value = String(cell == null ? '' : cell);
        return '"' + value.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\n');

    const blob = new Blob(['\ufeff' + csv], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rsvp-enzo-katherine.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    els.loginForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      els.loginError.classList.add('hidden');

      try {
        await enterDashboard(els.adminTokenInput.value.trim());
      } catch (err) {
        showLogin(err.message || MESSAGES.LOGIN_ERROR);
      }
    });

    els.filterButtons.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-filter]');

      if (!btn) {
        return;
      }

      currentFilter = btn.dataset.filter;
      els.filterButtons.querySelectorAll('[data-filter]').forEach(
        function (button) {
          button.classList.toggle('active', button === btn);
        }
      );

      if (dashboardData) {
        renderFamilies(dashboardData.families || []);
      }
    });

    els.sideFilterButtons.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-side]');

      if (!btn) {
        return;
      }

      currentSideFilter = btn.dataset.side;
      els.sideFilterButtons.querySelectorAll('[data-side]').forEach(
        function (button) {
          button.classList.toggle('active', button === btn);
        }
      );

      if (dashboardData) {
        renderFamilies(dashboardData.families || []);
      }
    });

    els.btnRefresh.addEventListener('click', async function () {
      if (!adminToken) {
        return;
      }

      els.dashboardError.classList.add('hidden');

      try {
        const data = await fetchDashboard(adminToken);
        renderDashboard(data);
      } catch (err) {
        els.dashboardError.textContent =
          err.message || MESSAGES.LOAD_ERROR;
        els.dashboardError.classList.remove('hidden');
      }
    });

    els.btnExport.addEventListener('click', downloadCsv);

    els.btnLogout.addEventListener('click', function () {
      clearToken();
      els.adminTokenInput.value = '';
      showLogin('');
    });
  }

  async function init() {
    bindEvents();

    const urlToken = getTokenFromUrl();
    const savedToken = loadSavedToken();
    const token = urlToken || savedToken;

    if (!token) {
      showLogin('');
      return;
    }

    try {
      await enterDashboard(token);

      if (urlToken) {
        els.adminTokenInput.value = urlToken;
      }
    } catch (err) {
      clearToken();
      showLogin(err.message || MESSAGES.LOGIN_ERROR);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
