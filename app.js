/* ============================================================
   KernelGhost-gif — Interactive Studio Script
   ============================================================ */

(function () {
  'use strict';

  // ---------------- Project Data ----------------
  const PROJECTS = [
    {
      id: 'szh',
      index: '01 / SYSTEMS',
      category: 'systems',
      kicker: 'Linux · Boot · Reproducible builds',
      title: 'SZH / BrainOS',
      summary:
        'A real Linux distribution build exploring Linux 6.18.37 source, Toybox-style userland, musl libc, minimal init configuration, and a Wayland / wlroots / TinyWL desktop foundation.',
      accent: 'var(--accent)',
      chips: ['Kernel & boot flow', 'Initramfs', 'musl / Toybox', 'Wayland'],
      specs: [
        { label: 'KERNEL', value: 'Linux 6.18.37' },
        { label: 'USERLAND', value: 'musl + Toybox' },
        { label: 'DESKTOP', value: 'wlroots / TinyWL' }
      ],
      notes: [
        'Bootstrapped from a minimal initramfs straight into a clean POSIX-friendly userland.',
        'Focused on reproducible build flows and CI validation instead of manual image hacking.',
        'Openly tracks startup configuration details and current development gaps.'
      ],
      url: 'https://github.com/KernelGhost-gif',
      image: 'assets/szh-os.jpg',
      imageAlt: 'Stacked frosted liquid glass microchip layers over brushed titanium and copper traces'
    },
    {
      id: 'atlas',
      index: '02 / AI',
      category: 'ai',
      kicker: 'Models · Training · Architecture',
      title: 'Atlas AI',
      summary:
        'A ground-up AI engineering playground focused on understanding the mechanics behind a model: tokenization, transformer architecture, training loops, data pipelines, and real trade-offs.',
      accent: 'var(--sage)',
      chips: ['Python', 'PyTorch', 'Neural networks', 'Training loops'],
      specs: [
        { label: 'CORE', value: 'PyTorch' },
        { label: 'FOCUS', value: 'First Principles' },
        { label: 'SCOPE', value: 'Token → Train' }
      ],
      notes: [
        'Avoids black-box wrappers in favor of readable, inspectable model layers.',
        'Experiments directly with data formatting, loss curves, and memory constraints.',
        'Built to make intuition catch up with modern ML literature.'
      ],
      url: 'https://github.com/KernelGhost-gif/atlas-ai',
      image: 'assets/atlas-ai.jpg',
      imageAlt: 'Luminous frosted glass spheres connected like a neural constellation'
    },
    {
      id: 'udroid',
      index: '03 / SYSTEMS',
      category: 'systems',
      kicker: 'Android · PRoot · Containers',
      title: 'udroid-download',
      summary:
        'Bringing a full Linux desktop environment into a pocket device using PRoot and lightweight container workflows — making mobile hardware feel like a real workstation.',
      accent: 'var(--slate)',
      chips: ['Linux on Android', 'PRoot', 'Shell', 'Packaging'],
      specs: [
        { label: 'PLATFORM', value: 'Android / ARM' },
        { label: 'RUNTIME', value: 'PRoot' },
        { label: 'GOAL', value: 'Portable Linux' }
      ],
      notes: [
        'Streamlines downloading and setting up rootfs images on constrained mobile storage.',
        'Handles user-space filesystem emulation without requiring a rooted device.',
        'Balances convenience scripts with transparent, debuggable shell steps.'
      ],
      url: 'https://github.com/KernelGhost-gif/udroid-download',
      image: 'assets/udroid.jpg',
      imageAlt: 'Minimalist glass smartphone floating with layered translucent terminal windows'
    },
    {
      id: 'tell-code',
      index: '04 / TOOLING',
      category: 'tooling',
      kicker: 'CLI · Ergonomics · Workflows',
      title: 'Tell-Code',
      summary:
        'Developer tooling built to reduce everyday friction — turning messy code inspection and repetitive workflows into crisp, predictable commands.',
      accent: 'var(--accent)',
      chips: ['Developer tools', 'Automation', 'CLI', 'DX'],
      specs: [
        { label: 'TYPE', value: 'Dev Tooling' },
        { label: 'INTERFACE', value: 'CLI / Scripts' },
        { label: 'ETHOS', value: 'Low Friction' }
      ],
      notes: [
        'Designed around readable output and fast iteration loops.',
        'Built for engineers who live in the terminal and want fewer context switches.',
        'Iterated openly through practical daily usage.'
      ],
      url: 'https://github.com/KernelGhost-gif/Tell-Code',
      image: 'assets/tell-code.jpg',
      imageAlt: 'Anodized aluminum mechanical keyboard with a glowing frosted glass keycap'
    },
    {
      id: 'orbit',
      index: '05 / INFRA',
      category: 'infra',
      kicker: 'Runtime · Orchestration · Infrastructure',
      title: 'Project ORBIT',
      summary:
        'Systems infrastructure experiments exploring how services, runtimes, and build environments stay reliable, reproducible, and observable under load.',
      accent: 'var(--slate)',
      chips: ['Infrastructure', 'Linux', 'CI/CD', 'Reliability'],
      specs: [
        { label: 'LAYER', value: 'Runtime Infra' },
        { label: 'PRIORITY', value: 'Determinism' },
        { label: 'STACK', value: 'Linux / Git' }
      ],
      notes: [
        'Treats infrastructure configuration as inspectable software, not tribal knowledge.',
        'Prioritizes clear failure modes and fast rollback paths.',
        'Supports reproducible experiments across the rest of the studio.'
      ],
      url: 'https://github.com/KernelGhost-gif/orbit',
      image: 'assets/orbit.jpg',
      imageAlt: 'Concentric frosted glass orbital rings around a brushed ceramic core'
    },
    {
      id: 'linux',
      index: '06 / SYSTEMS',
      category: 'systems',
      kicker: 'Kernel · C · Low-Level Study',
      title: 'Linux Kernel Fork',
      summary:
        'Hands-on exploration inside the Linux kernel tree — reading subsystems, testing configs, tweaking build options, and learning how user space actually talks to hardware.',
      accent: 'var(--sage)',
      chips: ['C', 'Kernel tree', 'Kconfig', 'Debugging'],
      specs: [
        { label: 'LANGUAGE', value: 'C / Assembly' },
        { label: 'UPSTREAM', value: 'Torvalds Linux' },
        { label: 'MODE', value: 'Active Study' }
      ],
      notes: [
        'Tracks kernel configuration experiments tied directly to SZH / BrainOS.',
        'Builds familiarity with syscalls, drivers, memory layout, and boot logs.',
        'Turns abstract OS textbook diagrams into real compiler output.'
      ],
      url: 'https://github.com/KernelGhost-gif/linux',
      image: 'assets/linux-kernel.jpg',
      imageAlt: 'Stepped dark sage silicon wafer layers with translucent glass and warm amber edge light'
    }
  ];

  const LAYER_DATA = {
    ai: {
      badge: 'LAYER 05 · TOP',
      desc: 'Ground-up neural network mechanics, tokenization, and sharp developer tools designed to remove friction from daily engineering.',
      filter: 'ai'
    },
    wayland: {
      badge: 'LAYER 04',
      desc: 'Minimal Wayland / wlroots / TinyWL compositor foundations — turning a bare kernel boot into a fast, crisp desktop session.',
      filter: 'systems'
    },
    userland: {
      badge: 'LAYER 03',
      desc: 'Lean musl + Toybox userlands and PRoot-powered portable Linux environments on Android without unnecessary bloat.',
      filter: 'systems'
    },
    boot: {
      badge: 'LAYER 02',
      desc: 'Initramfs wiring, deterministic startup configs, and Project ORBIT runtime infrastructure that keeps builds reproducible.',
      filter: 'infra'
    },
    kernel: {
      badge: 'LAYER 01 · BASE',
      desc: 'Linux 6.18.37 source exploration and custom Kconfig tuning — understanding the exact boundary between software and hardware.',
      filter: 'systems'
    }
  };

  const BUG_REPORTS = [
    {
      type: 'CURRENT INCIDENT',
      severity: 'SEV-2',
      title: 'It works on my machine.',
      text: 'Identical code, identical commit hash, completely different reality once pushed to CI. The environment variable whispered “good luck.”',
      fix: 'Reproduce in a clean container → diff env vars → pin versions & write the test.'
    },
    {
      type: 'KERNEL MYSTERY',
      severity: 'SEV-1',
      title: 'The silent initramfs panic.',
      text: 'Everything compiled without a single warning. Then boot stopped peacefully to meditate on a missing /init executable bit.',
      fix: 'Inspect the cpio archive → check chmod +x → verify console=ttyS0 output.'
    },
    {
      type: 'TRAINING ANOMALY',
      severity: 'SEV-2',
      title: 'Loss became NaN at step 42.',
      text: 'The model showed deep confidence for forty-one steps before abruptly achieving mathematical nirvana.',
      fix: 'Check learning rate warmup → enable gradient clipping → inspect batch normalization.'
    },
    {
      type: 'SHELL INCIDENT',
      severity: 'SEV-3',
      title: 'One unquoted space in a path.',
      text: 'A three-line helper script dutifully split a directory name into two existential crises.',
      fix: 'Quote every "$var", run shellcheck, and never trust filenames from humans.'
    },
    {
      type: 'RELIABILITY NOTE',
      severity: 'SEV-3',
      title: 'Fixed it by restarting.',
      text: 'The bug vanished, the pager went quiet, and nobody trusts the quiet.',
      fix: 'Capture logs before rebooting. A ghost you don’t measure will visit at 2 AM.'
    }
  ];

  const CAT_ADVICE = [
    'If the build fails twice, step away from the keyboard. Or better yet, let me sit on it.',
    'Have you tried turning your expectations off and back on again?',
    'A clean git diff is temporary. A nap in a sunbeam is eternal.',
    'Never push to main on an empty stomach. Mine or yours.',
    'If the log says nothing, stare harder. That’s how I find treats.',
    'Every “quick five-minute fix” deserves at least two snack breaks.'
  ];

  const ARCADE_ROUNDS = [
    {
      title: 'The CI betrayal',
      prompt: 'All unit tests pass locally, yet GitHub Actions fails with a missing dependency error on a fresh runner. What is the cleanest first move?',
      options: [
        'Re-run the job three times and hope it negotiates',
        'Check the lockfile and reproduce inside a clean container',
        'Delete the failing test to restore green vibes',
        'Add sudo everywhere until it stops complaining'
      ],
      answer: 1,
      explain: 'Reproducing in a clean environment isolates undeclared dependencies and stale local caches immediately.'
    },
    {
      title: 'Initramfs won’t boot',
      prompt: 'Your custom Linux 6.18 image hangs right after unpacking the initramfs with no clear userspace output. What do you verify first?',
      options: [
        'That /init exists, is executable, and matches the target arch',
        'Rewrite the entire kernel scheduler from scratch',
        'Change the desktop wallpaper color',
        'Rename the repo to v2-final-really-final'
      ],
      answer: 0,
      explain: 'A missing /init, wrong ELF architecture, or missing dynamic linker is the #1 culprit for silent initramfs stalls.'
    },
    {
      title: 'The NaN loss spike',
      prompt: 'During PyTorch training, your loss suddenly jumps to NaN mid-epoch. What is the sharpest diagnostic check?',
      options: [
        'Print gradients & inspect the offending batch for bad values',
        'Increase the learning rate by 10x to jump past it',
        'Turn off the monitor so you can’t see it',
        'Train only on even-numbered epochs'
      ],
      answer: 0,
      explain: 'Checking gradient norms, learning rate, and corrupted input samples pinpoints overflow quickly.'
    },
    {
      title: 'Mystery latency spike',
      prompt: 'A service runs smoothly for hours, then briefly stalls every 10 minutes. What should you do before restarting it?',
      options: [
        'Immediately reboot and declare victory',
        'Collect metrics/traces around the exact spike window',
        'Add sleep(1) to randomly shift the timing',
        'Blame DNS before checking anything (actually tempting)'
      ],
      answer: 1,
      explain: 'Capturing evidence while the pattern is reproducible stops the issue from becoming a permanent ghost.'
    }
  ];

  // ---------------- Theme Toggle ----------------
  const themeToggle = document.getElementById('themeToggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', String(isDark));
      themeToggle.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#121612' : '#f4efe6');
    }
    if (persist) {
      try { localStorage.setItem('kg-theme', theme); } catch (_) {}
    }
  }

  applyTheme(document.documentElement.dataset.theme || 'light', false);
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  // ---------------- Scroll Progress & Nav Active State ----------------
  const scrollProgress = document.getElementById('scrollProgress');
  const navLinks = document.getElementById('navLinks');
  const menuBtn = document.getElementById('menuBtn');
  const navAnchors = Array.from(document.querySelectorAll('.nav-links a[data-nav]'));

  menuBtn.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  navAnchors.forEach(a => a.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }));

  function updateScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
    scrollProgress.style.width = pct.toFixed(2) + '%';

    let current = '';
    const probe = window.innerHeight * 0.34;
    navAnchors.forEach(a => {
      const target = document.getElementById(a.dataset.nav);
      if (target && target.getBoundingClientRect().top <= probe) {
        current = a.dataset.nav;
      }
    });
    navAnchors.forEach(a => a.classList.toggle('active', a.dataset.nav === current));
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  // ---------------- Reveal Observer ----------------
  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  // ---------------- Hero Stack Explorer ----------------
  const layerBtns = Array.from(document.querySelectorAll('.layer-item'));
  const layerBadge = document.getElementById('layerBadge');
  const layerDesc = document.getElementById('layerDesc');
  const layerLink = document.getElementById('layerLink');

  layerBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.layer;
      const data = LAYER_DATA[key];
      if (!data) return;
      layerBtns.forEach(b => b.classList.toggle('active', b === btn));
      layerBadge.textContent = data.badge;
      layerDesc.textContent = data.desc;
      layerLink.onclick = () => {
        setFilter(data.filter);
      };
    });
  });

  // ---------------- Render & Filter Projects ----------------
  const projectGrid = document.getElementById('projectGrid');
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));

  function renderProjects(filter = 'all') {
    const items = filter === 'all' ? PROJECTS : PROJECTS.filter(p => p.category === filter);
    projectGrid.innerHTML = items.map(p => `
      <button type="button" class="project-card has-media" data-project-id="${p.id}" aria-labelledby="proj-${p.id}" style="--card-accent:${p.accent}">
        <div class="project-media">
          <img src="${p.image}" alt="${p.imageAlt}" loading="lazy" decoding="async">
          <div class="project-media-overlay">
            <span class="project-index">${p.index}</span>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </div>
        </div>
        <div class="project-content">
          <span class="project-kicker">${p.kicker}</span>
          <h3 id="proj-${p.id}">${p.title}</h3>
          <p>${p.summary}</p>
          <div class="chip-row">
            ${p.chips.map(c => `<span class="chip">${c}</span>`).join('')}
          </div>
        </div>
      </button>
    `).join('');

    projectGrid.querySelectorAll('.project-card').forEach(card => {
      card.addEventListener('click', () => openProjectModal(card.dataset.projectId));
    });
  }

  function setFilter(filter) {
    filterBtns.forEach(b => {
      const active = b.dataset.filter === filter;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    renderProjects(filter);
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
  });
  renderProjects('all');

  // ---------------- Project Case Study Modal ----------------
  const projectModal = document.getElementById('projectModal');
  const modalClose = document.getElementById('modalClose');
  const modalDoneBtn = document.getElementById('modalDoneBtn');

  function openProjectModal(id) {
    const p = PROJECTS.find(item => item.id === id);
    if (!p) return;
    const modalImg = document.getElementById('modalImage');
    modalImg.src = p.image;
    modalImg.alt = p.imageAlt;
    document.getElementById('modalEyebrow').textContent = `${p.index} · ${p.kicker}`;
    document.getElementById('modalTitle').textContent = p.title;
    document.getElementById('modalSummary').textContent = p.summary;
    document.getElementById('modalSpecs').innerHTML = p.specs.map(s => `
      <div class="spec-box">
        <small>${s.label}</small>
        <strong>${s.value}</strong>
      </div>
    `).join('');
    document.getElementById('modalBullets').innerHTML = p.notes.map(n => `<li>${n}</li>`).join('');
    document.getElementById('modalChips').innerHTML = p.chips.map(c => `<span class="chip">${c}</span>`).join('');
    document.getElementById('modalRepoLink').href = p.url;
    projectModal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose.focus();
  }

  function closeProjectModal() {
    projectModal.hidden = true;
    document.body.style.overflow = '';
  }

  modalClose.addEventListener('click', closeProjectModal);
  modalDoneBtn.addEventListener('click', closeProjectModal);
  projectModal.addEventListener('click', e => {
    if (e.target === projectModal) closeProjectModal();
  });

  // ---------------- Interactive Terminal ----------------
  const shellOutput = document.getElementById('shellOutput');
  const shellInput = document.getElementById('shellInput');
  const shellForm = document.getElementById('shellForm');
  const terminalClear = document.getElementById('terminalClear');
  const history = [];
  let historyIndex = -1;

  function escapeHtml(str) {
    return str.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  }

  const SHELL_COMMANDS = {
    help: () =>
      `<span class="shell-accent">Available commands:</span>\n` +
      `  <b>whoami</b>            identity check\n` +
      `  <b>neofetch</b>          system card\n` +
      `  <b>projects</b>          list active explorations\n` +
      `  <b>stack</b>             show core toolbox\n` +
      `  <b>ls</b>                list directory entries\n` +
      `  <b>uname -a</b>          kernel info\n` +
      `  <b>theme light|dark</b>  switch studio theme\n` +
      `  <b>cat</b>               summon upper management\n` +
      `  <b>sudo make-coffee</b>  request critical infrastructure\n` +
      `  <b>date</b>              local clock\n` +
      `  <b>clear</b>             pretend none of this happened`,
    whoami: () =>
      `<span class="shell-accent">KernelGhost-gif</span>\nIndependent builder of systems, AI experiments, and developer tools.\nStatus: curious. Sleep schedule: negotiable.`,
    neofetch: () =>
      `<span class="shell-green">   /\\_/\\</span>     <span class="shell-accent">visitor@kernelghost</span>\n` +
      `<span class="shell-green">  ( o.o )</span>    -------------------\n` +
      `<span class="shell-green">   > ^ <</span>     <b>OS:</b> SZH / BrainOS (Linux 6.18.37)\n` +
      `             <b>Userland:</b> musl + Toybox\n` +
      `             <b>Compositor:</b> Wayland / wlroots / TinyWL\n` +
      `             <b>Stack:</b> Rust · C · Python · Shell\n` +
      `             <b>Uptime:</b> powered by curiosity`,
    projects: () =>
      `<span class="shell-accent">/projects</span>\n` +
      `  ├── szh / BrainOS      Linux distribution & boot flow\n` +
      `  ├── atlas-ai           ground-up AI engineering\n` +
      `  ├── udroid-download    Linux on Android (PRoot)\n` +
      `  ├── Tell-Code          developer tooling\n` +
      `  ├── ORBIT              runtime infrastructure\n` +
      `  └── linux              kernel fork & study`,
    ls: () => `README.md   projects/   bug-lab/   arcade/   cat-ceo.conf   coffee.lock`,
    stack: () =>
      `<span class="shell-accent">Languages:</span> Rust · C/C++ · Python · Shell · JS\n` +
      `<span class="shell-accent">Systems:</span>   Linux 6.18 · Initramfs · musl · PRoot\n` +
      `<span class="shell-accent">AI:</span>        PyTorch · Tokenization · Training Loops\n` +
      `<span class="shell-accent">Workflow:</span>  Git · GitHub Actions · Reproducible Builds`,
    'uname -a': () => `Linux brainos 6.18.37-kg #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`,
    cat: () =>
      `<span class="shell-accent">CEO / CHIEF DEBUGGING OFFICER</span>\n` +
      `Role: keyboard occupancy\n` +
      `Skill: sleeping through SEV-1 incidents\n` +
      `Review: purrfect. No notes.`,
    'sudo make-coffee': () =>
      `<span class="shell-error">sudo: permission denied</span>\nThe Chief Debugging Officer revoked caffeine privileges.\nReason: typing too loudly during nap window.`,
    'rm -rf /': () =>
      `<span class="shell-error">Permission denied.</span>\nNice try. This portfolio has backups and boundaries.`,
    date: () => new Date().toString(),
    exit: () => `There is no escape. You are now emotionally invested in the projects.`
  };

  const COMMAND_KEYS = Object.keys(SHELL_COMMANDS).concat(['clear', 'theme light', 'theme dark']);

  function appendLine(html) {
    const p = document.createElement('p');
    p.innerHTML = html;
    shellOutput.appendChild(p);
    while (shellOutput.children.length > 32) {
      shellOutput.removeChild(shellOutput.firstChild);
    }
    shellOutput.scrollTop = shellOutput.scrollHeight;
  }

  function runShell(raw) {
    const trimmed = raw.trim();
    const cmd = trimmed.toLowerCase();
    if (!cmd) return;

    history.unshift(trimmed);
    historyIndex = -1;

    if (cmd === 'clear') {
      shellOutput.innerHTML = '';
      return;
    }

    appendLine(`<span class="shell-cmd">visitor@kg:~$</span> ${escapeHtml(trimmed)}`);

    if (cmd === 'theme dark' || cmd === 'theme light') {
      const target = cmd.split(' ')[1];
      applyTheme(target);
      appendLine(`<span class="shell-green">Switched theme to ${target}.</span>`);
      return;
    }

    if (Object.prototype.hasOwnProperty.call(SHELL_COMMANDS, cmd)) {
      appendLine(SHELL_COMMANDS[cmd]());
    } else {
      appendLine(`<span class="shell-error">command not found:</span> ${escapeHtml(trimmed)}\nTry <span class="shell-accent">help</span>.`);
    }
  }

  shellForm.addEventListener('submit', e => {
    e.preventDefault();
    runShell(shellInput.value);
    shellInput.value = '';
  });

  shellInput.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (historyIndex < history.length - 1) {
        historyIndex++;
        shellInput.value = history[historyIndex];
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        historyIndex--;
        shellInput.value = history[historyIndex];
      } else {
        historyIndex = -1;
        shellInput.value = '';
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const val = shellInput.value.toLowerCase();
      if (!val) return;
      const match = COMMAND_KEYS.find(k => k.startsWith(val));
      if (match) shellInput.value = match;
    }
  });

  terminalClear.addEventListener('click', () => {
    shellOutput.innerHTML = `<p class="shell-muted">Terminal cleared. Type <span class="shell-accent">help</span> for commands.</p>`;
  });

  document.querySelectorAll('[data-command]').forEach(btn => {
    btn.addEventListener('click', () => {
      runShell(btn.dataset.command);
      shellInput.focus();
    });
  });

  // ---------------- Bug Lab & Cat CEO ----------------
  let bugIdx = 0;
  let catIdx = 0;

  document.getElementById('nextBugBtn').addEventListener('click', () => {
    bugIdx = (bugIdx + 1) % BUG_REPORTS.length;
    const b = BUG_REPORTS[bugIdx];
    document.getElementById('bugType').textContent = b.type;
    document.getElementById('bugSeverity').textContent = b.severity;
    document.getElementById('bugTitle').textContent = b.title;
    document.getElementById('bugText').textContent = b.text;
    document.getElementById('bugFix').textContent = b.fix;
    document.getElementById('bugCounter').textContent = `${String(bugIdx + 1).padStart(2, '0')} / ${String(BUG_REPORTS.length).padStart(2, '0')}`;
  });

  document.getElementById('catButton').addEventListener('click', () => {
    catIdx = (catIdx + 1) % CAT_ADVICE.length;
    document.getElementById('catQuote').textContent = `“${CAT_ADVICE[catIdx]}”`;
  });

  // ---------------- Debugging Arcade ----------------
  let round = 0;
  let score = 0;
  let streak = 0;
  let finished = false;

  const gameStatus = document.getElementById('gameStatus');
  const gameScore = document.getElementById('gameScore');
  const gameStreak = document.getElementById('gameStreak');
  const gameProgress = document.getElementById('gameProgress');
  const gameBody = document.getElementById('gameBody');
  const gameFeedback = document.getElementById('gameFeedback');
  const nextGameBtn = document.getElementById('nextGameBtn');

  function renderArcadeRound() {
    const r = ARCADE_ROUNDS[round];
    gameStatus.textContent = `ROUND ${round + 1} OF ${ARCADE_ROUNDS.length}`;
    gameScore.textContent = String(score);
    gameStreak.textContent = String(streak);
    gameProgress.style.width = `${((round + 1) / ARCADE_ROUNDS.length) * 100}%`;
    gameFeedback.textContent = 'Pick the sharpest debugging move.';
    gameFeedback.className = 'game-feedback';
    nextGameBtn.disabled = true;
    nextGameBtn.textContent = round === ARCADE_ROUNDS.length - 1 ? 'See results →' : 'Next round →';

    gameBody.innerHTML = `
      <h3 id="gameTitle">${r.title}</h3>
      <p class="game-prompt">${r.prompt}</p>
      <div class="game-options">
        ${r.options.map((opt, i) => `<button type="button" class="game-option" data-opt="${i}">${opt}</button>`).join('')}
      </div>
    `;

    gameBody.querySelectorAll('.game-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = Number(btn.dataset.opt);
        const all = gameBody.querySelectorAll('.game-option');
        all.forEach((b, i) => {
          b.disabled = true;
          if (i === r.answer) b.classList.add('correct');
        });
        if (chosen === r.answer) {
          score++;
          streak++;
          gameFeedback.textContent = `Sharp call. ${r.explain}`;
          gameFeedback.className = 'game-feedback good';
        } else {
          btn.classList.add('wrong');
          streak = 0;
          gameFeedback.textContent = `Not quite. ${r.explain}`;
          gameFeedback.className = 'game-feedback bad';
        }
        gameScore.textContent = String(score);
        gameStreak.textContent = String(streak);
        nextGameBtn.disabled = false;
      });
    });
  }

  nextGameBtn.addEventListener('click', () => {
    if (finished) {
      round = 0;
      score = 0;
      streak = 0;
      finished = false;
      renderArcadeRound();
      return;
    }
    if (round < ARCADE_ROUNDS.length - 1) {
      round++;
      renderArcadeRound();
      return;
    }
    const pct = Math.round((score / ARCADE_ROUNDS.length) * 100);
    gameStatus.textContent = 'SESSION COMPLETE';
    gameBody.innerHTML = `
      <div class="game-cert">
        <strong>OFFICIALLY UNOFFICIAL CERTIFICATE</strong><br>
        SCORE: ${score} / ${ARCADE_ROUNDS.length} (${pct}%)<br>
        RANK: ${pct === 100 ? 'Senior Ghostbuster' : pct >= 75 ? 'Reliable Debugger' : 'Caffeine-Powered Explorer'}
      </div>
    `;
    gameFeedback.textContent = 'Reproduce it, isolate it, verify the fix. Then celebrate with snacks.';
    gameFeedback.className = 'game-feedback good';
    finished = true;
    nextGameBtn.disabled = false;
    nextGameBtn.textContent = 'Play again ↻';
  });

  renderArcadeRound();

  // ---------------- Command Palette (Ctrl/Cmd + K) ----------------
  const cmdPalette = document.getElementById('cmdPalette');
  const paletteInput = document.getElementById('paletteInput');
  const paletteList = document.getElementById('paletteList');
  let selectedIdx = 0;

  const PALETTE_ACTIONS = [
    { label: 'Jump to Selected Work', meta: 'SECTION', run: () => location.hash = '#work' },
    { label: 'Jump to Interactive Terminal', meta: 'SECTION', run: () => location.hash = '#terminal' },
    { label: 'Jump to Bug Lab', meta: 'SECTION', run: () => location.hash = '#buglab' },
    { label: 'Jump to Debugging Arcade', meta: 'SECTION', run: () => location.hash = '#arcade' },
    { label: 'Jump to Engineering Approach', meta: 'SECTION', run: () => location.hash = '#approach' },
    { label: 'Toggle Light / Dark Theme', meta: 'ACTION', run: () => themeToggle.click() },
    ...PROJECTS.map(p => ({
      label: `Open Project: ${p.title}`,
      meta: p.category.toUpperCase(),
      run: () => openProjectModal(p.id)
    })),
    { label: 'Run neofetch in Terminal', meta: 'SHELL', run: () => { location.hash = '#terminal'; runShell('neofetch'); } },
    { label: 'Open GitHub Profile', meta: 'EXTERNAL', run: () => window.open('https://github.com/KernelGhost-gif', '_blank', 'noreferrer') }
  ];

  function renderPalette(query = '') {
    const q = query.trim().toLowerCase();
    const matches = q
      ? PALETTE_ACTIONS.filter(a => a.label.toLowerCase().includes(q) || a.meta.toLowerCase().includes(q))
      : PALETTE_ACTIONS;
    selectedIdx = 0;

    if (!matches.length) {
      paletteList.innerHTML = `<div style="padding:18px;text-align:center;color:var(--muted);font-size:13px">No matching commands.</div>`;
      return;
    }

    paletteList.innerHTML = matches.map((a, i) => `
      <button type="button" class="palette-item ${i === 0 ? 'selected' : ''}" data-idx="${i}">
        <span>${a.label}</span>
        <span class="mono">${a.meta}</span>
      </button>
    `).join('');

    paletteList.querySelectorAll('.palette-item').forEach((el, i) => {
      el.addEventListener('click', () => {
        closePalette();
        matches[i].run();
      });
    });

    paletteList._matches = matches;
  }

  function openPalette() {
    cmdPalette.hidden = false;
    paletteInput.value = '';
    renderPalette('');
    paletteInput.focus();
  }

  function closePalette() {
    cmdPalette.hidden = true;
  }

  document.getElementById('cmdTrigger').addEventListener('click', openPalette);
  document.getElementById('ctaCmdBtn').addEventListener('click', openPalette);
  cmdPalette.addEventListener('click', e => {
    if (e.target === cmdPalette) closePalette();
  });

  paletteInput.addEventListener('input', () => renderPalette(paletteInput.value));
  paletteInput.addEventListener('keydown', e => {
    const items = Array.from(paletteList.querySelectorAll('.palette-item'));
    const matches = paletteList._matches || [];
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % items.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + items.length) % items.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[selectedIdx]) {
        closePalette();
        matches[selectedIdx].run();
      }
      return;
    }
    items.forEach((el, i) => el.classList.toggle('selected', i === selectedIdx));
    items[selectedIdx].scrollIntoView({ block: 'nearest' });
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdPalette.hidden) openPalette();
      else closePalette();
    } else if (e.key === 'Escape') {
      if (!cmdPalette.hidden) closePalette();
      else if (!projectModal.hidden) closeProjectModal();
    }
  });

  // Footer year
  document.getElementById('year').textContent = String(new Date().getFullYear());

  // ---------------- Terminal Tabs (bash / dmesg / git log) ----------------
  const termTabs = Array.from(document.querySelectorAll('.term-tab[data-term-tab]'));
  const termPanes = Array.from(document.querySelectorAll('.term-pane[data-term-pane]'));

  termTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.termTab;
      termTabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      termPanes.forEach(pane => {
        pane.hidden = pane.dataset.termPane !== target;
      });
      if (target === 'shell') shellInput.focus();
    });
  });

  // ---------------- Hero Showcase Deck Tabs ----------------
  const SC_DATA = {
    szh: {
      img: 'assets/szh-os.jpg',
      alt: 'SZH / BrainOS stacked frosted glass silicon render',
      kicker: '01 / OPERATING SYSTEMS',
      title: 'SZH / BrainOS',
      desc: 'Linux 6.18.37 source, musl libc, Toybox userland, and Wayland / wlroots / TinyWL desktop foundation.',
      chips: ['Kernel 6.18', 'musl + Toybox', 'wlroots']
    },
    atlas: {
      img: 'assets/atlas-ai.jpg',
      alt: 'Atlas AI sculptural neural constellation',
      kicker: '02 / ARTIFICIAL INTELLIGENCE',
      title: 'Atlas AI',
      desc: 'A ground-up AI engineering playground — tokenization, transformer blocks, and clean PyTorch training loops.',
      chips: ['PyTorch', 'First Principles', 'Transformers']
    }
  };
  const scTabs = Array.from(document.querySelectorAll('.sc-tab[data-sc]'));
  const scStage = document.getElementById('scStage');
  const scStackView = document.getElementById('scStackView');

  scTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.sc;
      scTabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      if (key === 'stack') {
        scStage.hidden = true;
        scStackView.hidden = false;
      } else {
        const d = SC_DATA[key];
        scStackView.hidden = true;
        scStage.hidden = false;
        document.getElementById('scImage').src = d.img;
        document.getElementById('scImage').alt = d.alt;
        document.getElementById('scKicker').textContent = d.kicker;
        document.getElementById('scTitle').textContent = d.title;
        document.getElementById('scDesc').textContent = d.desc;
        document.getElementById('scChips').innerHTML = d.chips.map(c => `<span>${c}</span>`).join('');
      }
    });
  });

  // ---------------- Bento Gallery Click-to-Inspect ----------------
  document.querySelectorAll('[data-open-project]').forEach(tile => {
    tile.addEventListener('click', () => openProjectModal(tile.dataset.openProject));
  });
})();
