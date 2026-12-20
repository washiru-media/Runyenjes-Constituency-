document.addEventListener("DOMContentLoaded",()=>{
 // Lightweight, accessible scroll reveals; content loading and CMS queries remain unchanged.
 const revealTargets=()=>document.querySelectorAll(
  ".section-heading,.intro-grid,.education-copy,.education-visual,.bursary-info,.tracker,.news-grid article,.contact-band>div"
 );
 const setupReveal=()=>{
  const targets=[...revealTargets()];
  if(!targets.length||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  document.documentElement.classList.add("reveal-ready");
  targets.forEach((el,i)=>{
   el.setAttribute("data-reveal","");
   if(el.classList.contains("feature-card"))el.style.setProperty("--reveal-delay",`${(i%3)*90}ms`);
  });
  if(!("IntersectionObserver" in window)){targets.forEach(el=>el.classList.add("is-visible"));return;}
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target);}});
  },{threshold:.12,rootMargin:"0px 0px -35px 0px"});
  targets.forEach(el=>observer.observe(el));
 };
 setupReveal();

 const nav=document.getElementById("mainNav"),toggle=document.getElementById("menuToggle");
 toggle?.addEventListener("click",()=>nav.classList.toggle("open"));
 nav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>nav.classList.remove("open")));
 document.getElementById("year").textContent=new Date().getFullYear();
const config=window.RUNYENJES_CONFIG;

if(
 !window.runyenjesSupabase &&
 window.supabase?.createClient &&
 config?.supabaseUrl &&
 config?.supabaseAnonKey
){
 window.runyenjesSupabase=window.supabase.createClient(
  config.supabaseUrl,
  config.supabaseAnonKey
 );
}

const db=window.runyenjesSupabase;
const form=document.getElementById("bursaryForm");
const msg=document.getElementById("formMessage");
 const applicationPanel=document.getElementById("applicationPanel");
 const openApplication=()=>{applicationPanel?.classList.remove("hidden");applicationPanel?.setAttribute("aria-hidden","false");document.getElementById("openBursaryForm")?.setAttribute("aria-expanded","true");applicationPanel?.scrollIntoView({behavior:"smooth",block:"start"});};
 const closeApplication=()=>{applicationPanel?.classList.add("hidden");applicationPanel?.setAttribute("aria-hidden","true");document.getElementById("openBursaryForm")?.setAttribute("aria-expanded","false");document.getElementById("openBursaryForm")?.focus();};
 document.getElementById("openBursaryForm")?.addEventListener("click",openApplication);
 document.getElementById("closeBursaryForm")?.addEventListener("click",closeApplication);
 const say=(el,text,type="")=>{el.textContent=text;el.className="form-message "+type};
 if(!db){
 say(msg,"The online application service is temporarily unavailable. Please check the official notice for application arrangements.","error");

 const projectsBox=document.getElementById("projectCards");
 const newsBox=document.getElementById("newsCards");

 if(projectsBox)projectsBox.innerHTML='<p class="content-loading">Project updates are temporarily unavailable.</p>';
 if(newsBox)newsBox.innerHTML='<p class="content-loading">News and announcements are temporarily unavailable.</p>';
 }
 async function loadWindow(){
  const {data}=await db.from("bursary_settings").select("*").eq("id",1).maybeSingle();
  const box=document.getElementById("bursaryWindow");
  if(data){box.textContent=data.instructions|| (data.is_open?"Applications are currently open.":"Applications are currently closed.");
   const now=new Date(),opens=data.opens_at?new Date(data.opens_at):null,closes=data.closes_at?new Date(data.closes_at):null;
   const open= data.is_open && (!opens||now>=opens) && (!closes||now<=closes);
   form.querySelector("button[type=submit]").disabled=!open;
   if(!open)box.textContent=(data.instructions?data.instructions+" ":"")+(data.is_open?"The application period is not currently active.":"Applications are currently closed.");
  }
 }

 async function loadWebsiteContent(){
  const escHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const projectsBox=document.getElementById("projectCards"),newsBox=document.getElementById("newsCards");
  const [{data:projects,error:projectError},{data:news,error:newsError}]=await Promise.all([
   db.from("projects").select("id,title,category,description,location,status,image_url,created_at").eq("published",true).order("created_at",{ascending:false}),
   db.from("announcements").select("id,title,body,category,image_url,published_at,created_at").eq("published",true).order("published_at",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false})
  ]);
  if(projectError)projectsBox.innerHTML='<p class="content-loading">Project updates are temporarily unavailable.</p>';
  else projectsBox.innerHTML=(projects||[]).map((item,i)=>`<article class="feature-card" data-reveal style="--reveal-delay:${(i%3)*90}ms">${item.image_url?`<img class="content-photo" src="${escHtml(item.image_url)}" alt="${escHtml(item.title)}" loading="lazy">`:`<div class="placeholder-art art-${["one","two","three"][i%3]}">${String(i+1).padStart(2,"0")}</div>`}<div class="card-body"><span class="tag">${escHtml(item.category||"DEVELOPMENT")} · ${escHtml((item.status||"ongoing").replaceAll("_"," ").toUpperCase())}</span><h3>${escHtml(item.title)}</h3><p>${escHtml(item.description||"")}</p>${item.location?`<small class="content-location">${escHtml(item.location)}</small>`:""}</div></article>`).join("")||'<p class="content-loading">Project updates will be published here.</p>';
  if(newsError)newsBox.innerHTML='<p class="content-loading">Announcements are temporarily unavailable.</p>';
  else newsBox.innerHTML=(news||[]).map((item,i)=>`<article data-reveal style="--reveal-delay:${(i%3)*90}ms">${item.image_url?`<img class="content-photo news-photo" src="${escHtml(item.image_url)}" alt="${escHtml(item.title)}" loading="lazy">`:""}<span class="tag">${escHtml(item.category||"ANNOUNCEMENT")}</span><h3>${escHtml(item.title)}</h3><p>${escHtml(item.body)}</p><small class="content-date">${item.published_at||item.created_at?new Date(item.published_at||item.created_at).toLocaleDateString():""}</small></article>`).join("")||'<p class="content-loading">News and announcements will be published here.</p>';
 }
 if(db){
 loadWebsiteContent();
 loadWindow();
 }
form?.addEventListener("submit",async e=>{
  e.preventDefault();

  if(!db){
   say(msg,"The online application service is temporarily unavailable. Please try again later.","error");
   return;
  }

  const button=form.querySelector("button");
  button.disabled=true;
  button.textContent="Submitting securely…";
  try{
   const f=new FormData(form), id=crypto.randomUUID(), ref="RUN-BUR-"+new Date().getFullYear()+"-"+id.slice(0,8).toUpperCase();
   const docs=[...document.getElementById("documents").files];
   if(!docs.length||docs.length>5)throw Error("Upload between 1 and 5 supporting documents.");
   if(docs.some(x=>x.size>5*1024*1024))throw Error("Each document must be 5 MB or smaller.");
   const allowed=["application/pdf","image/jpeg","image/png"];
   if(docs.some(x=>!allowed.includes(x.type)))throw Error("Only PDF, JPG and PNG files are accepted.");
   const uploads=[];
   for(let i=0;i<docs.length;i++){
    const file=docs[i],ext=file.name.split(".").pop().toLowerCase(),path=`${id}/${i+1}-${crypto.randomUUID()}.${ext}`;
    const {error}=await db.storage.from(window.RUNYENJES_CONFIG.documentsBucket).upload(path,file,{contentType:file.type,upsert:false});
    if(error)throw error;uploads.push({storage_path:path,file_name:file.name,mime_type:file.type,size_bytes:file.size});
   }
   const payload={id,reference_number:ref,full_name:f.get("full_name").trim(),identity_number:f.get("identity_number").trim(),phone:f.get("phone").trim(),email:f.get("email")||null,ward:f.get("ward"),village:f.get("village").trim(),institution:f.get("institution").trim(),education_level:f.get("education_level"),study_year:f.get("study_year").trim(),admission_number:f.get("admission_number").trim(),guardian_name:f.get("guardian_name").trim(),guardian_phone:f.get("guardian_phone").trim(),need_statement:f.get("need_statement").trim(),status:"submitted"};
   const {error}=await db.from("bursary_applications").insert(payload);if(error)throw error;
   const {error:docError}=await db.from("bursary_documents").insert(uploads.map(x=>({...x,application_id:id})));
   if(docError)throw docError;
   form.reset();say(msg,`Application received. Your reference number is ${ref}. Save it to track your application.`,"success");
  }catch(err){say(msg,err.message||"We could not submit your application. Please try again.","error");}
  finally{button.disabled=false;button.textContent="Submit bursary application →";loadWindow();}
 });
 document.getElementById("trackForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),out=document.getElementById("trackResult");out.textContent="Checking…";
  const {data,error}=await db.rpc("track_bursary_application",{p_reference:f.get("reference").trim(),p_phone:f.get("phone").trim()});
  if(error||!data?.length){out.textContent="No matching application was found. Check the reference number and phone number.";return;}
  out.textContent=`Status: ${data[0].status.replaceAll("_"," ")}. Submitted: ${new Date(data[0].created_at).toLocaleDateString()}.`;
 });
});
