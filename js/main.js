// Contact form via FormSubmit.co with inline accessible status
const contactForm = document.querySelector('[data-contact-form]');
if (contactForm) {
  const statusEl = contactForm.querySelector('[data-form-status]');
  const submitBtn = contactForm.querySelector('button[type="submit"]');

  contactForm.setAttribute('action', 'https://formsubmit.co/ajax/adityapratama6963@gmail.com');
  contactForm.setAttribute('method', 'POST');

  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!statusEl || !submitBtn) return;

    const name = contactForm.elements.name?.value.trim();
    const email = contactForm.elements.email?.value.trim();
    const message = contactForm.elements.message?.value.trim();

    if (!name || !email || !message) {
      statusEl.textContent = 'Please fill in your name, email, and message.';
      statusEl.className = 'text-xs font-medium text-rose-500 dark:text-rose-400';
      return;
    }

    submitBtn.disabled = true;
    statusEl.textContent = 'Sending message...';
    statusEl.className = 'text-xs font-medium text-slate-600 dark:text-slate-400';

    fetch(contactForm.action, {
      method: 'POST',
      body: new FormData(contactForm),
    })
      .then((response) => {
        if (!response.ok) throw new Error('Request failed');
        return response.json();
      })
      .then(() => {
        statusEl.textContent = 'Message sent successfully. Thank you for reaching out.';
        statusEl.className = 'text-xs font-medium text-emerald-600 dark:text-emerald-400';
        contactForm.reset();
      })
      .catch(() => {
        statusEl.textContent = 'Could not send message. Please email adityapratama6963@gmail.com directly.';
        statusEl.className = 'text-xs font-medium text-rose-500 dark:text-rose-400';
      })
      .finally(() => {
        submitBtn.disabled = false;
      });
  });
}

// Like button with localStorage persistence
const likeBtn = document.querySelector('[data-like-btn]');
const likeCount = document.querySelector('[data-like-count]');
if (likeBtn && likeCount) {
  let count = parseInt(localStorage.getItem('likeCount') || '48', 10);
  let liked = localStorage.getItem('isLiked') === 'true';

  const updateLike = () => {
    likeCount.textContent = `${count} Likes`;
    likeBtn.setAttribute('aria-pressed', String(liked));
    if (liked) {
      likeBtn.classList.add('text-rose-500', 'border-rose-500/40');
    }
  };

  likeBtn.addEventListener('click', () => {
    if (!liked) {
      count++;
      liked = true;
      localStorage.setItem('likeCount', String(count));
      localStorage.setItem('isLiked', 'true');
      updateLike();
    }
  });
  updateLike();
}

// Theme toggle synced with Tailwind `dark` class and View Transitions circular animation
const themeToggle = document.querySelector('[data-theme-toggle]');
const sunIcon = document.querySelector('[data-sun-icon]');
const moonIcon = document.querySelector('[data-moon-icon]');

const applyThemeClass = (theme) => {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  document.body.setAttribute('data-theme', theme);
  if (sunIcon && moonIcon) {
    sunIcon.style.display = isDark ? 'none' : 'block';
    moonIcon.style.display = isDark ? 'block' : 'none';
  }
};

const initialTheme = localStorage.getItem('theme') || 'dark';
applyThemeClass(initialTheme);

if (themeToggle) {
  themeToggle.addEventListener('click', (event) => {
    const isDark = document.documentElement.classList.contains('dark');
    const newTheme = isDark ? 'light' : 'dark';
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const commitTheme = () => {
      applyThemeClass(newTheme);
      localStorage.setItem('theme', newTheme);
    };

    themeToggle.style.transform = 'rotate(180deg)';
    setTimeout(() => {
      themeToggle.style.transform = '';
    }, 500);

    if (newTheme === 'light' && !prefersReducedMotion) {
      themeToggle.classList.remove('theme-toggle--burst');
      void themeToggle.offsetWidth;
      themeToggle.classList.add('theme-toggle--burst');
      setTimeout(() => themeToggle.classList.remove('theme-toggle--burst'), 600);
    }

    if (!document.startViewTransition || prefersReducedMotion) {
      commitTheme();
      return;
    }

    const rect = themeToggle.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = document.startViewTransition(commitTheme);
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 550,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});
  });
}

// Service accordion
const services = document.querySelectorAll('.service');
services.forEach((service) => {
  const head = service.querySelector('.service__head');
  if (!head) return;

  head.addEventListener('click', () => {
    const wasOpen = service.classList.contains('service--open');
    services.forEach((other) => {
      other.classList.remove('service--open');
      other.querySelector('.service__head')?.setAttribute('aria-expanded', 'false');
    });
    if (!wasOpen) {
      service.classList.add('service--open');
      head.setAttribute('aria-expanded', 'true');
    }
  });
});

// Terminal typing animation (respects prefers-reduced-motion)
const terminalContent = document.querySelector('.terminal__content');
if (terminalContent && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const terminalScript = [
    'aditya@horizon:~$ whoami',
    'Aditya Pratama (Tamaa) | Informatics Student, Sem 3',
    'aditya@horizon:~$ cat focus.txt',
    '> Web dev · Game dev (Unity) · UI/UX Design',
    'aditya@horizon:~$ stack --active',
    '> Three.js · Tailwind CSS · JS · C# · Python',
    'aditya@horizon:~$ projects --list',
    '> Savior Wish       [ DEPLOYED ]',
    '> Xinister Launcher [ DEPLOYED ]',
    '> FlowHeart         [ DEPLOYED ]',
    '> Nexo              [ DEPLOYED ]',
    '> Vaulta            [ DEPLOYED ]',
    'aditya@horizon:~$ mindset --print',
    '> "I wonder if I can build this?" -> "let\'s try."',
    'aditya@horizon:~$ ssh tamaa@github --repo adtyaprtma',
    '> Connection established.',
  ];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const cursor = document.createElement('span');
  cursor.className = 'terminal__cursor';
  cursor.setAttribute('aria-hidden', 'true');

  async function typeLine(line, text) {
    for (let i = 1; i <= text.length; i++) {
      line.textContent = text.slice(0, i);
      line.appendChild(cursor);
      await sleep(16 + Math.random() * 26);
    }
  }

  async function runTerminal() {
    terminalContent.replaceChildren();
    for (;;) {
      for (const text of terminalScript) {
        const line = document.createElement('span');
        line.className = text.startsWith('aditya@')
          ? 'block text-indigo-600 dark:text-violet-400'
          : 'block text-slate-700 dark:text-slate-300';
        terminalContent.appendChild(line);
        await typeLine(line, text);
        await sleep(160);
      }
      await sleep(3200);
      terminalContent.replaceChildren();
    }
  }

  runTerminal();
}

// Music player widget
const player = document.querySelector('[data-player]');
if (player) {
  const audio = new Audio();
  const tracks = [...player.querySelectorAll('.player__track')];
  const cover = player.querySelector('[data-cover]');
  const playBtn = player.querySelector('[data-play]');
  const icon = playBtn?.querySelector('use');
  let current = 0;

  const load = (index) => {
    current = (index + tracks.length) % tracks.length;
    tracks.forEach((track, k) => {
      const isCurrent = k === current;
      track.classList.toggle('text-slate-900', isCurrent);
      track.classList.toggle('dark:text-white', isCurrent);
      track.classList.toggle('font-semibold', isCurrent);
      track.classList.toggle('text-slate-500', !isCurrent);
      track.classList.toggle('dark:text-slate-400', !isCurrent);
    });
    audio.src = tracks[current].dataset.src;
    if (cover) cover.src = tracks[current].dataset.cover;
  };

  const play = () => audio.play().catch(() => {});

  audio.addEventListener('play', () => {
    icon?.setAttribute('href', '#icon-pause');
    playBtn?.setAttribute('aria-label', 'Pause');
  });
  audio.addEventListener('pause', () => {
    icon?.setAttribute('href', '#icon-play');
    playBtn?.setAttribute('aria-label', 'Play');
  });
  audio.addEventListener('ended', () => {
    load(current + 1);
    play();
  });

  if (tracks.length > 0) load(0);

  playBtn?.addEventListener('click', () => (audio.paused ? play() : audio.pause()));
  player.querySelector('[data-prev]')?.addEventListener('click', () => {
    load(current - 1);
    play();
  });
  player.querySelector('[data-next]')?.addEventListener('click', () => {
    load(current + 1);
    play();
  });
  tracks.forEach((track, k) => {
    track.addEventListener('click', () => {
      if (k === current) {
        playBtn?.click();
      } else {
        load(k);
        play();
      }
    });
  });
}

// Certificate preview modal
const certModal = document.getElementById('cert-modal');
if (certModal) {
  const modalImg = document.getElementById('cert-modal-img');
  const modalTitle = document.getElementById('cert-modal-title');
  const modalSub = document.getElementById('cert-modal-sub');
  const closeBtn = certModal.querySelector('[data-cert-close]');

  document.querySelectorAll('[data-cert-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { certSrc, certTitle, certIssuer, certDate, certId } = btn.dataset;
      modalImg.src = certSrc;
      modalImg.alt = certTitle || 'Certificate preview';
      modalTitle.textContent = certTitle || 'Certificate';
      const meta = [certIssuer, certDate, certId ? `No: ${certId}` : ''].filter(Boolean);
      modalSub.textContent = meta.join(' · ');
      if (typeof certModal.showModal === 'function') {
        certModal.showModal();
      } else {
        window.open(certSrc, '_blank', 'noreferrer');
      }
    });
  });

  closeBtn?.addEventListener('click', () => certModal.close());
  certModal.addEventListener('click', (e) => {
    if (e.target === certModal) certModal.close();
  });
}

// Blog preview modal so every "Read note" action works
const blogModal = document.getElementById('blog-modal');
if (blogModal) {
  const blogImg = document.getElementById('blog-modal-img');
  const blogTitle = document.getElementById('blog-modal-title');
  const blogDate = document.getElementById('blog-modal-date');
  const blogBody = document.getElementById('blog-modal-body');
  const closeBlogBtn = blogModal.querySelector('[data-blog-close]');

  document.querySelectorAll('[data-blog-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      blogImg.src = btn.dataset.blogImg || '';
      blogImg.alt = btn.dataset.blogTitle || 'Article cover';
      blogTitle.textContent = btn.dataset.blogTitle || '';
      blogDate.textContent = btn.dataset.blogDate || '';
      blogBody.textContent = btn.dataset.blogBody || '';
      if (typeof blogModal.showModal === 'function') {
        blogModal.showModal();
      }
    });
  });

  closeBlogBtn?.addEventListener('click', () => blogModal.close());
  blogModal.addEventListener('click', (e) => {
    if (e.target === blogModal) blogModal.close();
  });
}

// ============================================================
// Scroll progress bar & Scroll Reveal animations
// ============================================================
const progressBar = document.getElementById('scroll-progress');
if (progressBar) {
  const updateProgress = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    progressBar.style.transform = `scaleX(${ratio})`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
}

const revealItems = document.querySelectorAll('.reveal');
if (revealItems.length > 0) {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const showItem = (el) => el.classList.add('is-visible');

  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealItems.forEach(showItem);
  } else {
    document.documentElement.classList.add('js-reveal-enabled');

    // Immediately show elements already near or above the viewport
    const checkVisible = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      revealItems.forEach((el) => {
        if (el.classList.contains('is-visible')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96 && rect.bottom > -100) {
          showItem(el);
        }
      });
    };

    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            showItem(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px -10px 0px' }
    );

    revealItems.forEach((el) => revealObserver.observe(el));
    window.addEventListener('scroll', checkVisible, { passive: true });
    window.addEventListener('resize', checkVisible, { passive: true });
    window.addEventListener('hashchange', checkVisible);
    checkVisible();

    // Safety net: ensure no tall section can ever stay hidden
    setTimeout(() => {
      revealItems.forEach(showItem);
      window.removeEventListener('scroll', checkVisible);
      window.removeEventListener('resize', checkVisible);
      revealObserver.disconnect();
    }, 1800);
  }
}
