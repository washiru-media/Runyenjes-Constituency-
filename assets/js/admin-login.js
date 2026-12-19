document.addEventListener("DOMContentLoaded",()=>{
 const form=document.getElementById("loginForm"),msg=document.getElementById("loginMessage"),db=window.runyenjesSupabase;
 const say=(t,c="")=>{msg.textContent=t;msg.className="form-message "+c};
 if(!db){say("Supabase configuration is missing. Contact the site administrator.","error");return;}
 form.addEventListener("submit",async e=>{
  e.preventDefault();const b=form.querySelector("button");b.disabled=true;say("Signing in…");
  const f=new FormData(form),{data,error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});
  if(error){say("Sign in failed. Check your details or contact the Super Administrator.","error");b.disabled=false;return;}
  const {data:role,error:roleError}=await db.from("staff_profiles").select("role,full_name,is_active").eq("user_id",data.user.id).maybeSingle();
  if(roleError||!role||!role.is_active){await db.auth.signOut();say("This account is not authorised to access the administration portal.","error");b.disabled=false;return;}
  location.href="admin-dashboard.html";
 });
});