import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy");
const $=s=>document.querySelector(s);
const{data:{session},error:sessionError}=await sb.auth.getSession();if(sessionError||!session){location.replace("./index.html");throw Error("Authentication required");}
$("#current-session").textContent="This browser is signed in as "+(session.user.email||"your Smart Chat account")+".";
$("#sign-out-others").onclick=async()=>{if(!confirm("Sign out all other sessions for this account? This device will stay signed in."))return;const b=$("#sign-out-others");b.disabled=true;$("#device-status").textContent="Revoking other sessions…";const{error}=await sb.auth.signOut({scope:"others"});b.disabled=false;if(error){$("#device-status").className="of-error";$("#device-status").textContent=error.message;return;}$("#device-status").className="of-success";$("#device-status").textContent="Other refresh-token sessions have been revoked. Existing access tokens may remain valid until they expire.";};
