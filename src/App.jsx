import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, BadgeCheck, Bell, CarFront, ChartNoAxesCombined, Check, Ticket, Trophy, Shuffle,
  ChevronDown, CircleDollarSign, ClipboardList, Clock3, FileText,
  Home, LogOut, Menu, Plus, Search, Settings, ShieldCheck, UserRound,
  Users, X, XCircle, Trash2, Save, CalendarDays, TrendingUp, SlidersHorizontal
} from "lucide-react";
import { isConfigured, supabase } from "./supabase";

const money = (n) => new Intl.NumberFormat("fi-FI", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0)) + " €";
const dateFi = (d) => new Date(d).toLocaleDateString("fi-FI", { day: "2-digit", month: "2-digit", year: "numeric" });
const weekStart = () => { const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - ((d.getDay()+6)%7)); return d; };
const invoiceNet = (x) => Number(x?.net_amount ?? (Number(x?.amount || 0) * 0.65));
const compactMoney = (n) => Math.abs(Number(n||0)) >= 1000 ? new Intl.NumberFormat("fi-FI",{maximumFractionDigits:1}).format(Number(n||0)/1000)+"k" : new Intl.NumberFormat("fi-FI",{maximumFractionDigits:0}).format(Number(n||0));
const discordAvatar = (user) => {
  const meta = user?.user_metadata || {};
  const identity = user?.identities?.find(item => item.provider === "discord")?.identity_data || {};
  return meta.avatar_url || meta.picture || identity.avatar_url || identity.picture ||
    (meta.provider_id && meta.avatar ? "https://cdn.discordapp.com/avatars/" + meta.provider_id + "/" + meta.avatar + ".png?size=128" : "");
};
function UserAvatar({url,name,className="avatar"}) {
  return <div className={className}>{url ? <img src={url} alt={name ? name+" profiilikuva" : "Discord-profiilikuva"} loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none";}}/> : (name||"U").slice(0,1).toUpperCase()}</div>;
}

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [applications, setApplications] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [notices, setNotices] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [payrollPayments, setPayrollPayments] = useState([]);
  const [raffles,setRaffles]=useState([]);
  const [raffleEntries,setRaffleEntries]=useState([]);
  const [newRaffleTitle,setNewRaffleTitle]=useState("");
  const [newRaffleEndDate,setNewRaffleEndDate]=useState("");
  const [newRafflePrice,setNewRafflePrice]=useState("");
  const [raffleBuyerName,setRaffleBuyerName]=useState("");
  const [raffleTicketCount,setRaffleTicketCount]=useState("1");
  const [selectedRaffleId,setSelectedRaffleId]=useState("");
  const [raffleBusy,setRaffleBusy]=useState(false);
  const [raffleAnimation,setRaffleAnimation]=useState(null);
  const [expandedPayroll, setExpandedPayroll] = useState({});
  const [salaryDialogEmployee, setSalaryDialogEmployee] = useState(null);
  const [salaryDialogAmount, setSalaryDialogAmount] = useState("");
  const [salaryDialogNote, setSalaryDialogNote] = useState("");
  const [salaryDialogAdvance, setSalaryDialogAdvance] = useState(false);
  const [salaryDialogBusy, setSalaryDialogBusy] = useState(false);
  const [payrollSearch, setPayrollSearch] = useState("");
  const [payrollFilter, setPayrollFilter] = useState("unpaid");
  const [payrollSort, setPayrollSort] = useState("highest");
  const [payrollTargetOnly, setPayrollTargetOnly] = useState(false);
  const [bonusEmployee, setBonusEmployee] = useState("");
  const [bonusAmount, setBonusAmount] = useState("");
  const [bonusNote, setBonusNote] = useState("");
  const [viewMode, setViewMode] = useState("employee");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [rolePermissions,setRolePermissions] = useState({});
  const [selectedPermissionRole,setSelectedPermissionRole] = useState("harjoittelija");
  const [commissions, setCommissions] = useState({harjoittelija:25,mekaanikko:30,kokenut:35,vara_toimitusjohtaja:40,toimitusjohtaja:50});
  const [weeklyTargets, setWeeklyTargets] = useState({harjoittelija:500000,mekaanikko:500000,kokenut:500000,vara_toimitusjohtaja:500000,toimitusjohtaja:500000});
  const [page, setPage] = useState("home");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [showLoginSuccess, setShowLoginSuccess] = useState(false);
  const [loginSuccessClosing, setLoginSuccessClosing] = useState(false);
  const [pendingLoginSuccess, setPendingLoginSuccess] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [search, setSearch] = useState("");
  const [statsPeriod, setStatsPeriod] = useState("30d");
  const [activityMonth,setActivityMonth] = useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [activityEmployee,setActivityEmployee] = useState("all");
  const [activitySelectedDay,setActivitySelectedDay] = useState("");

  const [theme,setTheme] = useState(()=>localStorage.getItem("hayes-theme")||"dark");
  const [globalSearchOpen,setGlobalSearchOpen] = useState(false);
  const [globalSearch,setGlobalSearch] = useState("");
  const [dashboardOrder,setDashboardOrder] = useState(()=>{try{return JSON.parse(localStorage.getItem("hayes-dashboard-order")||'["notices","invoices","ranking"]')}catch{return ["notices","invoices","ranking"]}});
  const [editDashboard,setEditDashboard] = useState(false);
  const [draftSaved,setDraftSaved] = useState(false);
  const [form, setForm] = useState({ character_name:"", work:"", amount:"" });
  const [serviceQuantities, setServiceQuantities] = useState({});
  const [serviceCatalog, setServiceCatalog] = useState([]);
  const [newServiceName, setNewServiceName] = useState("");
  const [newServicePrice, setNewServicePrice] = useState("");
  const [applyText, setApplyText] = useState("");
  const cursorGlowRef = useRef(null);

  useEffect(() => { localStorage.setItem("hayes-theme",theme); },[theme]);
  useEffect(() => { localStorage.setItem("hayes-dashboard-order",JSON.stringify(dashboardOrder)); },[dashboardOrder]);
  useEffect(() => { if(!session?.user?.id)return; try { const raw=localStorage.getItem("hayes-draft-"+session.user.id); if(raw){const d=JSON.parse(raw); if(d.form)setForm(prev=>({...prev,...d.form})); if(typeof d.applyText==="string")setApplyText(d.applyText); } } catch{} },[session?.user?.id]);
  useEffect(() => { if(!session?.user?.id)return; const timer=setTimeout(()=>{localStorage.setItem("hayes-draft-"+session.user.id,JSON.stringify({form,applyText}));setDraftSaved(true);},700); return ()=>clearTimeout(timer); },[form,applyText,session?.user?.id]);

  useEffect(() => {
    const glow = cursorGlowRef.current;
    if (!glow) return;
    const move = (event) => {
      glow.style.transform = `translate3d(${event.clientX - 160}px, ${event.clientY - 160}px, 0)`;
      glow.style.opacity = "1";
    };
    const leave = () => { glow.style.opacity = "0"; };
    window.addEventListener("pointermove", move, {passive:true});
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  useEffect(() => {
    if (!showLoginSuccess) return;
    setLoginSuccessClosing(false);
    const closeTimer = setTimeout(() => setLoginSuccessClosing(true), 3000);
    const removeTimer = setTimeout(() => setShowLoginSuccess(false), 3450);
    return () => {
      clearTimeout(closeTimer);
      clearTimeout(removeTimer);
    };
  }, [showLoginSuccess]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    const isDiscordCallback = new URLSearchParams(window.location.search).has("code") || window.location.hash.includes("access_token=");
    if (!isDiscordCallback) sessionStorage.removeItem("hayes-discord-login-pending");
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" && sessionStorage.getItem("hayes-discord-login-pending") === "1" && isDiscordCallback) {
        sessionStorage.removeItem("hayes-discord-login-pending");
        setPendingLoginSuccess(true);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadData(); else { setProfile(null); setInvoices([]); setLoading(false); } }, [session]);

  // Päivitä hakemukset automaattisesti, jotta uudet hakemukset näkyvät hallinnassa ilman sivun uudelleenlatausta.
  useEffect(() => {
    const canManageApplications = session && (
      session.user.id === "0f11ae56-bc1f-4607-9ac5-a1072ccd71db" ||
      profile?.role === "admin" || profile?.role === "toimitusjohtaja"
    );
    if (!canManageApplications) return;
    const refreshApplications = async () => {
      const {data, error} = await supabase.rpc("get_hayes_applications");
      if (error) {
        console.error("Hakemusten lataus epäonnistui:", error);
        setNotice("Hakemusten lataus epäonnistui: " + error.message);
        return;
      }
      setApplications((data||[]).map(a=>({...a,profiles:{discord_name:a.discord_name,character_name:a.character_name}})));
    };
    refreshApplications();
    const timer = setInterval(refreshApplications, 10000);
    return () => clearInterval(timer);
  }, [session?.user?.id, profile?.role]);

  async function loadData() {
    setLoading(true);
    const uid = session.user.id;
    const [{data:p, error:profileError}, {data:c, error:commissionError}, {data:n, error:noticeError}, {data:w, error:weeklyTargetError}, {data:catalog, error:catalogError}, {data:myPayments}] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("commission_settings").select("*"),
      supabase.from("notices").select("*").order("created_at", {ascending:false}).limit(100),
      supabase.from("weekly_target_settings").select("*"),
      supabase.from("service_catalog").select("*").eq("active",true).order("sort_order").order("name"),
      supabase.from("payroll_payments").select("*").eq("employee_id",uid).order("created_at",{ascending:false}).limit(100)
    ]);
    let allInvoices = [];
    let invoiceError = null;
    for (let offset=0; ; offset+=1000) {
      const {data:batch,error} = await supabase.from("invoices").select("*").order("created_at", {ascending:false}).range(offset,offset+999);
      if (error) { invoiceError = error; break; }
      allInvoices = allInvoices.concat(batch || []);
      if (!batch || batch.length < 1000) break;
    }
    if (invoiceError) setNotice("Laskutusten lataus epäonnistui: "+invoiceError.message);
    if (profileError) setNotice("Profiilin lataus epäonnistui: "+profileError.message);
    if (noticeError && !noticeError.message.includes("public.notices")) setNotice("Ilmoitusten lataus epäonnistui: "+noticeError.message);
    const avatarUrl = discordAvatar(session.user);
    if (avatarUrl && p?.discord_avatar_url !== avatarUrl) {
      const {error:avatarError} = await supabase.from("profiles").update({discord_avatar_url:avatarUrl}).eq("id",uid);
      if (!avatarError && p) p.discord_avatar_url = avatarUrl;
    }
    setProfile(p || null);
    const {data:permissionRows,error:permissionError}=await supabase.from("role_permissions").select("role_key,permissions");
    if(permissionError && permissionError.code!=="42P01") console.error("Roolioikeuksien lataus epäonnistui:",permissionError);
    if(permissionRows?.length) setRolePermissions(Object.fromEntries(permissionRows.map(row=>[row.role_key,row.permissions||{}])));
    setInvoices(allInvoices);
    setPayrollPayments(myPayments || []);
    setNotices(n || []);
    if (p?.role === "admin" || p?.role === "toimitusjohtaja" || uid === "0f11ae56-bc1f-4607-9ac5-a1072ccd71db") {
      const {data:logs,error:logsError} = await supabase.from("activity_logs").select("*").order("created_at",{ascending:false}).limit(150);
      setActivityLogs(logs || []);
      if(logsError) setNotice("Toimintalokin lataus epäonnistui: "+logsError.message);
    }
    if (catalogError) setNotice("Hinnaston lataus epäonnistui. Suorita ensin hinnaston SQL-migraatio: "+catalogError.message);
    setServiceCatalog(catalog || []);
    if (commissionError) setNotice("Provisioiden lataus epäonnistui: "+commissionError.message);
    if (c?.length) setCommissions(Object.fromEntries(c.map(x=>[x.role_key,Number(x.percentage)])));
    if (weeklyTargetError) setNotice("Viikkorajojen lataus epäonnistui: "+weeklyTargetError.message);
    if (w?.length) setWeeklyTargets(prev=>({...prev,...Object.fromEntries(w.map(x=>[x.role_key,Number(x.minimum_amount)]))}));
    if (p?.role === "admin" || p?.role === "toimitusjohtaja" || uid === "0f11ae56-bc1f-4607-9ac5-a1072ccd71db") {
      const [{data:a,error:applicationsError}, {data:e,error:employeesError}] = await Promise.all([
        supabase.rpc("get_hayes_applications"),
        supabase.from("profiles").select("*").order("created_at", {ascending:false})
      ]);
      let allPayrollPayments = [];
      let payrollPaymentsError = null;
      for (let offset=0; ; offset+=1000) {
        const {data:batch,error} = await supabase.from("payroll_payments").select("*").order("created_at",{ascending:false}).range(offset,offset+999);
        if (error) { payrollPaymentsError = error; break; }
        allPayrollPayments = allPayrollPayments.concat(batch || []);
        if (!batch || batch.length < 1000) break;
      }
      if(applicationsError){
        console.error("Hakemusten lataus epäonnistui:",applicationsError);
        setNotice("Hakemusten lataus epäonnistui: "+applicationsError.message);
      } else {
        setApplications((a||[]).map(item=>({...item,profiles:{discord_name:item.discord_name,character_name:item.character_name}})));
      }
      if(employeesError) setNotice("Työntekijöiden lataus epäonnistui: "+employeesError.message);
      setEmployees(e || []);
      setPayrollPayments(allPayrollPayments);
      if(payrollPaymentsError) setNotice("Palkanmaksujen lataus epäonnistui: "+payrollPaymentsError.message);
    }
    if(["admin","employee","harjoittelija","mekaanikko","kokenut","toimitusjohtaja","vara_toimitusjohtaja"].includes(p?.role)||uid==="0f11ae56-bc1f-4607-9ac5-a1072ccd71db"){
      const [{data:raffleData,error:raffleError},{data:entryData,error:entryError}]=await Promise.all([
        supabase.from("raffles").select("*").order("created_at",{ascending:false}),
        supabase.from("raffle_entries").select("*").order("created_at",{ascending:false})
      ]);
      if(raffleError)setNotice("Arvontojen lataus epäonnistui. Suorita arvontojen SQL-migraatio: "+raffleError.message);
      if(entryError)setNotice("Arpaostosten lataus epäonnistui: "+entryError.message);
      setRaffles(raffleData||[]);
      setRaffleEntries(entryData||[]);
      const openRaffles=(raffleData||[]).filter(r=>!r.winner_entry_id&&!r.sales_closed&&new Date(r.sales_end_date+"T23:59:59")>=new Date());
      if(!openRaffles.some(r=>r.id===selectedRaffleId))setSelectedRaffleId(openRaffles[0]?.id||"");
    }
    setLoading(false);
    if (pendingLoginSuccess) {
      setShowLoginSuccess(true);
      setPendingLoginSuccess(false);
    }
  }

  async function signIn() {
    sessionStorage.setItem("hayes-discord-login-pending", "1");
    const {error} = await supabase.auth.signInWithOAuth({
      provider:"discord",
      options:{redirectTo:window.location.origin, scopes:"identify"}
    });
    if (error) {
      sessionStorage.removeItem("hayes-discord-login-pending");
      setNotice(error.message);
    }
  }

  async function signOut() { await supabase.auth.signOut(); setPage("home"); }

  async function saveCharacter(e) {
    e.preventDefault();
    const {error} = await supabase.from("profiles").update({character_name:form.character_name.trim()}).eq("id",session.user.id);
    if (error) return setNotice(error.message);
    setProfile({...profile, character_name:form.character_name.trim()});
    setNotice("Pelihahmon nimi tallennettu.");
  }

  async function submitApplication(e) {
    e.preventDefault();
    const message=applyText.trim();
    if(!message) return setNotice("Kirjoita hakemukseen viesti.");
    const {data:previous,error:lookupError}=await supabase.from("applications")
      .select("id,status").eq("user_id",session.user.id)
      .order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(lookupError) return setNotice("Aiemman hakemuksen tarkistus epäonnistui: "+lookupError.message);
    // Älä muokkaa vanhaa hakemusriviä: jokainen uusi hakemus tallennetaan omana rivinään.
    // Näin aiempi hylätty hakemus säilyy historiassa eikä päivitysoikeus estä uutta hakemusta.
    if(previous?.status==="pending" && profile?.application_status!=="rejected") {
      return setNotice("Sinulla on jo hakemus käsittelyssä.");
    }
    const {error}=await supabase.from("applications").insert({
      user_id:session.user.id,
      message,
      status:"pending"
    });
    if(error) return setNotice("Hakemuksen lähetys epäonnistui: "+error.message);
    const updatedProfile={...profile,application_status:"pending"};
    setProfile(updatedProfile);
    setApplyText("");
    setNotice("Uusi hakemus lähetetty ylläpitäjille.");
    if(session?.user?.id) {
      const {data:ownApplications}=await supabase.from("applications").select("*").eq("user_id",session.user.id).order("created_at",{ascending:false});
      if(ownApplications) {
        setApplications(current=>ownApplications.map(a=>({...a,profiles:{discord_name:displayName,character_name:updatedProfile?.character_name}})));
      }
    }
  }

  async function createInvoice(e) {
    e.preventDefault();
    if (!profile?.character_name) return setNotice("Tallenna ensin pelihahmosi nimi profiiliin.");
    const services = serviceCatalog.map(x=>[x.name,Number(x.price)]);
    const selected = services.filter(([name])=>Number(serviceQuantities[name]||0)>0);
    if (selected.some(([name])=>!Number.isInteger(Number(serviceQuantities[name]))||Number(serviceQuantities[name])<0)) return setNotice("Tarkista palveluiden kappalemäärät.");
    const serviceTotal = selected.reduce((sum,[name,price])=>sum+price*Number(serviceQuantities[name]),0);
    const extra = Number(form.amount||0);
    const amount = serviceTotal + extra;
    if ((!form.work.trim() && !selected.length) || !Number.isFinite(extra) || extra<0 || amount<=0) return setNotice("Valitse vähintään yksi palvelu tai lisää työn kuvaus ja lisäveloitus.");
    const serviceDescription = selected.map(([name])=>name+" x"+Number(serviceQuantities[name])).join(", ");
    const workDescription = [serviceDescription,form.work.trim()].filter(Boolean).join(" · ") || "Hinnaston mukaiset palvelut";
    const {error} = await supabase.from("invoices").insert({
      created_by:session.user.id, employee_name:profile.discord_name || session.user.user_metadata?.full_name || "Työntekijä",
      character_name:profile.character_name, vehicle:"", work:workDescription, amount
    });
    if (error) return setNotice(error.message);
    await logActivity("Laskutus lisätty",`${workDescription} · ${money(amount)}`);
    setShowInvoice(false); setForm({character_name:"",work:"",amount:""}); setServiceQuantities({}); if(session?.user?.id)localStorage.removeItem("hayes-draft-"+session.user.id);
    setNotice("Laskutus kirjattu."); loadData();
  }

  async function logActivity(action, details) {
    if(!session?.user?.id) return false;
    const entry={user_id:session.user.id,actor_name:displayName||profile?.discord_name||profile?.character_name||"Työntekijä",action,details:String(details||"").slice(0,500)};
    const {data,error}=await supabase.from("activity_logs").insert(entry).select().single();
    if(error) {
      console.error("Toimintalokin tallennus epäonnistui:",error);
      setNotice("Muutos tallennettiin, mutta toimintalokin tallennus epäonnistui: "+error.message);
      return false;
    }
    if(data) setActivityLogs(prev=>[data,...prev].slice(0,150));
    return true;
  }

  async function deleteInvoice(id) {
    if (!window.confirm("Haluatko varmasti poistaa tämän laskun?")) return;
    const {error} = await supabase.from("invoices").delete().eq("id",id);
    if (error) return setNotice(error.message);
    const removed=invoices.find(x=>x.id===id);
    setInvoices(prev=>prev.filter(x=>x.id!==id));
    await logActivity("Lasku poistettu",removed?`${removed.employee_name} · ${money(removed.amount)}`:"Lasku");
    setNotice("Lasku poistettu.");
  }

  function openSalaryDialog(employee) {
    const paidIds=new Set(payrollPayments.flatMap(p=>p.invoice_ids||[]).map(String));
    const pending=invoices.filter(x=>x.created_by===employee.id&&!paidIds.has(String(x.id)));
    const accrued=pending.reduce((sum,x)=>sum+Number(x.commission_amount??(invoiceNet(x)*Number(x.commission_rate??30)/100)),0);
    const lastRegular=payrollPayments.filter(p=>p.employee_id===employee.id&&p.payment_type==="salary"&&!p.is_advance).reduce((latest,p)=>!latest||new Date(p.created_at)>new Date(latest)?p.created_at:latest,null);
    const advances=payrollPayments.filter(p=>p.employee_id===employee.id&&p.is_advance&&(!lastRegular||new Date(p.created_at)>new Date(lastRegular))).reduce((sum,p)=>sum+Number(p.amount||0),0);
    setSalaryDialogEmployee({...employee,pending,accrued,advances,due:Math.max(0,accrued-advances),invoiceGross:pending.reduce((sum,x)=>sum+Number(x.amount||0),0)});
    setSalaryDialogAmount(String(Math.max(0,accrued-advances).toFixed(0)));
    setSalaryDialogNote("");
    setSalaryDialogAdvance(false);
  }

  async function payEmployeeSalary() {
    const employee=salaryDialogEmployee;
    const amount=Number(salaryDialogAmount);
    if(!employee) return;
    if(!Number.isFinite(amount)||amount<=0||amount>employee.due+0.009) return setNotice("Tarkista maksettava summa. Se ei voi ylittää kertynyttä palkkaa.");
    if(amount<employee.due-0.009&&!salaryDialogNote.trim()) return setNotice("Kirjoita perustelu, kun muutat maksettavaa summaa.");
    setSalaryDialogBusy(true);
    const {data,error}=await supabase.rpc("record_hayes_payroll_payment",{
      p_employee_id:employee.id,
      p_employee_name:employee.discord_name||employee.character_name||"Työntekijä",
      p_payment_type:"salary",
      p_amount:amount,
      p_invoice_ids:salaryDialogAdvance?[]:employee.pending.map(x=>String(x.id)),
      p_note:(salaryDialogAdvance?"Ennakkopalkka":"Palkanmaksu")+(salaryDialogNote.trim()?": "+salaryDialogNote.trim():""),
      p_is_advance:salaryDialogAdvance
    });
    setSalaryDialogBusy(false);
    if(error) return setNotice("Palkanmaksu epäonnistui: "+error.message);
    setPayrollPayments(prev=>[data,...prev]);
    await logActivity(salaryDialogAdvance?"Ennakkopalkka maksettu":"Palkka maksettu",employee.discord_name+" · "+money(amount)+(salaryDialogNote.trim()?" · "+salaryDialogNote.trim():""));
    setSalaryDialogEmployee(null);
    setNotice(salaryDialogAdvance?"Ennakkopalkka kirjattu.":"Palkka merkitty maksetuksi.");
  }

  async function createRaffle(e) {
    e.preventDefault();
    const price=Number(newRafflePrice);
    if(!newRaffleTitle.trim()||!newRaffleEndDate)return setNotice("Täytä arvonnan nimi ja myynnin päättymispäivä.");
    if(!Number.isFinite(price)||price<=0||price>1000000000)return setNotice("Anna arvalle kelvollinen, nollaa suurempi hinta.");
    setRaffleBusy(true);
    const {data,error}=await supabase.from("raffles").insert({title:newRaffleTitle.trim(),sales_end_date:newRaffleEndDate,ticket_price:price,created_by:session.user.id,created_by_name:displayName}).select("*").single();
    setRaffleBusy(false);
    if(error)return setNotice("Arvonnan luonti epäonnistui: "+error.message);
    setRaffles(prev=>[data,...prev]);setSelectedRaffleId(data.id);setNewRaffleTitle("");setNewRaffleEndDate("");setNewRafflePrice("");
    await logActivity("Arvonta luotu",data.title+" · Arvan hinta "+money(price)+" · Arpamyynti päättyy "+dateFi(data.sales_end_date));
    setNotice("Arvonta luotu onnistuneesti.");
  }

  async function addRaffleEntry(e) {
    e.preventDefault();
    const count=Number(raffleTicketCount);
    const buyer=raffleBuyerName.trim();
    if(!selectedRaffleId)return setNotice("Valitse ensin avoin arvonta.");
    if(!buyer)return setNotice("Kirjoita ostajan Discord-nimi.");
    if(!Number.isSafeInteger(count)||count<1||count>100000)return setNotice("Arpojen määrän pitää olla kokonaisluku väliltä 1–100 000.");
    const raffle=raffles.find(r=>r.id===selectedRaffleId);
    if(!raffle)return setNotice("Valittua arvontaa ei löytynyt. Päivitä sivu ja yritä uudelleen.");
    if(!Number.isFinite(Number(raffle.ticket_price))||Number(raffle.ticket_price)<=0)return setNotice("Tälle arvonnalle ei ole määritetty arvan hintaa. Toimihenkilön pitää luoda uusi arvonta hinnalla.");
    if(raffle.winner_entry_id||raffle.sales_closed||new Date(raffle.sales_end_date+"T23:59:59")<new Date())return setNotice("Tämän arvonnan arpamyynti on päättynyt.");
    setRaffleBusy(true);
    const {data,error}=await supabase.rpc("add_hayes_raffle_entry",{p_raffle_id:selectedRaffleId,p_buyer_discord_name:buyer,p_ticket_count:count});
    setRaffleBusy(false);
    if(error)return setNotice("Arpaostoksen tallennus epäonnistui: "+error.message);
    const entry=Array.isArray(data)?data[0]:data;
    if(!entry?.id)return setNotice("Arpaostosta ei saatu vahvistettua tietokannasta. Päivitä sivu ja tarkista arvonta.");
    setRaffleEntries(prev=>[entry,...prev]);setRaffleBuyerName("");setRaffleTicketCount("1");setNotice("Arpaostokset lisätty. Yhteensä "+money(count*Number(raffle.ticket_price))+".");
  }

  async function deleteRaffle(raffle) {
    if(!raffle||!isDirector||viewMode!=="admin")return;
    const entries=raffleEntries.filter(x=>x.raffle_id===raffle.id);
    const warning=entries.length
      ? " Tämä poistaa myös kaikki "+entries.length+" arpaostosta."
      : "";
    if(!window.confirm("Poistetaanko vanha arvonta “"+raffle.title+"” pysyvästi? Tätä ei voi perua."+warning))return;
    setRaffleBusy(true);
    const {error}=await supabase.from("raffles").delete().eq("id",raffle.id);
    setRaffleBusy(false);
    if(error)return setNotice("Arvonnan poistaminen epäonnistui: "+error.message);
    setRaffles(prev=>prev.filter(r=>r.id!==raffle.id));
    setRaffleEntries(prev=>prev.filter(x=>x.raffle_id!==raffle.id));
    if(raffleAnimation?.raffleId===raffle.id)setRaffleAnimation(null);
    await logActivity("Arvonta poistettu",raffle.title);
    setNotice("Arvonta poistettu näkyvistä.");
  }

  async function closeRaffleSales(raffle) {
    if(!raffle||raffle.sales_closed||raffle.winner_entry_id)return;
    if(!window.confirm("Lopetetaanko arpojen myynti arvonnasta “"+raffle.title+"” heti?"))return;
    setRaffleBusy(true);
    const {data,error}=await supabase.rpc("close_hayes_raffle_sales",{p_raffle_id:raffle.id});
    setRaffleBusy(false);
    if(error)return setNotice("Arpamyyntiä ei voitu sulkea: "+error.message);
    setRaffles(prev=>prev.map(r=>r.id===raffle.id?{...r,sales_closed:true}:r));
    await logActivity("Arpamyynti suljettu",raffle.title);
    setNotice("Arpamyynti suljettu.");
  }

  async function drawRaffleWinner(raffle) {
    if(!raffle||raffle.winner_entry_id)return;
    
    if(!window.confirm("Arvotaanko voittaja arvontaan “"+raffle.title+"” nyt? Arpamyynti suljetaan samalla. Tätä ei voi perua."))return;
    setRaffleBusy(true);
    const {data,error}=await supabase.rpc("draw_hayes_raffle_winner",{p_raffle_id:raffle.id});
    setRaffleBusy(false);
    if(error)return setNotice("Voittajan arvonta epäonnistui: "+error.message);
    setRaffles(prev=>prev.map(r=>r.id===raffle.id?{...r,...data,sales_closed:true}:r));
    setRaffleAnimation({raffleId:raffle.id,winnerName:data.winner_name,revealed:false});
    window.setTimeout(()=>setRaffleAnimation(current=>current?.raffleId===raffle.id?{...current,revealed:true}:current),5200);
    await logActivity("Arvonnan voittaja arvottu",raffle.title+" · "+data.winner_name);
    setNotice("Voittaja arvottu: "+data.winner_name+"!");
  }

  async function payBonus(e) {
    e.preventDefault();
    const employee=employees.find(x=>x.id===bonusEmployee);
    const amount=Number(bonusAmount);
    if(!employee||!Number.isFinite(amount)||amount<=0) return setNotice("Valitse työntekijä ja anna kelvollinen bonus.");
    const {data,error}=await supabase.rpc("record_hayes_payroll_payment",{p_employee_id:employee.id,p_employee_name:employee.discord_name||employee.character_name||"Työntekijä",p_payment_type:"bonus",p_amount:amount,p_invoice_ids:[],p_note:bonusNote.trim()||"Bonus"});
    if(error) return setNotice("Bonuksen kirjaaminen epäonnistui: "+error.message);
    setPayrollPayments(prev=>[data,...prev]);
    await logActivity("Bonus maksettu",employee.discord_name+" · "+money(amount)+" · "+(bonusNote.trim()||"Bonus"));
    setBonusEmployee(""); setBonusAmount(""); setBonusNote("");
    setNotice("Bonus kirjattu maksetuksi.");
  }

  async function createNotice(e) {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return setNotice("Täytä ilmoituksen otsikko ja sisältö.");
    const {error} = await supabase.from("notices").insert({title:noticeTitle.trim(), body:noticeBody.trim(), created_by:session.user.id, author_name:displayName});
    if (error) return setNotice("Ilmoituksen julkaisu epäonnistui: "+error.message);
    setNotices(prev=>[{id:crypto.randomUUID(),title:noticeTitle.trim(),body:noticeBody.trim(),created_at:new Date().toISOString(),author_name:displayName},...prev]);
    await logActivity("Ilmoitus julkaistu",noticeTitle.trim());
    setNoticeTitle(""); setNoticeBody(""); setNotice("Ilmoitus julkaistu etusivulle.");
  }

  async function deleteNotice(id) {
    if (!window.confirm("Poistetaanko ilmoitus?")) return;
    const {error} = await supabase.from("notices").delete().eq("id",id);
    if (error) return setNotice(error.message);
    const removed=notices.find(x=>x.id===id);
    setNotices(prev=>prev.filter(x=>x.id!==id)); await logActivity("Ilmoitus poistettu",removed?.title||"Ilmoitus"); setNotice("Ilmoitus poistettu.");
  }

  const roleNames = {pending:"Ei roolia",employee:"Työntekijä",harjoittelija:"Harjoittelija",mekaanikko:"Mekaanikko",kokenut:"Kokenut",vara_toimitusjohtaja:"Vara-toimitusjohtaja",toimitusjohtaja:"Toimitusjohtaja",admin:"Ylläpitäjä"};

  async function updateEmployeeRole(id, role) {
    const employee=employees.find(x=>x.id===id);
    if(!employee) return;
    const previousRole=employee.role||"pending";
    if(previousRole===role) return;
    const {error} = await supabase.from("profiles").update({role}).eq("id",id);
    if (error) return setNotice(error.message);
    setEmployees(prev=>prev.map(x=>x.id===id?{...x,role}:x));
    const logged=await logActivity("Työntekijän rooli vaihdettu",`${employee.discord_name||employee.character_name||"Työntekijä"} · ${roleNames[previousRole]||previousRole} → ${roleNames[role]||role}`);
    if(logged) setNotice("Työntekijän rooli päivitetty.");
  }

  async function kickEmployee(id) {
    const employee=employees.find(x=>x.id===id);
    if(!employee) return;
    if(id==="0f11ae56-bc1f-4607-9ac5-a1072ccd71db") return setNotice("Pääkäyttäjää ei voi poistaa työntekijöistä.");
    const name=employee.discord_name||employee.character_name||"Työntekijä";
    const previousRole=employee.role||"pending";
    if(!window.confirm(`Potkitaanko ${name} työntekijöistä? Hän menettää käyttöoikeuden ja joutuu lähettämään uuden hakemuksen.`)) return;
    const {error}=await supabase.from("profiles").update({role:"pending",application_status:"rejected"}).eq("id",id);
    if(error) return setNotice("Työntekijän poistaminen epäonnistui: "+error.message);
    setEmployees(prev=>prev.map(x=>x.id===id?{...x,role:"pending",application_status:"rejected"}:x));
    // Merkitään myös vanha hakemus hylätyksi, jotta uudelle hakemukselle avautuu reitti.
    const {error:applicationError}=await supabase.from("applications").update({status:"rejected",reviewed_at:new Date().toISOString()}).eq("user_id",id).neq("status","rejected");
    if(applicationError) console.error("Vanhan hakemuksen tilan päivitys epäonnistui:",applicationError);
    const logged=await logActivity("Työntekijä potkittu",`${name} · ${roleNames[previousRole]||previousRole} → Ei roolia · Käyttöoikeus poistettu, uusi hakemus vaaditaan.`);
    if(logged) setNotice("Työntekijä poistettu. Hän voi hakea käyttöoikeutta uudelleen.");
  }

  async function saveRolePermissions() {
    if(!isSuperAdmin && profile?.role!=="toimitusjohtaja") return setNotice("Vain toimitusjohtaja voi muuttaa roolien oikeuksia.");
    const rows=Object.entries(rolePermissions).map(([role_key,permissions])=>({role_key,permissions}));
    const {error}=await supabase.from("role_permissions").upsert(rows,{onConflict:"role_key"});
    if(error) return setNotice("Oikeuksien tallennus epäonnistui: "+error.message+" (tarkista role_permissions-taulun SQL-migraatio).");
    await logActivity("Roolien käyttöoikeudet päivitetty","Hallintapaneelin roolikohtaisia oikeuksia muutettu.");
    setNotice("Roolien käyttöoikeudet tallennettu.");
  }

  async function saveCommissions() {
    const rows = Object.entries(commissions).map(([role_key,percentage])=>({role_key,percentage:Number(percentage)}));
    const {error} = await supabase.from("commission_settings").upsert(rows,{onConflict:"role_key"});
    if (error) return setNotice(error.message);
    await logActivity("Provisiot päivitetty","Roolien provisioprosentteja muutettu."); setNotice("Provisioprosentit tallennettu.");
  }

  async function addCatalogService(e) {
    e.preventDefault();
    const name=newServiceName.trim(), price=Number(newServicePrice);
    if(!name||!Number.isFinite(price)||price<0) return setNotice("Anna palvelulle nimi ja kelvollinen hinta.");
    const {data,error}=await supabase.from("service_catalog").insert({name,price,sort_order:serviceCatalog.length}).select().single();
    if(error) return setNotice("Palvelun lisääminen epäonnistui: "+error.message);
    setServiceCatalog(prev=>[...prev,data].sort((a,b)=>a.sort_order-b.sort_order)); await logActivity("Palvelu lisätty",`${name} · ${money(price)}`); setNewServiceName(""); setNewServicePrice(""); setNotice("Palvelu lisätty hinnastoon.");
  }

  async function updateCatalogService(id, changes) {
    const name=String(changes.name||"").trim(), price=Number(changes.price);
    if(!name||!Number.isFinite(price)||price<0) return setNotice("Tarkista palvelun nimi ja hinta.");
    const {data,error}=await supabase.from("service_catalog").update({name,price}).eq("id",id).select().single();
    if(error) return setNotice("Hinnan tallennus epäonnistui: "+error.message);
    const previous=serviceCatalog.find(x=>x.id===id);
    setServiceCatalog(prev=>prev.map(x=>x.id===id?data:x));
    const changeDetails=[];
    if(previous&&previous.name!==name) changeDetails.push(`Nimi: ${previous.name} → ${name}`);
    if(previous&&Number(previous.price)!==price) changeDetails.push(`Hinta: ${money(previous.price)} → ${money(price)}`);
    const logged=await logActivity("Hinnastoa muokattu",`${name} · ${changeDetails.join(" · ")||"Palvelun tiedot tallennettu"}`);
    if(logged) setNotice("Hinnasto päivitetty.");
  }

  async function deactivateCatalogService(id) {
    if(!window.confirm("Poistetaanko palvelu hinnastosta ja uusista laskutuksista?")) return;
    const {error}=await supabase.from("service_catalog").update({active:false}).eq("id",id);
    if(error) return setNotice("Palvelun poistaminen epäonnistui: "+error.message);
    const removed=serviceCatalog.find(x=>x.id===id); setServiceCatalog(prev=>prev.filter(x=>x.id!==id)); await logActivity("Palvelu poistettu",removed?.name||"Palvelu"); setNotice("Palvelu poistettu hinnastosta.");
  }

  async function saveWeeklyTargets() {
    const rows = Object.entries(weeklyTargets).map(([role_key,minimum_amount])=>({role_key,minimum_amount:Number(minimum_amount)}));
    if (rows.some(x=>!Number.isFinite(x.minimum_amount)||x.minimum_amount<0)) return setNotice("Tarkista viikkorajojen summat.");
    const {error} = await supabase.from("weekly_target_settings").upsert(rows,{onConflict:"role_key"});
    if (error) return setNotice("Viikkorajojen tallennus epäonnistui: "+error.message);
    const logged=await logActivity("Viikkorajat päivitetty","Työntekijöiden viikkolaskutuksen minimirajoja muutettu."); if(logged) setNotice("Viikkolaskutuksen minimirajat tallennettu.");
  }

  async function decideApplication(id, userId, status) {
    const {error} = await supabase.from("applications").update({status, reviewed_at:new Date().toISOString()}).eq("id",id);
    if (error) return setNotice(error.message);
    if (status === "approved") {
      const {error:pe} = await supabase.from("profiles").update({role:"harjoittelija", application_status:"approved"}).eq("id",userId);
      if (pe) return setNotice(pe.message);
    } else {
      await supabase.from("profiles").update({application_status:"rejected"}).eq("id",userId);
    }
    const applicant=employees.find(x=>x.id===userId);
    await logActivity(status==="approved"?"Hakemus hyväksytty":"Hakemus hylätty",applicant?.discord_name||applicant?.character_name||"Hakemus");
    setNotice(status === "approved" ? "Hakemus hyväksytty." : "Hakemus hylätty.");
    loadData();
  }

  const total = invoices.reduce((s,x)=>s+invoiceNet(x),0);
  const own = invoices.filter(x=>x.created_by===session?.user?.id);
  const selectedEmployeeInvoices = selectedEmployee ? invoices.filter(x=>x.created_by===selectedEmployee.id) : [];
  const selectedEmployeePayments = selectedEmployee ? payrollPayments.filter(p=>p.employee_id===selectedEmployee.id) : [];
  const selectedEmployeeInvoiced = selectedEmployeeInvoices.reduce((sum,x)=>sum+Number(x.amount||0),0);
  const selectedEmployeePaid = selectedEmployeePayments.reduce((sum,p)=>sum+Number(p.amount||0),0);
  const selectedEmployeeAverage = selectedEmployeeInvoices.length ? selectedEmployeeInvoiced/selectedEmployeeInvoices.length : 0;
  const payrollRole = profile?.role === "admin" ? "toimitusjohtaja" : (profile?.role || "mekaanikko");
  const defaultRates = {harjoittelija:25,mekaanikko:30,kokenut:35,vara_toimitusjohtaja:40,toimitusjohtaja:50};
  const ownCommissionRate = Number(commissions[payrollRole] ?? defaultRates[payrollRole] ?? 30);
  const invoiceSalary = (x) => Number((invoiceNet(x) * Number(x?.commission_rate ?? ownCommissionRate) / 100).toFixed(2));
  const ownSalaryTotal = own.reduce((sum,x)=>sum+invoiceSalary(x),0);
  const week = invoices.filter(x=>new Date(x.created_at)>=weekStart());
  const lastRegularPayrollAt = payrollPayments.filter(p=>p.payment_type==="salary"&&!p.is_advance).reduce((latest,p)=>!latest||new Date(p.created_at)>new Date(latest)?p.created_at:latest,null);
  const ownWeekGrossTotal = own.filter(x=>new Date(x.created_at)>=weekStart()&&(!lastRegularPayrollAt||new Date(x.created_at)>new Date(lastRegularPayrollAt))).reduce((sum,x)=>sum+Number(x.amount||0),0);
  const weeklyTargetRole = payrollRole;
  const weeklyTarget = Number(weeklyTargets[weeklyTargetRole] ?? 500000);
  const weeklyProgress = weeklyTarget > 0 ? ownWeekGrossTotal / weeklyTarget * 100 : 0;
  const ranking = Object.values(week.reduce((acc,x)=>{const k=x.created_by; acc[k] ||= {name:x.employee_name,total:0,count:0}; acc[k].total+=invoiceNet(x); acc[k].count++; return acc;},{})).sort((a,b)=>b.total-a.total);
  const filtered = invoices.filter(x => [x.character_name,x.employee_name,x.work].join(" ").toLowerCase().includes(search.toLowerCase()));
  const moveDashboard=(key,delta)=>setDashboardOrder(prev=>{const next=[...prev],i=next.indexOf(key),j=Math.max(0,Math.min(next.length-1,i+delta));if(i<0||i===j)return prev;[next[i],next[j]]=[next[j],next[i]];return next;});
  const globalQuery=globalSearch.trim().toLowerCase();
  const globalResults=globalQuery?[...invoices.filter(x=>[x.character_name,x.employee_name,x.vehicle,x.work].join(" ").toLowerCase().includes(globalQuery)).slice(0,5).map(x=>({type:"Lasku",title:x.work,sub:`${x.employee_name} · ${money(x.amount)}`,page:"invoices"})),...employees.filter(x=>[x.discord_name,x.character_name,x.role].join(" ").toLowerCase().includes(globalQuery)).slice(0,5).map(x=>({type:"Työntekijä",title:x.discord_name||"Discord-käyttäjä",sub:x.character_name||x.role,page:"employees"})),...notices.filter(x=>[x.title,x.body].join(" ").toLowerCase().includes(globalQuery)).slice(0,4).map(x=>({type:"Ilmoitus",title:x.title,sub:x.body,page:"notices"}))]:[];
  const meta = session?.user?.user_metadata || {};
  const displayName = profile?.discord_name || meta.full_name || meta.name || "Työntekijä";

  if (!isConfigured) return <SetupScreen />;
  if (loading) return <div className="loading">Ladataan Hayes Autoa…</div>;
  if (!session) return <div className="login-wrap"><div className="login-card"><div className="brand-mark"><img src="/hayes-logo.svg" alt="Hayes Auto" /></div><div className="eyebrow">HAYES AUTO</div><h1>Hayes Auto -kirjautuminen</h1><p>Kirjaudu Discordilla jatkaaksesi Hayes Auton laskutusjärjestelmään.</p><button className="primary full" onClick={signIn}>Kirjaudu Discordilla</button><small>Vain ylläpitäjien hyväksymät käyttäjät pääsevät järjestelmään.</small></div></div>;

  const isSuperAdmin = session?.user?.id === "0f11ae56-bc1f-4607-9ac5-a1072ccd71db";
  const approved = isSuperAdmin || ["admin","employee","harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja"].includes(profile?.role);
  const isAdmin = isSuperAdmin || profile?.role==="admin" || profile?.role==="toimitusjohtaja";
  const isDirector = isAdmin || profile?.role==="vara_toimitusjohtaja";
  const permissionDefaults = {
    toimitusjohtaja:{admin_panel:true,home:true,payroll:true,raffles:true,prices:true,statistics:true,applications:true,employees:true,commissions:true,weekly_targets:true,notices:true,activity:true,manage_permissions:true},
    vara_toimitusjohtaja:{admin_panel:true,raffles:true},
    admin:{admin_panel:true,home:true,payroll:true,raffles:true,prices:true,statistics:true,applications:true,employees:true,commissions:true,weekly_targets:true,notices:true,activity:true}
  };
  const effectivePermissions = {...(permissionDefaults[profile?.role]||{}),...(rolePermissions[profile?.role]||{})};
  if(isSuperAdmin) Object.assign(effectivePermissions,{admin_panel:true,home:true,payroll:true,raffles:true,prices:true,statistics:true,applications:true,employees:true,commissions:true,weekly_targets:true,notices:true,activity:true,manage_permissions:true});
  const canAccess = (key) => !!effectivePermissions[key];
  const canManagePermissions = isSuperAdmin || canAccess("manage_permissions");
  const adminNavItems = [
    ["home","Hallinnan etusivu",Home],["payroll","Palkanmaksu",CircleDollarSign],["raffles","Arvonnat",Ticket],["prices","Hinnasto",CircleDollarSign],["statistics","Statistiikat",ChartNoAxesCombined],["applications","Hakemukset",ClipboardList],["employees","Työntekijät",Users],["commissions","Provisiot",Settings],["weekly-targets","Viikkorajat",ChartNoAxesCombined],["notices","Ilmoitukset",Bell],["activity","Toimintaloki",Activity]
  ];
  const nav = viewMode==="admin" && canAccess("admin_panel") ? [...adminNavItems.filter(([id])=>canAccess(id==="weekly-targets"?"weekly_targets":id.replace("-","_"))),...(canManagePermissions?[["settings","Käyttöoikeudet",ShieldCheck]]:[])] : [
    ["home","Etusivu",Home],["invoices","Laskutukset",FileText],...(approved?[["raffles","Arvonnat",Ticket]]:[]),["prices","Hinnasto",CircleDollarSign],...(!approved?[["apply","Käyttöoikeushakemus",ClipboardList]]:[]),["profile","Oma profiili",UserRound]
  ];

  return <div className={`app-shell ${viewMode==="admin"&&isDirector?"admin-layout":"employee-layout"} ${theme==="light"?"theme-light":""}`}>
    
    <div ref={cursorGlowRef} className="cursor-water-glow" aria-hidden="true"/>
    <aside className={`sidebar ${viewMode==="admin"&&isDirector?"admin-sidebar":""} ${mobileNav?"open":""}`}>
      <div className="brand"><div className="brand-mark small"><img src="/hayes-logo.svg" alt="Hayes Auto" /></div><div><b>HAYES AUTO</b><span>{viewMode==="admin"&&isDirector?"HALLINTAKESKUS":"TYÖNTEKIJÄTILA"}</span></div></div>
      <div className="nav-label">{viewMode==="admin"&&isDirector?"HALLINTO":"TYÖPÖYTÄ"}</div>
      {nav.map(([id,label,Icon])=><button key={id} className={`nav-item ${page===id?"active":""}`} onClick={()=>{setPage(id);setMobileNav(false)}}><Icon size={17}/>{label}{id==="applications"&&applications.filter(a=>a.status==="pending").length>0&&<i title="Käsittelemättömiä hakemuksia">{applications.filter(a=>a.status==="pending").length} uutta</i>}</button>)}
      <div className="sidebar-bottom"><div className="user-mini"><UserAvatar url={profile?.discord_avatar_url} name={displayName}/><div className="user-info"><b>{displayName}</b><span>{profile?.role==="admin" || profile?.role==="toimitusjohtaja"?"Toimitusjohtaja":profile?.role==="vara_toimitusjohtaja"?"Vara-toimitusjohtaja":profile?.role==="kokenut"?"Kokenut":profile?.role==="harjoittelija"?"Harjoittelija":approved?"Mekaanikko":"Ei hyväksytty"}</span></div><button className="icon-btn" title="Kirjaudu ulos" onClick={signOut}><LogOut size={16}/></button></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(!mobileNav)}><Menu/></button><div><span className="eyebrow">HAYES AUTO / PORTAALI</span><h2>{nav.find(n=>n[0]===page)?.[1] || "Etusivu"}</h2></div><div className="top-actions"><button className="icon-btn" title="Hae koko sivustolta" onClick={()=>setGlobalSearchOpen(true)}><Search size={17}/></button><button className="icon-btn" title="Vaihda teemaa" onClick={()=>setTheme(theme==="dark"?"light":"dark")}><span style={{fontSize:15}}>{theme==="dark"?"☀":"☾"}</span></button>{canAccess("admin_panel")&&<div className={`view-switch ${viewMode==="admin"?"admin-selected":"employee-selected"}`} role="group" aria-label="Valitse näkymä"><button type="button" className={`view-switch-option ${viewMode==="employee"?"active":""}`} aria-pressed={viewMode==="employee"} onClick={()=>{setViewMode("employee");setPage("home");}}><span className="view-switch-indicator"/><span>Työntekijä</span></button><button type="button" className={`view-switch-option ${viewMode==="admin"?"active":""}`} aria-pressed={viewMode==="admin"} onClick={()=>{setViewMode("admin");setPage(canAccess("home")?"home":adminNavItems.find(([id])=>canAccess(id==="weekly-targets"?"weekly_targets":id.replace("-","_")))?.[0]||"raffles");}}><span className="view-switch-indicator"/><span>Hallinta</span></button></div>}<span className="online-dot"/> <span className="muted">Kirjautunut</span><UserAvatar url={profile?.discord_avatar_url} name={displayName}/></div></header>
      {notice&&<div className="toast" onClick={()=>setNotice("")}>{notice}<X size={15}/></div>}{globalSearchOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setGlobalSearchOpen(false)}}><div className="modal global-search-modal"><div className="modal-head"><div><span className="eyebrow">HAYES AUTO</span><h2>Haku koko sivustolta</h2></div><button className="icon-btn" onClick={()=>setGlobalSearchOpen(false)}><X/></button></div><div className="searchbox"><Search size={16}/><input autoFocus value={globalSearch} onChange={e=>setGlobalSearch(e.target.value)} placeholder="Hae laskuja, työntekijöitä ja ilmoituksia…"/></div><div className="global-search-results">{globalResults.length?globalResults.map((r,i)=><button key={r.type+i} onClick={()=>{setPage(r.page);setGlobalSearchOpen(false);setGlobalSearch("");}}><small>{r.type}</small><b>{r.title}</b><span>{r.sub}</span></button>):<p className="muted">{globalQuery?"Ei hakutuloksia.":"Kirjoita hakusana aloittaaksesi."}</p>}</div></div></div>}
      {!approved && page!=="prices" && page!=="apply" ? <section className="panel pending-panel"><div className="pending-icon"><Clock3/></div><h2>{profile?.application_status==="pending"?"Hakemuksesi odottaa käsittelyä":"Et ole vielä saanut käyttöoikeutta"}</h2><p>{profile?.application_status==="pending"?"Ylläpitäjät käsittelevät hakemuksesi. Saat käyttöoikeuden, kun hakemus hyväksytään.":"Lähetä käyttöoikeushakemus Hayes Auton ylläpitäjille. Pääset käyttämään laskutusjärjestelmää hyväksynnän jälkeen."}</p><button className="secondary" onClick={()=>setPage("apply")}>Avaa hakemus</button></section> :
      <>
      {page==="settings"&&canManagePermissions&&<section className="panel admin-settings-panel"><PanelTitle icon={ShieldCheck} title="Roolien käyttöoikeudet"/><p className="settings-intro">Valitse ensin rooli, jonka käyttöoikeuksia haluat muokata. Muutokset koskevat kaikkia kyseisen roolin työntekijöitä.</p><div className="role-permission-selector"><label htmlFor="permission-role-select">Muokattava rooli</label><select id="permission-role-select" value={selectedPermissionRole} onChange={e=>setSelectedPermissionRole(e.target.value)}><option value="harjoittelija">Harjoittelija</option><option value="mekaanikko">Mekaanikko</option><option value="kokenut">Kokenut</option><option value="vara_toimitusjohtaja">Vara-toimitusjohtaja</option><option value="toimitusjohtaja">Toimitusjohtaja</option><option value="admin">Ylläpitäjä</option></select></div><div className="role-permission-card"><h3>{{harjoittelija:"Harjoittelija",mekaanikko:"Mekaanikko",kokenut:"Kokenut",vara_toimitusjohtaja:"Vara-toimitusjohtaja",toimitusjohtaja:"Toimitusjohtaja",admin:"Ylläpitäjä"}[selectedPermissionRole]}</h3>{[["manage_permissions","Oikeudet – voi tarkastella ja muokata muiden roolien oikeuksia"],["admin_panel","Hallintapaneeli"],["home","Hallinnan etusivu"],["payroll","Palkanmaksu"],["raffles","Arvonnat"],["prices","Hinnasto"],["statistics","Statistiikat"],["applications","Hakemukset"],["employees","Työntekijät"],["commissions","Provisiot"],["weekly_targets","Viikkorajat"],["notices","Ilmoitukset"],["activity","Toimintaloki"]].map(([key,title])=><label className="admin-setting-row" key={key}><span className="admin-setting-name">{title}</span><input type="checkbox" checked={!!({... (permissionDefaults[selectedPermissionRole]||{}),...(rolePermissions[selectedPermissionRole]||{})})[key]} disabled={selectedPermissionRole==="toimitusjohtaja"||selectedPermissionRole==="admin"&&isSuperAdmin} onChange={e=>setRolePermissions(prev=>({...prev,[selectedPermissionRole]:{...(permissionDefaults[selectedPermissionRole]||{}),...(prev[selectedPermissionRole]||{}),[key]:e.target.checked}}))}/></label>)}</div><button className="primary admin-settings-save" onClick={saveRolePermissions}><Save size={16}/> Tallenna oikeudet</button></section>}{page==="statistics"&&canAccess("statistics")&&(()=>{
        const now = new Date();
        const oldest = invoices.length ? new Date(Math.min(...invoices.map(x=>new Date(x.created_at).getTime()))) : now;
        const start = statsPeriod==="all" ? new Date(oldest.getFullYear(),oldest.getMonth(),oldest.getDate()) : new Date(now.getFullYear(),now.getMonth(),now.getDate());
        if(statsPeriod==="7d") start.setDate(start.getDate()-6);
        if(statsPeriod==="30d") start.setDate(start.getDate()-29);
        if(statsPeriod==="3m") start.setMonth(start.getMonth()-3);
        if(statsPeriod==="6m") start.setMonth(start.getMonth()-6);
        const dayCount=Math.max(1,Math.floor((new Date(now.getFullYear(),now.getMonth(),now.getDate())-start)/86400000)+1);
        const daily=Array.from({length:dayCount},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return {date:d,total:0,count:0};});
        const byDay=new Map(daily.map(x=>[x.date.getFullYear()+"-"+x.date.getMonth()+"-"+x.date.getDate(),x]));
        invoices.forEach(x=>{const d=new Date(x.created_at);const slot=byDay.get(d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate());if(slot){slot.total+=Number(x.amount||0);slot.count++;}});
        const periodInvoices=invoices.filter(x=>new Date(x.created_at)>=start&&new Date(x.created_at)<=now);
        const periodTotal=periodInvoices.reduce((sum,x)=>sum+Number(x.amount||0),0);
        const width=900,height=300,pad=48;
        const actualMax=Math.max(0,...daily.map(x=>x.total));
        const rawMax=Math.max(1,actualMax),roughStep=rawMax/5,magnitude=Math.pow(10,Math.floor(Math.log10(roughStep)));
        const normalizedStep=roughStep/magnitude;
        const niceStep=(normalizedStep<=1?1:normalizedStep<=2?2:normalizedStep<=5?5:10)*magnitude;
        const max=Math.max(niceStep*5,Math.ceil(actualMax/niceStep)*niceStep);
        const gridValues=Array.from({length:6},(_,i)=>max*i/5);
        const points=daily.map((x,i)=>({...x,x:pad+(daily.length===1?0:i*(width-pad*2)/(daily.length-1)),y:height-pad-(x.total/max)*(height-pad*2)}));
        const axisMoney=value=>value>=1000000?(value/1000000).toLocaleString("fi-FI",{maximumFractionDigits:1})+" M":Math.round(value/1000).toLocaleString("fi-FI")+" t";
        const path=points.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ");

        // Vertaa valittua jaksoa sitä välittömästi edeltäneeseen yhtä pitkään jaksoon.
        const previousStart=new Date(start.getTime()-dayCount*86400000);
        const previousEnd=new Date(start.getTime()-1);
        const previousInvoices=statsPeriod==="all"?[]:invoices.filter(x=>{const d=new Date(x.created_at);return d>=previousStart&&d<=previousEnd;});
        const previousTotal=previousInvoices.reduce((sum,x)=>sum+Number(x.amount||0),0);
        const revenueChange=previousTotal>0?(periodTotal-previousTotal)/previousTotal*100:null;

        // Aktiivisuus viikonpäivittäin.
        const weekdayNames=["Su","Ma","Ti","Ke","To","Pe","La"];
        const weekdays=weekdayNames.map((name,index)=>({name,total:0,count:0}));
        periodInvoices.forEach(x=>{const day=weekdays[new Date(x.created_at).getDay()];day.total+=Number(x.amount||0);day.count++;});
        const busiestDay=[...weekdays].sort((a,b)=>b.total-a.total)[0];
        const weekdayMax=Math.max(1,...weekdays.map(x=>x.total));

        // Palvelut tunnistetaan laskun työkuvauksesta (esim. Xenon x2).
        const services=serviceCatalog.map(item=>{
          const escaped=item.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
          const re=new RegExp("(?:^| · |, )"+escaped+"\\s+x(\\d+)","gi");
          let quantity=0;
          periodInvoices.forEach(inv=>{const matches=String(inv.work||"").matchAll(re);for(const match of matches)quantity+=Number(match[1]||0);});
          return {...item,quantity,estimatedRevenue:quantity*Number(item.price||0)};
        }).filter(x=>x.quantity>0).sort((a,b)=>b.quantity-a.quantity);
        const serviceTotal=services.reduce((sum,x)=>sum+x.estimatedRevenue,0);

        // Tuloslaskelma: laskutuksesta vähennetään ensin 35 % vero ja sen jälkeen roolikohtainen provisio.
        const roleByUser=new Map(employees.map(e=>[e.id,e.role]));
        const taxTotal=periodTotal*0.35;
        const netTotal=periodTotal-taxTotal;
        const payrollTotal=periodInvoices.reduce((sum,x)=>{
          const storedRole=roleByUser.get(x.created_by)||"mekaanikko";
          const role=storedRole==="admin"?"toimitusjohtaja":storedRole;
          const rate=Number(x.commission_rate??commissions[role]??({harjoittelija:25,mekaanikko:30,kokenut:35,vara_toimitusjohtaja:40,toimitusjohtaja:50}[role]??30));
          return sum+invoiceNet(x)*rate/100;
        },0);
        const companyShare=netTotal-payrollTotal;

        const employeeRanking=Object.values(periodInvoices.reduce((acc,x)=>{
          const key=x.created_by||x.employee_name||"unknown";
          if(!acc[key])acc[key]={name:x.employee_name||"Tuntematon",gross:0,net:0,count:0};
          acc[key].gross+=Number(x.amount||0);acc[key].net+=invoiceNet(x);acc[key].count++;
          return acc;
        },{})).sort((a,b)=>b.gross-a.gross);

        const rankMax=Math.max(1,...employeeRanking.map(x=>x.gross));

        // Työntekijöiden aktiivisuus valitulla aikavälillä.
        const activityByEmployee=Object.values(periodInvoices.reduce((acc,x)=>{
          const key=x.created_by||x.employee_name||"unknown";
          if(!acc[key])acc[key]={name:x.employee_name||"Tuntematon",count:0,gross:0,last:null,days:new Set()};
          const d=new Date(x.created_at);
          acc[key].count++;acc[key].gross+=Number(x.amount||0);
          acc[key].days.add(d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate());
          if(!acc[key].last||d>acc[key].last)acc[key].last=d;
          return acc;
        },{})).map(x=>({...x,activeDays:x.days.size})).sort((a,b)=>b.count-a.count||b.gross-a.gross);

        // Viikon työntekijä lasketaan kuluvan maanantai-alkuisen viikon laskutuksista.
        const currentWeekStart=weekStart();
        const thisWeekInvoices=invoices.filter(x=>new Date(x.created_at)>=currentWeekStart&&new Date(x.created_at)<=now);
        const weeklyEmployee=Object.values(thisWeekInvoices.reduce((acc,x)=>{
          const key=x.created_by||x.employee_name||"unknown";
          if(!acc[key])acc[key]={name:x.employee_name||"Tuntematon",gross:0,count:0};
          acc[key].gross+=Number(x.amount||0);acc[key].count++;
          return acc;
        },{})).sort((a,b)=>b.gross-a.gross)[0];

        // Laskutuksen keskiarvot kellonajan mukaan (paikallinen kellonaika).
        const hourly=Array.from({length:24},(_,hour)=>({hour,count:0,total:0}));
        periodInvoices.forEach(x=>{const h=new Date(x.created_at).getHours();hourly[h].count++;hourly[h].total+=Number(x.amount||0);});
        hourly.forEach(x=>x.average=x.count?x.total/x.count:0);
        const hourlyMax=Math.max(1,...hourly.map(x=>x.average));

        // Ennätykset lasketaan koko historiasta, eivät valitun jakson mukaan.
        const recordInvoice=[...invoices].sort((a,b)=>Number(b.amount||0)-Number(a.amount||0))[0];
        const allDayTotals=Object.values(invoices.reduce((acc,x)=>{
          const d=new Date(x.created_at),key=d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();
          if(!acc[key])acc[key]={date:d,total:0,count:0};
          acc[key].total+=Number(x.amount||0);acc[key].count++;
          return acc;
        },{}));
        const recordDay=[...allDayTotals].sort((a,b)=>b.total-a.total)[0];
        const todayKey=now.getFullYear()+"-"+now.getMonth()+"-"+now.getDate();
        const todaySales=allDayTotals.find(x=>{const d=x.date;return d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate()===todayKey;})?.total||0;
        const weeklyStart=new Date(now);weeklyStart.setDate(now.getDate()-((now.getDay()+6)%7));weeklyStart.setHours(0,0,0,0);
        const priorWeekStart=new Date(weeklyStart);priorWeekStart.setDate(priorWeekStart.getDate()-7);
        const priorWeekEnd=new Date(weeklyStart.getTime()-1);
        const thisWeek=invoices.filter(x=>new Date(x.created_at)>=weeklyStart&&new Date(x.created_at)<=now);
        const lastWeek=invoices.filter(x=>new Date(x.created_at)>=priorWeekStart&&new Date(x.created_at)<=priorWeekEnd);
        const thisWeekTotal=thisWeek.reduce((sum,x)=>sum+Number(x.amount||0),0),lastWeekTotal=lastWeek.reduce((sum,x)=>sum+Number(x.amount||0),0);
        const forecastDays=Math.max(1,Math.ceil((now-weeklyStart)/86400000)+1);
        const monthStart=new Date(now.getFullYear(),now.getMonth(),1),daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
        const monthSales=invoices.filter(x=>new Date(x.created_at)>=monthStart&&new Date(x.created_at)<=now).reduce((sum,x)=>sum+Number(x.amount||0),0);
        const forecast=monthSales/Math.max(1,now.getDate())*daysInMonth;
        const recordEmployee=Object.values(invoices.reduce((acc,x)=>{
          const key=x.created_by||x.employee_name||"unknown";
          if(!acc[key])acc[key]={name:x.employee_name||"Tuntematon",total:0,count:0};
          acc[key].total+=Number(x.amount||0);acc[key].count++;
          return acc;
        },{})).sort((a,b)=>b.total-a.total)[0];

        // Kuukausikalenteri perustuu laskujen luontiaikoihin ja päivittyy automaattisesti laskutusten mukana.
        const activityYear=activityMonth.getFullYear(),activityMonthIndex=activityMonth.getMonth();
        const activityMonthStart=new Date(activityYear,activityMonthIndex,1);
        const activityDaysInMonth=new Date(activityYear,activityMonthIndex+1,0).getDate();
        const activityLeadingDays=(activityMonthStart.getDay()+6)%7;
        const activityPeople=[...new Map(invoices.map(x=>[x.created_by||x.employee_name||"unknown",x.employee_name||"Tuntematon"])).entries()];
        const activityMonthInvoices=invoices.filter(x=>{
          const d=new Date(x.created_at);
          return d.getFullYear()===activityYear&&d.getMonth()===activityMonthIndex&&
            (activityEmployee==="all"||(x.created_by||x.employee_name||"unknown")===activityEmployee);
        });
        const activityDayMap=activityMonthInvoices.reduce((acc,x)=>{
          const d=new Date(x.created_at),key=d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();
          if(!acc[key])acc[key]={count:0,total:0,items:[]};
          acc[key].count++;acc[key].total+=Number(x.amount||0);acc[key].items.push(x);
          return acc;
        },{});
        const activityCalendarCells=Array.from({length:activityLeadingDays+activityDaysInMonth},(_,i)=>i<activityLeadingDays?null:i-activityLeadingDays+1);
        const activityMaxCount=Math.max(1,...Object.values(activityDayMap).map(x=>x.count));
        const activityMonthTotal=activityMonthInvoices.reduce((sum,x)=>sum+Number(x.amount||0),0);
        const activityActiveDays=Object.values(activityDayMap).filter(x=>x.count>0).length;
        const activitySelectedDate=activitySelectedDay?new Date(activitySelectedDay+"T12:00:00"):null;
        const activitySelectedKey=activitySelectedDate?activitySelectedDate.getFullYear()+"-"+activitySelectedDate.getMonth()+"-"+activitySelectedDate.getDate():"";
        const activitySelected=activityDayMap[activitySelectedKey];
        const activityMonthLabel=activityMonth.toLocaleDateString("fi-FI",{month:"long",year:"numeric"});
        return <section className="stats-page">
          <div className="stats-periods">{[["7d","7 päivää"],["30d","30 päivää"],["3m","3 kuukautta"],["6m","6 kuukautta"],["all","Koko ajalta"]].map(([key,label])=><button key={key} className={statsPeriod===key?"active":""} onClick={()=>setStatsPeriod(key)}>{label}</button>)}</div>
          <div className="stats-summary">
            <div className="stat"><div className="stat-top"><span>Päivän myynti</span><TrendingUp size={17}/></div><strong>{money(todaySales)}</strong><small>Ennätys: {recordDay?money(recordDay.total):"—"}</small></div>
            <div className="stat"><div className="stat-top"><span>Yhteensä laskutettu</span><FileText size={17}/></div><strong>{money(periodTotal)}</strong></div>
            <div className="stat"><div className="stat-top"><span>Laskutuksia</span><ClipboardList size={17}/></div><strong>{periodInvoices.length}</strong></div>
            <div className="stat"><div className="stat-top"><span>Laskutuspäiviä</span><Activity size={17}/></div><strong>{daily.filter(x=>x.count>0).length}</strong></div>
          </div>

          <section className="panel activity-calendar-panel">
            <div className="activity-calendar-heading">
              <div><PanelTitle icon={CalendarDays} title="Aktiivisuuskalenteri"/><p className="muted">Laskutusten määrä ja myynti päivittäin. Valitse päivä nähdäksesi sen laskutukset.</p></div>
              <div className="activity-calendar-tools">
                <select aria-label="Rajaa työntekijän mukaan" value={activityEmployee} onChange={e=>{setActivityEmployee(e.target.value);setActivitySelectedDay("");}}>
                  <option value="all">Kaikki työntekijät</option>
                  {activityPeople.map(([id,name])=><option key={id} value={id}>{name}</option>)}
                </select>
                <div className="activity-month-switch">
                  <button type="button" aria-label="Edellinen kuukausi" onClick={()=>{setActivityMonth(new Date(activityYear,activityMonthIndex-1,1));setActivitySelectedDay("");}}>‹</button>
                  <b>{activityMonthLabel}</b>
                  <button type="button" aria-label="Seuraava kuukausi" onClick={()=>{setActivityMonth(new Date(activityYear,activityMonthIndex+1,1));setActivitySelectedDay("");}}>›</button>
                </div>
              </div>
            </div>
            <div className="activity-calendar-summary">
              <div><span>Aktiivisia päiviä</span><strong>{activityActiveDays} <small>/ {activityDaysInMonth}</small></strong></div>
              <div><span>Laskutuksia</span><strong>{activityMonthInvoices.length}</strong></div>
              <div><span>Liikevaihto</span><strong>{money(activityMonthTotal)}</strong></div>
            </div>
            <div className="activity-calendar-weekdays">{["Ma","Ti","Ke","To","Pe","La","Su"].map(day=><span key={day}>{day}</span>)}</div>
            <div className="activity-calendar-grid">
              {activityCalendarCells.map((day,index)=>{
                if(day===null)return <span className="activity-calendar-empty" key={"empty-"+index}/>;
                const key=activityYear+"-"+activityMonthIndex+"-"+day;
                const info=activityDayMap[key];
                const level=info?Math.max(1,Math.min(4,Math.ceil(info.count/activityMaxCount*4))):0;
                const isToday=now.getFullYear()===activityYear&&now.getMonth()===activityMonthIndex&&now.getDate()===day;
                return <button type="button" key={key} className={"activity-calendar-day level-"+level+(isToday?" today":"")+(activitySelectedDay===activityYear+"-"+String(activityMonthIndex+1).padStart(2,"0")+"-"+String(day).padStart(2,"0")?" selected":"")} onClick={()=>setActivitySelectedDay(activityYear+"-"+String(activityMonthIndex+1).padStart(2,"0")+"-"+String(day).padStart(2,"0"))} title={dateFi(new Date(activityYear,activityMonthIndex,day))+" · "+(info?info.count+" laskua · "+money(info.total):"Ei laskutuksia")}>
                  <span>{day}</span>{info&&<small>{info.count} kpl</small>}
                </button>;
              })}
            </div>
            <div className="activity-calendar-legend"><span>Vähemmän</span><i className="level-0"/><i className="level-1"/><i className="level-2"/><i className="level-3"/><i className="level-4"/><span>Enemmän</span></div>
            <div className="activity-day-detail">
              <div className="activity-day-detail-head"><div><b>{activitySelectedDate?dateFi(activitySelectedDate):"Valitse päivä kalenterista"}</b><span>{activitySelected?activitySelected.count+" laskutusta":activitySelectedDate?"Ei laskutuksia valittuna päivänä":"Päivän laskutukset näytetään tässä."}</span></div><strong>{activitySelected?money(activitySelected.total):"—"}</strong></div>
              {activitySelected?.items?.length?<div className="activity-day-invoices">{activitySelected.items.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(item=><div key={item.id}><div><b>{item.employee_name||"Työntekijä"}</b><span>{item.work||"Laskutus"} · {new Date(item.created_at).toLocaleTimeString("fi-FI",{hour:"2-digit",minute:"2-digit"})}</span></div><strong>{money(item.amount)}</strong></div>)}</div>:activitySelectedDate?<Empty text="Tälle päivälle ei löytynyt laskutuksia."/>:null}
            </div>
          </section>

          <div className="stats-feature-grid">
            <section className="panel stats-feature"><PanelTitle icon={CalendarDays} title="Viikkoraportti"/><p className="muted">Kuluvan viikon vertailu edelliseen viikkoon.</p><div className="revenue-compare"><div><span>Tämä viikko · {thisWeek.length} laskua</span><strong>{money(thisWeekTotal)}</strong></div><div><span>Edellinen viikko · {lastWeek.length} laskua</span><strong>{money(lastWeekTotal)}</strong></div><div className="revenue-change"><span>Muutos</span><strong>{lastWeekTotal?((thisWeekTotal-lastWeekTotal)/lastWeekTotal*100).toFixed(1).replace(".",",")+" %":"—"}</strong></div></div></section>
            <section className="panel stats-feature"><PanelTitle icon={TrendingUp} title="Kuukauden myyntiennuste"/><p className="muted">Arvio tämän kuun tähänastisen päiväkeskiarvon perusteella.</p><div className="weekly-employee-total">{money(forecast)}</div><span className="muted">Toteutunut tähän mennessä: {money(monthSales)} · {now.getDate()}/{daysInMonth} päivää</span></section>
            <section className="panel stats-feature weekly-employee-panel"><PanelTitle icon={BadgeCheck} title="Viikon työntekijä"/><p className="muted">Kuluvan viikon suurin laskuttaja.</p>
              {weeklyEmployee?<><div className="weekly-employee-name">{weeklyEmployee.name}</div><div className="weekly-employee-total">{money(weeklyEmployee.gross)}</div><span className="muted">{weeklyEmployee.count} laskutusta tällä viikolla</span></>:<Empty text="Tällä viikolla ei ole vielä laskutuksia."/>}
            </section>
            <section className="panel stats-feature"><PanelTitle icon={Activity} title="Työntekijöiden aktiivisuus"/><p className="muted">Laskutusten määrä, aktiiviset päivät ja viimeisin laskutus valitulla aikavälillä.</p>
              {activityByEmployee.length?<div className="employee-activity-list">{activityByEmployee.map((person,index)=><div className="employee-activity-row" key={person.name+index}><div><b>{person.name}</b><span>{person.count} laskua · {person.activeDays} aktiivista päivää · viimeksi {dateFi(person.last)}</span></div><strong>{money(person.gross)}</strong></div>)}</div>:<Empty text="Ei työntekijöiden aktiivisuutta tällä aikavälillä."/>}
            </section>
          </div>

          <section className="panel stats-feature"><PanelTitle icon={ChartNoAxesCombined} title="Laskutuksen keskiarvot kellonajan mukaan"/><p className="muted">Keskimääräinen laskutussumma jokaisena tuntina. Kellonajat näytetään Suomen paikallisessa ajassa.</p>
            <div className="hourly-chart-wrap"><div className="hourly-chart">{hourly.map(item=><div className="hourly-bar-column" key={item.hour} title={item.count?String(item.hour).padStart(2,"0")+":00 · Keskiarvo "+money(item.average)+" · "+item.count+" laskua":String(item.hour).padStart(2,"0")+":00 · Ei laskuja"}><div className="hourly-bar-area"><i style={{height:(item.average/hourlyMax*100)+"%"}}/></div><span>{item.hour%3===0?String(item.hour).padStart(2,"0"):""}</span></div>)}</div></div>
            <div className="hourly-chart-legend"><span>Keskiarvo per lasku</span><b>{money(periodInvoices.length?periodTotal/periodInvoices.length:0)}</b></div>
          </section>

          <section className="panel stats-feature"><PanelTitle icon={BadgeCheck} title="Ennätykset"/><p className="muted">Hayes Auton kaikkien aikojen ennätykset. Nämä eivät muutu aikavälivalinnasta.</p>
            <div className="records-grid">
              <div><span>Suurin yksittäinen lasku</span><strong>{recordInvoice?money(recordInvoice.amount):"—"}</strong><small>{recordInvoice?recordInvoice.employee_name+" · "+dateFi(recordInvoice.created_at):"Ei tietoja"}</small></div>
              <div><span>Suurin laskutuspäivä</span><strong>{recordDay?money(recordDay.total):"—"}</strong><small>{recordDay?dateFi(recordDay.date)+" · "+recordDay.count+" laskua":"Ei tietoja"}</small></div>
              <div><span>Eniten laskuttanut työntekijä</span><strong>{recordEmployee?money(recordEmployee.total):"—"}</strong><small>{recordEmployee?recordEmployee.name+" · "+recordEmployee.count+" laskua":"Ei tietoja"}</small></div>
            </div>
          </section>

          <section className="panel stats-chart-panel"><PanelTitle icon={ChartNoAxesCombined} title="Laskutus päivittäin"/><p className="muted">Vie hiiri käyrän pisteen päälle nähdäksesi päivän ja tarkan laskutussumman. Summat näytetään ennen veroja.</p>
            <div className="stats-chart-wrap"><svg className="stats-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Päivittäinen laskutuskaavio">{gridValues.map((value,i)=>{const y=height-pad-(value/max)*(height-pad*2);return <g key={i}><line x1={pad} y1={y} x2={width-pad} y2={y} stroke="#354253" strokeWidth="1" strokeDasharray={i===0?"0":"4 5"}/><text x={pad-9} y={y+4} textAnchor="end" fill="#9aa8b8" fontSize="12">{axisMoney(value)}</text></g>;})}<line x1={pad} y1={pad} x2={pad} y2={height-pad} stroke="#354253" strokeWidth="1"/><path d={path} fill="none" stroke="#398bff" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>{points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={daily.length>120?2.2:4} fill="#80baff" stroke="#0b1119" strokeWidth="2"><title>{dateFi(p.date)} · {money(p.total)} · {p.count} laskua</title></circle>)}</svg></div>
            <div className="stats-chart-labels"><span>{daily[0]?dateFi(daily[0].date):"—"}</span><span>{daily[daily.length-1]?dateFi(daily[daily.length-1].date):"—"}</span></div>
          </section>

          <div className="stats-feature-grid">
            <section className="panel stats-feature"><PanelTitle icon={Activity} title="Aktiivisimmat päivät"/><p className="muted">Laskutus ja laskujen määrä viikonpäivittäin.</p>
              <div className="weekday-list">{weekdays.map(day=><div className="weekday-row" key={day.name}><b>{day.name}</b><div className="stats-bar-track"><i style={{width:`${day.total/weekdayMax*100}%`}}/></div><span>{day.count} kpl</span><strong>{money(day.total)}</strong></div>)}</div>
              <div className="stats-insight">Vilkkain päivä: <b>{busiestDay?.name||"—"}</b> · {money(busiestDay?.total||0)}</div>
            </section>
            <section className="panel stats-feature"><PanelTitle icon={CircleDollarSign} title="Suosituimmat palvelut"/><p className="muted">Palveluiden kappalemäärät valitulla aikavälillä. Arvioitu myynti käyttää nykyistä hinnastoa.</p>
              {services.length?<div className="service-stats-list">{services.slice(0,8).map(item=><div className="service-stat-row" key={item.id}><div><b>{item.name}</b><span>{item.quantity} kpl · {money(item.estimatedRevenue)}</span></div><div className="stats-bar-track"><i style={{width:`${item.quantity/Math.max(1,services[0].quantity)*100}%`}}/></div></div>)}</div>:<Empty text="Tällä aikavälillä ei ole palvelulaskutuksia."/>}
              <div className="stats-insight">Palveluiden arvioitu myynti: <b>{money(serviceTotal)}</b></div>
            </section>
          </div>

          <section className="panel stats-feature"><PanelTitle icon={CircleDollarSign} title="Yrityksen tuloslaskelma"/><p className="muted">Laskutuksesta vähennetään ensin 35 % verot ja sen jälkeen työntekijöiden roolikohtaiset provisiot.</p>
            <div className="profit-grid">
              <div><span>Kokonaislaskutus</span><strong>{money(periodTotal)}</strong></div>
              <div><span>Verot 35 %</span><strong className="negative">− {money(taxTotal)}</strong></div>
              <div><span>Verot vähennetty</span><strong>{money(netTotal)}</strong></div>
              <div><span>Työntekijöiden provisiot</span><strong className="negative">− {money(payrollTotal)}</strong></div>
              <div className="profit-result"><span>Yritykselle jää</span><strong>{money(companyShare)}</strong></div>
            </div>
          </section>

          <div className="stats-feature-grid">
            <section className="panel stats-feature"><PanelTitle icon={Users} title="Työntekijöiden ranking"/><p className="muted">Järjestetty kokonaislaskutuksen mukaan valitulla aikavälillä.</p>
              {employeeRanking.length?<div className="employee-stats-ranking">{employeeRanking.map((person,index)=><div className="employee-stats-row" key={person.name+index}><b className="employee-stats-place">#{index+1}</b><div className="employee-stats-main"><strong>{person.name}</strong><div className="stats-bar-track"><i style={{width:`${person.gross/rankMax*100}%`}}/></div><small>{person.count} laskua · Netto {money(person.net)}</small></div><strong>{money(person.gross)}</strong></div>)}</div>:<Empty text="Ei laskutuksia tällä aikavälillä."/>}
            </section>
            <section className="panel stats-feature"><PanelTitle icon={ChartNoAxesCombined} title="Liikevaihdon vertailu"/><p className="muted">{statsPeriod==="all"?"Koko ajalta -näkymässä vertailujaksoa ei ole.":"Vertailu valittua aikaväliä edeltävään yhtä pitkään jaksoon."}</p>
              <div className="revenue-compare"><div><span>Valittu jakso</span><strong>{money(periodTotal)}</strong></div><div><span>Edellinen jakso</span><strong>{statsPeriod==="all"?"—":money(previousTotal)}</strong></div><div className="revenue-change"><span>Muutos</span><strong className={revenueChange===null?"":revenueChange>=0?"positive":"negative"}>{statsPeriod==="all"||revenueChange===null?"—":(revenueChange>=0?"+":"")+revenueChange.toLocaleString("fi-FI",{maximumFractionDigits:1})+" %"}</strong></div></div>
              {statsPeriod!=="all"&&previousTotal===0&&<small className="muted">Edellisellä vertailujaksolla ei ollut laskutuksia.</small>}
            </section>
          </div>
          <section className="panel stats-invoices"><PanelTitle icon={FileText} title={`Kaikki laskutukset (${periodInvoices.length})`}/><InvoiceRows items={periodInvoices} onDelete={deleteInvoice} gross/></section>
        </section>;
      })()}
      {page==="prices"&&<section className="panel narrow"><PanelTitle icon={CircleDollarSign} title="Hinnasto"/><p className="muted">Hayes Auton palveluiden hinnat.</p><div className="price-list">{serviceCatalog.map(item=><div className="price-row" key={item.id}><b>{item.name}</b><strong>{money(item.price)}</strong></div>)}</div>{viewMode==="admin"&&isAdmin&&<div className="catalog-admin"><h3>Hinnaston hallinta</h3><p className="muted">Muuta palveluiden nimiä ja hintoja tai lisää uusia palveluita. Muutokset näkyvät heti työntekijöiden hinnastossa ja uusissa laskutuksissa.</p>{serviceCatalog.map(item=><div className="catalog-edit-row" key={item.id}><input aria-label="Palvelun nimi" value={item.name} onChange={e=>setServiceCatalog(prev=>prev.map(x=>x.id===item.id?{...x,name:e.target.value}:x))}/><input aria-label="Hinta euroina" type="number" min="0" step="1" value={item.price} onChange={e=>setServiceCatalog(prev=>prev.map(x=>x.id===item.id?{...x,price:e.target.value}:x))}/><button className="secondary compact" onClick={()=>updateCatalogService(item.id,item)}>Tallenna</button><button className="icon-btn" title="Poista hinnastosta" onClick={()=>deactivateCatalogService(item.id)}><Trash2 size={15}/></button></div>)}<form className="catalog-add form" onSubmit={addCatalogService}><label>Uuden palvelun nimi<input required value={newServiceName} onChange={e=>setNewServiceName(e.target.value)} placeholder="Palvelun nimi"/></label><label>Hinta (€)<input required type="number" min="0" step="1" value={newServicePrice} onChange={e=>setNewServicePrice(e.target.value)} placeholder="Esim. 10000"/></label><button className="primary"><Plus size={16}/> Lisää hinnastoon</button></form></div>}</section>}
       {page==="home"&&viewMode==="admin"&&isAdmin&&<><section className="welcome panel admin-welcome"><div className="welcome-top"><div className="welcome-icon"><ShieldCheck/></div><div><h1>Hallintakeskus</h1><p>Hayes Auton henkilöstö, hakemukset ja asetukset yhdessä paikassa.</p></div></div><div className="admin-stats"><button className="admin-stat" onClick={()=>setPage("applications")}><span>Avoimet hakemukset</span><strong>{applications.filter(a=>a.status==="pending").length}</strong><small>Katso hakemukset</small></button><button className="admin-stat" onClick={()=>setPage("employees")}><span>Työntekijät</span><strong>{employees.filter(e=>["employee","admin","harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja"].includes(e.role)).length}</strong><small>Hallitse henkilöstöä</small></button><button className="admin-stat" onClick={()=>setPage("notices")}><span>Ilmoituksia</span><strong>{notices.length}</strong><small>Hallinnoi ilmoituksia</small></button><button className="admin-stat" onClick={()=>setPage("activity")}><span>Toimintatapahtumat</span><strong>{activityLogs.length}</strong><small>Avaa toimintaloki</small></button></div></section><div className="admin-overview-row"><section className="panel admin-overview-panel"><PanelTitle icon={CircleDollarSign} title="Yrityksen tilanne"/><div className="admin-overview-values"><div><span>Tämän viikon laskutus</span><b>{money(week.reduce((sum,x)=>sum+Number(x.amount||0),0))}</b></div><div><span>Verot 35 %</span><b>{money(week.reduce((sum,x)=>sum+Number(x.amount||0)*.35,0))}</b></div><div><span>Viimeisin laskutus</span><b>{invoices[0]?dateFi(invoices[0].created_at):"Ei laskutuksia"}</b></div></div></section><section className="panel admin-overview-panel"><PanelTitle icon={Activity} title="Viimeisimmät tapahtumat" action="Koko loki" onAction={()=>setPage("activity")}/>{activityLogs.length?activityLogs.slice(0,4).map(log=><div className="activity-row" key={log.id}><b>{log.action}</b><span>{log.actor_name} · {dateFi(log.created_at)}</span><small>{log.details}</small></div>):<Empty text="Toimintaloki alkaa kerätä tapahtumia tästä eteenpäin."/ >}</section></div><div className="admin-shortcuts"><button className="admin-shortcut" onClick={()=>setPage("applications")}><ClipboardList/><span><b>Hakemukset</b><small>Hyväksy tai hylkää käyttöoikeushakemuksia.</small></span></button><button className="admin-shortcut" onClick={()=>setPage("employees")}><Users/><span><b>Työntekijät</b><small>Katso henkilöstö ja vaihda rooleja.</small></span></button><button className="admin-shortcut" onClick={()=>setPage("payroll")}><CircleDollarSign/><span><b>Palkanmaksu</b><small>Maksa työntekijöiden kertyneet palkat ja bonukset.</small></span></button><button className="admin-shortcut" onClick={()=>setPage("commissions")}><Settings/><span><b>Provisiot</b><small>Muokkaa roolikohtaisia prosentteja.</small></span></button><button className="admin-shortcut" onClick={()=>setPage("notices")}><Bell/><span><b>Ilmoitukset</b><small>Julkaise tiedotteita työntekijöille.</small></span></button></div></>}
      {page==="home"&&viewMode!=="admin"&&<><section className="welcome panel"><div className="welcome-top"><div className="welcome-icon"><CarFront/></div><div><h1>Tervetuloa, {displayName}!</h1><p>{profile?.role==="admin" || profile?.role==="toimitusjohtaja"?"Hayes Auto · Toimitusjohtaja":profile?.role==="vara_toimitusjohtaja"?"Hayes Auto · Vara-toimitusjohtaja":profile?.role==="kokenut"?"Hayes Auto · Kokenut":profile?.role==="harjoittelija"?"Hayes Auto · Harjoittelija":"Hayes Auto · Mekaanikko"} · {profile?.character_name || "Pelihahmoa ei asetettu"}</p></div></div><div className="stats-grid"><Stat label="Laskutukset" value={money(own.reduce((s,x)=>s+Number(x.amount||0),0))} icon={FileText}/><Stat label="Maksettava palkka" value={money(ownSalaryTotal)} icon={CircleDollarSign}/><Stat label="Omat laskutukset" value={own.length} icon={ClipboardList}/></div><div className="weekly-target-card"><div className="weekly-target-heading"><span>Viikkoraja</span><strong>{weeklyTarget>0?Math.round(weeklyProgress):0} %</strong></div><div className="weekly-target-track"><div className="weekly-target-fill" style={{width:`${Math.min(100,Math.max(0,weeklyProgress))}%`}}/></div><div className="weekly-target-amount"><b>{compactMoney(ownWeekGrossTotal)} / {compactMoney(weeklyTarget)}</b><span>Tämän viikon laskutukset</span></div><div className="weekly-target-commission" style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:10,paddingTop:9,borderTop:"1px solid rgba(148,163,184,.14)"}}><span style={{fontSize:12,color:"#9aa8b8"}}>Oma provisio</span><strong style={{fontSize:14,fontWeight:700,color:"#80baff"}}>{ownCommissionRate} %</strong></div></div><div className="action-row"><button className="secondary" onClick={()=>setEditDashboard(v=>!v)}><SlidersHorizontal size={16}/>{editDashboard?"Valmis":"Järjestä etusivua"}</button><button className="primary" onClick={()=>setShowInvoice(true)}><Plus size={17}/> Kirjaa laskutus</button><button className="secondary" onClick={()=>setPage("profile")}><Settings size={16}/> Oma profiili</button></div></section><div className="content-grid"><section className="panel" style={{order:dashboardOrder.indexOf("notices")}}><PanelTitle icon={Bell} title="Ilmoitukset" action={editDashboard?<span className="dash-move"><button onClick={()=>moveDashboard("notices",-1)}>↑</button><button onClick={()=>moveDashboard("notices",1)}>↓</button></span>:undefined}/>{notices.length?notices.slice(0,5).map(n=><div className="notice-card homepage-notice" key={n.id}><b>{n.title}</b><p>{n.body}</p><span>{n.author_name||"Hayes Auto"} · {dateFi(n.created_at)}</span></div>):<Empty text="Ei uusia ilmoituksia."/>}</section><section className="panel" style={{order:dashboardOrder.indexOf("invoices")}}><PanelTitle icon={Activity} title="Viimeisimmät laskutukset" action={editDashboard?<span className="dash-move"><button onClick={()=>moveDashboard("invoices",-1)}>↑</button><button onClick={()=>moveDashboard("invoices",1)}>↓</button></span>:"Näytä kaikki"} onAction={()=>setPage("invoices")}/><InvoiceRows items={own.slice(0,6)} onDelete={deleteInvoice} gross/></section><section className="panel" style={{order:dashboardOrder.indexOf("ranking")}}><PanelTitle icon={ChartNoAxesCombined} title="Viikon laskuttajat" action={editDashboard?<span className="dash-move"><button onClick={()=>moveDashboard("ranking",-1)}>↑</button><button onClick={()=>moveDashboard("ranking",1)}>↓</button></span>:undefined}/>{ranking.length?ranking.slice(0,8).map((r,i)=><div className="rank-row" key={r.name+i}><b className="rank-number">#{i+1}</b><div className="rank-avatar">{r.name.slice(0,1)}</div><div className="rank-name"><b>{r.name}</b><span>{r.count} laskua</span></div><strong>{money(r.total)}</strong></div>):<Empty text="Tällä viikolla ei ole vielä laskutuksia."/ >}</section></div></>}
      {page==="payroll"&&canAccess("payroll")&&(()=> {
        const paidIds=new Set(payrollPayments.flatMap(p=>p.invoice_ids||[]).map(String));
        const activeEmployees=employees.filter(e=>["employee","admin","harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja"].includes(e.role));
        const allRows=activeEmployees.map(e=>{
          const pending=invoices.filter(x=>x.created_by===e.id&&!paidIds.has(String(x.id)));
          const paid=payrollPayments.filter(p=>p.employee_id===e.id);
          const accrued=pending.reduce((sum,x)=>sum+Number(x.commission_amount??(invoiceNet(x)*Number(x.commission_rate??30)/100)),0);
          const lastRegular=paid.filter(p=>p.payment_type==="salary"&&!p.is_advance).reduce((latest,p)=>!latest||new Date(p.created_at)>new Date(latest)?p.created_at:latest,null);
          const advances=paid.filter(p=>p.is_advance&&(!lastRegular||new Date(p.created_at)>new Date(lastRegular))).reduce((sum,p)=>sum+Number(p.amount||0),0);
          const due=Math.max(0,accrued-advances);
          const lastRegularAt=lastRegular?new Date(lastRegular):null;
          const weeklyGross=invoices.filter(x=>x.created_by===e.id&&new Date(x.created_at)>=weekStart()&&(!lastRegularAt||new Date(x.created_at)>lastRegularAt)).reduce((sum,x)=>sum+Number(x.amount||0),0);
          const weeklyTarget=Number(weeklyTargets[e.role]??500000);
          return {...e,pending,paid,due,accrued,advances,invoiceGross:pending.reduce((sum,x)=>sum+Number(x.amount||0),0),count:pending.length,weeklyGross,weeklyTarget,targetReached:weeklyTarget<=0||weeklyGross>=weeklyTarget};
        });
        const rows=allRows.filter(e=>!payrollSearch||[e.discord_name,e.character_name,e.role].join(" ").toLowerCase().includes(payrollSearch.toLowerCase()))
          .filter(e=>payrollFilter==="all"||(payrollFilter==="unpaid"?e.count>0:e.paid.length>0))
          .filter(e=>!payrollTargetOnly||e.targetReached)
          .sort((a,b)=>payrollSort==="lowest"?a.invoiceGross-b.invoiceGross:b.invoiceGross-a.invoiceGross);
        const dueTotal=allRows.reduce((sum,e)=>sum+e.due,0);
        const paidTotal=payrollPayments.reduce((sum,p)=>sum+Number(p.amount||0),0);
        const unpaidCount=activeEmployees.reduce((sum,e)=>sum+invoices.filter(x=>x.created_by===e.id&&!paidIds.has(String(x.id))).length,0);
        return <section className="payroll-page">
          <div className="payroll-summary-grid">
            <div className="payroll-stat"><span>Odottavat palkat</span><strong>{unpaidCount} kpl</strong><small>Kirjaukset odottavat maksua</small></div>
            <div className="payroll-stat"><span>Maksettavat palkat</span><strong className="payroll-accent">{money(dueTotal)}</strong><small>Työntekijöiden provisiot</small></div>
            <div className="payroll-stat"><span>Maksetut palkat ja bonukset</span><strong>{money(paidTotal)}</strong><small>Kaikki kirjatut maksut</small></div>
            <div className="payroll-stat"><span>Yrityksen osuus</span><strong>{money(invoices.reduce((sum,x)=>sum+invoiceNet(x),0)-invoices.reduce((sum,x)=>sum+Number(x.commission_amount||0),0))}</strong><small>Verojen jälkeinen osuus ennen muita kuluja</small></div>
          </div>
          <section className="panel payroll-panel">
            <div className="payroll-toolbar"><div><h3>Palkanmaksu</h3><p className="muted">Tarkastele kertyneitä palkkoja ja merkitse maksut tehdyiksi.</p></div><div className="payroll-tools"><div className="segmented-control"><button className={payrollFilter==="unpaid"?"selected":""} onClick={()=>setPayrollFilter("unpaid")}>Maksamattomat</button><button className={payrollFilter==="all"?"selected":""} onClick={()=>setPayrollFilter("all")}>Kaikki</button><button className={payrollFilter==="paid"?"selected":""} onClick={()=>setPayrollFilter("paid")}>Maksettuja</button></div><select className="payroll-sort-select" aria-label="Järjestä laskutuksen mukaan" value={payrollSort} onChange={e=>setPayrollSort(e.target.value)}><option value="highest">Eniten laskuttaneet ensin</option><option value="lowest">Vähiten laskuttaneet ensin</option></select><button type="button" className={`payroll-target-toggle ${payrollTargetOnly?"selected":""}`} aria-pressed={payrollTargetOnly} onClick={()=>setPayrollTargetOnly(v=>!v)}>Viikkotavoite täynnä</button><input value={payrollSearch} onChange={e=>setPayrollSearch(e.target.value)} placeholder="Etsi työntekijää…"/></div></div>
            <form className="payroll-bonus-form" onSubmit={payBonus}><div><b>Maksa bonus</b><small>Kirjaa erillinen bonus työntekijälle.</small></div><select required value={bonusEmployee} onChange={e=>setBonusEmployee(e.target.value)}><option value="">Valitse työntekijä</option>{activeEmployees.map(e=><option key={e.id} value={e.id}>{e.discord_name||e.character_name||"Työntekijä"}</option>)}</select><input required type="number" min="1" step="1" value={bonusAmount} onChange={e=>setBonusAmount(e.target.value)} placeholder="Summa (€)"/><input value={bonusNote} onChange={e=>setBonusNote(e.target.value)} placeholder="Bonuksen selite"/><button className="primary compact"><Plus size={15}/> Kirjaa bonus</button></form>
            <div className="payroll-table-head"><span>Työntekijä</span><span>Rooli</span><span>Laskutukset</span><span>Maksettava palkka</span><span>Toiminto</span></div>
            {rows.length?rows.map(e=><div className="payroll-employee" key={e.id}><div className="payroll-employee-main"><UserAvatar url={e.discord_avatar_url} name={e.discord_name}/><div><b>{e.discord_name||"Discord-käyttäjä"}</b><small>{e.count} maksamatonta laskua · {e.paid.length} aiempaa maksua · Viikkotavoite {e.targetReached?"täynnä":`${money(e.weeklyGross)} / ${money(e.weeklyTarget)}`}</small></div></div><span className="payroll-role">{roleNames[e.role]||e.role}</span><b>{money(e.invoiceGross)}</b><strong className="payroll-accent">{money(e.due)}</strong><div>{e.count>0?<button className="primary compact" onClick={()=>openSalaryDialog(e)}>Maksa palkka</button>:<span className="muted">Ei avoimia palkkoja</span>}</div>
              {e.count>0&&<><button type="button" className="payroll-expand" aria-expanded={!!expandedPayroll[e.id]} onClick={()=>setExpandedPayroll(prev=>({...prev,[e.id]:!prev[e.id]}))}><ChevronDown size={15} className={expandedPayroll[e.id]?"is-open":""}/><span>{expandedPayroll[e.id]?"Piilota laskutukset":"Näytä laskutukset"} ({e.count} kpl)</span></button>{expandedPayroll[e.id]&&<div className="payroll-detail"><span>Maksamattomat työt ({e.count} kpl)</span>{e.pending.slice(0,12).map(x=><div className="payroll-invoice" key={x.id}><span>{dateFi(x.created_at)} · {x.work}</span><b>{money(x.commission_amount??(invoiceNet(x)*Number(x.commission_rate??30)/100))}</b></div>)}</div>}</>}
            </div>):<Empty text="Tällä suodatuksella ei löytynyt työntekijöitä."/>}
          </section>
          <section className="panel payroll-history"><h3>Viimeisimmät palkkamaksut</h3>{payrollPayments.length?payrollPayments.slice(0,30).map(p=><div className="payroll-history-row" key={p.id}><div><b>{p.employee_name}</b><small>{p.payment_type==="bonus"?"Bonus":"Palkka"} · {p.note||"—"} · {dateFi(p.created_at)}</small></div><strong>{money(p.amount)}</strong></div>):<Empty text="Palkkamaksuja ei ole vielä kirjattu."/>}</section>
        </section>;
      })()}
      {page==="raffles"&&approved&&<section className="raffles-page">
        <div className="raffles-heading"><div><span className="eyebrow">HAYES AUTO / ARVONNAT</span><h2>{isDirector?"Arvontojen hallinta":"Arpojen myynti"}</h2><p className="muted">{isDirector?"Luo arvontoja, kirjaa arpaostokset ja hallitse arvontoja.":"Kirjaa asiakkaiden arpaostot avoimiin arvontoihin."}</p></div><div className="raffle-count"><Trophy size={18}/><b>{raffles.length}</b><span>arvontaa</span></div></div>
        <div className="raffles-layout">
          {viewMode==="admin"&&isDirector&&<section className="panel raffle-create-panel"><PanelTitle icon={Plus} title="Luo uusi arvonta"/><form className="form" onSubmit={createRaffle}><label>Arvonnan nimi<input required maxLength="80" value={newRaffleTitle} onChange={e=>setNewRaffleTitle(e.target.value)} placeholder="Esim. Skylle arvonta"/></label><label>Arpojen myynti päättyy<input required type="date" min={new Date().toISOString().slice(0,10)} value={newRaffleEndDate} onChange={e=>setNewRaffleEndDate(e.target.value)}/></label><label>Arvan hinta (€)<input required type="number" min="0.01" max="1000000000" step="0.01" value={newRafflePrice} onChange={e=>setNewRafflePrice(e.target.value)} placeholder="Esim. 1000"/></label><button className="primary" disabled={raffleBusy}><Plus size={16}/> Luo arvonta</button></form></section>}
          <section className="panel raffle-entry-panel"><PanelTitle icon={Ticket} title="Lisää arpaostaja"/>{raffles.some(r=>!r.winner_entry_id&&!r.sales_closed&&new Date(r.sales_end_date+"T23:59:59")>=new Date())?<form className="form" onSubmit={addRaffleEntry}><label>Arvonta<select required value={selectedRaffleId} onChange={e=>setSelectedRaffleId(e.target.value)}>{raffles.filter(r=>!r.winner_entry_id&&!r.sales_closed&&new Date(r.sales_end_date+"T23:59:59")>=new Date()).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label><label>Ostajan Discord-nimi<input required maxLength="100" value={raffleBuyerName} onChange={e=>setRaffleBuyerName(e.target.value)} placeholder="Discord-nimi"/></label><label>Ostettujen arpojen määrä<input required type="number" min="1" max="100000" step="1" value={raffleTicketCount} onChange={e=>setRaffleTicketCount(e.target.value)}/></label><div className="raffle-price-summary"><span>Arvan hinta</span><b>{money(raffles.find(r=>r.id===selectedRaffleId)?.ticket_price||0)}</b><span>Yhteensä</span><strong>{money(Number(raffleTicketCount||0)*Number(raffles.find(r=>r.id===selectedRaffleId)?.ticket_price||0))}</strong></div><button className="primary" disabled={raffleBusy}><Plus size={16}/> Lisää arvat</button></form>:<Empty text="Ei avoimia arvontoja. Luo ensin uusi arvonta."/ >}</section>
        </div>
        <div className="raffle-list">{raffles.length?raffles.map(r=>{const entries=raffleEntries.filter(x=>x.raffle_id===r.id);const total=entries.reduce((sum,x)=>sum+Number(x.ticket_count||0),0);const ended=new Date(r.sales_end_date+"T23:59:59")<new Date();const closed=!!r.sales_closed||ended;return <section className="panel raffle-card" key={r.id}>{raffleAnimation?.raffleId===r.id&&<div className="raffle-draw-animation" role="status" aria-live="polite"><button type="button" className="raffle-animation-close" aria-label="Sulje voittajan animaatio" onClick={()=>setRaffleAnimation(null)}>×</button><div className="raffle-animation-caption">ARVONNAN TULOS</div><div className="raffle-machine"><div className="raffle-machine-label">HAYES AUTO DRAW</div><div className="raffle-machine-slot"/><div className="raffle-ball"><span>{raffleAnimation.revealed?raffleAnimation.winnerName:"?"}</span></div><div className="raffle-machine-base"/></div>{raffleAnimation.revealed?<><strong>VOITTAJA!</strong><span>{raffleAnimation.winnerName}</span></>:<><strong className="raffle-suspense-title">ARVONTA KÄYNNISSÄ</strong><span className="raffle-suspense-text">Pallo pyörii… kuka vie voiton?</span></>}</div>}<div className="raffle-card-head"><div><span className="eyebrow">ARVONTA</span><h3>{r.title}</h3><p className="muted">Arpamyynti päättyy {dateFi(r.sales_end_date+"T12:00:00")} · Arpa {Number(r.ticket_price)>0?money(r.ticket_price):"Ei hintaa"}</p></div><span className={r.winner_entry_id?"raffle-status drawn":closed?"raffle-status ended":"raffle-status open"}>{r.winner_entry_id?"Arvottu":closed?"Myynti päättynyt":"Myynnissä"}</span></div><div className="raffle-stats"><div><b>{total}</b><span>Myydyt arvat</span></div><div><b>{entries.length}</b><span>Ostajaa</span></div>{viewMode==="admin"&&isDirector&&<div className="raffle-revenue-stat"><b>{money(total*Number(r.ticket_price||0))}</b><span>Tuotto yhteensä</span></div>}</div>{r.winner_entry_id&&<div className="raffle-winner"><Trophy size={18}/><div><small>VOITTAJA</small><b>{r.winner_name}</b></div></div>}<div className="raffle-entry-list"><div className="raffle-entry-head"><b>Arpaostajat</b><span>Arpoja</span></div>{entries.length?entries.map(x=><div className="raffle-entry-row" key={x.id}><span>{x.buyer_discord_name}</span><b>{x.ticket_count} kpl</b></div>):<p className="muted">Arpaostoksia ei ole vielä lisätty.</p>}</div>{viewMode==="admin"&&isDirector&&<div className="raffle-manager-actions">{!r.winner_entry_id&&!closed&&<><button className="secondary" disabled={raffleBusy} onClick={()=>closeRaffleSales(r)}>Lopeta arpamyynti</button><button className="primary raffle-draw-button" disabled={raffleBusy||total===0} onClick={()=>drawRaffleWinner(r)}><Shuffle size={16}/> Arvo voittaja nyt</button></>}{(r.winner_entry_id||closed)&&<button className="secondary raffle-delete-button" disabled={raffleBusy} onClick={()=>deleteRaffle(r)}><Trash2 size={15}/> Poista vanha arvonta</button>}</div>}</section>}) : <section className="panel"><Empty text="Arvontoja ei ole vielä luotu. Luo ensimmäinen arvonta yllä."/></section>}</div>
      </section>}
      {page==="activity"&&canAccess("activity")&&<section className="panel"><PanelTitle icon={Activity} title="Toimintaloki"/><p className="muted activity-intro">Johdon näkymä yrityksen tärkeisiin muutoksiin ja tapahtumiin.</p>{activityLogs.length?activityLogs.map(log=><div className="activity-row activity-full-row" key={log.id}><div><b>{log.action}</b><span>{log.actor_name} · {new Date(log.created_at).toLocaleString("fi-FI")}</span><small>{log.details}</small></div></div>):<Empty text="Toimintaloki on vielä tyhjä."/ >}</section>}
      {page==="invoices"&&<section className="panel"><PanelTitle icon={FileText} title="Laskutushistoria" action={<button className="primary compact" onClick={()=>setShowInvoice(true)}><Plus size={15}/> Uusi laskutus</button>}/><div className="searchbox"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Hae hahmolla, työntekijällä tai työllä…"/></div><InvoiceRows items={own.filter(x => [x.character_name,x.employee_name,x.vehicle,x.work].join(" ").toLowerCase().includes(search.toLowerCase()))} onDelete={deleteInvoice} gross/></section>}
      {page==="profile"&&<section className="panel narrow"><PanelTitle icon={UserRound} title="Oma profiili"/><div className="profile-summary"><UserAvatar url={profile?.discord_avatar_url} name={displayName} className="avatar large"/><div><b>{displayName}</b><span>{session.user.email || "Discord-käyttäjä"}</span></div><BadgeCheck className="verified"/></div><form onSubmit={saveCharacter} className="form"><label>Pelihahmon nimi <em>Pakollinen laskutuksissa</em><input required value={form.character_name || profile?.character_name || ""} onChange={e=>setForm({...form,character_name:e.target.value})} placeholder="Esim. Joonas Hayes"/></label><p className="hint">Tallennat nimen kerran. Se lisätään automaattisesti kaikkiin tekemiisi uusiin laskutuksiin.</p><button className="primary">Tallenna pelihahmon nimi</button></form></section>}
      {page==="apply"&&<section className="panel narrow"><PanelTitle icon={ClipboardList} title="Käyttöoikeushakemus"/>{profile?.application_status==="pending"?<div className="status-box"><Clock3/> Hakemus on käsittelyssä.</div>:profile?.application_status==="approved"?<div className="status-box success"><Check/> Käyttöoikeutesi on hyväksytty.</div>:<form className="form" onSubmit={submitApplication}><p className="muted">Kerro lyhyesti, kuka olet Hayes Autossa ja miksi tarvitset pääsyn laskutusjärjestelmään.</p><label>Hakemuksen viesti<textarea required rows="5" value={applyText} onChange={e=>setApplyText(e.target.value)} placeholder="Kirjoita hakemuksesi tähän…"/></label><button className="primary">Lähetä hakemus</button></form>}</section>}
      {page==="commissions"&&canAccess("commissions")&&<section className="panel narrow admin-settings-panel commission-settings-panel"><PanelTitle icon={Settings} title="Roolien provisiot"/><p className="settings-intro">Provisio lasketaan laskutuksen verojen jälkeisestä 65 prosentista. Vain toimitusjohtaja voi muuttaa näitä prosentteja.</p><div className="admin-settings-list">{[["harjoittelija","Harjoittelija"],["mekaanikko","Mekaanikko"],["kokenut","Kokenut"],["vara_toimitusjohtaja","Vara-toimitusjohtaja"],["toimitusjohtaja","Toimitusjohtaja"]].map(([key,label])=><div className="admin-setting-row" key={key}><span className="admin-setting-name">{label}</span><div className="admin-setting-input"><input aria-label={label+" provisio"} type="number" min="0" max="100" step="1" value={commissions[key]??0} onChange={e=>setCommissions({...commissions,[key]:e.target.value})}/><span className="admin-setting-unit">%</span></div></div>)}</div><button className="primary admin-settings-save" onClick={saveCommissions}><Save size={16}/> Tallenna provisiot</button></section>}
      {page==="weekly-targets"&&canAccess("weekly_targets")&&<section className="panel narrow admin-settings-panel"><PanelTitle icon={ChartNoAxesCombined} title="Viikkolaskutuksen minimirajat"/><p className="settings-intro">Aseta jokaiselle roolille oma vähimmäislaskutus viikossa. Työntekijän etusivulla näytetään hänen roolinsa raja ja kuluvan viikon laskutukset ennen veroja.</p><div className="admin-settings-list">{[["harjoittelija","Harjoittelija"],["mekaanikko","Mekaanikko"],["kokenut","Kokenut"],["vara_toimitusjohtaja","Vara-toimitusjohtaja"],["toimitusjohtaja","Toimitusjohtaja"]].map(([key,label])=><div className="admin-setting-row" key={key}><span className="admin-setting-name">{label}</span><div className="admin-setting-input"><input aria-label={label+" viikkoraja"} type="number" min="0" step="1000" value={weeklyTargets[key]??500000} onChange={e=>setWeeklyTargets({...weeklyTargets,[key]:e.target.value})}/><span className="admin-setting-unit">€</span></div></div>)}</div><button className="primary admin-settings-save" onClick={saveWeeklyTargets}><Save size={16}/> Tallenna viikkorajat</button></section>}
      {page==="employees"&&canAccess("employees")&&<section className="panel"><PanelTitle icon={Users} title="Työntekijät"/><p className="muted">Hallinnoi hyväksyttyjen työntekijöiden rooleja.</p>{employees.filter(e=>["employee","admin","harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja"].includes(e.role)).map(e=><div className="employee-row" key={e.id}><div className="employee-identity"><UserAvatar url={e.discord_avatar_url} name={e.discord_name}/><div><b>{e.discord_name||"Discord-käyttäjä"}</b><span>{e.character_name||"Pelihahmoa ei asetettu"} · {e.role||"pending"}</span></div></div><div className="employee-actions"><button type="button" className="secondary employee-profile-button" onClick={()=>{setSelectedEmployee(e);setPage("employee-profile");}}><UserRound size={15}/> Avaa profiili</button><select value={["harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja","admin"].includes(e.role)?e.role:""} onChange={ev=>updateEmployeeRole(e.id,ev.target.value)}><option value="" disabled>Valitse rooli</option><option value="harjoittelija">Harjoittelija</option><option value="mekaanikko">Mekaanikko</option><option value="kokenut">Kokenut</option><option value="vara_toimitusjohtaja">Vara-toimitusjohtaja</option><option value="toimitusjohtaja">Toimitusjohtaja</option><option value="admin">Ylläpitäjä</option></select>{e.id!=="0f11ae56-bc1f-4607-9ac5-a1072ccd71db"&&["employee","harjoittelija","mekaanikko","kokenut","vara_toimitusjohtaja","toimitusjohtaja","admin"].includes(e.role)&&<button className="reject" onClick={()=>kickEmployee(e.id)}>Potki</button>}</div></div>)}</section>}
      {page==="employee-profile"&&isAdmin&&selectedEmployee&&<section className="panel employee-profile-panel"><PanelTitle icon={UserRound} title="Työntekijän profiili" action={<button type="button" className="secondary compact" onClick={()=>setPage("employees")}><ChevronDown size={15}/> Takaisin työntekijöihin</button>}/><div className="employee-profile-heading"><UserAvatar url={selectedEmployee.discord_avatar_url} name={selectedEmployee.discord_name} className="avatar large"/><div><h2>{selectedEmployee.discord_name||"Discord-käyttäjä"}</h2><p>{selectedEmployee.character_name||"Pelihahmoa ei asetettu"} · {selectedEmployee.role||"Ei roolia"}</p><small>Liittynyt {selectedEmployee.created_at?dateFi(selectedEmployee.created_at):"Ei tietoa"}</small></div></div><div className="employee-profile-stats"><div className="employee-profile-stat"><span>Yhteensä laskuttanut</span><strong>{money(selectedEmployeeInvoiced)}</strong><small>Ennen veroja · kaikkien aikojen</small></div><div className="employee-profile-stat"><span>Yhteensä palkkaa maksettu</span><strong>{money(selectedEmployeePaid)}</strong><small>Palkat ja bonukset yhteensä</small></div><div className="employee-profile-stat"><span>Laskuja yhteensä</span><strong>{selectedEmployeeInvoices.length}</strong><small>Kaikki kirjatut laskutukset</small></div><div className="employee-profile-stat"><span>Keskimääräinen lasku</span><strong>{money(selectedEmployeeAverage)}</strong><small>Laskutuksen keskiarvo</small></div></div><div className="employee-profile-section"><h3><FileText size={17}/> Laskutushistoria</h3>{selectedEmployeeInvoices.length?[...selectedEmployeeInvoices].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,20).map(invoice=><div className="employee-profile-history-row" key={invoice.id}><div><b>{invoice.work||"Laskutus"}</b><span>{invoice.character_name||"Ei hahmonimeä"} · {dateFi(invoice.created_at)}</span></div><strong>{money(invoice.amount)}</strong></div>):<Empty text="Työntekijällä ei ole vielä laskutuksia."/>}</div><div className="employee-profile-section"><h3><CircleDollarSign size={17}/> Palkkahistoria</h3>{selectedEmployeePayments.length?[...selectedEmployeePayments].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,20).map(payment=><div className="employee-profile-history-row" key={payment.id}><div><b>{payment.payment_type==="bonus"?"Bonus":"Palkanmaksu"}</b><span>{dateFi(payment.created_at)}{payment.note?" · "+payment.note:""}</span></div><strong>{money(payment.amount)}</strong></div>):<Empty text="Työntekijälle ei ole vielä kirjattu palkanmaksuja."/>}</div></section>}
      {page==="notices"&&canAccess("notices")&&<section className="panel"><PanelTitle icon={Bell} title="Ilmoitusten hallinta"/><form className="form notice-form" onSubmit={createNotice}><label>Ilmoituksen otsikko<input required value={noticeTitle} onChange={e=>setNoticeTitle(e.target.value)} placeholder="Esim. Henkilöstöpalaveri"/></label><label>Ilmoituksen sisältö<textarea required rows="4" value={noticeBody} onChange={e=>setNoticeBody(e.target.value)} placeholder="Kirjoita työntekijöille näkyvä ilmoitus…"/></label><button className="primary"><Plus size={16}/> Julkaise ilmoitus</button></form><div className="notice-admin-list"><h3>Julkaistut ilmoitukset</h3>{notices.length?notices.map(n=><div className="notice-card" key={n.id}><div className="notice-head"><b>{n.title}</b><button className="icon-btn delete-invoice" title="Poista ilmoitus" onClick={()=>deleteNotice(n.id)}><Trash2 size={16}/></button></div><p>{n.body}</p><span>{n.author_name||"Hayes Auto"} · {dateFi(n.created_at)}</span></div>):<Empty text="Ilmoituksia ei ole vielä julkaistu."/>}</div></section>}
      {page==="applications"&&canAccess("applications")&&<section className="panel"><PanelTitle icon={Users} title="Käyttöoikeushakemukset"/>{applications.length?applications.map(a=><div className="application-row" key={a.id}><div className="applicant"><div className="avatar">{(a.profiles?.discord_name||"U").slice(0,1)}</div><div><b>{a.profiles?.discord_name||"Discord-käyttäjä"}</b><span>{dateFi(a.created_at)} · {a.status==="pending"?"Odottaa":a.status==="approved"?"Hyväksytty":"Hylätty"}</span><p>{a.message}</p></div></div>{a.status==="pending"&&<div className="decision"><button className="approve" onClick={()=>decideApplication(a.id,a.user_id,"approved")}><Check size={15}/> Hyväksy</button><button className="reject" onClick={()=>decideApplication(a.id,a.user_id,"rejected")}><XCircle size={15}/> Hylkää</button></div>}</div>):<Empty text="Hakemuksia ei ole vielä tullut."/>}</section>}
      </>
      }
      
    </main>
    {salaryDialogEmployee&&<div className="modal-backdrop payroll-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!salaryDialogBusy)setSalaryDialogEmployee(null)}}><div className="modal payroll-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="payroll-confirm-title"><div className="modal-head"><div><span className="eyebrow"><CircleDollarSign size={15}/> Palkanmaksu</span><h2 id="payroll-confirm-title">Palkanmaksu: {salaryDialogEmployee.discord_name||salaryDialogEmployee.character_name||"Työntekijä"}</h2><small className="muted">Tarkista summa ja vahvista maksu.</small></div><button className="icon-btn" disabled={salaryDialogBusy} onClick={()=>setSalaryDialogEmployee(null)}><X/></button></div><div className="payroll-confirm-content"><div className="payroll-breakdown"><div><span>Laskutus</span><b>{money(salaryDialogEmployee.invoiceGross)}</b></div><div><span>Vero (35 %)</span><b className="negative">− {money(salaryDialogEmployee.invoiceGross*0.35)}</b></div><div><span>Kertynyt palkka</span><b className="payroll-accent">{money(salaryDialogEmployee.accrued)}</b></div>{salaryDialogEmployee.advances>0&&<div><span>Aiemmat ennakot</span><b>− {money(salaryDialogEmployee.advances)}</b></div>}</div><label className="payroll-field">Maksettava summa (€)<input autoFocus type="number" min="1" max={salaryDialogEmployee.due} step="1" value={salaryDialogAmount} onChange={e=>setSalaryDialogAmount(e.target.value)}/></label><label className="payroll-field">Perustelu (jos muutat summaa)<input value={salaryDialogNote} onChange={e=>setSalaryDialogNote(e.target.value)} placeholder="esim. Pyöristys tai ennakko"/></label><label className="payroll-advance-toggle"><span><b>Ennakkopalkanmaksu</b><small>{salaryDialogAdvance?"Ennakko vähennetään seuraavasta normaalista palkanmaksusta. Viikkotavoite säilyy.":"Normaali palkanmaksu: Viikkotavoitteen edistyminen nollataan."}</small></span><input type="checkbox" checked={salaryDialogAdvance} onChange={e=>setSalaryDialogAdvance(e.target.checked)}/><i/></label><div className="payroll-modal-actions"><button type="button" className="secondary" disabled={salaryDialogBusy} onClick={()=>setSalaryDialogEmployee(null)}>Peruuta</button><button type="button" className="primary" disabled={salaryDialogBusy||!salaryDialogAmount||Number(salaryDialogAmount)<=0||Number(salaryDialogAmount)>salaryDialogEmployee.due} onClick={payEmployeeSalary}>{salaryDialogBusy?"Käsitellään…":"Vahvista ja maksa"}</button></div></div></div></div>}
    {showInvoice&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowInvoice(false)}}><div className="modal"><div className="modal-head"><div><span className="eyebrow">HAYES AUTO</span><h2>Uusi laskutus</h2><small className="muted">{draftSaved?"Luonnos tallennettu automaattisesti":"Luonnosta tallennetaan…"}</small></div><button className="icon-btn" onClick={()=>setShowInvoice(false)}><X/></button></div><form className="form" onSubmit={createInvoice}><div className="autofill"><BadgeCheck size={17}/><div><b>{profile?.character_name||"Pelihahmo puuttuu"}</b><span>Pelihahmo lisätään automaattisesti profiilistasi.</span></div></div><p className="hint tax-hint">Verot -35 % vähennetään automaattisesti. Työntekijän provisio lasketaan jäljelle jäävästä 65 prosentista.</p><div className="invoice-service-picker"><div className="invoice-service-heading"><b>Valitse asennetut palvelut</b><span>Lisää tai vähennä kappalemäärää painikkeilla.</span></div><div className="invoice-service-grid">{serviceCatalog.map(({name,price})=><div className="invoice-service-row" key={name}><div className="invoice-service-info"><b>{name}</b><span>{money(price)} / kpl</span></div><div className="service-step-controls"><button className="service-step-button" type="button" aria-label={"Vähennä "+name} disabled={Number(serviceQuantities[name]||0)<=0} onClick={()=>setServiceQuantities(prev=>({...prev,[name]:Math.max(0,Number(prev[name]||0)-1)}))}>−</button><strong>{Number(serviceQuantities[name]||0)}</strong><button className="service-step-button" type="button" aria-label={"Lisää "+name} onClick={()=>setServiceQuantities(prev=>({...prev,[name]:Number(prev[name]||0)+1}))}>+</button></div></div>)}</div><div className="invoice-service-total"><span>Valitut palvelut yhteensä</span><strong>{money(serviceCatalog.reduce((sum,item)=>sum+Number(item.price)*Math.max(0,Number(serviceQuantities[item.name]||0)),0))}</strong></div></div><label>Lisätiedot työstä (valinnainen)<textarea rows="3" value={form.work} onChange={e=>setForm({...form,work:e.target.value})} placeholder="Esim. lisätietoja tehdystä työstä…"/></label><label>Lisäveloitus (€) – valinnainen<input type="number" min="0" step="1" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="0"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowInvoice(false)}>Peruuta</button><button className="primary"><Plus size={16}/> Tallenna laskutus</button></div></form></div></div>}
    {showLoginSuccess&&<div className={`login-success-backdrop ${loginSuccessClosing?"is-closing":""}`}><div className="login-success-card"><div className="login-success-icon"><BadgeCheck size={34}/></div><h1>Kirjautuminen onnistui!</h1><p>Tervetuloa orjuuteen</p><div className="login-success-progress"><span/></div></div></div>}
  </div>;
}

function SetupScreen(){return <div className="login-wrap"><div className="login-card"><div className="brand-mark"><img src="/hayes-logo.svg" alt="Hayes Auto" /></div><div className="eyebrow">HAYES AUTO</div><h1>Yhdistä tietokanta</h1><p>Lisää Supabasen projektin osoite ja julkinen anon-avain <code>.env</code>-tiedostoon. Tarkat ohjeet löytyvät projektin README-tiedostosta.</p></div></div>}
function Stat({label,value,icon:Icon}){return <div className="stat"><div className="stat-top"><span>{label}</span><Icon size={17}/></div><strong>{value}</strong></div>}
function PanelTitle({icon:Icon,title,action,onAction}){return <div className="panel-title"><h3><Icon size={17}/>{title}</h3>{action&&(typeof action==="string"?<button className="text-action" onClick={onAction}>{action}</button>:action)}</div>}
function Empty({text}){return <div className="empty">{text}</div>}
function InvoiceRows({items,onDelete,gross=false,salary=false,getSalary}){return items.length?<div className="invoice-list">{items.map(x=><div className="invoice-row" key={x.id}><div className="invoice-icon"><CarFront size={17}/></div><div className="invoice-detail"><b>{x.work}</b><span>{x.character_name} · {x.employee_name} · {dateFi(x.created_at)}{gross?" · Ennen veroja":` · Verojen jälkeen: ${money(invoiceNet(x))}`}{salary?` · Palkka: ${money(getSalary?getSalary(x):(x.commission_amount ?? 0))}`:""}</span></div><strong>{money(salary?(getSalary?getSalary(x):Number(x.commission_amount??0)):gross?Number(x.amount||0):invoiceNet(x))}</strong><button className="icon-btn delete-invoice" title="Poista lasku" onClick={()=>onDelete?.(x.id)}><Trash2 size={16}/></button></div>)}</div>:<Empty text="Laskutuksia ei löytynyt."/>}

export default App;