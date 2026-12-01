/**
 * Digital Solutions — Independent Portfolio & Business Inquiry Script
 * Handles navigation, data hydration, category filtering, project detail modal,
 * validated inquiry submission, spam guards, and WhatsApp consultation handoff.
 */
(() => {
  'use strict';

  const CONFIG = {
    emailjsServiceId: 'service_ln8kean',
    emailjsTemplateId: 'template_wp59tz4',
    contactEmail: 'intellivertex@gmail.com',
    whatsappNumber: '919313254554',
    sendTimeoutMs: 12000,
    minHumanDelayMs: 2000,
    submitCooldownMs: 25000,
    cooldownStorageKey: 'ds_last_inquiry_ts'
  };

  const pageLoadTimestamp = Date.now();
  let projectsCatalog = [];
  let selectedReference = '';

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  // ------------------------------------------------------------------------
  // 1. Header Scroll Spy & Mobile Navigation Drawer
  // ------------------------------------------------------------------------
  const header = document.getElementById('dsHeader');
  const navLinks = Array.from(document.querySelectorAll('.ds-nav-link'));
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const mobileToggle = document.getElementById('dsMobileToggle');
  const mobileDrawer = document.getElementById('dsMobileDrawer');
  const drawerBackdrop = document.getElementById('dsDrawerBackdrop');
  const drawerClose = document.getElementById('dsDrawerClose');
  const drawerLinks = Array.from(document.querySelectorAll('.ds-drawer-link'));

  function setDrawerOpen(open) {
    if (!mobileDrawer) return;
    mobileDrawer.classList.toggle('open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    mobileToggle?.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      drawerClose?.focus();
    }
  }

  mobileToggle?.addEventListener('click', () => {
    const isOpen = mobileDrawer?.classList.contains('open');
    setDrawerOpen(!isOpen);
  });
  drawerBackdrop?.addEventListener('click', () => setDrawerOpen(false));
  drawerClose?.addEventListener('click', () => setDrawerOpen(false));
  drawerLinks.forEach((link) => {
    link.addEventListener('click', () => setDrawerOpen(false));
  });

  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      header?.classList.toggle('scrolled', y > 16);

      let currentId = 'home';
      sections.forEach((sec) => {
        if (y >= sec.offsetTop - 120) {
          currentId = sec.id;
        }
      });

      const targetHash = `#${currentId}`;
      navLinks.forEach((link) => {
        link.classList.toggle('active', link.getAttribute('href') === targetHash);
      });
      drawerLinks.forEach((link) => {
        if (link.classList.contains('ds-btn')) return;
        link.classList.toggle('active', link.getAttribute('href') === targetHash);
      });

      scrollTicking = false;
    });
  }, { passive: true });

  // ------------------------------------------------------------------------
  // 2. Data Loading & Rendering (Projects + Real Screenshots When Present)
  // ------------------------------------------------------------------------
  const projectsGrid = document.getElementById('dsProjectsGrid');
  const websiteServiceCard = document.getElementById('dsWebsiteServiceCard');

  function renderProjectPreview(project) {
    if (Array.isArray(project.screenshots) && project.screenshots.length > 0) {
      const first = project.screenshots[0];
      const src = typeof first === 'string' ? first : first.src;
      const alt = typeof first === 'string' ? `${project.title} screenshot` : (first.alt || `${project.title} screenshot`);
      return `
        <div class="ds-project-preview">
          <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="ds-project-screenshot" loading="lazy" />
        </div>
      `;
    }

    const modulesHtml = (project.workflow_preview || []).map((mod) => `
      <div class="ds-module-chip">
        <strong>${escapeHtml(mod.module)}</strong>
        <span>${escapeHtml(mod.detail)}</span>
      </div>
    `).join('');

    return `
      <div class="ds-project-preview">
        <div class="ds-preview-bar">
          <span class="ds-preview-tag">${escapeHtml(project.badge || project.category_label)}</span>
          <span class="ds-preview-platform"><i class="fas fa-laptop-code" aria-hidden="true"></i> ${escapeHtml(project.platform)}</span>
        </div>
        <div class="ds-module-grid">${modulesHtml}</div>
        <p class="ds-preview-note"><i class="fas fa-shield-halved" aria-hidden="true"></i> Live demo walkthrough shared during consultation</p>
      </div>
    `;
  }

  function renderProjectsGrid(projects) {
    if (!projectsGrid || !Array.isArray(projects) || projects.length === 0) return;
    projectsGrid.innerHTML = projects.map((project) => {
      const featuresHtml = (project.features || []).map((feat) => `
        <li><i class="fas fa-check" aria-hidden="true"></i> ${escapeHtml(feat)}</li>
      `).join('');

      const disclaimerHtml = project.disclaimer
        ? `<p class="ds-disclaimer-note">${escapeHtml(project.disclaimer)}</p>`
        : '';

      return `
        <article class="ds-project-card" data-category="${escapeHtml(project.category_key)}">
          ${renderProjectPreview(project)}
          <div class="ds-project-body">
            <span class="ds-card-category">${escapeHtml(project.category_label)}</span>
            <h3>${escapeHtml(project.title)}</h3>
            <p class="ds-project-desc">${escapeHtml(project.short_description)}</p>
            <div class="ds-meta-row">
              <span><strong>Platform:</strong> ${escapeHtml(project.platform)}</span>
            </div>
            <ul class="ds-feature-list">${featuresHtml}</ul>
            ${disclaimerHtml}
          </div>
          <div class="ds-project-footer">
            <button type="button" class="ds-btn ds-btn-outline ds-btn-sm ds-detail-trigger" data-project-id="${escapeHtml(project.id)}">Project Overview</button>
            <button type="button" class="ds-btn ds-btn-primary ds-btn-sm ds-request-trigger" data-service="${escapeHtml(project.inquiry_service_value)}" data-ref="${escapeHtml(project.title)}">${escapeHtml(project.cta_label || 'Request a Similar Solution')}</button>
          </div>
        </article>
      `;
    }).join('');
  }

  window.addEventListener('unhandledrejection', (event) => {
    console.warn('[IntelliVertex] Unhandled async error:', event.reason?.message || event.reason);
  });

  document.addEventListener('error', (event) => {
    const img = event.target;
    if (img && img.tagName === 'IMG' && !img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = '1';
      img.src = 'intellivertex.png';
    }
  }, true);

  async function loadCatalog() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('data/digital_solutions.json', { cache: 'no-cache', signal: controller.signal });
      if (!res.ok) {
        console.warn('[IntelliVertex] Catalog returned HTTP', res.status);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.projects)) {
        projectsCatalog = data.projects;
        renderProjectsGrid(projectsCatalog);
      }
    } catch (err) {
      console.warn('[IntelliVertex] Using bundled project cards:', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  // ------------------------------------------------------------------------
  // 3. Category Filtering
  // ------------------------------------------------------------------------
  const filterButtons = Array.from(document.querySelectorAll('.ds-filter-btn'));

  function applyCategoryFilter(filterKey) {
    filterButtons.forEach((btn) => {
      const active = btn.dataset.filter === filterKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const cards = Array.from(document.querySelectorAll('.ds-project-card'));
    cards.forEach((card) => {
      const match = filterKey === 'all' || card.dataset.category === filterKey;
      card.classList.toggle('is-hidden', !match);
    });

    if (websiteServiceCard) {
      const showWebsite = filterKey === 'all' || filterKey === 'website';
      websiteServiceCard.classList.toggle('is-hidden', !showWebsite);
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyCategoryFilter(btn.dataset.filter || 'all');
    });
  });

  // ------------------------------------------------------------------------
  // 4. Project Overview Modal
  // ------------------------------------------------------------------------
  const projectModal = document.getElementById('dsProjectModal');
  const modalBackdrop = document.getElementById('dsModalBackdrop');
  const modalClose = document.getElementById('dsModalClose');
  const modalContent = document.getElementById('dsModalContent');

  function getFallbackProjectById(id) {
    const found = projectsCatalog.find((p) => p.id === id);
    if (found) return found;

    // Fallback lookup from DOM if opened before async fetch finishes
    const trigger = document.querySelector(`.ds-detail-trigger[data-project-id="${CSS.escape(id)}"]`);
    const card = trigger?.closest('.ds-project-card');
    if (!card) return null;
    return {
      id,
      category_label: card.querySelector('.ds-card-category')?.textContent?.trim() || 'Software System',
      title: card.querySelector('h3')?.textContent?.trim() || 'Software Project',
      short_description: card.querySelector('.ds-project-desc')?.textContent?.trim() || '',
      platform: card.querySelector('.ds-meta-row')?.textContent?.replace(/^Platform:\s*/i, '').trim() || '',
      tech_stack_note: 'Custom Architecture (Technical details shared during consultation)',
      disclaimer: card.querySelector('.ds-disclaimer-note')?.textContent?.trim() || '',
      screenshots: [],
      features: Array.from(card.querySelectorAll('.ds-feature-list li')).map((li) => li.textContent.trim()),
      inquiry_service_value: card.querySelector('.ds-request-trigger')?.dataset.service || 'Custom Software Development'
    };
  }

  function openProjectModal(projectId) {
    const project = getFallbackProjectById(projectId);
    if (!project || !projectModal || !modalContent) return;

    const screenshotsHtml = Array.isArray(project.screenshots) && project.screenshots.length > 0
      ? `<div class="ds-modal-gallery">${project.screenshots.map((s) => {
          const src = typeof s === 'string' ? s : s.src;
          const alt = typeof s === 'string' ? project.title : (s.alt || project.title);
          return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
        }).join('')}</div>`
      : `<div class="ds-modal-box"><h4>Visual Walkthrough</h4><p class="ds-project-desc">Application screenshots are omitted publicly to protect confidential client operations. A live walkthrough can be arranged upon business inquiry.</p></div>`;

    const featuresHtml = (project.features || []).map((feat) => `
      <li><i class="fas fa-check" aria-hidden="true"></i> ${escapeHtml(feat)}</li>
    `).join('');

    modalContent.innerHTML = `
      <span class="ds-card-category">${escapeHtml(project.category_label)}</span>
      <h2 id="dsModalTitle">${escapeHtml(project.title)}</h2>
      <p class="ds-project-desc">${escapeHtml(project.short_description)}</p>
      ${screenshotsHtml}
      <div class="ds-modal-box">
        <h4>Platform &amp; Technical Scope</h4>
        <p class="ds-project-desc"><strong>Platform:</strong> ${escapeHtml(project.platform)}</p>
        ${project.tech_stack_note ? `<p class="ds-project-desc"><strong>Architecture:</strong> ${escapeHtml(project.tech_stack_note)}</p>` : ''}
      </div>
      <div class="ds-modal-box">
        <h4>Core Features</h4>
        <ul class="ds-feature-list">${featuresHtml}</ul>
      </div>
      ${project.disclaimer ? `<p class="ds-disclaimer-note">${escapeHtml(project.disclaimer)}</p>` : ''}
      ${project.confidentiality_note ? `<p class="ds-disclaimer-note">${escapeHtml(project.confidentiality_note)}</p>` : ''}
      <button type="button" class="ds-btn ds-btn-primary ds-modal-request" data-service="${escapeHtml(project.inquiry_service_value)}" data-ref="${escapeHtml(project.title)}">
        Request a Similar Solution <i class="fas fa-arrow-right" aria-hidden="true"></i>
      </button>
    `;

    projectModal.classList.add('open');
    projectModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modalClose?.focus();
  }

  function closeProjectModal() {
    if (!projectModal) return;
    projectModal.classList.remove('open');
    projectModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  modalBackdrop?.addEventListener('click', closeProjectModal);
  modalClose?.addEventListener('click', closeProjectModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (projectModal?.classList.contains('open')) closeProjectModal();
      if (mobileDrawer?.classList.contains('open')) setDrawerOpen(false);
    }
  });

  // ------------------------------------------------------------------------
  // 5. Inquiry Pre-selection ("Request a Similar Solution")
  // ------------------------------------------------------------------------
  const serviceSelect = document.getElementById('dsService');
  const selectedRefBanner = document.getElementById('dsSelectedRef');
  const selectedRefText = document.getElementById('dsSelectedRefText');
  const clearRefBtn = document.getElementById('dsClearRefBtn');
  const fullNameInput = document.getElementById('dsFullName');

  function prefillInquiry(serviceName, refLabel) {
    if (serviceSelect && serviceName) {
      const hasOption = Array.from(serviceSelect.options).some((opt) => opt.value === serviceName);
      if (hasOption) {
        serviceSelect.value = serviceName;
        clearFieldError('dsService');
      }
    }

    selectedReference = refLabel || '';
    if (selectedRefBanner && selectedRefText) {
      if (selectedReference) {
        selectedRefText.textContent = selectedReference;
        selectedRefBanner.hidden = false;
      } else {
        selectedRefBanner.hidden = true;
      }
    }

    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => fullNameInput?.focus({ preventScroll: true }), 420);
  }

  clearRefBtn?.addEventListener('click', () => {
    selectedReference = '';
    if (selectedRefBanner) selectedRefBanner.hidden = true;
  });

  document.addEventListener('click', (e) => {
    const detailBtn = e.target.closest('.ds-detail-trigger');
    if (detailBtn) {
      openProjectModal(detailBtn.dataset.projectId);
      return;
    }

    const requestBtn = e.target.closest('.ds-request-trigger, .ds-modal-request');
    if (requestBtn) {
      if (projectModal?.classList.contains('open')) closeProjectModal();
      prefillInquiry(requestBtn.dataset.service, requestBtn.dataset.ref);
    }
  });

  // ------------------------------------------------------------------------
  // 6. Business Inquiry Validation, Spam Guards, EmailJS & WhatsApp
  // ------------------------------------------------------------------------
  const inquiryForm = document.getElementById('dsInquiryForm');
  const submitBtn = document.getElementById('dsSubmitBtn');
  const formWhatsappBtn = document.getElementById('dsFormWhatsappBtn');
  const directWhatsappBtn = document.getElementById('dsDirectWhatsappBtn');
  const successBox = document.getElementById('dsFormSuccess');
  const failureBox = document.getElementById('dsFormFailure');
  const failureTitle = document.getElementById('dsFormFailureTitle');
  const failureMsg = document.getElementById('dsFormFailureMsg');

  const FIELD_IDS = ['dsFullName', 'dsBusinessName', 'dsPhone', 'dsEmail', 'dsService', 'dsDescription'];

  function setFieldError(id, message) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    input?.classList.add('is-error');
    if (err) err.textContent = message;
  }

  function clearFieldError(id) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    input?.classList.remove('is-error');
    if (err) err.textContent = '';
  }

  FIELD_IDS.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => clearFieldError(id));
    el?.addEventListener('change', () => clearFieldError(id));
  });

  function readAndValidateForm() {
    FIELD_IDS.forEach(clearFieldError);
    if (successBox) successBox.hidden = true;
    if (failureBox) failureBox.hidden = true;

    const honeypot = (document.getElementById('dsWebsiteHp')?.value || '').trim();
    const fullName = (document.getElementById('dsFullName')?.value || '').trim();
    const businessName = (document.getElementById('dsBusinessName')?.value || '').trim();
    const rawPhone = (document.getElementById('dsPhone')?.value || '').trim();
    const normalizedPhone = rawPhone.replace(/[\s()-]/g, '');
    const email = (document.getElementById('dsEmail')?.value || '').trim();
    const service = (document.getElementById('dsService')?.value || '').trim();
    const description = (document.getElementById('dsDescription')?.value || '').trim();

    if (honeypot.length > 0) {
      return { valid: false, spamReason: 'Automated submission detected.' };
    }

    if (Date.now() - pageLoadTimestamp < CONFIG.minHumanDelayMs) {
      return { valid: false, spamReason: 'Please take a moment to review your details before submitting.' };
    }

    try {
      const lastTs = Number(sessionStorage.getItem(CONFIG.cooldownStorageKey) || '0');
      const remainingMs = CONFIG.submitCooldownMs - (Date.now() - lastTs);
      if (lastTs > 0 && remainingMs > 0) {
        const waitSec = Math.ceil(remainingMs / 1000);
        return { valid: false, spamReason: `Please wait ${waitSec}s before sending another inquiry.` };
      }
    } catch (err) {
      console.warn('[IntelliVertex] Cooldown check unavailable:', err?.message || err);
    }

    let valid = true;

    if (fullName.length < 2 || fullName.length > 80) {
      setFieldError('dsFullName', 'Please enter your full name (2–80 characters).');
      valid = false;
    }

    if (businessName.length > 100) {
      setFieldError('dsBusinessName', 'Business name must be 100 characters or fewer.');
      valid = false;
    }

    const indianPhone = /^(?:\+91|91)?[6789]\d{9}$/.test(normalizedPhone);
    const intlPhone = /^\+?[1-9]\d{9,14}$/.test(normalizedPhone);
    if (!indianPhone && !intlPhone) {
      setFieldError('dsPhone', 'Please enter a valid 10-digit mobile number.');
      valid = false;
    }

    if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) {
      setFieldError('dsEmail', 'Please enter a valid email address or leave this optional field blank.');
      valid = false;
    }

    if (!service) {
      setFieldError('dsService', 'Please select the service you are interested in.');
      valid = false;
    }

    if (description.length < 15 || description.length > 1500) {
      setFieldError('dsDescription', 'Please briefly describe your requirements (15–1500 characters).');
      valid = false;
    }

    if (!valid) {
      const firstInvalid = document.querySelector('#dsInquiryForm .is-error');
      firstInvalid?.focus();
    }

    return {
      valid,
      data: {
        fullName,
        businessName,
        phone: rawPhone,
        email,
        service,
        description,
        reference: selectedReference
      }
    };
  }

  function formatInquiryMessage(data) {
    const lines = [
      'IntelliVertex (Digital Solutions) — New Business Inquiry',
      `Full Name: ${data.fullName}`,
      `Business Name: ${data.businessName || 'Not provided'}`,
      `Phone: ${data.phone}`,
      `Email: ${data.email || 'Not provided'}`,
      `Service Required: ${data.service}`
    ];
    if (data.reference) {
      lines.push(`Reference Solution: ${data.reference}`);
    }
    lines.push(`Project Description:\n${data.description}`);
    return lines.join('\n');
  }

  function showFailure(title, message, mailtoUrl) {
    if (!failureBox) return;
    if (failureTitle) failureTitle.textContent = title;
    if (failureMsg) {
      if (mailtoUrl) {
        failureMsg.innerHTML = `Please use "Send Details on WhatsApp" above or <a href="${escapeHtml(mailtoUrl)}" class="ds-text-link">email ${escapeHtml(CONFIG.contactEmail)} directly</a>.`;
      } else {
        failureMsg.textContent = message;
      }
    }
    failureBox.hidden = false;
  }

  function recordSubmissionTimestamp() {
    try {
      sessionStorage.setItem(CONFIG.cooldownStorageKey, String(Date.now()));
    } catch (err) {
      console.warn('[IntelliVertex] Unable to store submission cooldown:', err?.message || err);
    }
  }

  function openDirectWhatsApp(customMessage) {
    const text = customMessage || 'Hello IntelliVertex, I would like to discuss a software application or website project.';
    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  document.querySelectorAll('.ds-wa-trigger').forEach((btn) => {
    btn.addEventListener('click', () => openDirectWhatsApp());
  });

  inquiryForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const validation = readAndValidateForm();

    if (validation.spamReason) {
      showFailure('Submission Guard', validation.spamReason);
      return;
    }
    if (!validation.valid || !validation.data) return;

    const originalHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Submitting...';
    }

    const formattedMessage = formatInquiryMessage(validation.data);
    const mailtoSubject = encodeURIComponent(`IntelliVertex Inquiry — ${validation.data.service}`);
    const mailtoBody = encodeURIComponent(formattedMessage);
    const mailtoFallbackUrl = `mailto:${CONFIG.contactEmail}?subject=${mailtoSubject}&body=${mailtoBody}`;

    try {
      if (!window.emailjs) {
        throw new Error('Email service unavailable');
      }

      const payload = {
        from_name: validation.data.fullName,
        from_phone: validation.data.phone,
        from_email: validation.data.email || 'Not provided',
        business_name: validation.data.businessName || 'Not provided',
        service_required: validation.data.service,
        to_email: CONFIG.contactEmail,
        to_name: 'IntelliVertex',
        message: formattedMessage
      };
      if (validation.data.email) {
        payload.reply_to = validation.data.email;
      }

      const sendPromise = window.emailjs.send(CONFIG.emailjsServiceId, CONFIG.emailjsTemplateId, payload);

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out')), CONFIG.sendTimeoutMs);
      });

      await Promise.race([sendPromise, timeoutPromise]);

      recordSubmissionTimestamp();
      if (successBox) successBox.hidden = false;
      inquiryForm.reset();
      selectedReference = '';
      if (selectedRefBanner) selectedRefBanner.hidden = true;
    } catch (err) {
      console.warn('[IntelliVertex] Inquiry email submission failed:', err?.message || err);
      showFailure(
        'Could not send email automatically',
        'Please use "Send Details on WhatsApp" above or email intellivertex@gmail.com directly.',
        mailtoFallbackUrl
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
      }
    }
  });

  formWhatsappBtn?.addEventListener('click', () => {
    const validation = readAndValidateForm();
    if (validation.spamReason) {
      showFailure('Submission Guard', validation.spamReason);
      return;
    }
    if (!validation.valid || !validation.data) return;

    recordSubmissionTimestamp();
    openDirectWhatsApp(formatInquiryMessage(validation.data));
  });

  directWhatsappBtn?.addEventListener('click', () => {
    openDirectWhatsApp();
  });

  // Load project data once ready
  loadCatalog();
})();
