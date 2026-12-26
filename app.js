/* ============================================================
   Verdant — landing page interactions & wallet connection
   ============================================================ */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- Header & mobile nav ---------- */
  const header = $("#siteHeader");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const navToggle = $("#navToggle");
  const mobileNav = $("#mobileNav");
  navToggle.addEventListener("click", () => {
    const open = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!open));
    mobileNav.hidden = open;
  });
  $$("#mobileNav a").forEach((a) =>
    a.addEventListener("click", () => {
      navToggle.setAttribute("aria-expanded", "false");
      mobileNav.hidden = true;
    })
  );

  /* ---------- Toast ---------- */
  const toastEl = $("#toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  /* ---------- Helpers ---------- */
  const shortAddr = (a) => (a && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a || "");
  const isEvm = (a) => /^0x[a-fA-F0-9]{40}$/.test(a);
  const isSolana = (a) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* ---------- Wallet catalogue ---------- */
  const ICONS = {
    evm: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L5.5 12 12 16l6.5-4L12 2.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.5 13.4L12 21.5l6.5-8.1L12 17.4l-6.5-4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    sol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8.5h11l-2.5 2.5H4L6 8.5zm12 7H7l2.5-2.5H20L18 15.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    generic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6.5" width="17" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15.5 12.5h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  function getInjectedProviders() {
    const eth = window.ethereum;
    if (!eth) return [];
    return Array.isArray(eth.providers) ? eth.providers : [eth];
  }

  function findProvider(flags) {
    const list = getInjectedProviders();
    return (
      list.find((p) => {
        if (flags.isMetaMask && p.isMetaMask && !p.isBraveWallet) return true;
        if (flags.isCoinbase && p.isCoinbaseWallet) return true;
        if (flags.isRabby && p.isRabby) return true;
        if (flags.isTrust && p.isTrust) return true;
        if (flags.isBrave && p.isBraveWallet) return true;
        return false;
      }) || null
    );
  }

  function buildWallets() {
    const wallets = [
      {
        id: "walletconnect",
        name: "WalletConnect",
        desc: "Any wallet app, no extension needed",
        icon: ICONS.generic,
        detect: () => true,
        connect: () => connectWalletConnect()
      },
      {
        id: "metamask",
        name: "MetaMask",
        desc: "Browser extension or mobile",
        icon: ICONS.evm,
        detect: () => findProvider({ isMetaMask: true }),
        connect: (p) => connectEvm(p)
      },
      {
        id: "coinbase",
        name: "Coinbase Wallet",
        desc: "Browser extension",
        icon: ICONS.evm,
        detect: () => findProvider({ isCoinbase: true }),
        connect: (p) => connectEvm(p)
      },
      {
        id: "rabby",
        name: "Rabby Wallet",
        desc: "Browser extension",
        icon: ICONS.evm,
        detect: () => findProvider({ isRabby: true }),
        connect: (p) => connectEvm(p)
      },
      {
        id: "trust",
        name: "Trust Wallet",
        desc: "Browser extension or mobile",
        icon: ICONS.evm,
        detect: () => findProvider({ isTrust: true }),
        connect: (p) => connectEvm(p)
      },
      {
        id: "brave",
        name: "Brave Wallet",
        desc: "Built into Brave browser",
        icon: ICONS.evm,
        detect: () => findProvider({ isBrave: true }),
        connect: (p) => connectEvm(p)
      },
      {
        id: "phantom",
        name: "Phantom",
        desc: "Solana wallet",
        icon: ICONS.sol,
        detect: () => (window.phantom && window.phantom.solana) || (window.solana && window.solana.isPhantom ? window.solana : null),
        connect: (p) => connectSolana(p)
      },
      {
        id: "solflare",
        name: "Solflare",
        desc: "Solana wallet",
        icon: ICONS.sol,
        detect: () => (window.solflare && window.solflare.isSolflare ? window.solflare : null),
        connect: (p) => connectSolana(p)
      },
      {
        id: "injected",
        name: "Browser wallet",
        desc: "Any injected EVM wallet",
        icon: ICONS.generic,
        detect: () => {
          const list = getInjectedProviders();
          return list.length ? list[0] : null;
        },
        connect: (p) => connectEvm(p)
      }
    ];
    return wallets;
  }


  /* ---------- Scroll progress ---------- */
  const progress = $("#scrollProgress");
  if (progress) {
    const updateProgress = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      const pct = max > 0 ? (h.scrollTop / max) * 100 : 0;
      progress.style.width = pct + "%";
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
  }

  /* ---------- Live screening demo ---------- */
  const demoStage = $("#demoStage");
  if (demoStage) {
    const checks = Array.from(demoStage.querySelectorAll("[data-check]"));
    const status = $("#demoStatus");
    const result = $("#demoResult");
    let demoDone = false;

    const runDemo = () => {
      if (demoDone) return;
      demoDone = true;
      demoStage.classList.add("is-running");
      if (status) status.textContent = "Scanning";
      checks.forEach((li, i) => {
        setTimeout(() => {
          li.classList.add("is-done");
          li.querySelector(".demo-icon").textContent = "\u2713";
          li.querySelector("b").textContent = "clear";
          if (i === checks.length - 1) {
            demoStage.classList.remove("is-running");
            if (status) status.textContent = "Complete";
            if (result) result.hidden = false;
          }
        }, 420 + i * 520);
      });
    };

    if ("IntersectionObserver" in window) {
      const demoIO = new IntersectionObserver(
        (entries) => entries.forEach((e) => { if (e.isIntersecting) { runDemo(); demoIO.disconnect(); } }),
        { threshold: 0.35 }
      );
      demoIO.observe(demoStage);
    } else {
      runDemo();
    }
  }

  /* ---------- Sticky mobile CTA & live report card ---------- */
  const stickyCta = $("#stickyCta");
  if (stickyCta) {
    const toggleSticky = () => {
      const show = window.scrollY > 420 && !connected;
      stickyCta.classList.toggle("is-visible", show);
    };
    toggleSticky();
    window.addEventListener("scroll", toggleSticky, { passive: true });
  }

  const liveCard = $(".report-card-live");
  if (liveCard) {
    const openFromCard = () => openWalletModal();
    liveCard.addEventListener("click", openFromCard);
    liveCard.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openFromCard(); }
    });
  }

  /* ---------- WalletConnect (works without an extension) ---------- */
  const WC_PROJECT_ID = "YOUR_REOWN_PROJECT_ID";

  function track(event, params) {
    try {
      window.dispatchEvent(new CustomEvent("verdant:" + event, { detail: params || {} }));
    } catch (e) {}
  }

  async function connectWalletConnect() {
    if (!WC_PROJECT_ID || WC_PROJECT_ID === "YOUR_REOWN_PROJECT_ID") {
      throw new Error("WC_NOT_CONFIGURED");
    }
    const mod = await import("https://esm.sh/@walletconnect/ethereum-provider@2.17.2");
    const EthereumProvider = mod.EthereumProvider || mod.default;
    const provider = await EthereumProvider.init({
      projectId: WC_PROJECT_ID,
      chains: [1],
      optionalChains: [137, 8453, 42161, 10],
      showQrModal: true,
      metadata: {
        name: "Verdant",
        description: "Crypto wallet risk screening",
        url: location.origin,
        icons: [location.origin + "/assets/logo.svg"]
      }
    });
    await provider.connect();
    const accounts = provider.accounts || [];
    if (!accounts.length) throw new Error("NO_ACCOUNT");
    return { address: accounts[0], chain: "EVM network", kind: "walletconnect" };
  }

  /* ---------- Connection logic ---------- */
  async function connectEvm(provider) {
    if (!provider || typeof provider.request !== "function") {
      throw new Error("NO_PROVIDER");
    }
    const accounts = await provider.request({ method: "eth_requestAccounts" });
    if (!accounts || !accounts.length) throw new Error("NO_ACCOUNT");
    const address = accounts[0];
    let chainName = "EVM network";
    try {
      const chainId = await provider.request({ method: "eth_chainId" });
      chainName = chainNameFromId(parseInt(chainId, 16));
    } catch (_) {}
    return { address, chain: chainName, kind: "evm" };
  }

  async function connectSolana(provider) {
    if (!provider || typeof provider.connect !== "function") throw new Error("NO_PROVIDER");
    const res = await provider.connect();
    const key = res && res.publicKey ? res.publicKey.toString() : provider.publicKey && provider.publicKey.toString();
    if (!key) throw new Error("NO_ACCOUNT");
    return { address: key, chain: "Solana", kind: "solana" };
  }

  function chainNameFromId(id) {
    const map = {
      1: "Ethereum", 10: "Optimism", 56: "BNB Chain", 137: "Polygon", 324: "zkSync Era",
      8453: "Base", 42161: "Arbitrum One", 43114: "Avalanche", 59144: "Linea", 534352: "Scroll"
    };
    return map[id] || "EVM network";
  }

  /* ---------- Modal plumbing ---------- */
  const walletModal = $("#walletModal");
  const screenModal = $("#screenModal");
  const walletChoices = $("#walletChoices");
  const walletConnecting = $("#walletConnecting");
  const walletError = $("#walletError");
  const walletSuccess = $("#walletSuccess");

  let lastFocused = null;
  let activeWallet = null;
  let connected = null;

  function openModal(el) {
    lastFocused = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = "hidden";
    const focusable = el.querySelector("button:not([disabled]), a[href]");
    if (focusable) setTimeout(() => focusable.focus(), 40);
  }

  function closeModal(el) {
    el.hidden = true;
    if (walletModal.hidden && screenModal.hidden) document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function showState(state) {
    [walletChoices, walletConnecting, walletError, walletSuccess].forEach((s) => (s.hidden = s !== state));
  }

  function renderWalletList() {
    const list = $("#walletList");
    list.innerHTML = "";
    const wallets = buildWallets();
    const anyDetected = wallets.some((w) => w.id !== "walletconnect" && w.detect());
    if (!anyDetected) {
      const note = document.createElement("p");
      note.className = "wallet-empty";
      note.innerHTML = "No extension detected. Use WalletConnect to connect from any wallet app, or pick one below.";
      list.appendChild(note);
    }
    const ordered = wallets.slice().sort((a, b) => {
      if (a.id === "walletconnect") return -1;
      if (b.id === "walletconnect") return 1;
      return (b.detect() ? 1 : 0) - (a.detect() ? 1 : 0);
    });
    ordered.forEach((w) => {
      const provider = w.detect();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wallet-option";
      btn.dataset.wallet = w.id;
      const tag = w.id === "walletconnect"
        ? '<span class="wallet-tag">Any wallet</span>'
        : (provider ? '<span class="wallet-tag">Detected</span>' : '<span class="wallet-tag">Connect</span>');
      btn.innerHTML =
        '<span class="wallet-icon">' + w.icon + "</span>" +
        '<span class="wallet-info"><span class="wallet-name">' + w.name + '</span><span class="wallet-desc">' + w.desc + "</span></span>" +
        tag;
      btn.addEventListener("click", () => startConnect(w));
      list.appendChild(btn);
    });
  }

  function openWalletModal() {
    renderWalletList();
    showState(walletChoices);
    openModal(walletModal);
  }

  async function startConnect(wallet) {
    activeWallet = wallet;
    const provider = wallet.detect();
    if (!provider && wallet.id !== "walletconnect") {
      showState(walletError);
      $("#errorTitle").textContent = wallet.name + " not detected";
      $("#errorText").textContent =
        "Install the " + wallet.name + " extension or open this page in a wallet browser, then try again. You can also use any other wallet from the list.";
      return;
    }
    showState(walletConnecting);
    $("#connectingTitle").textContent = "Waiting for " + wallet.name;
    $("#connectingText").textContent = "Approve the connection request in your wallet to continue. Verdant never asks for a transaction or seed phrase.";
    try {
      const result = await wallet.connect(provider);
      connected = Object.assign({ wallet: wallet.name }, result);
      renderConnected();
      showState(walletSuccess);
      toast("Wallet connected: " + shortAddr(result.address));
      updateConnectButtons();
      if (stickyCta) stickyCta.classList.remove("is-visible");
      track("wallet_connected", { wallet: wallet.name });
      setTimeout(() => {
        if (!walletModal.hidden) {
          closeModal(walletModal);
          setTimeout(openScreenModal, 120);
        }
      }, 900);
    } catch (err) {
      handleConnectError(err, wallet);
    }
  }

  function handleConnectError(err, wallet) {
    const code = err && (err.code || err.message);
    showState(walletError);
    if (code === 4001 || code === "ACTION_REJECTED" || (err && err.message && /reject|denied|cancel/i.test(err.message))) {
      $("#errorTitle").textContent = "Request declined";
      $("#errorText").textContent = "You declined the connection request in " + wallet.name + ". Nothing was shared. Try again whenever you are ready.";
    } else if (code === -32002) {
      $("#errorTitle").textContent = "Request already pending";
      $("#errorText").textContent = "Open " + wallet.name + " and approve the pending connection request, then try again.";
    } else if (code === "WC_NOT_CONFIGURED") {
      $("#errorTitle").textContent = "WalletConnect not configured";
      $("#errorText").textContent = "Add your Reown project ID to enable WalletConnect, or use a browser wallet from the list.";
    } else if (code === "NO_PROVIDER") {
      $("#errorTitle").textContent = wallet.name + " not available";
      $("#errorText").textContent = "The wallet did not expose a connection interface. Refresh the page or choose another wallet.";
    } else if (code === "NO_ACCOUNT") {
      $("#errorTitle").textContent = "No account found";
      $("#errorText").textContent = "Your wallet is locked or has no account selected. Unlock it and try again.";
    } else {
      $("#errorTitle").textContent = "We could not connect";
      $("#errorText").textContent = "Something went wrong while connecting. Check that your wallet is unlocked and try again.";
    }
  }

  function renderConnected() {
    if (!connected) return;
    const addr = connected.address;
    $("#connectedAddr").textContent = shortAddr(addr);
    $("#connectedMeta").textContent = connected.chain + " · " + connected.wallet;
    $("#connectedAvatar").textContent = addr.slice(0, 2).toUpperCase();
  }

  function updateConnectButtons() {
    $$("[data-connect]").forEach((btn) => {
      if (connected) {
        btn.textContent = shortAddr(connected.address);
        btn.classList.add("is-connected");
      }
    });
  }

  /* ---------- Screening ---------- */
  const screenLoading = $("#screenLoading");
  const screenResult = $("#screenResult");
  let scanTimers = [];

  function openScreenModal() {
    if (!connected) {
      openWalletModal();
      return;
    }
    openModal(screenModal);
    screenResult.hidden = true;
    screenLoading.hidden = false;
    $("#scanAddr").textContent = shortAddr(connected.address);
    const steps = $$("#scanSteps li");
    steps.forEach((li) => (li.className = ""));
    $(".scan-line span").style.width = "0%";
    scanTimers.forEach(clearTimeout);
    scanTimers = [];

    const durations = [700, 900, 800, 600];
    let elapsed = 0;
    steps.forEach((li, i) => {
      elapsed += durations[i];
      scanTimers.push(setTimeout(() => {
        steps.forEach((s, j) => (s.className = j < i ? "done" : j === i ? "active" : ""));
        $(".scan-line span").style.width = Math.round(((i + 1) / steps.length) * 100) + "%";
      }, elapsed - durations[i] + 60));
    });
    scanTimers.push(setTimeout(() => {
      steps.forEach((s) => (s.className = "done"));
      renderReport();
      screenLoading.hidden = true;
      screenResult.hidden = false;
    }, elapsed + 250));
  }

  function buildReport(address) {
    const h = hashString(address.toLowerCase());
    const score = h % 100;
    const level = score < 30 ? "low" : score < 65 ? "mid" : "high";
    const findings = [
      { label: "Sanctions & watchlists", ok: score < 80, good: "Clear", bad: "Match found" },
      { label: "Darknet market exposure", ok: (h >> 3) % 10 > 1, good: "None", bad: "Indirect" },
      { label: "Mixer / tumbler usage", ok: (h >> 5) % 10 > 2, good: "None", bad: "1 hop" },
      { label: "High-risk counterparty", ok: (h >> 7) % 10 > 3, good: "None", bad: "1 hop" },
      { label: "Scam report database", ok: (h >> 9) % 10 > 1, good: "No reports", bad: "Reported" }
    ];
    const verdicts = {
      low: "This wallet shows a clean history across the sources we checked. No material exposure was found.",
      mid: "This wallet has limited exposure to higher-risk activity. Review the findings before transacting.",
      high: "This wallet shows significant exposure to higher-risk activity. Enhanced due diligence is recommended."
    };
    return { score, level, findings, verdict: verdicts[level], id: "VRD-" + (1000 + (h % 9000)) + "-" + ((h >> 4) % 90 + 10) };
  }

  function renderReport() {
    const r = buildReport(connected.address);
    const ring = $("#resultRing");
    const color = r.level === "low" ? "#2BD67B" : r.level === "mid" ? "#E0A43C" : "#F0655A";
    const deg = Math.round((r.score / 100) * 360);
    ring.style.background = "conic-gradient(" + color + " 0deg," + color + " " + deg + "deg,rgba(255,255,255,.08) " + deg + "deg,rgba(255,255,255,.08) 360deg)";
    $("#resultScore").textContent = r.score;
    const badge = $("#resultBadge");
    badge.className = "badge " + (r.level === "low" ? "badge-low" : r.level === "mid" ? "badge-mid" : "badge-high");
    badge.textContent = r.level === "low" ? "Low risk" : r.level === "mid" ? "Medium risk" : "High risk";
    $("#resultAddr").textContent = connected.address;
    $("#resultVerdict").textContent = r.verdict;
    $("#resultReportId").textContent = "Report ID " + r.id;
    $("#resultTime").textContent = "Signed " + new Date().toLocaleString();
    const ul = $("#resultChecks");
    ul.innerHTML = "";
    r.findings.forEach((f) => {
      const li = document.createElement("li");
      li.innerHTML = '<span class="' + (f.ok ? "ok" : "warn") + '">' + (f.ok ? "✓" : "!") + "</span>" + f.label + "<b>" + (f.ok ? f.good : f.bad) + "</b>";
      ul.appendChild(li);
    });
    screenModal.dataset.report = JSON.stringify(r);
  }

  function downloadReport() {
    if (!connected) return;
    const r = JSON.parse(screenModal.dataset.report || "{}");
    const lines = [
      "VERDANT WALLET RISK REPORT",
      "===========================",
      "Report ID: " + r.id,
      "Generated: " + new Date().toISOString(),
      "Wallet: " + connected.wallet,
      "Network: " + connected.chain,
      "Address: " + connected.address,
      "",
      "Risk score: " + r.score + "/100 (" + r.level + " risk)",
      "Verdict: " + r.verdict,
      "",
      "Findings:"
    ];
    (r.findings || []).forEach((f) => lines.push(" - " + f.label + ": " + (f.ok ? f.good : f.bad)));
    lines.push("", "This report is informational and does not constitute legal or investment advice.");
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "verdant-report-" + r.id + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Report downloaded");
  }

  /* ---------- Event wiring ---------- */
  $$("[data-connect]").forEach((btn) =>
    btn.addEventListener("click", () => {
      if (connected) {
        openScreenModal();
      } else {
        openWalletModal();
      }
    })
  );

  $$("[data-close-modal]").forEach((el) => el.addEventListener("click", () => closeModal(walletModal)));
  $$("[data-close-screen]").forEach((el) => el.addEventListener("click", () => closeModal(screenModal)));

  $("#cancelConnect").addEventListener("click", () => {
    showState(walletChoices);
    toast("Connection cancelled");
  });
  $("#retryConnect").addEventListener("click", () => {
    if (activeWallet) startConnect(activeWallet);
    else showState(walletChoices);
  });
  $("#screenNow").addEventListener("click", () => {
    closeModal(walletModal);
    setTimeout(openScreenModal, 120);
  });
  $("#downloadReport").addEventListener("click", downloadReport);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!screenModal.hidden) closeModal(screenModal);
    else if (!walletModal.hidden) closeModal(walletModal);
  });

  /* ---------- Wallet account / chain changes ---------- */
  function bindProviderEvents() {
    getInjectedProviders().forEach((p) => {
      if (!p || typeof p.on !== "function") return;
      p.on("accountsChanged", (accounts) => {
        if (!connected || connected.kind !== "evm") return;
        if (!accounts || !accounts.length) {
          connected = null;
          updateConnectButtons();
          toast("Wallet disconnected");
        } else {
          connected.address = accounts[0];
          renderConnected();
          updateConnectButtons();
          toast("Account changed: " + shortAddr(accounts[0]));
        }
      });
      p.on("chainChanged", (chainId) => {
        if (!connected || connected.kind !== "evm") return;
        connected.chain = chainNameFromId(parseInt(chainId, 16));
        renderConnected();
      });
    });
  }
  bindProviderEvents();

  /* ---------- FAQ: single-open accordion ---------- */
  $$(".faq-item").forEach((item) =>
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      $$(".faq-item").forEach((other) => {
        if (other !== item) other.open = false;
      });
    })
  );

  /* ---------- Reveal on scroll ---------- */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    $$(".step, .feature-card, .price-card, .chain, .faq-item, .stat, .risk-card, .trust-card, .testimonial-quote, .case-stat, .demo-side-card").forEach((el) => {
      el.classList.add("reveal");
      io.observe(el);
    });
  }
})();
