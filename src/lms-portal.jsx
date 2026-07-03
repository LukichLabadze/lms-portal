import { useState, useEffect, useRef, useCallback } from "react";

const BASE = "http://localhost:8080/api/v1";
let _token = null;
let _refreshToken = null;
function setTokens(t, r) { _token = t; _refreshToken = r; }
function clearTokens() { _token = null; _refreshToken = null; }

async function apiFetch(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  let res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (res.status === 401 && _refreshToken) {
    const ref = await fetch(`${BASE}/auth/refresh`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: _refreshToken }),
    });
    if (ref.ok) {
      const d = await ref.json(); setTokens(d.token, d.refreshToken);
      headers["Authorization"] = `Bearer ${_token}`;
      res = await fetch(`${BASE}${path}`, { ...opts, headers });
    } else { clearTokens(); window.location.reload(); return; }
  }
  if (res.status === 204) return null;
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || `Error ${res.status}`);
  return json;
}

const api = {
  login: (email, password) => apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (body) => apiFetch("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  logout: () => apiFetch("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken: _refreshToken }) }),
  me: () => apiFetch("/users/me"),
  updateMe: (body) => apiFetch("/users/me", { method: "PUT", body: JSON.stringify(body) }),
  myCourses: () => apiFetch("/users/me/courses"),
  myGrades: () => apiFetch("/users/me/grades"),
  myNotifications: (unreadOnly) => apiFetch(`/users/me/notifications?unreadOnly=${!!unreadOnly}&page=0&size=50`),
  markNotifRead: (id) => apiFetch(`/users/me/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotifsRead: () => apiFetch("/users/me/notifications/read-all", { method: "PUT" }),
  getPosts: (courseId) => apiFetch(`/courses/${courseId}/posts?page=0&size=50`),
  createAnnouncement: (cid, body) => apiFetch(`/courses/${cid}/posts/announcements`, { method: "POST", body: JSON.stringify(body) }),
  createAssignment: (cid, body) => apiFetch(`/courses/${cid}/posts/assignments`, { method: "POST", body: JSON.stringify(body) }),
  createQuiz: (cid, body) => apiFetch(`/courses/${cid}/posts/quizzes`, { method: "POST", body: JSON.stringify(body) }),
  createMaterial: (cid, body) => apiFetch(`/courses/${cid}/posts/materials`, { method: "POST", body: JSON.stringify(body) }),
  deletePost: (cid, pid) => apiFetch(`/courses/${cid}/posts/${pid}`, { method: "DELETE" }),
  getComments: (cid, pid) => apiFetch(`/courses/${cid}/posts/${pid}/comments?page=0&size=50`),
  addComment: (cid, pid, body) => apiFetch(`/courses/${cid}/posts/${pid}/comments`, { method: "POST", body: JSON.stringify({ body }) }),
  deleteComment: (cid, pid, cmid) => apiFetch(`/courses/${cid}/posts/${pid}/comments/${cmid}`, { method: "DELETE" }),
  submitQuiz: (cid, pid, body) => apiFetch(`/courses/${cid}/posts/${pid}/submissions/quiz`, { method: "POST", body: JSON.stringify(body) }),
  getSubmissions: (cid, pid) => apiFetch(`/courses/${cid}/posts/${pid}/submissions?page=0&size=100`),
  gradeSubmission: (cid, pid, sid, body) => apiFetch(`/courses/${cid}/posts/${pid}/submissions/${sid}/grade`, { method: "PUT", body: JSON.stringify(body) }),
  courseRoster: (id) => apiFetch(`/courses/${id}/enrollments?page=0&size=100`),
  createCourse: (body) => apiFetch("/courses", { method: "POST", body: JSON.stringify(body) }),
  browseCourses: (search) => apiFetch(`/directory/courses?search=${encodeURIComponent(search || "")}&page=0&size=50`),
  activeSemesters: () => apiFetch("/semesters/active"),
};

const C = { navy: "#2d3e50", blue: "#3b6fd4", bg: "#f3f4f6", border: "#e5e7eb", text: "#111827", sub: "#6b7280", red: "#ef4444", green: "#22c55e", orange: "#f59e0b" };
const COLORS = ["#3b6fd4","#7c3aed","#0d9488","#dc2626","#b45309","#6d28d9","#166534","#0e7490","#0369a1","#9333ea"];
const cc = (s) => COLORS[(s?.charCodeAt(0) || 0) % COLORS.length];
const PTB = { ASSIGNMENT:"#dbeafe",MATERIAL:"#d1fae5",ANNOUNCEMENT:"#fef3c7",QUIZ:"#ede9fe",EXAM:"#fee2e2",DISCUSSION:"#f0fdf4" };
const PTC = { ASSIGNMENT:"#1d4ed8",MATERIAL:"#065f46",ANNOUNCEMENT:"#b45309",QUIZ:"#6d28d9",EXAM:"#dc2626",DISCUSSION:"#15803d" };
const PTI = { ASSIGNMENT:"📋",MATERIAL:"📄",ANNOUNCEMENT:"📢",QUIZ:"⭐",EXAM:"📝",DISCUSSION:"💬" };

function fmtDate(dt) { return dt ? new Date(dt).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) : ""; }
function fmtDT(dt) { return dt ? new Date(dt).toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : ""; }
function ago(dt) {
  if (!dt) return ""; const m = Math.floor((Date.now()-new Date(dt))/60000);
  return m<1?"Just now":m<60?`${m}m ago`:m<1440?`${Math.floor(m/60)}h ago`:fmtDate(dt);
}

function useApi(fn, deps=[]) {
  const [data,setData]=useState(null); const [loading,setLoading]=useState(true); const [error,setError]=useState(null);
  const load=useCallback(async()=>{ setLoading(true);setError(null); try{setData(await fn());}catch(e){setError(e.message);}finally{setLoading(false); } },[...deps]);
  useEffect(()=>{load();},[load]);
  return {data,loading,error,reload:load};
}

function Avatar({name="?",size=32,color,url}){
  if(url) return <img src={url} alt={name} style={{width:size,height:size,borderRadius:"50%",objectFit:"cover",flexShrink:0}} />;
  const i=name.split(" ").filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  return <div style={{width:size,height:size,borderRadius:"50%",background:color||cc(name),display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:size*.36,fontWeight:700,flexShrink:0}}>{i}</div>;
}
function Badge({label,color="#e5e7eb",textColor="#374151",style={}}){
  return <span style={{display:"inline-block",padding:"1px 8px",borderRadius:4,fontSize:11,fontWeight:600,background:color,color:textColor,...style}}>{label}</span>;
}
function TypeBadge({type}){
  const m={LAB:{bg:"#dbeafe",c:"#1d4ed8",l:"Lab"},LECTURE:{bg:"#ede9fe",c:"#6d28d9",l:"Lecture"},PRACTICAL:{bg:"#d1fae5",c:"#065f46",l:"Practical"}};
  const s=m[type?.toUpperCase()]||{bg:"#f3f4f6",c:"#374151",l:type||""};
  return <Badge label={s.l} color={s.bg} textColor={s.c} />;
}
function Modal({title,onClose,children,width=500}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000}}>
      <div style={{background:"#fff",borderRadius:12,width,maxWidth:"95vw",maxHeight:"90vh",overflow:"auto",boxShadow:"0 20px 60px rgba(0,0,0,0.25)"}}>
        <div style={{background:C.navy,color:"#fff",padding:"14px 20px",borderRadius:"12px 12px 0 0",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <span style={{fontWeight:600,fontSize:15}}>{title}</span>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:16}}>×</button>
        </div>
        <div style={{padding:24}}>{children}</div>
      </div>
    </div>
  );
}
function Inp({label,placeholder,value,onChange,type="text",disabled,required}){
  return(
    <div style={{marginBottom:14}}>
      {label&&<div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:5,letterSpacing:.5,textTransform:"uppercase"}}>{label}{required?" *":""}</div>}
      <input type={type} value={value||""} onChange={e=>onChange&&onChange(e.target.value)} placeholder={placeholder} disabled={disabled}
        style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none",background:disabled?"#f9fafb":"#fff",color:disabled?C.sub:C.text,boxSizing:"border-box"}}/>
    </div>
  );
}
function Btn({children,onClick,variant="primary",style={},disabled,loading}){
  const s={primary:{background:C.navy,color:"#fff",border:"none"},secondary:{background:"#fff",color:C.text,border:`1px solid ${C.border}`},green:{background:"#22c55e",color:"#fff",border:"none"},blue:{background:C.blue,color:"#fff",border:"none"},danger:{background:"#fef2f2",color:C.red,border:"1px solid #fecaca"}};
  return <button onClick={onClick} disabled={disabled||loading} style={{padding:"8px 18px",borderRadius:7,fontSize:14,fontWeight:600,cursor:disabled||loading?"not-allowed":"pointer",...s[variant],opacity:disabled||loading?.6:1,...style}}>{loading?"...":children}</button>;
}
function Spin(){return <div style={{display:"flex",justifyContent:"center",padding:40,color:C.sub}}>Loading...</div>;}
function Err({msg,onRetry}){return <div style={{padding:24,textAlign:"center",color:C.red}}>{msg}{onRetry&&<><br/><Btn variant="secondary" onClick={onRetry} style={{marginTop:8}}>Retry</Btn></>}</div>;}

function LoginPage({onLogin}){
  const [tab,setTab]=useState("signin");
  const [email,setEmail]=useState(""); const [pass,setPass]=useState(""); const [showP,setShowP]=useState(false);
  const [err,setErr]=useState(""); const [loading,setLoading]=useState(false);
  const [fn,setFn]=useState(""); const [ln,setLn]=useState(""); const [uid,setUid]=useState(""); const [re,setRe]=useState(""); const [rp,setRp]=useState(""); const [rp2,setRp2]=useState("");

  const doLogin=async()=>{
    if(!email||!pass){setErr("Please fill in all fields");return;}
    setLoading(true);setErr("");
    try{ const r=await api.login(email,pass); setTokens(r.token,r.refreshToken); onLogin(await api.me()); }
    catch(e){setErr(e.message);}finally{setLoading(false);}
  };
  const doReg=async()=>{
    if(!fn||!ln||!uid||!re||!rp){setErr("Please fill in all fields");return;}
    if(rp!==rp2){setErr("Passwords do not match");return;}
    if(rp.length<8){setErr("Password must be at least 8 characters");return;}
    setLoading(true);setErr("");
    try{ const r=await api.register({firstName:fn,lastName:ln,email:re,password:rp,universityId:uid}); setTokens(r.token,r.refreshToken); onLogin(await api.me()); }
    catch(e){setErr(e.message);}finally{setLoading(false);}
  };

  const inp=(ph,v,sv,t="text")=><input type={t} placeholder={ph} value={v} onChange={e=>sv(e.target.value)} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 12px",fontSize:14,outline:"none",boxSizing:"border-box",marginBottom:12}}/>;

  return(
    <div style={{minHeight:"100vh",background:"linear-gradient(135deg,#2d3e50 0%,#3b6fd4 100%)",display:"flex",alignItems:"center",justifyContent:"center",position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",top:-80,right:-80,width:320,height:320,borderRadius:"50%",background:"rgba(255,255,255,0.06)"}}/>
      <div style={{position:"absolute",bottom:-100,left:-100,width:360,height:360,borderRadius:"50%",background:"rgba(255,255,255,0.06)"}}/>
      <div style={{width:400,background:"#fff",borderRadius:16,overflow:"hidden",boxShadow:"0 24px 80px rgba(0,0,0,0.3)"}}>
        <div style={{background:C.navy,padding:"28px 0 20px",textAlign:"center"}}>
          <div style={{width:44,height:44,borderRadius:10,background:"rgba(255,255,255,0.15)",margin:"0 auto 12px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22}}>🎓</div>
          <div style={{color:"#fff",fontWeight:700,fontSize:18}}>University Portal</div>
          <div style={{color:"rgba(255,255,255,0.6)",fontSize:12,marginTop:3}}>Exact and Natural Sciences Faculty</div>
        </div>
        <div style={{display:"flex",borderBottom:`1px solid ${C.border}`}}>
          {[["signin","Sign In"],["register","Register"]].map(([t,l])=>(
            <button key={t} onClick={()=>{setTab(t);setErr("");}} style={{flex:1,padding:"12px 0",border:"none",background:"none",fontWeight:600,fontSize:14,cursor:"pointer",color:tab===t?C.text:C.sub,borderBottom:tab===t?`2px solid ${C.navy}`:"2px solid transparent"}}>{l}</button>
          ))}
        </div>
        <div style={{padding:"24px 28px 20px"}}>
          {err&&<div style={{background:"#fef2f2",color:C.red,borderRadius:7,padding:"8px 12px",marginBottom:14,fontSize:13}}>{err}</div>}
          {tab==="signin"?(
            <>
              <div style={{fontWeight:700,fontSize:20,marginBottom:4}}>Welcome back</div>
              <div style={{color:C.sub,fontSize:13,marginBottom:20}}>Sign in with your university credentials</div>
              <div style={{position:"relative",marginBottom:12}}>
                <input placeholder="University email" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doLogin()}
                  style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 12px",fontSize:14,outline:"none",boxSizing:"border-box"}}/>
              </div>
              <div style={{position:"relative",marginBottom:6}}>
                <input type={showP?"text":"password"} placeholder="Password" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doLogin()}
                  style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 36px 9px 12px",fontSize:14,outline:"none",boxSizing:"border-box"}}/>
                <button onClick={()=>setShowP(!showP)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:C.sub}}>👁</button>
              </div>
              <div style={{textAlign:"right",marginBottom:18}}><span style={{color:C.blue,fontSize:13,cursor:"pointer"}}>Forgot password?</span></div>
              <button onClick={doLogin} disabled={loading} style={{width:"100%",background:C.navy,color:"#fff",border:"none",borderRadius:8,padding:"12px 0",fontSize:15,fontWeight:700,cursor:"pointer",opacity:loading?.7:1}}>{loading?"Signing in...":"Sign In"}</button>
              <div style={{textAlign:"center",marginTop:16,fontSize:13,color:C.sub}}>Don't have an account? <span onClick={()=>setTab("register")} style={{fontWeight:700,color:C.text,cursor:"pointer"}}>Register</span></div>
            </>
          ):(
            <>
              <div style={{fontWeight:700,fontSize:20,marginBottom:4}}>Create an account</div>
              <div style={{color:C.sub,fontSize:13,marginBottom:20}}>Register with your university details</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:0}}>
                <input placeholder="First name" value={fn} onChange={e=>setFn(e.target.value)} style={{border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 12px",fontSize:14,outline:"none",marginBottom:12}}/>
                <input placeholder="Last name" value={ln} onChange={e=>setLn(e.target.value)} style={{border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 12px",fontSize:14,outline:"none",marginBottom:12}}/>
              </div>
              {inp("University ID",uid,setUid)}
              {inp("University email",re,setRe,"email")}
              <div style={{position:"relative",marginBottom:12}}>
                <input type={showP?"text":"password"} placeholder="Password (min 8 chars)" value={rp} onChange={e=>setRp(e.target.value)}
                  style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:7,padding:"9px 36px 9px 12px",fontSize:14,outline:"none",boxSizing:"border-box"}}/>
                <button onClick={()=>setShowP(!showP)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:C.sub}}>👁</button>
              </div>
              {inp("Confirm password",rp2,setRp2,"password")}
              <button onClick={doReg} disabled={loading} style={{width:"100%",background:C.navy,color:"#fff",border:"none",borderRadius:8,padding:"12px 0",fontSize:15,fontWeight:700,cursor:"pointer",opacity:loading?.7:1,marginBottom:0}}>{loading?"Creating account...":"Create Account"}</button>
              <div style={{textAlign:"center",marginTop:16,fontSize:13,color:C.sub}}>Already have an account? <span onClick={()=>setTab("signin")} style={{fontWeight:700,color:C.text,cursor:"pointer"}}>Sign In</span></div>
            </>
          )}
        </div>
        <div style={{textAlign:"center",padding:"12px 0",fontSize:11,color:C.sub,borderTop:`1px solid ${C.border}`}}>© 2026 University Portal · All rights reserved</div>
      </div>
    </div>
  );
}

function TopNav({me,navItems,activePage,onNav,onProfile,notifCount}){
  return(
    <div style={{background:C.navy,display:"flex",alignItems:"center",padding:"0 20px",height:48,gap:24,flexShrink:0}}>
      <div style={{width:32,height:32,borderRadius:"50%",background:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>🎓</div>
      {navItems.map(n=>(
        <button key={n.key} onClick={()=>onNav(n.key)} style={{background:"none",border:"none",color:activePage===n.key?"#fff":"rgba(255,255,255,0.6)",cursor:"pointer",fontSize:13,fontWeight:activePage===n.key?600:400,borderBottom:activePage===n.key?"2px solid #fff":"2px solid transparent",padding:"14px 0"}}>{n.label}</button>
      ))}
      <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:14}}>
        <span style={{color:"rgba(255,255,255,0.7)",fontSize:13}}>EN</span>
        <div style={{position:"relative"}}>
          <span style={{color:"rgba(255,255,255,0.7)",fontSize:18}}>🔔</span>
          {notifCount>0&&<span style={{position:"absolute",top:-4,right:-6,background:C.red,color:"#fff",borderRadius:10,fontSize:10,fontWeight:700,padding:"0 4px",minWidth:16,textAlign:"center"}}>{notifCount}</span>}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer"}} onClick={onProfile}>
          <Avatar name={`${me?.firstName} ${me?.lastName}`} size={30} url={me?.profilePictureUrl}/>
          <span style={{color:"#fff",fontSize:13}}>{me?.firstName} {me?.lastName}</span>
        </div>
      </div>
    </div>
  );
}

function Sidebar({items,activePage,onNav,inCourse,onBack,courseTab,setCourseTab}){
  return(
    <div style={{width:155,background:C.navy,color:"#fff",display:"flex",flexDirection:"column",flexShrink:0}}>
      {inCourse?(
        <>
          <div style={{padding:"14px 14px 8px",borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
            <button onClick={onBack} style={{background:"none",border:"none",color:"rgba(255,255,255,0.7)",cursor:"pointer",fontSize:13,padding:0}}>← My Courses</button>
          </div>
          <div style={{padding:"8px 0"}}>
            {["Stream","Classwork","Students"].map(t=>(
              <button key={t} onClick={()=>setCourseTab(t)} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",width:"100%",background:courseTab===t?"rgba(255,255,255,0.15)":"none",border:"none",color:"#fff",cursor:"pointer",fontSize:13,textAlign:"left"}}>
                <span>{t==="Stream"?"💬":t==="Classwork"?"📋":"👥"}</span>{t}
              </button>
            ))}
          </div>
        </>
      ):(
        <div style={{padding:"16px 0 8px"}}>
          {items.map(n=>(
            <button key={n.key} onClick={()=>onNav(n.key)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 14px",width:"100%",background:activePage===n.key?"rgba(255,255,255,0.15)":"none",border:"none",color:"#fff",cursor:"pointer",fontSize:13,textAlign:"left"}}>
              <span style={{display:"flex",alignItems:"center",gap:8}}><span>{n.icon}</span>{n.label}</span>
              {n.badge>0&&<span style={{background:C.blue,borderRadius:10,padding:"1px 7px",fontSize:11,fontWeight:700}}>{n.badge}</span>}
            </button>
          ))}
        </div>
      )}
      <div style={{marginTop:"auto",padding:"12px 14px",borderTop:"1px solid rgba(255,255,255,0.1)",fontSize:20,color:"rgba(255,255,255,0.3)"}}>‹</div>
    </div>
  );
}

function CoursesBoard({onOpen}){
  const {data:courses,loading,error,reload}=useApi(()=>api.myCourses());
  const [filter,setFilter]=useState("All");
  if(loading) return <Spin/>;
  if(error) return <Err msg={error} onRetry={reload}/>;
  const list=courses||[];
  const faculties=["All",...new Set(list.map(c=>c.faculty).filter(Boolean))];
  const filtered=filter==="All"?list:list.filter(c=>c.faculty===filter);
  return(
    <div style={{padding:"24px 28px"}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:16}}>
        <div>
          <div style={{color:C.sub,fontSize:13,marginBottom:4}}>ⓘ Information Board</div>
          <h1 style={{margin:"0 0 8px",fontSize:22,fontWeight:700}}>My Courses</h1>
          <span style={{fontSize:13,color:C.sub}}><span style={{color:C.green}}>●</span> <b style={{color:C.text}}>{list.length}</b> Enrolled</span>
        </div>
        <span style={{fontSize:13,color:C.sub}}>🏫 {list[0]?.semesterName||"Current Semester"}</span>
      </div>
      <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        {faculties.map(f=>(
          <button key={f} onClick={()=>setFilter(f)} style={{padding:"5px 14px",borderRadius:20,border:`1px solid ${filter===f?C.navy:C.border}`,background:filter===f?C.navy:"#fff",color:filter===f?"#fff":C.text,fontSize:13,cursor:"pointer",fontWeight:filter===f?600:400}}>{f}</button>
        ))}
      </div>
      {filtered.length===0?(<div style={{textAlign:"center",padding:"60px 0",color:C.sub}}><div style={{fontSize:40,marginBottom:10}}>📚</div><div>No courses enrolled yet</div></div>):(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:16}}>
          {filtered.map(c=><CourseCard key={c.id} course={c} onClick={()=>onOpen(c)}/>)}
        </div>
      )}
    </div>
  );
}

function CourseCard({course,onClick,isProf}){
  const color=cc(course.title);
  const type=course.sections?.[0]?.type||"LECTURE";
  return(
    <div onClick={onClick} style={{background:"#fff",borderRadius:12,overflow:"hidden",boxShadow:"0 1px 4px rgba(0,0,0,0.08)",cursor:"pointer",border:`1px solid ${C.border}`,transition:"transform 0.15s"}} onMouseOver={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseOut={e=>e.currentTarget.style.transform="translateY(0)"}>
      <div style={{background:color,padding:"16px 14px 14px",minHeight:80,position:"relative"}}>
        <TypeBadge type={type}/>
        <div style={{color:"#fff",fontWeight:700,fontSize:15,marginTop:8}}>{course.title}</div>
        <div style={{color:"rgba(255,255,255,0.75)",fontSize:11}}>{course.semesterName}</div>
        {isProf&&<button onClick={e=>e.stopPropagation()} style={{position:"absolute",top:10,right:10,background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:"50%",width:22,height:22,cursor:"pointer",fontSize:14}}>×</button>}
      </div>
      <div style={{padding:"12px 14px"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
          <Avatar name={course.professorName||"Prof"} size={28}/>
          <div><div style={{fontWeight:600,fontSize:13}}>{course.professorName}</div><div style={{fontSize:11,color:C.sub}}>{course.faculty}</div></div>
        </div>
        <div style={{fontSize:12,color:C.sub,marginTop:4}}>📚 {course.credits} credits</div>
      </div>
    </div>
  );
}

function NotificationsPage(){
  const {data,loading,error,reload}=useApi(()=>api.myNotifications());
  const notifs=data?.content||[];
  const markRead=async(id)=>{ try{await api.markNotifRead(id);reload();}catch{} };
  const markAll=async()=>{ try{await api.markAllNotifsRead();reload();}catch{} };
  if(loading) return <Spin/>;
  if(error) return <Err msg={error} onRetry={reload}/>;
  return(
    <div style={{padding:"24px 28px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <div><div style={{color:C.sub,fontSize:13,marginBottom:4}}>ⓘ Information Board</div><h1 style={{margin:0,fontSize:22,fontWeight:700}}>Notifications</h1></div>
        {notifs.some(n=>!n.isRead)&&<Btn variant="secondary" onClick={markAll}>Mark all as read</Btn>}
      </div>
      {notifs.length===0?(<div style={{textAlign:"center",padding:"60px 0",color:C.sub}}><div style={{fontSize:40,marginBottom:10}}>🔔</div><div>No notifications yet</div></div>):(
        <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,overflow:"hidden"}}>
          {notifs.map((n,i)=>(
            <div key={n.id} onClick={()=>!n.isRead&&markRead(n.id)} style={{display:"flex",gap:14,padding:"14px 16px",borderBottom:i<notifs.length-1?`1px solid ${C.border}`:"none",cursor:n.isRead?"default":"pointer",background:n.isRead?"#fff":"#f0f7ff"}}>
              {!n.isRead&&<div style={{width:8,height:8,borderRadius:"50%",background:C.blue,flexShrink:0,marginTop:4}}/>}
              {n.isRead&&<div style={{width:8}}/>}
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:n.isRead?400:600}}>{n.message}</div><div style={{fontSize:12,color:C.sub,marginTop:3}}>{ago(n.createdAt)}</div></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CourseStream({course,onOpen,isProf,me}){
  const {data,loading,error,reload}=useApi(()=>api.getPosts(course.id),[course.id]);
  const posts=data?.content||[];
  const color=cc(course.title);
  const byWeek=posts.reduce((a,p)=>{ const w=p.week||0; if(!a[w])a[w]=[]; a[w].push(p); return a; },{});
  const weeks=Object.keys(byWeek).sort((a,b)=>b-a);
  if(loading) return <Spin/>;
  if(error) return <Err msg={error} onRetry={reload}/>;
  return(
    <div style={{display:"flex"}}>
      <div style={{flex:1,overflow:"auto"}}>
        <div style={{background:`linear-gradient(135deg,${color} 0%,${color}cc 100%)`,padding:"24px 28px 20px",color:"#fff"}}>
          <div style={{marginBottom:8}}><TypeBadge type={course.sections?.[0]?.type||"LECTURE"}/></div>
          <h1 style={{margin:"0 0 4px",fontSize:26,fontWeight:700}}>{course.title}</h1>
          <div style={{fontSize:13,opacity:.85}}>{course.semesterName}</div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginTop:14}}>
            <Avatar name={course.professorName||"Prof"} size={34}/>
            <div><div style={{fontWeight:600}}>{course.professorName}</div><div style={{fontSize:12,opacity:.75}}>Course Instructor</div></div>
          </div>
        </div>
        <div style={{padding:"24px 28px"}}>
          {weeks.length===0&&<div style={{textAlign:"center",padding:"40px 0",color:C.sub}}>No posts yet</div>}
          {weeks.map(week=>(
            <div key={week} style={{marginBottom:24}}>
              <div style={{fontSize:12,fontWeight:600,color:C.sub,marginBottom:12}}>Week {week}</div>
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {byWeek[week].map(post=><StreamCard key={post.id} post={post} onClick={()=>onOpen(post)} isProf={isProf} courseId={course.id} onDelete={reload}/>)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{width:220,padding:"20px 16px",background:"#fff",borderLeft:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{fontSize:13,fontWeight:600,marginBottom:12}}>Course Info</div>
        <div style={{fontSize:13,color:C.sub,marginBottom:6}}>📚 Credits <b style={{color:C.text,float:"right"}}>{course.credits}</b></div>
        <div style={{fontSize:13,color:C.sub,marginBottom:6}}>📅 Semester <b style={{color:C.text,float:"right",fontSize:11}}>{course.semesterName}</b></div>
        {posts.filter(p=>p.dueDate&&new Date(p.dueDate)>new Date()).length>0&&(
          <>
            <div style={{fontSize:13,fontWeight:600,marginBottom:10,marginTop:16}}>Upcoming</div>
            {posts.filter(p=>p.dueDate&&new Date(p.dueDate)>new Date()).slice(0,3).map(p=>(
              <div key={p.id} style={{marginBottom:10}}><div style={{fontSize:13,fontWeight:600}}>{p.title}</div><div style={{fontSize:11,color:C.red}}>Due {fmtDate(p.dueDate)}</div></div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function StreamCard({post,onClick,isProf,courseId,onDelete}){
  const del=async(e)=>{ e.stopPropagation(); if(!window.confirm("Delete this post?"))return; try{await api.deletePost(courseId,post.id);onDelete?.();}catch(e){alert(e.message);} };
  return(
    <div onClick={onClick} style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:16,cursor:"pointer"}} onMouseOver={e=>e.currentTarget.style.borderColor=C.blue} onMouseOut={e=>e.currentTarget.style.borderColor=C.border}>
      <div style={{display:"flex",gap:14}}>
        <div style={{width:36,height:36,borderRadius:8,background:PTB[post.type]||"#f3f4f6",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><span style={{fontSize:18}}>{PTI[post.type]||"📋"}</span></div>
        <div style={{flex:1}}>
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4}}>
            <Badge label={post.type} color={PTB[post.type]} textColor={PTC[post.type]}/>
            {post.dueDate&&<span style={{color:C.red,fontSize:12,fontWeight:600}}>Due {fmtDT(post.dueDate)}</span>}
            <span style={{fontSize:12,color:C.sub,marginLeft:"auto"}}>{fmtDate(post.createdAt)}</span>
            {isProf&&<button onClick={del} style={{background:"#fee2e2",border:"none",color:C.red,borderRadius:4,padding:"2px 8px",fontSize:12,cursor:"pointer"}}>Delete</button>}
          </div>
          <div style={{fontWeight:600,fontSize:14,marginBottom:4}}>{post.title}</div>
          <div style={{fontSize:13,color:C.sub,lineHeight:1.5}}>{post.body?.slice(0,150)}{post.body?.length>150?"...":""}</div>
          <div style={{display:"flex",gap:14,marginTop:10,fontSize:12,color:C.sub}}>
            {post.attachments?.length>0&&<span>📎 {post.attachments.length} attachment{post.attachments.length>1?"s":""}</span>}
            {post.maxPoints&&<span>⭐ {post.maxPoints} pts</span>}
            {post.timeLimitMinutes&&<span>⏱ {post.timeLimitMinutes} min</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemDetail({post,course,onBack,isProf,me,onStartQuiz}){
  const {data:cd,loading:cl,reload:rc}=useApi(()=>api.getComments(course.id,post.id),[course.id,post.id]);
  const comments=cd?.content||[];
  const [comment,setComment]=useState(""); const [posting,setPosting]=useState(false);
  const postCmt=async()=>{
    if(!comment.trim())return; setPosting(true);
    try{await api.addComment(course.id,post.id,comment);setComment("");rc();}
    catch(e){alert(e.message);}finally{setPosting(false);}
  };
  return(
    <div style={{display:"flex",padding:"24px 28px",gap:24}}>
      <div style={{flex:1}}>
        <button onClick={onBack} style={{background:"none",border:"none",color:C.blue,cursor:"pointer",fontSize:13,marginBottom:16}}>← Back to Stream</button>
        <div style={{background:"#3b6fd4",borderRadius:12,padding:"20px 24px",color:"#fff",display:"flex",alignItems:"center",gap:16,marginBottom:20}}>
          <div style={{width:42,height:42,borderRadius:10,background:"rgba(255,255,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22}}>{PTI[post.type]}</div>
          <div><div style={{fontSize:12,opacity:.8,textTransform:"uppercase",fontWeight:600}}>{post.type}</div><div style={{fontSize:20,fontWeight:700}}>{post.title}</div></div>
        </div>
        <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:20,marginBottom:16}}>
          <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:14}}>
            <Avatar name={post.authorName||"Prof"} size={32}/>
            <span style={{fontWeight:600}}>{post.authorName}</span>
            <span style={{color:C.sub,fontSize:12}}>· Posted {fmtDate(post.createdAt)}</span>
            {post.dueDate&&<Badge label={`Due ${fmtDT(post.dueDate)}`} color="#fee2e2" textColor={C.red}/>}
            {post.maxPoints&&<Badge label={`${post.maxPoints} pts`} color="#d1fae5" textColor="#065f46"/>}
          </div>
          <p style={{color:C.text,lineHeight:1.6,margin:"0 0 16px"}}>{post.body}</p>
          {post.attachments?.length>0&&(
            <div>
              <div style={{fontWeight:600,fontSize:13,marginBottom:10}}>ATTACHMENTS</div>
              <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
                {post.attachments.map(a=>(
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{display:"flex",alignItems:"center",gap:8,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 14px",fontSize:13,textDecoration:"none",color:C.text}}>
                    <span style={{background:"#fee2e2",color:"#dc2626",borderRadius:4,padding:"2px 5px",fontSize:10,fontWeight:700}}>{a.originalFileName?.split(".").pop()?.toUpperCase()}</span>
                    <span>{a.originalFileName}</span>
                    <span style={{color:C.sub,fontSize:11}}>· {Math.round((a.sizeBytes||0)/1024)}KB</span>
                  </a>
                ))}
              </div>
            </div>
          )}
          {isProf&&<div style={{marginTop:16}}><div style={{fontWeight:600,fontSize:13,marginBottom:8}}>Upload Resources</div><div style={{border:`2px dashed ${C.border}`,borderRadius:8,padding:28,textAlign:"center",color:C.sub,fontSize:13}}>📤 Click to upload files</div></div>}
        </div>
        <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:20}}>
          <div style={{fontWeight:600,marginBottom:16}}>Comments ({comments.length})</div>
          {cl?<Spin/>:comments.map(c=>(
            <div key={c.id} style={{display:"flex",gap:12,marginBottom:16}}>
              <Avatar name={c.authorName} size={32} url={c.authorProfilePictureUrl}/>
              <div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <span style={{fontWeight:600,fontSize:13}}>{c.authorName}</span>
                  {c.authorId===course.professorId&&<Badge label="INSTRUCTOR" color="#dbeafe" textColor="#1d4ed8"/>}
                  <span style={{color:C.sub,fontSize:12}}>{ago(c.createdAt)}</span>
                </div>
                <div style={{fontSize:14,color:C.text,marginTop:3}}>{c.body}</div>
              </div>
            </div>
          ))}
          <div style={{display:"flex",gap:10,alignItems:"center",marginTop:8}}>
            <Avatar name={`${me?.firstName} ${me?.lastName}`} size={30} url={me?.profilePictureUrl}/>
            <input value={comment} onChange={e=>setComment(e.target.value)} placeholder="Write a comment..." onKeyDown={e=>e.key==="Enter"&&postCmt()}
              style={{flex:1,border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none"}}/>
            <Btn onClick={postCmt} loading={posting}>Post</Btn>
          </div>
        </div>
      </div>
      <div style={{width:220,flexShrink:0}}>
        {(post.type==="ASSIGNMENT"||post.type==="QUIZ")&&(
          <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:16,marginBottom:12}}>
            <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>YOUR WORK</div>
            <div style={{fontSize:13,color:C.sub,marginBottom:6}}>Due date <span style={{float:"right",color:C.red,fontWeight:600}}>{fmtDate(post.dueDate)}</span></div>
            <div style={{fontSize:13,color:C.sub,marginBottom:14}}>Points <span style={{float:"right",fontWeight:600,color:C.text}}>{post.maxPoints||post.passingScore}</span></div>
            {post.type==="QUIZ"&&!isProf&&<button onClick={onStartQuiz} style={{width:"100%",background:C.blue,color:"#fff",border:"none",borderRadius:8,padding:"10px 0",fontSize:14,fontWeight:700,cursor:"pointer"}}>Start Quiz</button>}
            {post.type==="ASSIGNMENT"&&<div style={{border:`2px dashed ${C.border}`,borderRadius:8,padding:"24px 12px",textAlign:"center",color:C.sub,fontSize:13}}>Click to upload or drag & drop</div>}
          </div>
        )}
        {post.attachments?.length>0&&(
          <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:16}}>
            <div style={{fontWeight:600,fontSize:13,marginBottom:10}}>FILES</div>
            {post.attachments.map(a=>(
              <a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,fontSize:13,textDecoration:"none",color:C.text}}>
                <span style={{background:"#fee2e2",color:"#dc2626",borderRadius:4,padding:"2px 5px",fontSize:10,fontWeight:700}}>{a.originalFileName?.split(".").pop()?.toUpperCase()}</span>
                <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.originalFileName}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QuizActive({post,course,onDone}){
  const questions=post.questions||[];
  const [q,setQ]=useState(0); const [answers,setAnswers]=useState({}); const [timeLeft,setTimeLeft]=useState((post.timeLimitMinutes||20)*60); const [sub,setSub]=useState(false);
  const timerRef=useRef(null);
  useEffect(()=>{ timerRef.current=setInterval(()=>setTimeLeft(t=>{ if(t<=1){clearInterval(timerRef.current);handleSubmit();return 0;} return t-1; }),1000); return()=>clearInterval(timerRef.current); },[]);
  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  const progress=Object.keys(answers).length;
  const handleSubmit=async()=>{ clearInterval(timerRef.current); setSub(true); try{ const r=await api.submitQuiz(course.id,post.id,{answers:Object.entries(answers).map(([qid,v])=>({questionId:parseInt(qid),selectedOptionIndices:Array.isArray(v)?v:[],providedText:typeof v==="string"?v:""}))}); onDone(r); }catch(e){alert(e.message);setSub(false);} };
  if(!questions.length) return <div style={{padding:40,textAlign:"center",color:C.sub}}>No questions in this quiz.</div>;
  const cur=questions[q];
  return(
    <div>
      <div style={{background:"#fff",borderBottom:`1px solid ${C.border}`,padding:"12px 28px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div><div style={{fontSize:11,color:C.sub,fontWeight:600}}>QUIZ IN PROGRESS</div><div style={{fontWeight:700}}>{post.title}</div></div>
        <div style={{display:"flex",gap:16,alignItems:"center"}}>
          <div style={{fontSize:20,fontWeight:700,color:timeLeft<120?C.red:C.text}}>⏱ {fmt(timeLeft)}</div>
          <div style={{fontSize:13,color:C.sub}}><b style={{color:C.text}}>{progress}</b>/{questions.length} Answered</div>
          <button onClick={handleSubmit} disabled={sub} style={{padding:"7px 14px",background:"#fff",border:`1px solid ${C.red}`,color:C.red,borderRadius:6,cursor:"pointer",fontWeight:600}}>End Quiz</button>
        </div>
      </div>
      <div style={{height:3,background:C.border}}><div style={{height:"100%",background:C.blue,width:`${(progress/questions.length)*100}%`,transition:"width 0.3s"}}/></div>
      <div style={{display:"flex",padding:"24px 28px",gap:24}}>
        <div style={{flex:1}}>
          <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:"24px 28px"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
              <div style={{width:32,height:32,borderRadius:"50%",background:C.blue,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700}}>{q+1}</div>
              <span style={{color:C.blue,fontWeight:600,fontSize:13}}>Question {q+1} of {questions.length}</span>
              <span style={{color:C.sub,fontSize:12,marginLeft:"auto"}}>{cur.points} pts</span>
            </div>
            <div style={{fontWeight:600,fontSize:16,marginBottom:20}}>{cur.text}</div>
            {cur.type==="SHORT_ANSWER"?(
              <textarea value={answers[cur.id]||""} onChange={e=>setAnswers({...answers,[cur.id]:e.target.value})} placeholder="Write your answer..."
                style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:8,padding:12,fontSize:14,outline:"none",minHeight:100,resize:"vertical",boxSizing:"border-box"}}/>
            ):cur.options?.map((opt,i)=>(
              <div key={i} onClick={()=>setAnswers({...answers,[cur.id]:[i]})} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",marginBottom:10,border:`1px solid ${answers[cur.id]?.includes(i)?C.blue:C.border}`,borderRadius:8,cursor:"pointer",background:answers[cur.id]?.includes(i)?"#eff6ff":"#fff"}}>
                <div style={{width:20,height:20,borderRadius:"50%",border:`2px solid ${answers[cur.id]?.includes(i)?C.blue:"#d1d5db"}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  {answers[cur.id]?.includes(i)&&<div style={{width:10,height:10,borderRadius:"50%",background:C.blue}}/>}
                </div>
                <span style={{fontWeight:600,color:C.sub,marginRight:8}}>{String.fromCharCode(65+i)}</span>
                <span style={{fontSize:14}}>{opt}</span>
              </div>
            ))}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",marginTop:16}}>
            <Btn variant="secondary" onClick={()=>setQ(Math.max(0,q-1))} disabled={q===0}>← Previous</Btn>
            {q<questions.length-1?<Btn onClick={()=>setQ(q+1)}>Next →</Btn>:<Btn variant="green" onClick={handleSubmit} loading={sub}>Submit Quiz</Btn>}
          </div>
        </div>
        <div style={{width:180,flexShrink:0}}>
          <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:16}}>
            <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>QUESTIONS</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:6,marginBottom:16}}>
              {questions.map((_,i)=>(
                <button key={i} onClick={()=>setQ(i)} style={{width:30,height:30,borderRadius:6,border:`1px solid ${q===i?C.blue:answers[questions[i].id]!==undefined?"#d1d5db":C.border}`,background:q===i?C.blue:answers[questions[i].id]!==undefined?"#f0fdf4":"#fff",color:q===i?"#fff":C.text,fontWeight:600,fontSize:12,cursor:"pointer"}}>{i+1}</button>
              ))}
            </div>
            <div style={{fontSize:13,color:C.sub,marginBottom:4}}>✓ Answered <b style={{float:"right"}}>{progress}</b></div>
            <div style={{fontSize:13,color:C.sub,marginBottom:14}}>○ Unanswered <b style={{float:"right"}}>{questions.length-progress}</b></div>
            <button onClick={handleSubmit} disabled={sub} style={{width:"100%",background:C.blue,color:"#fff",border:"none",borderRadius:8,padding:"10px 0",fontSize:14,fontWeight:700,cursor:"pointer"}}>Submit Quiz</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuizResult({submission,post,onBack}){
  const score=submission?.score||0; const max=post?.maxPoints||post?.passingScore||10;
  const pct=Math.round((score/max)*100);
  const grade=pct>=91?"A":pct>=81?"B":pct>=71?"C":pct>=61?"D":"F";
  return(
    <div style={{padding:"24px 28px"}}>
      <button onClick={onBack} style={{background:"none",border:"none",color:C.blue,cursor:"pointer",fontSize:13,marginBottom:20}}>← Back to Course</button>
      <div style={{background:"#3b6fd4",borderRadius:12,padding:"32px 28px",color:"#fff",textAlign:"center",marginBottom:20}}>
        <div style={{fontSize:12,fontWeight:600,letterSpacing:1,marginBottom:8}}>QUIZ COMPLETE</div>
        <div style={{fontSize:20,fontWeight:700,marginBottom:20}}>{post?.title}</div>
        <div style={{width:80,height:80,borderRadius:"50%",border:"3px solid rgba(255,255,255,0.5)",margin:"0 auto 16px",display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div><div style={{fontSize:28,fontWeight:700}}>{score}</div><div style={{fontSize:13,opacity:.7}}>/ {max}</div></div>
        </div>
        <div style={{display:"flex",gap:40,justifyContent:"center"}}>
          <div><div style={{fontSize:28,fontWeight:700}}>{pct}%</div><div style={{fontSize:12,opacity:.7}}>Score</div></div>
          <div><div style={{fontSize:28,fontWeight:700}}>{grade}</div><div style={{fontSize:12,opacity:.7}}>Grade</div></div>
        </div>
      </div>
      {submission?.professorFeedback&&<div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:20,marginBottom:16}}><div style={{fontWeight:600,marginBottom:8}}>Professor Feedback</div><div>{submission.professorFeedback}</div></div>}
      <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,padding:"16px 20px"}}><div style={{fontWeight:700}}>Submitted at</div><div style={{fontSize:13,color:C.sub,marginTop:4}}>{fmtDT(submission?.submittedAt)}</div></div>
    </div>
  );
}

function StudentsPage({course}){
  const {data,loading,error,reload}=useApi(()=>api.courseRoster(course.id),[course.id]);
  const [search,setSearch]=useState("");
  const roster=data?.content||[];
  const filtered=roster.filter(s=>`${s.studentFirstName} ${s.studentLastName}`.toLowerCase().includes(search.toLowerCase())||s.studentEmail?.toLowerCase().includes(search.toLowerCase()));
  if(loading) return <Spin/>;
  if(error) return <Err msg={error} onRetry={reload}/>;
  return(
    <div style={{padding:"0 28px 28px"}}>
      <div style={{background:`linear-gradient(135deg,${cc(course.title)} 0%,${cc(course.title)}cc 100%)`,padding:"20px 28px",color:"#fff",margin:"0 -28px 24px"}}>
        <h1 style={{margin:"0 0 4px",fontSize:24,fontWeight:700}}>{course.title}</h1>
        <div style={{fontSize:13,opacity:.8}}>{course.semesterName}</div>
        <div style={{display:"flex",alignItems:"center",gap:10,marginTop:12}}>
          <Avatar name={course.professorName||"Prof"} size={32}/>
          <div><div style={{fontWeight:600}}>{course.professorName}</div><div style={{fontSize:12,opacity:.75}}>Course Instructor</div></div>
        </div>
      </div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search students..." style={{border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 14px",fontSize:14,width:260,marginBottom:20,outline:"none"}}/>
      <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,maxWidth:480,overflow:"hidden"}}>
        <div style={{padding:"10px 16px",fontSize:12,fontWeight:600,color:C.sub,borderBottom:`1px solid ${C.border}`}}>Students ({roster.length})</div>
        {filtered.map((s,i)=>(
          <div key={s.id} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderBottom:i<filtered.length-1?`1px solid ${C.border}`:"none"}}>
            <Avatar name={`${s.studentFirstName} ${s.studentLastName}`} size={36}/>
            <div style={{flex:1}}><div style={{fontWeight:600}}>{s.studentFirstName} {s.studentLastName}</div><div style={{fontSize:12,color:C.sub}}>{s.studentEmail}</div></div>
            {s.finalGrade&&<Badge label={s.finalGrade} color="#d1fae5" textColor="#065f46"/>}
          </div>
        ))}
        {filtered.length===0&&<div style={{padding:24,textAlign:"center",color:C.sub}}>No students found</div>}
      </div>
    </div>
  );
}

function GradeBook(){
  const {data:grades,loading,error,reload}=useApi(()=>api.myGrades());
  const gc=g=>g==="A"?"#22c55e":g==="B"?C.blue:g==="C"?C.orange:C.red;
  if(loading) return <Spin/>;
  if(error) return <Err msg={error} onRetry={reload}/>;
  return(
    <div style={{padding:"24px 28px"}}>
      <div style={{color:C.sub,fontSize:13,marginBottom:4}}>ⓘ Information Board</div>
      <h1 style={{margin:"0 0 20px",fontSize:22,fontWeight:700}}>Grade Book</h1>
      {(!grades||grades.length===0)?(<div style={{textAlign:"center",padding:"60px 0",color:C.sub}}><div style={{fontSize:40,marginBottom:10}}>📊</div><div>No grades recorded yet</div></div>):(
        <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,overflow:"hidden"}}>
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead><tr style={{background:"#f9fafb"}}>
              {["COURSE","SEMESTER","SCORE","GRADE"].map(h=><th key={h} style={{padding:"10px 16px",textAlign:"left",fontSize:11,fontWeight:700,color:C.sub,letterSpacing:.5}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {grades.map((row,i)=>(
                <tr key={i} style={{borderTop:`1px solid ${C.border}`}}>
                  <td style={{padding:"12px 16px"}}><div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:8,height:8,borderRadius:"50%",background:cc(row.courseTitle)}}/><span style={{fontWeight:500}}>{row.courseTitle}</span></div></td>
                  <td style={{padding:"12px 16px",color:C.sub}}>{row.semesterName}</td>
                  <td style={{padding:"12px 16px"}}>
                    {row.finalScore!=null?(<div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:80,height:6,borderRadius:3,background:"#e5e7eb"}}><div style={{width:`${row.finalScore}%`,height:"100%",borderRadius:3,background:gc(row.finalGrade)}}/></div><span style={{fontWeight:700,color:gc(row.finalGrade)}}>{row.finalScore}%</span></div>):<span style={{color:C.sub}}>Pending</span>}
                  </td>
                  <td style={{padding:"12px 16px",fontWeight:700,color:gc(row.finalGrade),fontSize:16}}>{row.finalGrade||"—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function BrowseCourses(){
  const [search,setSearch]=useState("");
  const {data,loading,error,reload}=useApi(()=>api.browseCourses(search),[search]);
  const courses=data?.content||[];
  return(
    <div style={{padding:"24px 28px"}}>
      <div style={{color:C.sub,fontSize:13,marginBottom:4}}>ⓘ Information Board</div>
      <h1 style={{margin:"0 0 4px",fontSize:22,fontWeight:700}}>Browse Courses</h1>
      <div style={{color:C.sub,fontSize:13,marginBottom:20}}>{data?.totalElements||0} courses available</div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search courses or teachers..." style={{width:"100%",maxWidth:500,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 14px",fontSize:14,outline:"none",marginBottom:20}}/>
      {loading?<Spin/>:error?<Err msg={error} onRetry={reload}/>:(
        <div style={{background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,overflow:"hidden"}}>
          {courses.length===0&&<div style={{padding:40,textAlign:"center",color:C.sub}}>No courses found</div>}
          {courses.map((c,i)=>(
            <div key={c.id} style={{padding:"14px 20px",borderBottom:i<courses.length-1?`1px solid ${C.border}`:"none"}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}><span style={{fontWeight:700,fontSize:15}}>{c.title}</span><Badge label={c.faculty} color="#f3f4f6" textColor={C.sub}/></div>
              <div style={{display:"flex",gap:16,fontSize:13,color:C.sub}}><span style={{color:C.blue}}>{c.professorName}</span><span>📚 {c.credits} credits</span><span>📅 {c.semesterName}</span></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfileModal({me,onClose,onUpdate}){
  const [fn,setFn]=useState(me?.firstName||""); const [ln,setLn]=useState(me?.lastName||""); const [phone,setPhone]=useState(me?.phone||""); const [addr,setAddr]=useState(me?.address||"");
  const [loading,setLoading]=useState(false); const [err,setErr]=useState("");
  const save=async()=>{ if(!fn||!ln){setErr("Name is required");return;} setLoading(true);setErr(""); try{ const u=await api.updateMe({firstName:fn,lastName:ln,phone,address:addr}); onUpdate(u); onClose(); }catch(e){setErr(e.message);}finally{setLoading(false);} };
  return(
    <Modal title="Edit Profile" onClose={onClose} width={400}>
      {err&&<div style={{background:"#fef2f2",color:C.red,borderRadius:7,padding:"8px 12px",marginBottom:14,fontSize:13}}>{err}</div>}
      <div style={{textAlign:"center",marginBottom:20}}><Avatar name={`${me?.firstName} ${me?.lastName}`} size={56} url={me?.profilePictureUrl}/></div>
      <Inp label="First Name" value={fn} onChange={setFn} required/><Inp label="Last Name" value={ln} onChange={setLn} required/>
      <Inp label="Phone" value={phone} onChange={setPhone}/><Inp label="Address" value={addr} onChange={setAddr}/>
      <Inp label="Email" value={me?.email||""} disabled/><Inp label="University ID" value={me?.universityId||""} disabled/>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end",marginTop:8}}><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={save} loading={loading}>Save Changes</Btn></div>
    </Modal>
  );
}

function AnnouncementModal({onClose,courses}){
  const [cid,setCid]=useState(""); const [title,setTitle]=useState(""); const [body,setBody]=useState(""); const [week,setWeek]=useState("1");
  const [loading,setLoading]=useState(false); const [err,setErr]=useState("");
  const submit=async()=>{ if(!cid||!title||!body){setErr("Please fill in all fields");return;} setLoading(true);setErr(""); try{await api.createAnnouncement(cid,{title,body,week:parseInt(week),visibility:"ENROLLED_ONLY"});onClose();}catch(e){setErr(e.message);}finally{setLoading(false);} };
  return(
    <Modal title="Post Announcement" onClose={onClose} width={440}>
      {err&&<div style={{background:"#fef2f2",color:C.red,borderRadius:7,padding:"8px 12px",marginBottom:14,fontSize:13}}>{err}</div>}
      <div style={{marginBottom:14}}><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:6,textTransform:"uppercase"}}>Course *</div><select value={cid} onChange={e=>setCid(e.target.value)} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none"}}><option value="">Select a course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
      <Inp label="Title" value={title} onChange={setTitle} placeholder="Announcement title" required/>
      <Inp label="Week" type="number" value={week} onChange={setWeek}/>
      <div style={{marginBottom:14}}><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:6,textTransform:"uppercase"}}>Message *</div><textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Write your announcement..." style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none",minHeight:100,resize:"vertical",boxSizing:"border-box"}}/></div>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={submit} loading={loading}>Post</Btn></div>
    </Modal>
  );
}

function CreateCourseModal({onClose,me}){
  const {data:semesters}=useApi(()=>api.activeSemesters());
  const [title,setTitle]=useState(""); const [faculty,setFaculty]=useState(""); const [desc,setDesc]=useState(""); const [credits,setCredits]=useState("3"); const [semId,setSemId]=useState("");
  const [loading,setLoading]=useState(false); const [err,setErr]=useState("");
  const submit=async()=>{ if(!title||!faculty||!desc||!semId){setErr("Please fill in all required fields");return;} setLoading(true);setErr(""); try{await api.createCourse({title,faculty,description:desc,credits:parseInt(credits),semesterId:parseInt(semId),professorId:me.id});onClose();}catch(e){setErr(e.message);}finally{setLoading(false);} };
  return(
    <Modal title="Create New Course" onClose={onClose} width={520}>
      {err&&<div style={{background:"#fef2f2",color:C.red,borderRadius:7,padding:"8px 12px",marginBottom:14,fontSize:13}}>{err}</div>}
      <Inp label="Course Title" value={title} onChange={setTitle} placeholder="e.g. Introduction to Programming" required/>
      <Inp label="Faculty" value={faculty} onChange={setFaculty} placeholder="e.g. Humanitarian Engineering" required/>
      <div style={{marginBottom:14}}><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:6,textTransform:"uppercase"}}>Description *</div><textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Course description..." style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none",minHeight:80,resize:"vertical",boxSizing:"border-box"}}/></div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Inp label="Credits" type="number" value={credits} onChange={setCredits}/>
        <div style={{marginBottom:14}}><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:6,textTransform:"uppercase"}}>Semester *</div><select value={semId} onChange={e=>setSemId(e.target.value)} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none"}}><option value="">Select</option>{(semesters||[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      </div>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={submit} loading={loading}>Create Course</Btn></div>
    </Modal>
  );
}

function ViewRosterModal({onClose,courses}){
  const [selId,setSelId]=useState(""); const [search,setSearch]=useState("");
  const {data,loading}=useApi(()=>selId?api.courseRoster(selId):Promise.resolve(null),[selId]);
  const roster=data?.content||[];
  const filtered=roster.filter(s=>`${s.studentFirstName} ${s.studentLastName}`.toLowerCase().includes(search.toLowerCase()));
  const course=courses.find(c=>String(c.id)===String(selId));
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",display:"flex",alignItems:"flex-start",justifyContent:"flex-end",zIndex:1000}}>
      <div style={{background:"#fff",width:340,height:"100vh",boxShadow:"-8px 0 40px rgba(0,0,0,0.2)",display:"flex",flexDirection:"column"}}>
        <div style={{background:C.navy,color:"#fff",padding:"14px 20px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
          <span style={{fontWeight:600,fontSize:15}}>View Roster</span>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:16}}>×</button>
        </div>
        <div style={{padding:"20px 20px 0",flexShrink:0}}>
          <div style={{marginBottom:16}}><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:6,textTransform:"uppercase"}}>Select Course</div><select value={selId} onChange={e=>{setSelId(e.target.value);setSearch("");}} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"9px 12px",fontSize:14,outline:"none"}}><option value="">— Select a course —</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
          {selId&&<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 12px",fontSize:14,outline:"none",boxSizing:"border-box",marginBottom:14}}/>}
        </div>
        <div style={{flex:1,overflow:"auto",padding:"0 20px 20px"}}>
          {!selId?(<div style={{textAlign:"center",padding:"60px 0",color:C.sub}}><div style={{fontSize:44,marginBottom:10}}>👥</div><div>Select a course to see enrolled students</div></div>):loading?<Spin/>:(
            <>
              {course&&(<><div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:8}}>INSTRUCTOR</div><div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:`1px solid ${C.border}`,marginBottom:12}}><Avatar name={course.professorName||"Prof"} size={38}/><div><div style={{fontWeight:600}}>{course.professorName}</div><div style={{fontSize:12,color:C.sub}}>{course.faculty}</div></div></div></>)}
              <div style={{fontSize:11,fontWeight:700,color:C.sub,marginBottom:8}}>STUDENTS ({roster.length})</div>
              {filtered.map((s,i)=>(
                <div key={s.id} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:i<filtered.length-1?`1px solid ${C.border}`:"none"}}>
                  <Avatar name={`${s.studentFirstName} ${s.studentLastName}`} size={38}/>
                  <div><div style={{fontWeight:600,fontSize:14}}>{s.studentFirstName} {s.studentLastName}</div><div style={{fontSize:12,color:C.sub}}>{s.studentEmail}</div></div>
                  {s.finalGrade&&<Badge label={s.finalGrade} color="#d1fae5" textColor="#065f46" style={{marginLeft:"auto"}}/>}
                </div>
              ))}
              {filtered.length===0&&<div style={{padding:"20px 0",textAlign:"center",color:C.sub}}>No students found</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfDashboard({me,onOpenCourse,onModal}){
  const {data:courses,loading,error,reload}=useApi(()=>api.myCourses());
  const actions=[{label:"Create Course",desc:"Add a new course",icon:"⊞",key:"createCourse"},{label:"Post Announcement",desc:"Broadcast a message",icon:"📢",key:"announcement"},{label:"Create Assignment",desc:"Post a new assignment",icon:"📋",key:"createAssignment"},{label:"Create Quiz",desc:"Build a timed quiz",icon:"⭐",key:"createQuiz"},{label:"Grade Submissions",desc:"Review student work",icon:"✓",key:"gradeSubmissions"},{label:"View Roster",desc:"See enrolled students",icon:"👥",key:"viewRoster"}];
  return(
    <div style={{padding:"24px 28px"}}>
      <div style={{color:C.sub,fontSize:13,marginBottom:4}}>ⓘ Information Board</div>
      <h1 style={{margin:"0 0 2px",fontSize:22,fontWeight:700}}>Professor Dashboard</h1>
      <div style={{color:C.sub,fontSize:13,marginBottom:24}}>Welcome back, {me?.firstName}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:12,marginBottom:32}}>
        {actions.map(a=>(
          <button key={a.key} onClick={()=>onModal(a.key)} style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:"16px 14px",cursor:"pointer",textAlign:"left",transition:"border-color 0.15s,transform 0.15s"}} onMouseOver={e=>{e.currentTarget.style.borderColor=C.blue;e.currentTarget.style.transform="translateY(-2px)";}} onMouseOut={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.transform="translateY(0)";}}>
            <div style={{fontSize:22,marginBottom:8}}>{a.icon}</div>
            <div style={{fontWeight:700,fontSize:13,marginBottom:4}}>{a.label}</div>
            <div style={{fontSize:11,color:C.sub}}>{a.desc}</div>
          </button>
        ))}
      </div>
      <h2 style={{margin:"0 0 16px",fontSize:16,fontWeight:700}}>My Courses</h2>
      {loading?<Spin/>:error?<Err msg={error} onRetry={reload}/>:(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:14}}>
          {(courses||[]).map(c=><CourseCard key={c.id} course={c} onClick={()=>onOpenCourse(c)} isProf/>)}
          {(!courses||courses.length===0)&&<div style={{color:C.sub}}>No courses yet</div>}
        </div>
      )}
    </div>
  );
}

function StudentApp({me,onLogout,onUpdateMe}){
  const [page,setPage]=useState("courses"); const [activeCourse,setActiveCourse]=useState(null); const [courseTab,setCourseTab]=useState("Stream"); const [activePost,setActivePost]=useState(null); const [quizState,setQuizState]=useState(null); const [quizSub,setQuizSub]=useState(null); const [profileOpen,setProfileOpen]=useState(false);
  const {data:notifs,reload:reloadNotifs}=useApi(()=>api.myNotifications(true));
  const unread=notifs?.totalElements||0;
  const navTop=[{label:"Home",key:"courses"},{label:"Grade Book",key:"grades"},{label:"Browse Courses",key:"browse"}];
  const sideItems=[{label:"My Courses",icon:"⊞",key:"courses"},{label:"Notifications",icon:"📋",key:"notifications",badge:unread}];
  const inCourse=page==="course";
  return(
    <div style={{display:"flex",height:"100vh",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",fontSize:14,background:C.bg}}>
      <Sidebar items={sideItems} activePage={page} onNav={p=>{setPage(p);setActiveCourse(null);}} inCourse={inCourse} onBack={()=>{setPage("courses");setActiveCourse(null);setActivePost(null);setQuizState(null);}} courseTab={courseTab} setCourseTab={t=>{setCourseTab(t);setActivePost(null);setQuizState(null);}}/>
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <TopNav me={me} navItems={navTop} activePage={page} onNav={p=>{setPage(p);setActiveCourse(null);setActivePost(null);setQuizState(null);}} onProfile={()=>setProfileOpen(true)} notifCount={unread}/>
        <div style={{flex:1,overflow:"auto"}}>
          {page==="courses"&&<CoursesBoard onOpen={c=>{setActiveCourse(c);setCourseTab("Stream");setActivePost(null);setQuizState(null);setPage("course");}}/>}
          {page==="grades"&&<GradeBook/>}
          {page==="browse"&&<BrowseCourses/>}
          {page==="notifications"&&<NotificationsPage/>}
          {page==="course"&&activeCourse&&!activePost&&quizState===null&&courseTab==="Stream"&&<CourseStream course={activeCourse} onOpen={p=>{setActivePost(p);setQuizState(null);}} me={me}/>}
          {page==="course"&&activeCourse&&!activePost&&quizState===null&&courseTab==="Classwork"&&<CourseStream course={activeCourse} onOpen={p=>{setActivePost(p);setQuizState(null);}} me={me}/>}
          {page==="course"&&activeCourse&&!activePost&&quizState===null&&courseTab==="Students"&&<StudentsPage course={activeCourse}/>}
          {page==="course"&&activePost&&quizState===null&&<ItemDetail post={activePost} course={activeCourse} onBack={()=>setActivePost(null)} me={me} onStartQuiz={()=>setQuizState("active")}/>}
          {page==="course"&&activePost&&quizState==="active"&&<QuizActive post={activePost} course={activeCourse} onDone={sub=>{setQuizSub(sub);setQuizState("result");}}/>}
          {page==="course"&&activePost&&quizState==="result"&&<QuizResult submission={quizSub} post={activePost} onBack={()=>{setActivePost(null);setQuizState(null);}}/>}
        </div>
      </div>
      {profileOpen&&<ProfileModal me={me} onClose={()=>setProfileOpen(false)} onUpdate={onUpdateMe}/>}
    </div>
  );
}

function ProfessorApp({me,onLogout,onUpdateMe}){
  const [page,setPage]=useState("dashboard"); const [modal,setModal]=useState(null); const [activeCourse,setActiveCourse]=useState(null); const [courseTab,setCourseTab]=useState("Stream"); const [activePost,setActivePost]=useState(null); const [profileOpen,setProfileOpen]=useState(false);
  const {data:courses}=useApi(()=>api.myCourses());
  const {data:notifs}=useApi(()=>api.myNotifications(true));
  const unread=notifs?.totalElements||0;
  const navTop=[{label:"Home",key:"dashboard"},{label:"Browse Courses",key:"browse"}];
  const sideItems=[{label:"My Courses",icon:"⊞",key:"dashboard"},{label:"Notifications",icon:"📋",key:"notifications",badge:unread}];
  const inCourse=page==="course";
  return(
    <div style={{display:"flex",height:"100vh",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",fontSize:14,background:C.bg}}>
      <Sidebar items={sideItems} activePage={page} onNav={p=>{setPage(p);setActiveCourse(null);}} inCourse={inCourse} onBack={()=>{setPage("dashboard");setActiveCourse(null);setActivePost(null);}} courseTab={courseTab} setCourseTab={t=>{setCourseTab(t);setActivePost(null);}}/>
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <TopNav me={me} navItems={navTop} activePage={page} onNav={p=>{setPage(p);setActiveCourse(null);setActivePost(null);}} onProfile={()=>setProfileOpen(true)} notifCount={unread}/>
        <div style={{flex:1,overflow:"auto"}}>
          {page==="dashboard"&&<ProfDashboard me={me} onOpenCourse={c=>{setActiveCourse(c);setCourseTab("Stream");setActivePost(null);setPage("course");}} onModal={setModal}/>}
          {page==="browse"&&<BrowseCourses/>}
          {page==="notifications"&&<NotificationsPage/>}
          {page==="course"&&activeCourse&&!activePost&&(courseTab==="Stream"||courseTab==="Classwork")&&<CourseStream course={activeCourse} onOpen={p=>setActivePost(p)} isProf me={me}/>}
          {page==="course"&&activeCourse&&!activePost&&courseTab==="Students"&&<StudentsPage course={activeCourse}/>}
          {page==="course"&&activePost&&<ItemDetail post={activePost} course={activeCourse} onBack={()=>setActivePost(null)} isProf me={me}/>}
        </div>
      </div>
      {modal==="announcement"&&<AnnouncementModal onClose={()=>setModal(null)} courses={courses||[]}/>}
      {modal==="createCourse"&&<CreateCourseModal onClose={()=>setModal(null)} me={me}/>}
      {modal==="viewRoster"&&<ViewRosterModal onClose={()=>setModal(null)} courses={courses||[]}/>}
      {(modal==="createQuiz"||modal==="createAssignment"||modal==="gradeSubmissions")&&(
        <Modal title={modal==="createQuiz"?"Create Quiz":modal==="createAssignment"?"Create Assignment":"Grade Submissions"} onClose={()=>setModal(null)} width={460}>
          <div style={{color:C.sub,textAlign:"center",padding:"20px 0"}}>Open a course from the dashboard and manage content directly in the Stream.</div>
          <div style={{textAlign:"center"}}><Btn onClick={()=>setModal(null)}>Got it</Btn></div>
        </Modal>
      )}
      {profileOpen&&<ProfileModal me={me} onClose={()=>setProfileOpen(false)} onUpdate={onUpdateMe}/>}
    </div>
  );
}

export default function App(){
  const [me,setMe]=useState(null);
  const handleLogout=async()=>{ try{await api.logout();}catch{} clearTokens(); setMe(null); };
  if(!me) return <LoginPage onLogin={setMe}/>;
  if(me.role==="ROLE_PROF"||me.role==="ROLE_ADMIN") return <ProfessorApp me={me} onLogout={handleLogout} onUpdateMe={setMe}/>;
  return <StudentApp me={me} onLogout={handleLogout} onUpdateMe={setMe}/>;
}
