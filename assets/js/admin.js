document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.runyenjesSupabase;if(!db){alert("Supabase configuration is missing.");location.href="admin.htm";return;}
 const {data:{session}}=await db.auth.getSession();if(!session){location.href="admin.htm";return;}
 const {data:profile,error}=await db.from("staff_profiles").select("*").eq("user_id",session.user.id).maybeSingle();
 if(error||!profile||!profile.is_active){await db.auth.signOut();location.href="admin.htm";return;}
 document.getElementById("adminEmail").textContent=profile.full_name||session.user.email;
 const isSuper=profile.role==="super_admin";
 const staffInfo=document.getElementById("staffRoleInfo");
 if(staffInfo)staffInfo.textContent=isSuper
  ?"You are signed in as Super Administrator. You can invite staff members and manage their access here."
  :"Your role is "+profile.role+". Staff account administration is restricted to the Super Administrator.";
 const staffNav=document.querySelector('[data-panel="staff"]');
 const contentNav=document.querySelector('[data-panel="content"]');
 if(!isSuper&&staffNav)staffNav.classList.add("hidden");
 if(!["super_admin","editor"].includes(profile.role)&&contentNav)contentNav.classList.add("hidden");

 // Staff management uses the exact fields written by the existing invite-staff Edge Function.
 async function loadStaff(){
  const box=document.getElementById("staffList");
  if(!box||!isSuper)return;
  box.innerHTML='<p>Loading staff accounts…</p>';
  const {data:staff,error}=await db.from("staff_profiles")
   .select("user_id,full_name,role,is_active")
   .order("full_name",{ascending:true});
  if(error){
   box.innerHTML=`<p class="form-message error">Could not load staff accounts: ${esc(error.message)}</p>`;
   return;
  }
  const rows=staff||[];
  if(!rows.length){box.innerHTML='<p>No staff profiles were found.</p>';return;}
  box.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Staff member</th><th>Role</th><th>Access status</th></tr></thead><tbody>${
   rows.map(s=>`<tr><td>${esc(s.full_name||"Unnamed staff member")}</td><td>${esc(statusLabel(s.role||""))}</td><td>${s.is_active?'<span class="application-status">Active</span>':'<span>Inactive</span>'}</td></tr>`).join("")
  }</tbody></table></div>`;
 }

 const inviteForm=document.getElementById("inviteStaffForm");
 if(inviteForm&&isSuper){
  inviteForm.onsubmit=async e=>{
   e.preventDefault();
   const button=document.getElementById("inviteStaffButton");
   const message=document.getElementById("inviteStaffMessage");
   const formData=new FormData(inviteForm);
   const payload={
    full_name:String(formData.get("full_name")||"").trim(),
    email:String(formData.get("email")||"").trim(),
    role:String(formData.get("role")||"").trim()
   };
   if(!payload.full_name||!payload.email||!payload.role){
    message.textContent="Enter the full name, email address and staff role.";
    message.className="form-message error";
    return;
   }
   button.disabled=true;
   button.textContent="Sending invitation…";
   message.textContent="";
   try{
    const {data,error}=await db.functions.invoke("invite-staff",{body:payload});
    if(error)throw error;
    if(!data||data.success!==true)throw new Error(data?.error||data?.message||"The invitation could not be completed.");
    message.textContent=data.message||"Staff invitation sent successfully.";
    message.className="form-message success";
    inviteForm.reset();
    await loadStaff();
   }catch(err){
    message.textContent=err?.message||"Could not send the staff invitation.";
    message.className="form-message error";
   }finally{
    button.disabled=false;
    button.textContent="Send Staff Invitation";
   }
  };
 }

 document.getElementById("logoutBtn").onclick=async()=>{await db.auth.signOut();location.href="admin.htm";};
 document.querySelectorAll(".side-link").forEach(btn=>btn.addEventListener("click",()=>{
  const panel=document.getElementById("panel-"+btn.dataset.panel);
  if(!panel||btn.classList.contains("hidden"))return;
  document.querySelectorAll(".side-link").forEach(x=>x.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll(".admin-panel").forEach(x=>x.classList.add("hidden"));
  panel.classList.remove("hidden");
  if(btn.dataset.panel==="staff"&&isSuper)loadStaff();
 }));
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

 // Public website content management (projects, progress updates and announcements).
 const mediaBucket=window.RUNYENJES_CONFIG.websiteMediaBucket||"website-media";
 const projectForm=document.getElementById("projectContentForm");
 const announcementForm=document.getElementById("announcementContentForm");
 const contentMessage=(id,message,isError=false)=>{const el=document.getElementById(id);el.textContent=message;el.className="form-message "+(isError?"error":"success");};
 const uploadWebsitePhoto=async(file,folder)=>{
  if(!file)return null;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Use a JPG, PNG or WebP image.");
  if(file.size>10*1024*1024)throw Error("Each website photo must be 10 MB or smaller.");
  const ext=file.name.split(".").pop().toLowerCase(),path=`${folder}/${crypto.randomUUID()}.${ext}`;
  const {error}=await db.storage.from(mediaBucket).upload(path,file,{contentType:file.type,upsert:false});
  if(error)throw error;
  return db.storage.from(mediaBucket).getPublicUrl(path).data.publicUrl;
 };
 async function loadManagedContent(){
  const [{data:projects,error:pe},{data:announcements,error:ae}]=await Promise.all([
   db.from("projects").select("*").order("created_at",{ascending:false}),
   db.from("announcements").select("*").order("created_at",{ascending:false})
  ]);
  const pbox=document.getElementById("adminProjectsList"),abox=document.getElementById("adminAnnouncementsList");
  pbox.innerHTML=pe?`<p class="form-message error">${esc(pe.message)}</p>`:(projects||[]).map(x=>`<div class="managed-content-item">${x.image_url?`<img src="${esc(x.image_url)}" alt="">`:""}<div class="managed-content-copy"><b>${esc(x.title)}</b><small>${esc(x.category||"Project")} · ${esc(x.status)} · ${x.published?"Published":"Draft"}</small><p>${esc(x.description||"")}</p></div><div class="managed-actions"><button class="btn btn-outline dark-outline" data-edit-project="${x.id}">Edit</button><button class="btn btn-danger" data-delete-project="${x.id}">Delete</button></div></div>`).join("")||"<p>No projects added yet.</p>";
  abox.innerHTML=ae?`<p class="form-message error">${esc(ae.message)}</p>`:(announcements||[]).map(x=>`<div class="managed-content-item">${x.image_url?`<img src="${esc(x.image_url)}" alt="">`:""}<div class="managed-content-copy"><b>${esc(x.title)}</b><small>${esc(x.category||"Announcement")} · ${x.published?"Published":"Draft"}</small><p>${esc(x.body||"")}</p></div><div class="managed-actions"><button class="btn btn-outline dark-outline" data-edit-announcement="${x.id}">Edit</button><button class="btn btn-danger" data-delete-announcement="${x.id}">Delete</button></div></div>`).join("")||"<p>No announcements added yet.</p>";
  pbox.querySelectorAll("[data-edit-project]").forEach(b=>b.onclick=()=>editProject((projects||[]).find(x=>x.id===b.dataset.editProject)));
  abox.querySelectorAll("[data-edit-announcement]").forEach(b=>b.onclick=()=>editAnnouncement((announcements||[]).find(x=>x.id===b.dataset.editAnnouncement)));
  pbox.querySelectorAll("[data-delete-project]").forEach(b=>b.onclick=()=>deleteContent("projects",b.dataset.deleteProject,"project"));
  abox.querySelectorAll("[data-delete-announcement]").forEach(b=>b.onclick=()=>deleteContent("announcements",b.dataset.deleteAnnouncement,"announcement"));
 }
 function editProject(x){if(!x)return;const f=projectForm;f.elements.namedItem("id").value=x.id;f.elements.namedItem("title").value=x.title||"";f.elements.namedItem("category").value=x.category||"";f.elements.namedItem("location").value=x.location||"";f.elements.namedItem("status").value=x.status||"planned";f.elements.namedItem("description").value=x.description||"";f.elements.namedItem("published").checked=!!x.published;document.getElementById("projectEditorTitle").textContent="Edit project update";document.getElementById("projectImagePreview").innerHTML=x.image_url?`<img src="${esc(x.image_url)}" alt="Current project photo"><small>Current photo (upload another to replace it)</small>`:"";f.scrollIntoView({behavior:"smooth",block:"center"});}
 function editAnnouncement(x){if(!x)return;const f=announcementForm;f.elements.namedItem("id").value=x.id;f.elements.namedItem("title").value=x.title||"";f.elements.namedItem("category").value=x.category||"";f.elements.namedItem("body").value=x.body||"";f.elements.namedItem("published").checked=!!x.published;document.getElementById("announcementEditorTitle").textContent="Edit announcement";document.getElementById("announcementImagePreview").innerHTML=x.image_url?`<img src="${esc(x.image_url)}" alt="Current announcement photo"><small>Current photo (upload another to replace it)</small>`:"";f.scrollIntoView({behavior:"smooth",block:"center"});}
 async function deleteContent(table,id,label){if(!confirm(`Delete this ${label}? This cannot be undone.`))return;const {error}=await db.from(table).delete().eq("id",id);if(error){alert(error.message);return;}await loadManagedContent();}
 function resetContentForm(form,titleId,defaultTitle,previewId){form.reset();form.elements.namedItem("id").value="";document.getElementById(titleId).textContent=defaultTitle;document.getElementById(previewId).innerHTML="";}
 document.getElementById("resetProjectForm").onclick=()=>resetContentForm(projectForm,"projectEditorTitle","Add a project update","projectImagePreview");
 document.getElementById("resetAnnouncementForm").onclick=()=>resetContentForm(announcementForm,"announcementEditorTitle","Add an announcement","announcementImagePreview");
 projectForm.onsubmit=async e=>{
  e.preventDefault();const button=projectForm.querySelector('[type="submit"]');button.disabled=true;
  try{const f=new FormData(projectForm),id=f.get("id")||null;let image_url=null;const file=f.get("photo");if(file?.size)image_url=await uploadWebsitePhoto(file,"projects");
   const row={title:String(f.get("title")).trim(),category:String(f.get("category")||"").trim()||null,location:String(f.get("location")||"").trim()||null,status:f.get("status"),description:String(f.get("description")).trim(),published:f.get("published")==="on"};
   if(image_url)row.image_url=image_url;
   const result=id?await db.from("projects").update(row).eq("id",id):await db.from("projects").insert(row);
   if(result.error)throw result.error;contentMessage("projectContentMessage","Project saved successfully.");resetContentForm(projectForm,"projectEditorTitle","Add a project update","projectImagePreview");await loadManagedContent();
  }catch(err){contentMessage("projectContentMessage",err.message||"Could not save project.",true);}finally{button.disabled=false;}
 };
 announcementForm.onsubmit=async e=>{
  e.preventDefault();const button=announcementForm.querySelector('[type="submit"]');button.disabled=true;
  try{const f=new FormData(announcementForm),id=f.get("id")||null;let image_url=null;const file=f.get("photo");if(file?.size)image_url=await uploadWebsitePhoto(file,"announcements");
   const published=f.get("published")==="on";
   const row={title:String(f.get("title")).trim(),category:String(f.get("category")||"").trim()||null,body:String(f.get("body")).trim(),published,published_at:published?new Date().toISOString():null};
   if(image_url)row.image_url=image_url;
   const result=id?await db.from("announcements").update(row).eq("id",id):await db.from("announcements").insert(row);
   if(result.error)throw result.error;contentMessage("announcementContentMessage","Announcement saved successfully.");resetContentForm(announcementForm,"announcementEditorTitle","Add an announcement","announcementImagePreview");await loadManagedContent();
  }catch(err){contentMessage("announcementContentMessage",err.message||"Could not save announcement.",true);}finally{button.disabled=false;}
 };
 await loadManagedContent();
 await Promise.all([loadStats(),loadApps(),loadSettings()]);
 if(isSuper)await loadStaff();
});