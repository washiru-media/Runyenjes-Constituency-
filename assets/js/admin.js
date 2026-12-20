
document.addEventListener("DOMContentLoaded", async () => {
  const db = window.runyenjesSupabase;

  if (!db) {
    alert("Supabase configuration is missing.");
    location.href = "admin.htm";
    return;
  }

  // --------------------------------------------------
  // AUTHENTICATION AND STAFF PROFILE
  // --------------------------------------------------

  const {
    data: { session }
  } = await db.auth.getSession();

  if (!session) {
    location.href = "admin.htm";
    return;
  }

  const { data: profile, error: profileError } = await db
    .from("staff_profiles")
    .select("*")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    await db.auth.signOut();
    location.href = "admin.htm";
    return;
  }

  document.getElementById("adminEmail").textContent =
    profile.full_name || session.user.email;

  const isSuper = profile.role === "super_admin";
  const canManageContent = ["super_admin", "editor"].includes(profile.role);

  const staffRoleInfo = document.getElementById("staffRoleInfo");

  if (staffRoleInfo) {
    staffRoleInfo.textContent = isSuper
      ? "You are signed in as Super Administrator. You can view registered staff accounts and manage staff invitations here."
      : "Your role is " + profile.role +
        ". Staff account administration is restricted to the Super Administrator.";
  }

  if (!isSuper) {
    document.querySelector('[data-panel="staff"]')?.classList.add("hidden");
  }

  if (!canManageContent) {
    document.querySelector('[data-panel="content"]')?.classList.add("hidden");
  }

  document.getElementById("logoutBtn").onclick = async () => {
    await db.auth.signOut();
    location.href = "admin.htm";
  };

  // --------------------------------------------------
  // COMMON HELPERS
  // --------------------------------------------------

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  const statusLabel = status =>
    String(status || "").replaceAll("_", " ");

  function showMessage(id, message, isError = false) {
    const element = document.getElementById(id);

    if (!element) return;

    element.textContent = message;
    element.className = "form-message " +
      (isError ? "error" : "success");
  }

  // --------------------------------------------------
  // DASHBOARD NAVIGATION
  // --------------------------------------------------

  document.querySelectorAll(".side-link").forEach(button => {
    button.onclick = () => {
      const panelName = button.dataset.panel;

      if (panelName === "staff" && !isSuper) return;

      if (panelName === "content" && !canManageContent) return;

      document.querySelectorAll(".side-link").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      document.querySelectorAll(".admin-panel").forEach(panel => {
        panel.classList.add("hidden");
      });

      document.getElementById("panel-" + panelName)?.classList.remove("hidden");

      if (panelName === "staff" && isSuper) {
        loadStaff();
      }

      if (panelName === "content" && canManageContent) {
        loadManagedContent();
      }
    };
  });

  // --------------------------------------------------
  // STAFF ACCOUNTS - SUPER ADMIN ONLY
  // --------------------------------------------------

  async function loadStaff() {
    if (!isSuper) return;

    const box = document.getElementById("staffList");

    if (!box) return;

    box.innerHTML = `
      <div class="toolbar">
        <h3>Registered staff accounts</h3>
        <button type="button" class="btn btn-green" id="refreshStaff">
          Refresh staff
        </button>
      </div>
      <p>Loading staff accounts...</p>
    `;

    const refreshButton = document.getElementById("refreshStaff");

    if (refreshButton) {
      refreshButton.onclick = loadStaff;
    }

    const { data, error } = await db
      .from("staff_profiles")
      .select("user_id,full_name,role,is_active,created_at")
      .order("created_at", { ascending: true });

    if (error) {
      box.innerHTML = `
        <div class="form-message error">
          Could not load staff accounts: ${esc(error.message)}
        </div>
        <button type="button" class="btn btn-green" id="refreshStaff">
          Try again
        </button>
      `;

      document.getElementById("refreshStaff").onclick = loadStaff;
      return;
    }

    const staff = data || [];

    if (staff.length === 0) {
      box.innerHTML = `
        <div class="toolbar">
          <h3>Registered staff accounts</h3>
          <button type="button" class="btn btn-green" id="refreshStaff">
            Refresh staff
          </button>
        </div>
        <p>No staff profiles have been registered yet.</p>
      `;

      document.getElementById("refreshStaff").onclick = loadStaff;
      return;
    }

    box.innerHTML = `
      <div class="toolbar">
        <h3>Registered staff (${staff.length})</h3>
        <button type="button" class="btn btn-green" id="refreshStaff">
          Refresh staff
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Staff member</th>
              <th>Assigned role</th>
              <th>Account status</th>
              <th>Date registered</th>
            </tr>
          </thead>

          <tbody>
            ${staff.map(person => `
              <tr>
                <td>
                  <strong>${esc(person.full_name || "Unnamed staff")}</strong>
                </td>

                <td>${esc(statusLabel(person.role))}</td>

                <td>
                  <span class="application-status">
                    ${person.is_active ? "Active" : "Inactive"}
                  </span>
                </td>

                <td>
                  ${person.created_at
                    ? esc(new Date(person.created_at).toLocaleDateString())
                    : "—"}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("refreshStaff").onclick = loadStaff;
  }

  // --------------------------------------------------
  // STAFF INVITATION
  // --------------------------------------------------

  const inviteForm = document.getElementById("inviteStaffForm");

  if (inviteForm && isSuper) {
    inviteForm.addEventListener("submit", async event => {
      event.preventDefault();

      const button = document.getElementById("inviteStaffButton");
      const message = document.getElementById("inviteStaffMessage");
      const formData = new FormData(inviteForm);

      button.disabled = true;
      button.textContent = "Sending invitation...";
      message.textContent = "";

      try {
        const { data, error } = await db.functions.invoke("invite-staff", {
          body: {
            full_name: String(formData.get("full_name")).trim(),
            email: String(formData.get("email")).trim(),
            role: String(formData.get("role"))
          }
        });

        if (error) {
          let details = error.message;

          try {
            if (error.context?.json) {
              const response = await error.context.json();
              details = response.error || response.message || details;
            }
          } catch (_) {}

          throw new Error(details);
        }

        if (!data || !data.success) {
          throw new Error(
            data?.error || "Invitation could not be sent."
          );
        }

        showMessage(
          "inviteStaffMessage",
          data.message || "Staff invitation sent successfully."
        );

        inviteForm.reset();

        // Refresh the staff directory after invitation.
        await loadStaff();

      } catch (error) {
        showMessage(
          "inviteStaffMessage",
          error.message || "Invitation failed.",
          true
        );
      } finally {
        button.disabled = false;
        button.textContent = "Send Staff Invitation";
      }
    });
  }

  // --------------------------------------------------
  // BURSARY DASHBOARD STATISTICS
  // --------------------------------------------------

  async function loadStats() {
    const { data, error } = await db
      .from("bursary_applications")
      .select("status");

    if (error) {
      console.error("Could not load application statistics:", error);
      return;
    }

    const rows = data || [];

    document.getElementById("statTotal").textContent = rows.length;

    document.getElementById("statPending").textContent =
      rows.filter(item =>
        ["submitted", "under_review", "documents_requested"]
          .includes(item.status)
      ).length;

    document.getElementById("statApproved").textContent =
      rows.filter(item =>
        ["approved", "disbursed"].includes(item.status)
      ).length;

    document.getElementById("statRejected").textContent =
      rows.filter(item => item.status === "rejected").length;

    const { data: recent, error: recentError } = await db
      .from("bursary_applications")
      .select("reference_number,full_name,ward,institution,status")
      .order("created_at", { ascending: false })
      .limit(8);

    const recentRows = document.getElementById("recentRows");

    if (recentError) {
      recentRows.innerHTML = `
        <tr>
          <td colspan="5">${esc(recentError.message)}</td>
        </tr>
      `;
      return;
    }

    recentRows.innerHTML = (recent || []).map(row => `
      <tr>
        <td>${esc(row.reference_number)}</td>
        <td>${esc(row.full_name)}</td>
        <td>${esc(row.ward)}</td>
        <td>${esc(row.institution)}</td>
        <td class="application-status">${esc(statusLabel(row.status))}</td>
      </tr>
    `).join("") || `
      <tr><td colspan="5">No applications yet.</td></tr>
    `;
  }

  // --------------------------------------------------
  // BURSARY APPLICATIONS
  // --------------------------------------------------

  async function loadApps() {
    const search = document.getElementById("applicationSearch").value.trim();
    const status = document.getElementById("statusFilter").value;
    const body = document.getElementById("applicationRows");

    let query = db
      .from("bursary_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);

    if (status) {
      query = query.eq("status", status);
    }

    if (search) {
      const safeSearch = search.replace(/[,%()]/g, " ").trim();

      if (safeSearch) {
        query = query.or(
          `reference_number.ilike.%${safeSearch}%,full_name.ilike.%${safeSearch}%,institution.ilike.%${safeSearch}%`
        );
      }
    }

    const { data, error } = await query;

    if (error) {
      body.innerHTML = `
        <tr><td colspan="6">${esc(error.message)}</td></tr>
      `;
      return;
    }

    body.innerHTML = (data || []).map(row => `
      <tr>
        <td>${esc(row.reference_number)}</td>
        <td>${esc(row.full_name)}</td>
        <td>${esc(row.ward)}</td>
        <td>${esc(row.institution)}</td>
        <td>${esc(statusLabel(row.status))}</td>
        <td>
          <button class="btn btn-green" data-id="${esc(row.id)}">
            Review
          </button>
        </td>
      </tr>
    `).join("") || `
      <tr><td colspan="6">No matching applications.</td></tr>
    `;

    body.querySelectorAll("button[data-id]").forEach(button => {
      button.onclick = () => showDetail(button.dataset.id);
    });
  }

  async function showDetail(id) {
    const box = document.getElementById("applicationDetail");

    box.classList.remove("hidden");
    box.innerHTML = "Loading application...";

    const [
      { data: application, error },
      { data: documents }
    ] = await Promise.all([
      db.from("bursary_applications")
        .select("*")
        .eq("id", id)
        .single(),

      db.from("bursary_documents")
        .select("*")
        .eq("application_id", id)
    ]);

    if (error) {
      box.textContent = error.message;
      return;
    }

    let documentUrls = [];

    if (documents?.length) {
      const bucket = window.RUNYENJES_CONFIG.documentsBucket;

      const { data: urls, error: urlError } = await db.storage
        .from(bucket)
        .createSignedUrls(
          documents.map(item => item.storage_path),
          300
        );

      if (!urlError) {
        documentUrls = urls || [];
      }
    }

    box.innerHTML = `
      <h3>
        ${esc(application.full_name)} ·
        ${esc(application.reference_number)}
      </h3>

      <p>
        ${esc(application.identity_number)} ·
        ${esc(application.phone)} ·
        ${esc(application.email || "No email")}
      </p>

      <p>
        ${esc(application.ward)} /
        ${esc(application.village)} ·
        ${esc(application.institution)} ·
        ${esc(application.education_level)} ·
        ${esc(application.study_year)}
      </p>

      <p>
        Admission: ${esc(application.admission_number)} ·
        Guardian: ${esc(application.guardian_name)}
        (${esc(application.guardian_phone)})
      </p>

      <p>${esc(application.need_statement)}</p>

      <h4>Supporting documents</h4>

      <ul>
        ${(documents || []).map((document, index) => `
          <li>
            <a
              target="_blank"
              rel="noopener"
              href="${esc(documentUrls[index]?.signedUrl || "#")}"
            >
              ${esc(document.file_name)}
            </a>
          </li>
        `).join("") || "<li>No documents recorded</li>"}
      </ul>

      <div class="detail-actions">
        <select id="newStatus">
          <option value="submitted">Submitted</option>
          <option value="under_review">Under review</option>
          <option value="documents_requested">Documents requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="disbursed">Disbursed</option>
        </select>

        <input
          id="awardAmount"
          type="number"
          min="0"
          placeholder="Award amount (KSh)"
        >

        <input
          id="reviewNote"
          placeholder="Internal review note"
        >

        <button class="btn btn-green" id="saveReview">
          Save decision
        </button>
      </div>

      <div id="detailMessage" class="form-message"></div>
    `;

    document.getElementById("newStatus").value = application.status;

    document.getElementById("saveReview").onclick = async () => {
      const status = document.getElementById("newStatus").value;
      const amount = document.getElementById("awardAmount").value;
      const note = document.getElementById("reviewNote").value;

      const { error: updateError } = await db
        .from("bursary_applications")
        .update({
          status,
          awarded_amount: amount ? Number(amount) : null,
          review_note: note || null,
          reviewed_by: session.user.id,
          reviewed_at: new Date().toISOString()
        })
        .eq("id", id);

      showMessage(
        "detailMessage",
        updateError ? updateError.message : "Application updated.",
        !!updateError
      );

      if (!updateError) {
        await loadApps();
        await loadStats();
      }
    };
  }

  document.getElementById("refreshApps").onclick = loadApps;
  document.getElementById("statusFilter").onchange = loadApps;

  document.getElementById("applicationSearch").oninput = () => {
    clearTimeout(window.searchDelay);
    window.searchDelay = setTimeout(loadApps, 350);
  };

  // --------------------------------------------------
  // BURSARY SETTINGS
  // --------------------------------------------------

  async function loadSettings() {
    const { data, error } = await db
      .from("bursary_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.error("Could not load bursary settings:", error);
      return;
    }

    if (!data) return;

    const form = document.getElementById("settingsForm");

    form.elements.namedItem("title").value =
      data.title || "Constituency Bursary";

    form.elements.namedItem("is_open").value =
      String(data.is_open);

    form.elements.namedItem("opens_at").value =
      data.opens_at
        ? new Date(data.opens_at).toISOString().slice(0, 16)
        : "";

    form.elements.namedItem("closes_at").value =
      data.closes_at
        ? new Date(data.closes_at).toISOString().slice(0, 16)
        : "";

    form.elements.namedItem("instructions").value =
      data.instructions || "";
  }

  document.getElementById("settingsForm").onsubmit = async event => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const { error } = await db
      .from("bursary_settings")
      .upsert({
        id: 1,
        title: formData.get("title"),
        is_open: formData.get("is_open") === "true",
        opens_at: formData.get("opens_at") || null,
        closes_at: formData.get("closes_at") || null,
        instructions: formData.get("instructions"),
        updated_by: session.user.id,
        updated_at: new Date().toISOString()
      });

    showMessage(
      "settingsMessage",
      error ? error.message : "Bursary settings saved.",
      !!error
    );
  };

  // --------------------------------------------------
  // WEBSITE CONTENT MANAGEMENT
  // --------------------------------------------------

  const mediaBucket =
    window.RUNYENJES_CONFIG.websiteMediaBucket || "website-media";

  const projectForm = document.getElementById("projectContentForm");
  const announcementForm =
    document.getElementById("announcementContentForm");

  const uploadWebsitePhoto = async (file, folder) => {
    if (!file) return null;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Use a JPG, PNG or WebP image.");
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("Each website photo must be 10 MB or smaller.");
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;

    const { error } = await db.storage
      .from(mediaBucket)
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (error) throw error;

    return db.storage
      .from(mediaBucket)
      .getPublicUrl(path).data.publicUrl;
  };

  async function loadManagedContent() {
    if (!canManageContent) return;

    const [
      { data: projects, error: projectError },
      { data: announcements, error: announcementError }
    ] = await Promise.all([
      db.from("projects")
        .select("*")
        .order("created_at", { ascending: false }),

      db.from("announcements")
        .select("*")
        .order("created_at", { ascending: false })
    ]);

    const projectBox = document.getElementById("adminProjectsList");
    const announcementBox =
      document.getElementById("adminAnnouncementsList");

    projectBox.innerHTML = projectError
      ? `<p class="form-message error">${esc(projectError.message)}</p>`
      : (projects || []).map(item => `
          <div class="managed-content-item">
            ${item.image_url
              ? `<img src="${esc(item.image_url)}" alt="Project photo">`
              : ""}

            <div class="managed-content-copy">
              <b>${esc(item.title)}</b>
              <small>
                ${esc(item.category || "Project")} ·
                ${esc(item.status)} ·
                ${item.published ? "Published" : "Draft"}
              </small>
            
