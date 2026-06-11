/**
 * App invitación Enzo & Katherine — familias + Supabase
 */
(function () {
  'use strict';

  const WEDDING_DATE = new Date('2026-08-08T16:00:00-04:00');

  const MAX_SUBMISSIONS = 2;

  const CALENDAR = {
    TITLE: 'Matrimonio Enzo y Kathy',
    LOCATION:
      'Centro de Eventos El Carmen, Templo Votivo de Maipú, Maipú, Chile',
    DESCRIPTION: 'Matrimonio de Enzo y Katherine. ¡Te esperamos!',
    START_UTC: '20260808T200000Z',
    END_UTC: '20260808T220000Z'
  };

  const MESSAGES = {
    COUNTDOWN_DEFAULT: '¡Nos vemos pronto!',
    COUNTDOWN_TODAY: '¡Hoy es el gran día!',
    COUNTDOWN_PAST: '¡Gracias por acompañarnos!',
    NO_LINK:
      'Esta invitación es personal. Usa el enlace que te enviamos ' +
      'para confirmar la asistencia de tu familia.',
    NOT_FOUND: 'No encontramos esta invitación. Revisa el enlace.',
    CONFIG_ERROR:
      'Falta configurar Supabase. Agrega tu anon key en js/config.js',
    LOAD_ERROR: 'No pudimos cargar tu invitación. Intenta de nuevo.',
    SAVE_ERROR: 'No pudimos guardar tu confirmación. Intenta otra vez.',
    LIMIT_REACHED:
      'Ya usaste tus 2 confirmaciones permitidas. ' +
      'Si necesitas ayuda, contacta a Enzo y Katherine.',
    LIMIT_REACHED_SHORT:
      'Has alcanzado el límite de 2 cambios en tu confirmación.',
    LIMIT_NOTE_ONE: 'Puedes cambiar tu respuesta 1 vez más.',
    LIMIT_NOTE_TWO: 'Puedes cambiar tu respuesta 2 veces en total.',
    SUBMITTING: 'Guardando...',
    SUBMIT: 'Confirmar asistencia',
    SELECT_MEMBER: 'Marca al menos un integrante de tu familia.',
    DECLINE_TITLE: 'Gracias por avisarnos',
    DECLINE_BODY:
      'Entendemos que existen motivos por los cuales no pueden ' +
      'acompañarnos, y queremos que sepan que siempre estarán en ' +
      'nuestros corazones. Con todo nuestro cariño, Enzo & Katherine.',
    ACCEPT_TITLE: '¡Gracias por confirmar!',
    ACCEPT_INTRO:
      'Su respuesta llena nuestros corazones de alegría. ' +
      'Esperamos verlos con mucha ansias.',
    ACCEPT_COUNTDOWN: 'Faltan {days} días, {hours} horas y {minutes} minutos',
    ACCEPT_CLOSING:
      'para compartir este día tan especial juntos. ¡Los esperamos!'
  };

  const MUSIC = {
    VOLUME: 0.45,
    SCROLL_THRESHOLD: 15,
    SWIPE_THRESHOLD: 20
  };

  let supabaseClient = null;
  let familyData = null;
  let familySlug = null;
  const lastCountdown = {};

  const els = {
    rsvpLoading: document.getElementById('rsvp-loading'),
    rsvpError: document.getElementById('rsvp-error'),
    rsvpNoLink: document.getElementById('rsvp-no-link'),
    rsvpFormWrap: document.getElementById('rsvp-form-wrap'),
    familyTitle: document.getElementById('family-title'),
    memberList: document.getElementById('member-list'),
    attendingFields: document.getElementById('attending-fields'),
    dietaryNotes: document.getElementById('dietary-notes'),
    rsvpForm: document.getElementById('rsvp-form'),
    submitBtn: document.getElementById('submit-btn'),
    rsvpSuccess: document.getElementById('rsvp-success'),
    successTitle: document.getElementById('success-title'),
    successBody: document.getElementById('success-body'),
    successCountdown: document.getElementById('success-countdown'),
    successCalendar: document.getElementById('success-calendar'),
    calendarGoogle: document.getElementById('calendar-google'),
    calendarIcs: document.getElementById('calendar-ics'),
    rsvpLimitNote: document.getElementById('rsvp-limit-note'),
    rsvpLocked: document.getElementById('rsvp-locked'),
    rsvpLockedText: document.getElementById('rsvp-locked-text'),
    bgMusic: document.getElementById('bg-music')
  };

  function getConfig() {
    return window.INVITACION_CONFIG || {};
  }

  function initSupabase() {
    const cfg = getConfig();

    if (
      !cfg.SUPABASE_URL ||
      !cfg.SUPABASE_ANON_KEY ||
      cfg.SUPABASE_ANON_KEY === 'TU_ANON_KEY_AQUI'
    ) {
      return null;
    }

    return window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );
  }

  function setErrorMessage(text) {
    const paragraph = els.rsvpError.querySelector('p');
    if (paragraph) {
      paragraph.textContent = text;
    }
  }

  function showBlock(block) {
    [
      els.rsvpLoading,
      els.rsvpError,
      els.rsvpNoLink,
      els.rsvpFormWrap,
      els.rsvpLocked,
      els.rsvpSuccess
    ].forEach(function (el) {
      if (el) {
        el.classList.add('hidden');
      }
    });

    if (block) {
      block.classList.remove('hidden');
    }
  }

  function getSubmissionCount(rsvp) {
    if (!rsvp || rsvp.submission_count == null) {
      return 0;
    }
    return rsvp.submission_count;
  }

  function updateLimitNote(count) {
    if (!els.rsvpLimitNote) {
      return;
    }

    const remaining = MAX_SUBMISSIONS - count;

    if (remaining <= 0) {
      els.rsvpLimitNote.textContent = '';
      return;
    }

    if (remaining === 1) {
      els.rsvpLimitNote.textContent = MESSAGES.LIMIT_NOTE_ONE;
      return;
    }

    els.rsvpLimitNote.textContent = MESSAGES.LIMIT_NOTE_TWO;
  }

  function buildGoogleCalendarUrl() {
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: CALENDAR.TITLE,
      dates: CALENDAR.START_UTC + '/' + CALENDAR.END_UTC,
      details: CALENDAR.DESCRIPTION,
      location: CALENDAR.LOCATION
    });

    return 'https://calendar.google.com/calendar/render?' + params.toString();
  }

  function buildIcsContent() {
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EnzoKathy//Matrimonio//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:matrimonio-enzo-kathy@enzoandkathy.netlify.app',
      'DTSTAMP:' + CALENDAR.START_UTC,
      'DTSTART:' + CALENDAR.START_UTC,
      'DTEND:' + CALENDAR.END_UTC,
      'SUMMARY:' + CALENDAR.TITLE,
      'DESCRIPTION:' + CALENDAR.DESCRIPTION,
      'LOCATION:' + CALENDAR.LOCATION,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  function setupCalendarLinks() {
    if (!els.calendarGoogle || !els.calendarIcs) {
      return;
    }

    els.calendarGoogle.href = buildGoogleCalendarUrl();
    els.calendarIcs.href =
      'data:text/calendar;charset=utf-8,' +
      encodeURIComponent(buildIcsContent());
  }

  function showLockedState() {
    els.rsvpLockedText.textContent = MESSAGES.LIMIT_REACHED;
    showBlock(els.rsvpLocked);
  }

  function getCountdownParts() {
    const diff = WEDDING_DATE - new Date();

    if (diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, past: true };
    }

    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
      ),
      minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((diff % (1000 * 60)) / 1000),
      past: false
    };
  }

  function setCountdownDigit(id, value) {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }

    const text = String(value).padStart(2, '0');

    if (lastCountdown[id] === text) {
      return;
    }

    el.textContent = text;
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
    lastCountdown[id] = text;
  }

  function updateMainCountdown() {
    const parts = getCountdownParts();
    const messageEl = document.getElementById('countdown-message');

    setCountdownDigit('days', parts.days);
    setCountdownDigit('hours', parts.hours);
    setCountdownDigit('minutes', parts.minutes);
    setCountdownDigit('seconds', parts.seconds);

    if (!messageEl) {
      return;
    }

    if (parts.past) {
      messageEl.textContent = MESSAGES.COUNTDOWN_PAST;
    } else if (parts.days === 0) {
      messageEl.textContent = MESSAGES.COUNTDOWN_TODAY;
    } else {
      messageEl.textContent = MESSAGES.COUNTDOWN_DEFAULT;
    }
  }

  function buildMemberRow(member, saved) {
    const savedMember = saved || {};
    const attending = savedMember.attending === true;
    const sugar = savedMember.sugar_restriction;
    const veg = savedMember.vegetarian;
    const row = document.createElement('div');
    row.className = 'member-row reveal';
    row.dataset.memberId = member.id;

    row.innerHTML =
      '<label class="member-row__check">' +
        '<input type="checkbox" class="member-row__box"' +
          (attending ? ' checked' : '') + '>' +
        '<span class="member-row__name"></span>' +
      '</label>' +
      '<div class="member-row__details' +
        (attending ? '' : ' hidden') + '">' +
        '<p class="member-row__hint">Preferencias (opcional)</p>' +
        '<div class="member-row__options">' +
          '<span class="member-row__label">Azúcar</span>' +
          '<label class="mini-opt">' +
            '<input type="radio" name="sugar-' + member.id + '" value="no"' +
              (sugar === false ? ' checked' : '') + '> OK' +
          '</label>' +
          '<label class="mini-opt">' +
            '<input type="radio" name="sugar-' + member.id + '" value="si"' +
              (sugar === true ? ' checked' : '') + '> Restricción' +
          '</label>' +
        '</div>' +
        '<div class="member-row__options">' +
          '<span class="member-row__label">Dieta</span>' +
          '<label class="mini-opt">' +
            '<input type="radio" name="diet-' + member.id + '" value="no"' +
              (veg === false ? ' checked' : '') + '> Carne' +
          '</label>' +
          '<label class="mini-opt">' +
            '<input type="radio" name="diet-' + member.id + '" value="si"' +
              (veg === true ? ' checked' : '') + '> Vegetariano/a' +
          '</label>' +
        '</div>' +
      '</div>';

    row.querySelector('.member-row__name').textContent = member.full_name;

    const box = row.querySelector('.member-row__box');
    const details = row.querySelector('.member-row__details');

    box.addEventListener('change', function () {
      details.classList.toggle('hidden', !box.checked);
    });

    return row;
  }

  function renderMemberList(members, savedMembers) {
    els.memberList.innerHTML = '';

    members.forEach(function (member) {
      const saved = (savedMembers || []).find(function (item) {
        return item.member_id === member.id;
      });
      els.memberList.appendChild(buildMemberRow(member, saved));
    });

    observeMemberRows();
  }

  function toggleAttendingFields(show) {
    els.attendingFields.classList.toggle('visible', show);
  }

  function bindAttendanceRadios() {
    document.querySelectorAll('input[name="family-attendance"]').forEach(
      function (input) {
        input.addEventListener('change', function () {
          toggleAttendingFields(input.value === 'si');
        });
      }
    );
  }

  function fillFormFromRsvp(rsvp) {
    if (!rsvp) {
      document.getElementById('attend-yes').checked = true;
      toggleAttendingFields(true);
      return;
    }

    const willAttend = rsvp.will_attend === true;
    document.getElementById(willAttend ? 'attend-yes' : 'attend-no').checked =
      true;
    toggleAttendingFields(willAttend);
    els.dietaryNotes.value = rsvp.dietary_notes || '';
  }

  function renderFamilyInvitation(data) {
    familyData = data;
    const count = getSubmissionCount(data.rsvp);

    if (count >= MAX_SUBMISSIONS) {
      showLockedState();
      return;
    }

    els.familyTitle.textContent = data.family.name;
    renderMemberList(data.members, data.rsvp && data.rsvp.members);
    fillFormFromRsvp(data.rsvp);
    updateLimitNote(count);
    showBlock(els.rsvpFormWrap);
  }

  async function loadFamily(slug) {
    showBlock(els.rsvpLoading);

    if (!supabaseClient) {
      setErrorMessage(MESSAGES.CONFIG_ERROR);
      showBlock(els.rsvpError);
      return;
    }

    const { data, error } = await supabaseClient.rpc(
      'get_family_invitation',
      { p_family_slug: slug }
    );

    if (error) {
      setErrorMessage(MESSAGES.LOAD_ERROR);
      showBlock(els.rsvpError);
      return;
    }

    if (!data) {
      setErrorMessage(MESSAGES.NOT_FOUND);
      showBlock(els.rsvpError);
      return;
    }

    renderFamilyInvitation(data);
  }

  function collectMemberPayload() {
    const rows = els.memberList.querySelectorAll('.member-row');
    const payload = [];

    rows.forEach(function (row) {
      const memberId = row.dataset.memberId;
      const attending = row.querySelector('.member-row__box').checked;
      const item = {
        member_id: memberId,
        attending: attending
      };

      if (attending) {
        const sugar = row.querySelector(
          'input[name="sugar-' + memberId + '"]:checked'
        );
        const diet = row.querySelector(
          'input[name="diet-' + memberId + '"]:checked'
        );

        if (sugar) {
          item.sugar_restriction = sugar.value === 'si';
        }
        if (diet) {
          item.vegetarian = diet.value === 'si';
        }
      }

      payload.push(item);
    });

    return payload;
  }

  function showDeclineSuccess() {
    els.successTitle.textContent = MESSAGES.DECLINE_TITLE;
    els.successBody.textContent = MESSAGES.DECLINE_BODY;
    els.successCountdown.classList.add('hidden');
    els.successCalendar.classList.add('hidden');
    showBlock(els.rsvpSuccess);
    els.rsvpSuccess.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function showAcceptSuccess() {
    const parts = getCountdownParts();
    els.successTitle.textContent = MESSAGES.ACCEPT_TITLE;
    els.successBody.textContent = MESSAGES.ACCEPT_INTRO;

    if (parts.past) {
      els.successCountdown.textContent = MESSAGES.COUNTDOWN_PAST;
    } else {
      els.successCountdown.textContent = MESSAGES.ACCEPT_COUNTDOWN
        .replace('{days}', parts.days)
        .replace('{hours}', parts.hours)
        .replace('{minutes}', parts.minutes) +
        ' ' + MESSAGES.ACCEPT_CLOSING;
    }

    els.successCountdown.classList.remove('hidden');
    setupCalendarLinks();
    els.successCalendar.classList.remove('hidden');
    showBlock(els.rsvpSuccess);
    els.rsvpSuccess.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const willAttend = document.getElementById('attend-yes').checked;
    const members = collectMemberPayload();
    const attendingCount = members.filter(function (m) {
      return m.attending;
    }).length;

    if (willAttend && attendingCount === 0) {
      alert(MESSAGES.SELECT_MEMBER);
      return;
    }

    els.submitBtn.disabled = true;
    els.submitBtn.textContent = MESSAGES.SUBMITTING;

    const { data, error } = await supabaseClient.rpc('submit_family_rsvp', {
      p_family_slug: familySlug,
      p_will_attend: willAttend,
      p_dietary_notes: els.dietaryNotes.value.trim(),
      p_members: members
    });

    els.submitBtn.disabled = false;
    els.submitBtn.textContent = MESSAGES.SUBMIT;

    if (error) {
      if (error.message && error.message.indexOf('submission_limit') !== -1) {
        alert(MESSAGES.LIMIT_REACHED_SHORT);
        showLockedState();
        return;
      }
      alert(MESSAGES.SAVE_ERROR);
      return;
    }

    const newCount = data && data.submission_count
      ? data.submission_count
      : MAX_SUBMISSIONS;

    if (willAttend) {
      showAcceptSuccess();
    } else {
      showDeclineSuccess();
    }

    if (newCount >= MAX_SUBMISSIONS) {
      return;
    }
  }

  function initMusic() {
    if (!els.bgMusic) {
      return;
    }

    let musicStarted = false;
    let touchStartY = 0;

    els.bgMusic.volume = MUSIC.VOLUME;

    function removeMusicListeners() {
      window.removeEventListener('scroll', tryStartMusicOnScroll);
      window.removeEventListener('touchmove', tryStartMusicOnTouchMove);
      window.removeEventListener('wheel', tryStartMusicOnScroll);
      window.removeEventListener('touchstart', onTouchStart);
    }

    function playMusic() {
      if (musicStarted) {
        return;
      }

      els.bgMusic.play().then(function () {
        musicStarted = true;
        removeMusicListeners();
      }).catch(function () {
        /* bloqueado por el navegador */
      });
    }

    function tryStartMusicOnScroll() {
      if (musicStarted || window.scrollY < MUSIC.SCROLL_THRESHOLD) {
        return;
      }
      playMusic();
    }

    function onTouchStart(event) {
      touchStartY = event.touches[0].clientY;
    }

    function tryStartMusicOnTouchMove(event) {
      if (musicStarted) {
        return;
      }

      const deltaY = touchStartY - event.touches[0].clientY;
      const scrolled = window.scrollY >= MUSIC.SCROLL_THRESHOLD;
      const swipedDown = deltaY >= MUSIC.SWIPE_THRESHOLD;

      if (scrolled || swipedDown) {
        playMusic();
      }
    }

    window.addEventListener('scroll', tryStartMusicOnScroll, {
      passive: true
    });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', tryStartMusicOnTouchMove, {
      passive: true
    });
    window.addEventListener('wheel', tryStartMusicOnScroll, { passive: true });
  }

  function initScrollReveal() {
    const items = document.querySelectorAll('.reveal');

    if (!items.length || !('IntersectionObserver' in window)) {
      items.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -36px 0px'
      }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });
  }

  function observeMemberRows() {
    const rows = document.querySelectorAll('.member-row.reveal:not(.is-visible)');

    if (!rows.length || !('IntersectionObserver' in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );

    rows.forEach(function (row) {
      observer.observe(row);
    });
  }

  function init() {
    supabaseClient = initSupabase();
    familySlug = new URLSearchParams(window.location.search).get('familia');

    bindAttendanceRadios();
    els.rsvpForm.addEventListener('submit', handleSubmit);

    initScrollReveal();
    updateMainCountdown();
    setInterval(updateMainCountdown, 1000);
    initMusic();

    if (!familySlug) {
      showBlock(els.rsvpNoLink);
      return;
    }

    loadFamily(familySlug.trim().toLowerCase());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
