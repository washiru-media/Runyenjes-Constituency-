document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.runyenjesSupabase;if(!db){alert("Supabase configuration is missing.");location.href="admin.htm";return;}
 const {data:{session}}=await db.auth.getSession();if(!session){location.href="admin.htm";return;}
 const {data:profile,error}=await db.from("staff_profiles").select("*").eq("user_id",session.user.id).maybeSingle();
 if(error||!profile||!profile.is_active){await db.auth.signOut();location.href="admin.htm";return;}
 document.getElementById("adminEmail").textContent=profile.full_name||session.user.email;
 const isSuper=profile.role==="super_admin";
 document.getElementById("staffRoleInfo").textContent=isSuper
    ?"You are signed in as Super Administrator. You can invite staff and manage their roles."
    :"Your role is "+profile.role+". Staff account administration is restricted to the Super Administrator.";
  if(!isSuper) document.querySelector('[data-panel="staff"]').classList.add("hidden");
 if(!isSuper)document.querySelector('[data-panel="staff"]').classList.add("hidden");
 document.getElementById("logoutBtn").onclick=async()=>{await db.auth.signOut();location.href="admin.htm";};
 document.querySelectorAll(".side-link").forEach(btn=>btn.onclick=()=>{document.querySelectorAll(".side-link").forEach(x=>x.classList.remove("active"));btn.classList.add("active");document.querySelectorAll(".admin-panel").forEach(x=>x.classList.add("hidden"));document.getElementById("panel-"+btn.dataset.panel).classList.remove("hidden");});
 const statusLabel=s=>s.replaceAll("_"," ");
 async function loadStats(){
  const {data}=await db.from("bursary_applications").select("status");
  const rows=data||[];document.getElementById("statTotal").textContent=rows.length;document.getElementById("statPending").textContent=rows.filter(x=>["submitted","under_review","documents_requested"].includes(x.status)).length;document.getElementById("statApproved").textContent=rows.filter(x=>["approved","disbursed"].includes(x.status)).length;document.getElementById("statRejected").textContent=rows.filter(x=>x.status==="rejected").length;
  const {data:recent}=await db.from("bursary_applications").select("reference_number,full_name,ward,institution,status").order("created_at",{ascending:false}).limit(8);
  document.getElementById("recentRows").innerHTML=(recent||[]).map(r=>`<tr><td>${esc(r.reference_number)}</td><td>${esc(r.full_name)}</td><td>${esc(r.ward)}</td><td>${esc(r.institution)}</td><td class="application-status">${esc(statusLabel(r.status))}</td></tr>`).join("")||'<tr><td colspan="5">No applications yet.</td></tr>';
 }
 function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 async function loadApps(){
  const search=document.getElementById("applicationSearch").value.trim(),status=document.getElementById("statusFilter").value;
  let q=db.from("bursary_applications").select("*").order("created_at",{ascending:false}).limit(300);if(status)q=q.eq("status",status);
  if(search)q=q.or(`reference_number.ilike.%${search}%,full_name.ilike.%${search}%,institution.ilike.%${search}%`);
  const {data,error}=await q,body=document.getElementById("applicationRows");if(error){body.innerHTML=`<tr><td colspan="6">${esc(error.message)}</td></tr>`;return;}
  body.innerHTML=(data||[]).map(r=>`<tr><td>${esc(r.reference_number)}</td><td>${esc(r.full_name)}</td><td>${esc(r.ward)}</td><td>${esc(r.institution)}</td><td>${esc(statusLabel(r.status))}</td><td><button class="btn btn-green" data-id="${r.id}">Review</button></td></tr>`).join("")||'<tr><td colspan="6">No matching applications.</td></tr>';
  body.querySelectorAll("button").forEach(b=>b.onclick=()=>showDetail(b.dataset.id));
 }
 async function showDetail(id){
  const box=document.getElementById("applicationDetail");box.classList.remove("hidden");box.innerHTML="Loading application…";
  const [{data:r,error},{data:docs}]=await Promise.all([db.from("bursary_applications").select("*").eq("id",id).single(),db.from("bursary_documents").select("*").eq("application_id",id)]);
  if(error){box.textContent=error.message;return;}
  const {data:urls}=await db.storage.from(window.RUNYENJES_CONFIG.documentsBucket).createSignedUrls((docs||[]).map(x=>x.storage_path),300);
  box.innerHTML=`<h3>${esc(r.full_name)} · ${esc(r.reference_number)}</h3><p>${esc(r.identity_number)} · ${esc(r.phone)} · ${esc(r.email||"No email")}</p><p>${esc(r.ward)} / ${esc(r.village)} · ${esc(r.institution)} · ${esc(r.education_level)} · ${esc(r.study_year)}</p><p>Admission: ${esc(r.admission_number)} · Guardian: ${esc(r.guardian_name)} (${esc(r.guardian_phone)})</p><p>${esc(r.need_statement)}</p><h4>Supporting documents</h4><ul>${(docs||[]).map((d,i)=>`<li><a target="_blank" rel="noopener" href="${urls?.[i]?.signedUrl||"#"}">${esc(d.file_name)}</a></li>`).join("")||"<li>No documents recorded</li>"}</ul><div class="detail-actions"><select id="newStatus"><option value="submitted">Submitted</option><option value="under_review">Under review</option><option value="documents_requested">Documents requested</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="disbursed">Disbursed</option></select><input id="awardAmount" type="number" min="0" placeholder="Award amount (KSh)"><input id="reviewNote" placeholder="Internal review note"><button class="btn btn-green" id="saveReview">Save decision</button></div><div id="detailMessage" class="form-message"></div>`;
  document.getElementById("newStatus").value=r.status;
  document.getElementById("saveReview").onclick=async()=>{
   const status=document.getElementById("newStatus").value,amount=document.getElementById("awardAmount").value,note=document.getElementById("reviewNote").value;
   const {error}=await db.from("bursary_applications").update({status,awarded_amount:amount?Number(amount):null,review_note:note||null,reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).eq("id",id);
   document.getElementById("detailMessage").textContent=error?error.message:"Application updated.";
   if(!error){await loadApps();await loadStats();}
  };
 }
 document.getElementById("refreshApps").onclick=loadApps;document.getElementById("statusFilter").onchange=loadApps;document.getElementById("applicationSearch").oninput=()=>{clearTimeout(window.searchDelay);window.searchDelay=setTimeout(loadApps,350);};
 async function loadSettings(){
  const {data}=await db.from("bursary_settings").select("*").eq("id",1).maybeSingle();if(!data)return;
  const f=document.getElementById("settingsForm");f.title.value=data.title||"Constituency Bursary";f.is_open.value=String(data.is_open);f.opens_at.value=data.opens_at?new Date(data.opens_at).toISOString().slice(0,16):"";f.closes_at.value=data.closes_at?new Date(data.closes_at).toISOString().slice(0,16):"";f.instructions.value=data.instructions||"";
 }
 document.getElementById("settingsForm").onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),{error}=await db.from("bursary_settings").upsert({id:1,title:f.get("title"),is_open:f.get("is_open")==="true",opens_at:f.get("opens_at")||null,closes_at:f.get("closes_at")||null,instructions:f.get("instructions"),updated_by:session.user.id,updated_at:new Date().toISOString()});
  const m=document.getElementById("settingsMessage");m.textContent=error?error.message:"Bursary settings saved.";m.className="form-message "+(error?"error":"success");
 };

  // Staff management: creation is handled by a protected Supabase Edge Function.
  async function loadStaff(){
    const body=document.getElementById("staffRows");
    if(!body) return;
    body.innerHTML='<tr><td colspan="5">Loading staff…</td></tr>';
    const {data,error}=await db.from("staff_profiles")
      .select("user_id,full_name,role,is_active,created_at").order("created_at",{ascending:true});
    if(error){body.innerHTML=`<tr><td colspan="5">${esc(error.message)}</td></tr>`;return;}
    body.innerHTML=(data||[]).map(s=>{
      const options=["bursary_officer","editor","viewer"].map(r=>
        `<option value="${r}" ${s.role===r?"selected":""}>${statusLabel(r)}</option>`).join("");
      return `<tr><td>${esc(s.full_name)}</td><td>${esc(s.user_id)}</td>
      <td>${s.role==="super_admin"?"Super Administrator":`<select data-role-id="${esc(s.user_id)}">${options}</select>`}</td>
      <td>${s.is_active?"Active":"Inactive"}</td><td>${s.role==="super_admin"?"Protected account":
      `<button class="btn btn-green" data-save-role="${esc(s.user_id)}" type="button">Save role</button>
      <button class="btn btn-outline" data-toggle-staff="${esc(s.user_id)}" data-active="${s.is_active}" type="button">${s.is_active?"Deactivate":"Activate"}</button>`}</td></tr>`;
    }).join("")||'<tr><td colspan="5">No staff profiles found.</td></tr>';
    body.querySelectorAll("[data-save-role]").forEach(btn=>btn.onclick=async()=>{
      const id=btn.dataset.saveRole;
      const role=body.querySelector(`[data-role-id="${id}"]`)?.value;
      const {error}=await db.from("staff_profiles").update({role}).eq("user_id",id);
      const msg=document.getElementById("staffDirectoryMessage");
      msg.textContent=error?error.message:"Staff role updated.";
      msg.className="form-message "+(error?"error":"success");
      if(!error) await loadStaff();
    });
    body.querySelectorAll("[data-toggle-staff]").forEach(btn=>btn.onclick=async()=>{
      const id=btn.dataset.toggleStaff, active=btn.dataset.active!=="true";
      if(!confirm(`${active?"Activate":"Deactivate"} this staff account?`)) return;
      const {error}=await db.from("staff_profiles").update({is_active:active}).eq("user_id",id);
      const msg=document.getElementById("staffDirectoryMessage");
      msg.textContent=error?error.message:`Staff account ${active?"activated":"deactivated"}.`;
      msg.className="form-message "+(error?"error":"success");
      if(!error) await loadStaff();
    });
  }
  const staffForm=document.getElementById("staffInviteForm");
  if(staffForm) staffForm.onsubmit=async e=>{
    e.preventDefault();
    const msg=document.getElementById("staffInviteMessage");
    const submit=staffForm.querySelector('button[type="submit"]');
    submit.disabled=true;msg.textContent="Sending invitation…";
    const fd=new FormData(staffForm);
    const {data,error}=await db.functions.invoke("invite-staff",{body:{
      email:String(fd.get("email")||"").trim(),full_name:String(fd.get("full_name")||"").trim(),
      role:String(fd.get("role")||"")
    }});
    msg.textContent=error?(error.message||"Invitation failed."):(data?.message||"Invitation sent.");
    msg.className="form-message "+(error?"error":"success");
    submit.disabled=false;
    if(!error){staffForm.reset();await loadStaff();}
  };
  document.getElementById("refreshStaff")?.addEventListener("click",loadStaff);

 await Promise.all([loadStats(),loadApps(),loadSettings(),isSuper?loadStaff():Promise.resolve()]);
});