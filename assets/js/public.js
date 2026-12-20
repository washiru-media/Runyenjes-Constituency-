document.addEventListener("DOMContentLoaded", () => {
  // Accessible scroll reveals.
  const revealTargets = () =>
    document.querySelectorAll(
      ".section-heading, .intro-grid, .education-copy, .education-visual, .bursary-info, .tracker, .news-grid article, .contact-band > div"
    );

  const setupReveal = () => {
    const targets = [...revealTargets()];

    if (
      !targets.length ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    document.documentElement.classList.add("reveal-ready");

    targets.forEach((element, index) => {
      element.setAttribute("data-reveal", "");

      if (element.classList.contains("feature-card")) {
        element.style.setProperty("--reveal-delay", `${(index % 3) * 90}ms`);
      }
    });

    if (!("IntersectionObserver" in window)) {
      targets.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -35px 0px" }
    );

    targets.forEach((element) => observer.observe(element));
  };

  setupReveal();

  // Navigation.
  const nav = document.getElementById("mainNav");
  const toggle = document.getElementById("menuToggle");

  toggle?.addEventListener("click", () => nav?.classList.toggle("open"));
  nav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => nav.classList.remove("open"));
  });

  const yearElement = document.getElementById("year");
  if (yearElement) yearElement.textContent = new Date().getFullYear();

  // Supabase initialization.
  const config = window.RUNYENJES_CONFIG;

  if (
    !window.runyenjesSupabase &&
    window.supabase?.createClient &&
    config?.supabaseUrl &&
    config?.supabaseAnonKey
  ) {
    window.runyenjesSupabase = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseAnonKey
    );
  }

  const db = window.runyenjesSupabase;
  const form = document.getElementById("bursaryForm");
  const msg = document.getElementById("formMessage");
  const applicationPanel = document.getElementById("applicationPanel");
  const trackForm = document.getElementById("trackForm");

  const say = (element, message, type = "") => {
    if (!element) return;
    element.textContent = message;
    element.className = `form-message ${type}`.trim();
  };
   // Bursary application panel.
  const openApplication = () => {
    applicationPanel?.classList.remove("hidden");
    applicationPanel?.setAttribute("aria-hidden", "false");
    document
      .getElementById("openBursaryForm")
      ?.setAttribute("aria-expanded", "true");
    applicationPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const closeApplication = () => {
    applicationPanel?.classList.add("hidden");
    applicationPanel?.setAttribute("aria-hidden", "true");
    document
      .getElementById("openBursaryForm")
      ?.setAttribute("aria-expanded", "false");
    document.getElementById("openBursaryForm")?.focus();
  };

  document
    .getElementById("openBursaryForm")
    ?.addEventListener("click", openApplication);

  document
    .getElementById("closeBursaryForm")
    ?.addEventListener("click", closeApplication);

  const projectsBox = document.getElementById("projectCards");
  const newsBox = document.getElementById("newsCards");

  // Handle missing Supabase configuration.
  if (!db) {
    say(
      msg,
      "The online application service is temporarily unavailable. Please check the official notice for application arrangements.",
      "error"
    );

    if (projectsBox) {
      projectsBox.innerHTML =
        '<p class="content-loading">Project updates are temporarily unavailable.</p>';
    }

    if (newsBox) {
      newsBox.innerHTML =
        '<p class="content-loading">News and announcements are temporarily unavailable.</p>';
    }
  }

  // Load bursary application settings.
  async function loadWindow() {
    if (!db) return;

    const box = document.getElementById("bursaryWindow");
    if (!box) return;

    try {
      const { data, error } = await db
        .from("bursary_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (error) throw error;
      if (!data) return;

      box.textContent =
        data.instructions ||
        (data.is_open
          ? "Applications are currently open."
          : "Applications are currently closed.");

      const now = new Date();
      const opens = data.opens_at ? new Date(data.opens_at) : null;
      const closes = data.closes_at ? new Date(data.closes_at) : null;

      const open =
        Boolean(data.is_open) &&
        (!opens || now >= opens) &&
        (!closes || now <= closes);

      const submitButton = form?.querySelector('button[type="submit"]');

      if (submitButton) submitButton.disabled = !open;

      if (!open) {
        box.textContent =
          (data.instructions ? `${data.instructions} ` : "") +
          (data.is_open
            ? "The application period is not currently active."
            : "Applications are currently closed.");
      }
    } catch (error) {
      console.error("Could not load bursary application settings:", error);

      box.textContent =
        "Application dates are temporarily unavailable. Please check the official notice.";
    }
  }
 
