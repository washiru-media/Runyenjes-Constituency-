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
   // Load published projects and announcements from Supabase.
  async function loadWebsiteContent() {
    if (!db) return;
    if (!projectsBox && !newsBox) return;

    const escapeHtml = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character]
      );

    try {
      const [projectResult, newsResult] = await Promise.all([
        db
          .from("projects")
          .select(
            "id, title, category, description, location, status, image_url, created_at"
          )
          .eq("published", true)
          .order("created_at", { ascending: false }),

        db
          .from("announcements")
          .select(
            "id, title, body, category, image_url, published_at, created_at"
          )
          .eq("published", true)
          .order("published_at", {
            ascending: false,
            nullsFirst: false,
          })
          .order("created_at", { ascending: false }),
      ]);

      const { data: projects, error: projectError } = projectResult;
      const { data: news, error: newsError } = newsResult;

      if (projectsBox) {
        if (projectError) {
          console.error("Projects query failed:", projectError);

          projectsBox.innerHTML =
            '<p class="content-loading">Project updates are temporarily unavailable.</p>';
        } else {
          projectsBox.innerHTML =
            (projects || [])
              .map(
                (item, index) => `
                  <article class="feature-card is-visible" data-reveal style="--reveal-delay:${(index % 3) * 90}ms">
                    ${
                      item.image_url
                        ? `<img class="content-photo" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy">`
                        : `<div class="placeholder-art art-${["one", "two", "three"][index % 3]}">${String(index + 1).padStart(2, "0")}</div>`
                    }
                    <div class="card-body">
                      <span class="tag">${escapeHtml(item.category || "DEVELOPMENT")} · ${escapeHtml((item.status || "ongoing").replaceAll("_", " ").toUpperCase())}</span>
                      <h3>${escapeHtml(item.title)}</h3>
                      <p>${escapeHtml(item.description || "")}</p>
                      ${
                        item.location
                          ? `<small class="content-location">${escapeHtml(item.location)}</small>`
                          : ""
                      }
                    </div>
                  </article>
                `
              )
              .join("") ||
            '<p class="content-loading">Project updates will be published here.</p>';
        }
      }

      if (newsBox) {
        if (newsError) {
          console.error("Announcements query failed:", newsError);

          newsBox.innerHTML =
            '<p class="content-loading">Announcements are temporarily unavailable.</p>';
        } else {
          newsBox.innerHTML =
            (news || [])
              .map(
                (item, index) => `
                  <article class="is-visible" data-reveal style="--reveal-delay:${(index % 3) * 90}ms">
                    ${
                      item.image_url
                        ? `<img class="content-photo news-photo" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy">`
                        : ""
                    }
                    <span class="tag">${escapeHtml(item.category || "ANNOUNCEMENT")}</span>
                    <h3>${escapeHtml(item.title)}</h3>
                    <p>${escapeHtml(item.body || "")}</p>
                    <small class="content-date">${
                      item.published_at || item.created_at
                        ? new Date(
                            item.published_at || item.created_at
                          ).toLocaleDateString()
                        : ""
                    }</small>
                  </article>
                `
              )
              .join("") ||
            '<p class="content-loading">News and announcements will be published here.</p>';
        }
      }
    } catch (error) {
      console.error("Could not load public website content:", error);

      if (projectsBox) {
        projectsBox.innerHTML =
          '<p class="content-loading">Project updates are temporarily unavailable.</p>';
      }

      if (newsBox) {
        newsBox.innerHTML =
          '<p class="content-loading">News and announcements are temporarily unavailable.</p>';
      }
    }
  }

  if (db) {
    loadWebsiteContent();
    loadWindow();
  }
  // Bursary application submission.
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!db) {
      say(
        msg,
        "The online application service is temporarily unavailable. Please try again later.",
        "error"
      );
      return;
    }

    const button = form.querySelector('button[type="submit"]');

    if (!button) return;

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Submitting securely…";

    try {
      const formData = new FormData(form);
      const documentsInput = document.getElementById("documents");
      const documents = [...(documentsInput?.files || [])];

      if (!documents.length || documents.length > 5) {
        throw new Error("Upload between 1 and 5 supporting documents.");
      }

      if (documents.some((file) => file.size > 5 * 1024 * 1024)) {
        throw new Error("Each document must be 5 MB or smaller.");
      }

      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
      ];

      if (documents.some((file) => !allowedTypes.includes(file.type))) {
        throw new Error("Only PDF, JPG and PNG files are accepted.");
      }

      if (!config?.documentsBucket) {
        throw new Error("The document storage service is not configured.");
      }

      const id = crypto.randomUUID();
      const reference =
        "RUN-BUR-" +
        new Date().getFullYear() +
        "-" +
        id.slice(0, 8).toUpperCase();

      const uploads = [];

      for (let index = 0; index < documents.length; index++) {
        const file = documents[index];
        const extension = file.name.split(".").pop().toLowerCase();

        const path =
          `${id}/${index + 1}-${crypto.randomUUID()}.${extension}`;

        const { error } = await db.storage
          .from(config.documentsBucket)
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (error) throw error;

        uploads.push({
          storage_path: path,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
        });
      }

      const payload = {
        id,
        reference_number: reference,
        full_name: String(formData.get("full_name") || "").trim(),
        identity_number: String(formData.get("identity_number") || "").trim(),
        phone: String(formData.get("phone") || "").trim(),
        email: formData.get("email") || null,
        ward: formData.get("ward"),
        village: String(formData.get("village") || "").trim(),
        institution: String(formData.get("institution") || "").trim(),
        education_level: formData.get("education_level"),
        study_year: String(formData.get("study_year") || "").trim(),
        admission_number: String(formData.get("admission_number") || "").trim(),
        guardian_name: String(formData.get("guardian_name") || "").trim(),
        guardian_phone: String(formData.get("guardian_phone") || "").trim(),
        need_statement: String(formData.get("need_statement") || "").trim(),
        status: "submitted",
      };

      const { error: applicationError } = await db
        .from("bursary_applications")
        .insert(payload);

      if (applicationError) throw applicationError;

      const { error: documentError } = await db
        .from("bursary_documents")
        .insert(
          uploads.map((upload) => ({
            ...upload,
            application_id: id,
          }))
        );

      if (documentError) {
        console.error("Document record insertion failed:", documentError);
        throw documentError;
      }

      form.reset();

      say(
        msg,
        `Application received. Your reference number is ${reference}. Save it to track your application.`,
        "success"
      );
    } catch (error) {
      console.error("Bursary application submission failed:", error);

      say(
        msg,
        error.message ||
          "We could not submit your application. Please try again.",
        "error"
      );
    } finally {
      button.textContent = originalText;
      await loadWindow();
    }
  });

  // Bursary application tracking.
  trackForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const output = document.getElementById("trackResult");

    if (!output) return;

    if (!db) {
      output.textContent =
        "The tracking service is temporarily unavailable. Please try again later.";
      return;
    }

    const formData = new FormData(trackForm);
    const reference = String(formData.get("reference") || "").trim();
    const phone = String(formData.get("phone") || "").trim();

    if (!reference || !phone) {
      output.textContent = "Enter your reference number and phone number.";
      return;
    }

    output.textContent = "Checking application status…";

    try {
      const { data, error } = await db.rpc(
        "track_bursary_application",
        {
          p_reference: reference,
          p_phone: phone,
        }
      );

      if (error) throw error;

      if (!data || !data.length) {
        output.textContent =
          "No matching application was found. Check the reference number and phone number.";
        return;
      }

      output.textContent =
        `Status: ${String(data[0].status || "Submitted").replaceAll("_", " ")}. ` +
        `Submitted: ${
          data[0].created_at
            ? new Date(data[0].created_at).toLocaleDateString()
            : "Date unavailable"
        }.`;
    } catch (error) {
      console.error("Application tracking failed:", error);

      output.textContent =
        "We could not check the application status. Please try again.";
    }
  });
});
