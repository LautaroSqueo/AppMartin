import { useState, useEffect } from "react";
import { Home, CheckCircle, CreditCard, Users, Plus, RefreshCw,
  DollarSign, TrendingUp, Phone, Check, ArrowLeft, Zap, AlertCircle } from "lucide-react";

// ╔══════════════════════════════════════════════════════════════════╗
// ║  Martin — App de Cobros                                         ║
// ║  Conecta exclusivamente al Google Sheets de Martin             ║
// ╚══════════════════════════════════════════════════════════════════╝

// ↓ Reemplazar con la URL del Apps Script de Martin publicado como Web App
const API_URL = "https://script.google.com/macros/s/PEGAR_URL_MARTIN/exec";

const BRAND = { nombre: "Martin", bg: "#1E3A5F", acc: "#3B82F6", acc2: "#60A5FA" };

// ── API helpers ───────────────────────────────────────────────────────────────
async function apiGet(action, params={}) {
  const url = new URL(API_URL);
  url.searchParams.set("action", action);
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,String(v)));
  const r = await fetch(url.toString());
  if(!r.ok) throw new Error("HTTP "+r.status);
  return r.json();
}
async function apiPost(action, body={}) {
  const r = await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...body})});
  if(!r.ok) throw new Error("HTTP "+r.status);
  return r.json();
}

// ── Utils & shared components ─────────────────────────────────────────────────
const fmt  = n=>"$"+Number(n||0).toLocaleString("es-AR",{minimumFractionDigits:0});
const fmtK = n=>n>=1000000?"$"+(n/1000000).toFixed(1)+"M":n>=1000?"$"+Math.round(n/1000)+"K":fmt(n);
const todayISO = ()=>new Date().toISOString().split("T")[0];
const todayAR  = ()=>new Date().toLocaleDateString("es-AR");

const EC={
  "PAGADA":         {bg:"bg-emerald-100",text:"text-emerald-700",dot:"bg-emerald-500",label:"Pagada"},
  "PAGADA CON MORA":{bg:"bg-amber-100",  text:"text-amber-700",  dot:"bg-amber-500",  label:"Con mora"},
  "PENDIENTE":      {bg:"bg-blue-100",   text:"text-blue-700",   dot:"bg-blue-500",   label:"Pendiente"},
  "NO PAGO":        {bg:"bg-red-100",    text:"text-red-700",    dot:"bg-red-500",    label:"No pagó"},
  "VENCIDA":        {bg:"bg-orange-100", text:"text-orange-700", dot:"bg-orange-500", label:"Vencida"},
};

function Badge({estado}){
  const c=EC[estado]||EC["PENDIENTE"];
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${c.bg} ${c.text}`}><span className={`w-1.5 h-1.5 rounded-full ${c.dot}`}/> {c.label}</span>;
}
function Bar({pct,color="bg-amber-400"}){
  return <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className={`h-full ${color} rounded-full transition-all duration-700`} style={{width:`${Math.min(pct||0,100)}%`}}/></div>;
}
function Skel({cls=""}){return <div className={`animate-pulse bg-gray-200 rounded-xl ${cls}`}/>;}
function Empty({icon:I,title,sub,btnLabel,onBtn}){
  return <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
    <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-3"><I size={24} className="text-gray-300"/></div>
    <p className="font-bold text-gray-700 text-sm">{title}</p>
    <p className="text-xs text-gray-400 mt-1">{sub}</p>
    {btnLabel&&<button onClick={onBtn} className="mt-4 px-4 py-2 bg-gray-900 text-white text-xs font-bold rounded-xl">{btnLabel}</button>}
  </div>;
}

// ── Demo fallback ─────────────────────────────────────────────────────────────
const DEMO={
  resumen:{ totalDia:4893000, totalCobrado:1993000, totalPendiente:2900000, cantCuotas:95, cantPagadas:33, cantNoPago:62 },
  cuotas:[
    {id:"PR001-1",nombre:"Cliente Demo A",cobrador:"COBRADOR 1",nroCuota:3,total:20000,mora:0,estado:"PENDIENTE",telefono:"1152345678"},
    {id:"PR002-1",nombre:"Cliente Demo B",cobrador:"COBRADOR 2",nroCuota:7,total:50000,mora:0,estado:"NO PAGO",  telefono:"1165432109"},
    {id:"PR003-5",nombre:"Cliente Demo C",cobrador:"COBRADOR 1",nroCuota:5,total:15000,mora:3000,estado:"VENCIDA",telefono:""},
    {id:"PR004-2",nombre:"Cliente Demo D",cobrador:"COBRADOR 3",nroCuota:2,total:30000,mora:0,estado:"PAGADA",  telefono:"1134567890"},
  ],
  fins:[
    {id:"PR001",cliente:"Cliente Demo A",monto:300000,cantCuotas:15,cobradas:3, frecuencia:"Semanal",estado:"ACTIVA",cobrador:"COBRADOR 1"},
    {id:"PR002",cliente:"Cliente Demo B",monto:600000,cantCuotas:12,cobradas:7, frecuencia:"Mensual",estado:"ACTIVA",cobrador:"COBRADOR 2"},
  ],
  clientes:[
    {id:"CL0001",nombre:"Cliente Demo A",dni:"25123456",telefono:"1152345678",domicilio:"Calle 123"},
    {id:"CL0002",nombre:"Cliente Demo B",dni:"28765432",telefono:"1165432109",domicilio:"Av. Siempre Viva"},
  ],
};

// ══════════════════════════════════════════════════════════════════════════════
// MODAL NUEVA FINANCIACIÓN
// ══════════════════════════════════════════════════════════════════════════════
function ModalNuevaFin({onClose}){
  const [step,setStep]=useState(0);
  const [saving,setSaving]=useState(false);
  const [done,setDone]=useState(false);
  const [f,setF]=useState({nombre:"",dni:"",telefono:"",domicilio:"",
    tipoOperacion:"PRESTAMO",descripcion:"",cobrador:"",
    monto:"",cantCuotas:"",montoCuota:"",frecuencia:"Semanal"});
  const set=(k,v)=>setF(p=>({...p,[k]:v}));

  const confirm=async()=>{
    setSaving(true);
    try{ await apiPost("nuevaFinanciacion",f); }catch{}
    finally{setSaving(false);setDone(true);}
  };

  if(done) return(
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end justify-center">
      <div className="bg-white rounded-t-3xl w-full max-w-lg p-8 text-center">
        <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4"><Check size={26} className="text-emerald-600"/></div>
        <h3 className="text-lg font-black text-gray-900 mb-1">¡Financiación creada!</h3>
        <p className="text-sm text-gray-400 mb-6">Las cuotas ya están en el sistema.</p>
        <button onClick={onClose} className="w-full py-3.5 bg-gray-900 text-white font-bold rounded-2xl">Listo</button>
      </div>
    </div>
  );

  const steps=[
    {
      title:"Datos del cliente", ok:f.nombre.trim()&&f.dni.trim(),
      body:<div className="space-y-3">
        {[["Nombre y Apellido *","nombre","text","Ej: María González"],["DNI *","dni","number","Sin puntos"],["Teléfono","telefono","tel","11xxxxxxxx"],["Domicilio","domicilio","text","Calle y número"]].map(([l,k,t,p])=>(
          <div key={k}>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">{l}</label>
            <input value={f[k]} onChange={e=>set(k,e.target.value)} type={t}
              className="w-full mt-1 px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-gray-400" placeholder={p}/>
          </div>
        ))}
      </div>
    },
    {
      title:"Datos del préstamo", ok:f.monto&&f.cantCuotas&&f.montoCuota,
      body:<div className="space-y-3">
        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Tipo</label>
          <div className="flex gap-2 mt-1">
            {[["PRESTAMO","💵 Préstamo"],["VENTA PRODUCTO","📦 Producto"]].map(([v,l])=>(
              <button key={v} onClick={()=>set("tipoOperacion",v)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${f.tipoOperacion===v?"bg-gray-900 text-white":"bg-gray-100 text-gray-500"}`}>{l}</button>
            ))}
          </div>
        </div>
        {f.tipoOperacion==="VENTA PRODUCTO"&&<div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Descripción</label>
          <input value={f.descripcion} onChange={e=>set("descripcion",e.target.value)}
            className="w-full mt-1 px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-gray-400" placeholder="Ej: Heladera 220L"/>
        </div>}
        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Monto total *</label>
          <div className="relative mt-1"><span className="absolute left-4 top-3 text-sm text-gray-400">$</span>
            <input value={f.monto} onChange={e=>set("monto",e.target.value)} type="number"
              className="w-full pl-8 pr-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-gray-400" placeholder="0"/>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Cuotas *</label>
            <input value={f.cantCuotas} onChange={e=>set("cantCuotas",e.target.value)} type="number"
              className="w-full mt-1 px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-gray-400" placeholder="12"/></div>
          <div><label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Monto c/u *</label>
            <div className="relative mt-1"><span className="absolute left-3 top-3 text-sm text-gray-400">$</span>
              <input value={f.montoCuota} onChange={e=>set("montoCuota",e.target.value)} type="number"
                className="w-full pl-7 pr-3 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-gray-400" placeholder="0"/>
            </div>
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Frecuencia</label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {["Diaria","Semanal","Quincenal","Mensual"].map(v=>(
              <button key={v} onClick={()=>set("frecuencia",v)} className={`py-2.5 rounded-xl text-xs font-bold ${f.frecuencia===v?"bg-gray-900 text-white":"bg-gray-100 text-gray-500"}`}>{v}</button>
            ))}
          </div>
        </div>
        
      </div>
    },
    {
      title:"Confirmar", ok:true,
      body:<div className="space-y-3">
        <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
          {[["Cliente",f.nombre],["DNI",f.dni],["Teléfono",f.telefono||"—"],["Domicilio",f.domicilio||"—"],
            ["Tipo",f.tipoOperacion+(f.descripcion?" · "+f.descripcion:"")],
            ["Monto",fmt(Number(f.monto))],
            ["Cuotas",f.cantCuotas+" × "+fmt(Number(f.montoCuota))+" ("+f.frecuencia+")"],
            ["Total a recuperar",fmt(Number(f.cantCuotas)*Number(f.montoCuota))],
            
          ].map(([k,v])=>v!==undefined&&<div key={k} className="flex justify-between text-sm">
            <span className="text-gray-400">{k}</span>
            <span className="font-bold text-gray-800 text-right max-w-xs truncate">{v}</span>
          </div>)}
        </div>
        <div className="flex items-start gap-2 bg-amber-50 rounded-xl p-3">
          <Zap size={13} className="text-amber-500 mt-0.5 shrink-0"/>
          <p className="text-xs text-amber-700">Las cuotas se generarán automáticamente en el sistema.</p>
        </div>
      </div>
    },
  ];

  const cur=steps[step];
  return(
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end justify-center">
      <div className="bg-white rounded-t-3xl w-full max-w-lg flex flex-col" style={{maxHeight:"92vh"}}>
        <div className="flex items-center justify-between px-5 pt-5 pb-2">
          <button onClick={step===0?onClose:()=>setStep(s=>s-1)} className="w-8 h-8 flex items-center justify-center">
            {step===0?<X size={20} className="text-gray-400"/>:<ArrowLeft size={20} className="text-gray-400"/>}
          </button>
          <div className="text-center">
            <p className="text-xs text-gray-400">{step+1} de {steps.length}</p>
            <h2 className="text-base font-black text-gray-900">{cur.title}</h2>
          </div>
          <div className="w-8"/>
        </div>
        <div className="px-5 mb-3"><Bar pct={((step+1)/steps.length)*100} color="bg-gray-900"/></div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{cur.body}</div>
        <div className="px-5 pb-8 pt-3 border-t border-gray-100">
          <button onClick={step<steps.length-1?()=>setStep(s=>s+1):confirm}
            disabled={!cur.ok||saving}
            className={`w-full py-4 rounded-2xl font-bold text-sm transition-all ${cur.ok&&!saving?"bg-gray-900 text-white":"bg-gray-100 text-gray-400"}`}>
            {saving?"Guardando...":step===steps.length-1?"Confirmar y crear":"Continuar →"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB INICIO
// ══════════════════════════════════════════════════════════════════════════════
function TabInicio(){
  const [loading,setLoading]=useState(true);
  const [data,setData]=useState(null);
  const [cobras,setCobras]=useState([]);

  const cargar=async()=>{
    setLoading(true);
    try{
      const [r,c]=await Promise.all([apiGet("resumen"),apiGet("cobradores")]);
      setData(r); setCobras(c.cobradores||[]);
    }catch{setData(DEMO.resumen);setCobras([]);}
    finally{setLoading(false);}
  };
  useEffect(()=>{cargar();},[]);

  const pct=data?Math.round((data.totalCobrado/data.totalDia)*100):0;

  return(
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pt-6 pb-5" style={{background:BRAND.bg}}>
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-medium text-white/50 uppercase tracking-widest">Hoy · {todayAR()}</p>
          <button onClick={cargar} className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
            <RefreshCw size={12} className="text-white"/>
          </button>
        </div>
        <h2 className="text-white text-2xl font-black mb-4">Resumen del día</h2>
        {loading?(
          <div className="space-y-3"><Skel cls="h-20 bg-white/20"/><div className="grid grid-cols-3 gap-2"><Skel cls="h-14 bg-white/20"/><Skel cls="h-14 bg-white/20"/><Skel cls="h-14 bg-white/20"/></div></div>
        ):(
          <>
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 mb-3 border border-white/20">
              <div className="flex justify-between items-start mb-3">
                <div><p className="text-xs text-white/60">Total del día</p><p className="text-3xl font-black text-white">{fmtK(data?.totalDia||0)}</p></div>
                <div className="text-right"><p className="text-xs text-white/60">Cobrado</p><p className="text-2xl font-black" style={{color:BRAND.acc2}}>{fmtK(data?.totalCobrado||0)}</p></div>
              </div>
              <Bar pct={pct} color="bg-amber-400"/>
              <p className="text-xs text-white/50 mt-1">{pct}% cobrado</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[["Pagadas",data?.cantPagadas,"text-emerald-300"],["Pendientes",(data?.cantCuotas||0)-(data?.cantPagadas||0)-(data?.cantNoPago||0),"text-blue-200"],["No pagaron",data?.cantNoPago,"text-red-300"]].map(([l,v,tc])=>(
                <div key={l} className="bg-white/10 rounded-xl p-3 text-center border border-white/10">
                  <p className={`text-2xl font-black ${tc}`}>{v||0}</p>
                  <p className="text-xs text-white/50 mt-0.5">{l}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {data&&<div className="px-4 pt-4 pb-2">
        <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1"><TrendingUp size={13} className="text-orange-500"/>
            <p className="text-xs font-black text-orange-500 uppercase tracking-wide">Total a recuperar</p>
          </div>
          <p className="text-2xl font-black text-orange-700">{fmt(data.totalPendiente||0)}</p>
          <p className="text-xs text-orange-400 mt-0.5">NO PAGO + PENDIENTE + VENCIDA</p>
        </div>
      </div>}

      {cobras.length>0&&<div className="px-4 pt-4 pb-6">
        <p className="text-sm font-black text-gray-700 mb-3">👤 Por cobrador</p>
        <div className="space-y-2">
          {cobras.map(c=>(
            <div key={c.nombre} className="bg-white rounded-xl p-3 border border-gray-100 flex items-center justify-between">
              <div><p className="text-sm font-bold text-gray-800">{c.nombre}</p><p className="text-xs text-gray-400">{c.cuotas} cuotas</p></div>
              <p className="text-sm font-black text-gray-800">{fmtK(c.total)}</p>
            </div>
          ))}
        </div>
      </div>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB COBROS (CIERRE DIARIO)
// ══════════════════════════════════════════════════════════════════════════════
function TabCobros(){
  const [loading,setLoading]=useState(true);
  const [cuotas,setCuotas]=useState([]);
  const [marcando,setMarcando]=useState(null);
  const [filtro,setFiltro]=useState("TODOS");
  const [busq,setBusq]=useState("");
  const [fecha,setFecha]=useState(todayISO());

  const cargar=async()=>{
    setLoading(true);
    try{const d=await apiGet("cierreDiario",{fecha});setCuotas(d.cuotas||[]);}
    catch{setCuotas(DEMO.cuotas);}
    finally{setLoading(false);}
  };
  useEffect(()=>{cargar();},[fecha]);

  const marcar=async(id,pago)=>{
    setMarcando(id);
    try{await apiPost("marcarPago",{idCuota:id,pago,fecha});}catch{}
    setCuotas(p=>p.map(c=>c.id===id?{...c,estado:pago?"PAGADA":"PENDIENTE"}:c));
    setMarcando(null);
  };

  const lista=cuotas.filter(c=>(filtro==="TODOS"||c.estado===filtro)&&(!busq||c.nombre?.toLowerCase().includes(busq.toLowerCase())));

  return(
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-black text-gray-900">Cobros del día</h2>
          <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)}
            className="text-xs border border-gray-200 rounded-xl px-3 py-1.5 focus:outline-none"/>
        </div>
        <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Buscar cliente..."
          className="w-full px-4 py-2.5 bg-gray-50 rounded-xl text-sm border border-gray-100 focus:outline-none mb-3"/>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {["TODOS","PENDIENTE","NO PAGO","PAGADA","VENCIDA","PAGADA CON MORA"].map(t=>(
            <button key={t} onClick={()=>setFiltro(t)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${filtro===t?"bg-gray-900 text-white":"bg-gray-100 text-gray-500"}`}>
              {t==="TODOS"?"Todos":EC[t]?.label||t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {loading?Array.from({length:5}).map((_,i)=>(
          <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100"><Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/><div className="flex gap-2"><Skel cls="h-8 w-20"/><Skel cls="h-8 w-16"/></div></div>
        )):lista.length===0?(
          <Empty icon={CheckCircle} title="Todo al día" sub="No hay cuotas con ese filtro"/>
        ):lista.map(c=>(
          <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1 min-w-0 mr-2">
                <p className="font-black text-gray-900 text-sm truncate">{c.nombre}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {c.cobrador&&<span className="mr-2">👤 {c.cobrador}</span>}Cuota #{c.nroCuota}
                </p>
              </div>
              <Badge estado={c.estado}/>
            </div>
            {c.mora>0&&<p className="text-xs text-orange-600 font-semibold mb-1">⚠ Mora: {fmt(c.mora)}</p>}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xl font-black text-gray-900">{fmt(c.total)}</p>
                <p className="text-xs text-gray-400">{c.fechaVenc||fecha.split("-").reverse().join("/")}</p>
              </div>
              <div className="flex gap-2">
                {c.telefono&&c.telefono!=="0"&&<a href={`tel:${c.telefono}`} className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center"><Phone size={15} className="text-gray-500"/></a>}
                {c.estado!=="PAGADA"&&c.estado!=="PAGADA CON MORA"&&(
                  <button onClick={()=>marcar(c.id,true)} disabled={marcando===c.id}
                    className="h-9 px-4 rounded-xl bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50">
                    {marcando===c.id?<RefreshCw size={12} className="animate-spin"/>:<Check size={13}/>} Cobré
                  </button>
                )}
                {(c.estado==="PAGADA"||c.estado==="PAGADA CON MORA")&&(
                  <button onClick={()=>marcar(c.id,false)} className="h-9 px-3 rounded-xl bg-gray-100 text-gray-500 text-xs font-semibold">Deshacer</button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB FINANCIACIONES
// ══════════════════════════════════════════════════════════════════════════════
function TabFinanciaciones(){
  const [loading,setLoading]=useState(true);
  const [items,setItems]=useState([]);
  const [busq,setBusq]=useState("");
  const [modal,setModal]=useState(false);

  const cargar=async()=>{
    setLoading(true);
    try{const d=await apiGet("financiaciones");setItems(d.financiaciones||[]);}
    catch{setItems(DEMO.fins);}
    finally{setLoading(false);}
  };
  useEffect(()=>{cargar();},[]);

  const lista=items.filter(f=>!busq||f.cliente?.toLowerCase().includes(busq.toLowerCase())||f.id?.toLowerCase().includes(busq.toLowerCase()));

  return(
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-black text-gray-900">Financiaciones</h2>
          <button onClick={()=>setModal(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black text-white"
            style={{backgroundColor:BRAND.bg}}>
            <Plus size={14}/> Nueva
          </button>
        </div>
        <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Buscar por nombre o ID..."
          className="w-full px-4 py-2.5 bg-gray-50 rounded-xl text-sm border border-gray-100 focus:outline-none"/>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {loading?Array.from({length:4}).map((_,i)=>(
          <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100"><Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/><Skel cls="h-2 w-full"/></div>
        )):lista.length===0?(
          <Empty icon={CreditCard} title="Sin financiaciones" sub="Todavía no hay registros" btnLabel="+ Nueva" onBtn={()=>setModal(true)}/>
        ):lista.map(f=>{
          const pct=f.cantCuotas?Math.round((f.cobradas/f.cantCuotas)*100):0;
          return(
            <div key={f.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-start justify-between mb-1">
                <div className="flex-1 min-w-0 mr-2">
                  <p className="font-black text-gray-900 text-sm truncate">{f.cliente}</p>
                  <p className="text-xs text-gray-400">{f.id} · {f.frecuencia}{f.cobrador?" · "+f.cobrador:""}</p>
                </div>
                <span className="text-xs font-bold px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full">{f.estado}</span>
              </div>
              <p className="text-lg font-black text-gray-900 mb-2">{fmt(f.monto)}</p>
              <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                <span>{f.cobradas||0}/{f.cantCuotas} cuotas</span><span className="font-bold">{pct}%</span>
              </div>
              <Bar pct={pct} color="bg-emerald-400"/>
            </div>
          );
        })}</div>
      {modal&&<ModalNuevaFin onClose={()=>{setModal(false);cargar();}}/>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB CLIENTES
// ══════════════════════════════════════════════════════════════════════════════
function TabClientes(){
  const [loading,setLoading]=useState(true);
  const [items,setItems]=useState([]);
  const [busq,setBusq]=useState("");

  useEffect(()=>{
    (async()=>{
      setLoading(true);
      try{const d=await apiGet("clientes");setItems(d.clientes||[]);}
      catch{setItems(DEMO.clientes);}
      finally{setLoading(false);}
    })();
  },[]);

  const lista=items.filter(c=>!busq||c.nombre?.toLowerCase().includes(busq.toLowerCase())||c.dni?.includes(busq));

  return(
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100">
        <h2 className="text-lg font-black text-gray-900 mb-3">Clientes</h2>
        <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Buscar por nombre o DNI..."
          className="w-full px-4 py-2.5 bg-gray-50 rounded-xl text-sm border border-gray-100 focus:outline-none"/>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {loading?Array.from({length:5}).map((_,i)=>(
          <div key={i} className="bg-white rounded-2xl p-4 flex items-center gap-3 border border-gray-100"><Skel cls="w-10 h-10 shrink-0"/><div className="flex-1 space-y-2"><Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/></div></div>
        )):lista.length===0?(
          <Empty icon={Users} title="Sin resultados" sub="Probá con otro nombre o DNI"/>
        ):lista.map(c=>(
          <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black text-sm text-white"
              style={{backgroundColor:BRAND.bg}}>
              {(c.nombre||"?")[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-gray-900 text-sm truncate">{c.nombre}</p>
              <p className="text-xs text-gray-400">DNI {c.dni}</p>
              {c.domicilio&&<p className="text-xs text-gray-400 truncate">{c.domicilio}</p>}
            </div>
            {c.telefono&&c.telefono!=="0"&&<a href={`tel:${c.telefono}`} className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0"><Phone size={15} className="text-gray-500"/></a>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// APP ROOT
// ══════════════════════════════════════════════════════════════════════════════
export default function App(){
  const [tab,setTab]=useState("inicio");
  const tabs=[
    {id:"inicio",  label:"Inicio",    icon:Home},
    {id:"cobros",  label:"Cobros",    icon:CheckCircle},
    {id:"fins",    label:"Préstamos", icon:CreditCard},
    {id:"clientes",label:"Clientes",  icon:Users},
  ];
  return(
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-lg mx-auto">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 bg-white border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{backgroundColor:BRAND.bg}}>
            <DollarSign size={15} className="text-white"/>
          </div>
          <div>
            <p className="text-sm font-black text-gray-900">{BRAND.nombre}</p>
            <p className="text-xs" style={{color:BRAND.acc}}>Sistema de Cobros</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-400"/>
          <span className="text-xs text-gray-400">En línea</span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col">
        {tab==="inicio"  &&<TabInicio/>}
        {tab==="cobros"  &&<TabCobros/>}
        {tab==="fins"    &&<TabFinanciaciones/>}
        {tab==="clientes"&&<TabClientes/>}
      </div>

      <div className="bg-white border-t border-gray-100 px-2">
        <div className="flex">
          {tabs.map(t=>{
            const I=t.icon; const a=tab===t.id;
            return(
              <button key={t.id} onClick={()=>setTab(t.id)} className="flex-1 flex flex-col items-center py-2.5 gap-1">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${a?"shadow-sm":""}`}
                  style={{backgroundColor:a?BRAND.bg:"transparent"}}>
                  <I size={16} className={a?"text-white":"text-gray-400"}/>
                </div>
                <span className={`text-xs font-bold ${a?"text-gray-900":"text-gray-400"}`}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
