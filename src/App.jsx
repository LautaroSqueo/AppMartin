import { useState, useEffect } from "react";
import { Home, CheckCircle, CreditCard, Users, RefreshCw,
  DollarSign, TrendingUp, Phone, Check, ArrowLeft, ChevronRight, Calendar, Hash } from "lucide-react";

const API_URL = "https://script.google.com/macros/s/AKfycby1Wxk5XW4OWcTvzwu6g9W1S-ek_mOmhZmI3EI_vUNRfRiT7-6vlDgqFSMSE77hD7Cz7A/exec";
const BRAND = { nombre: "Martin", bg: "#1E3A5F", acc: "#3B82F6", acc2: "#60A5FA" };

async function apiGet(action, params={}) {
  const url = new URL(API_URL);
  url.searchParams.set("action", action);
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,String(v)));
  const r = await fetch(url.toString());
  if(!r.ok) throw new Error("HTTP "+r.status);
  return r.json();
}
async function apiPost(action, body={}) {
  const url = new URL(API_URL);
  url.searchParams.set("action", action);
  Object.entries(body).forEach(([k,v])=>url.searchParams.set(k,String(v)));
  const r = await fetch(url.toString());
  if(!r.ok) throw new Error("HTTP "+r.status);
  return r.json();
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const fmt  = n=>"$"+Number(n||0).toLocaleString("es-AR",{minimumFractionDigits:0});
const fmtK = n=>n>=1000000?"$"+(n/1000000).toFixed(2)+"M":n>=1000?"$"+(n/1000).toFixed(1)+"K":fmt(n);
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
function Empty({icon:I,title,sub}){
  return <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
    <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-3"><I size={24} className="text-gray-300"/></div>
    <p className="font-bold text-gray-700 text-sm">{title}</p>
    <p className="text-xs text-gray-400 mt-1">{sub}</p>
  </div>;
}

// ── Demo data ─────────────────────────────────────────────────────────────────
const DEMO={
  resumen:{ totalDia:4893000, totalCobrado:1993000, totalPendiente:2900000, cantCuotas:95, cantPagadas:33, cantNoPago:62 },
  cuotas:[
    {id:"PR001-1",nombre:"Cliente Demo A",nroCuota:3,total:20000,mora:0,estado:"PENDIENTE",telefono:"1152345678"},
    {id:"PR002-1",nombre:"Cliente Demo B",nroCuota:7,total:50000,mora:0,estado:"NO PAGO",telefono:"1165432109"},
    {id:"PR003-5",nombre:"Cliente Demo C",nroCuota:5,total:15000,mora:3000,estado:"VENCIDA",telefono:""},
    {id:"PR004-2",nombre:"Cliente Demo D",nroCuota:2,total:30000,mora:0,estado:"PAGADA",telefono:"1134567890"},
  ],
  fins:[
    {id:"FIN0001",cliente:"Cliente Demo A",dni:"25123456",monto:300000,cantCuotas:15,cobradas:7,frecuencia:"Semanal",estado:"ACTIVA",totalRecuperar:450000},
    {id:"FIN0002",cliente:"Cliente Demo B",dni:"28765432",monto:600000,cantCuotas:12,cobradas:3,frecuencia:"Mensual",estado:"ACTIVA",totalRecuperar:720000},
  ],
  clientes:[
    {id:"CL0001",nombre:"Cliente Demo A",dni:"25123456",telefono:"1152345678",domicilio:"Calle 123"},
    {id:"CL0002",nombre:"Cliente Demo B",dni:"28765432",telefono:"1165432109",domicilio:"Av. Siempre Viva"},
  ],
  cuotasDetalle:[
    {id:"FIN0001-1",nroCuota:1,fechaVenc:"01/05/2026",fechaPago:"01/05/2026",montoOrig:30000,mora:0,total:30000,estado:"PAGADA"},
    {id:"FIN0001-2",nroCuota:2,fechaVenc:"08/05/2026",fechaPago:"10/05/2026",montoOrig:30000,mora:5000,total:35000,estado:"PAGADA CON MORA"},
    {id:"FIN0001-3",nroCuota:3,fechaVenc:"15/05/2026",fechaPago:"",montoOrig:30000,mora:0,total:30000,estado:"PENDIENTE"},
    {id:"FIN0001-4",nroCuota:4,fechaVenc:"22/05/2026",fechaPago:"",montoOrig:30000,mora:0,total:30000,estado:"NO PAGO"},
  ],
};

// ══════════════════════════════════════════════════════════════════════════════
// MODAL DETALLE FINANCIACIÓN
// ══════════════════════════════════════════════════════════════════════════════
function ModalDetalleFinanciacion({fin, onClose}){
  const [loading,setLoading]=useState(true);
  const [cuotas,setCuotas]=useState([]);

  useEffect(()=>{
    (async()=>{
      setLoading(true);
      try{
        const d = await apiGet("cuotasPorFinanciacion",{idFin:fin.id});
        setCuotas(d.cuotas||[]);
      }catch{
        setCuotas(DEMO.cuotasDetalle);
      }
      finally{setLoading(false);}
    })();
  },[fin.id]);

  const pagadas   = cuotas.filter(c=>c.estado==="PAGADA"||c.estado==="PAGADA CON MORA");
  const pendientes = cuotas.filter(c=>c.estado==="PENDIENTE"||c.estado==="NO PAGO"||c.estado==="VENCIDA");
  const totalCobrado = pagadas.reduce((s,c)=>s+(c.total||0),0);
  const pct = fin.cantCuotas ? Math.round(((fin.cobradas||0)/fin.cantCuotas)*100) : 0;

  return(
    <div className="fixed inset-0 bg-black/60 z-50 flex flex-col" style={{maxWidth:"512px",margin:"0 auto"}}>
      <div className="flex-1 overflow-hidden flex flex-col bg-gray-50">
        {/* Header */}
        <div className="px-4 pt-5 pb-4 flex-shrink-0" style={{background:BRAND.bg}}>
          <div className="flex items-center gap-3 mb-4">
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowLeft size={16} className="text-white"/>
            </button>
            <div>
              <p className="text-xs text-white/50 uppercase tracking-wide">Financiación</p>
              <h2 className="text-white font-black text-base">{fin.cliente}</h2>
            </div>
          </div>
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-white/10 rounded-xl p-3 text-center border border-white/10">
              <p className="text-lg font-black text-white">{fin.cobradas||0}</p>
              <p className="text-xs text-white/50">Cobradas</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center border border-white/10">
              <p className="text-lg font-black text-white">{fin.cantCuotas}</p>
              <p className="text-xs text-white/50">Total</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center border border-white/10">
              <p className="text-lg font-black text-white">{pct}%</p>
              <p className="text-xs text-white/50">Progreso</p>
            </div>
          </div>
          <Bar pct={pct} color="bg-amber-400"/>
          <div className="flex justify-between mt-2">
            <div>
              <p className="text-xs text-white/50">Monto prestado</p>
              <p className="text-sm font-black text-white">{fmt(fin.monto)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/50">Total a recuperar</p>
              <p className="text-sm font-black" style={{color:BRAND.acc2}}>{fmt(fin.totalRecuperar||0)}</p>
            </div>
          </div>
        </div>

        {/* Info chips */}
        <div className="flex gap-2 px-4 py-3 flex-shrink-0 bg-white border-b border-gray-100">
          <span className="flex items-center gap-1 px-3 py-1 bg-gray-100 rounded-full text-xs font-semibold text-gray-600">
            <Hash size={11}/> {fin.id}
          </span>
          <span className="flex items-center gap-1 px-3 py-1 bg-gray-100 rounded-full text-xs font-semibold text-gray-600">
            <Calendar size={11}/> {fin.frecuencia}
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700`}>
            {fin.estado}
          </span>
        </div>

        {/* Cuotas */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {loading ? (
            Array.from({length:6}).map((_,i)=>(
              <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100">
                <Skel cls="h-3 w-1/3"/><Skel cls="h-4 w-1/2"/><Skel cls="h-3 w-2/3"/>
              </div>
            ))
          ) : cuotas.length===0 ? (
            <Empty icon={CreditCard} title="Sin cuotas" sub="No hay cuotas para esta financiación"/>
          ) : cuotas.map(c=>(
            <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-xs text-gray-400 font-semibold">Cuota #{c.nroCuota}</p>
                  <p className="text-lg font-black text-gray-900">{fmt(c.total)}</p>
                </div>
                <Badge estado={c.estado}/>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div>
                  <p className="text-gray-400">Vencimiento</p>
                  <p className="font-semibold text-gray-700">{c.fechaVenc||"—"}</p>
                </div>
                <div>
                  <p className="text-gray-400">Fecha de pago</p>
                  <p className={`font-semibold ${c.fechaPago?"text-emerald-600":"text-gray-400"}`}>
                    {c.fechaPago||"Sin pagar"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400">Monto original</p>
                  <p className="font-semibold text-gray-700">{fmt(c.montoOrig)}</p>
                </div>
                {c.mora>0&&<div>
                  <p className="text-gray-400">Mora</p>
                  <p className="font-semibold text-orange-600">{fmt(c.mora)}</p>
                </div>}
              </div>
              {(c.estado==="PAGADA"||c.estado==="PAGADA CON MORA")&&c.total!==c.montoOrig&&(
                <div className="mt-2 pt-2 border-t border-gray-100 flex justify-between text-xs">
                  <span className="text-gray-400">Total cobrado</span>
                  <span className="font-black text-emerald-600">{fmt(c.total)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer totales */}
        <div className="flex-shrink-0 px-4 py-3 bg-white border-t border-gray-100">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-50 rounded-xl p-3 text-center">
              <p className="text-xs text-emerald-600 font-semibold">Cobrado</p>
              <p className="text-base font-black text-emerald-700">{fmt(totalCobrado)}</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-3 text-center">
              <p className="text-xs text-orange-600 font-semibold">Pendiente</p>
              <p className="text-base font-black text-orange-700">
                {fmt(pendientes.reduce((s,c)=>s+(c.total||0),0))}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MODAL DETALLE CLIENTE
// ══════════════════════════════════════════════════════════════════════════════
function ModalDetalleCliente({cliente, onClose}){
  const [loading,setLoading]=useState(true);
  const [fins,setFins]=useState([]);
  const [finSeleccionada,setFinSeleccionada]=useState(null);

  useEffect(()=>{
    (async()=>{
      setLoading(true);
      try{
        const d = await apiGet("financiacionesPorCliente",{dni:cliente.dni});
        setFins(d.financiaciones||[]);
      }catch{
        setFins(DEMO.fins.filter(f=>f.dni===cliente.dni||true).slice(0,2));
      }
      finally{setLoading(false);}
    })();
  },[cliente.dni]);

  if(finSeleccionada) return(
    <ModalDetalleFinanciacion fin={finSeleccionada} onClose={()=>setFinSeleccionada(null)}/>
  );

  const totalPrestado = fins.reduce((s,f)=>s+(f.monto||0),0);

  return(
    <div className="fixed inset-0 bg-black/60 z-50 flex flex-col" style={{maxWidth:"512px",margin:"0 auto"}}>
      <div className="flex-1 overflow-hidden flex flex-col bg-gray-50">
        {/* Header */}
        <div className="px-4 pt-5 pb-4 flex-shrink-0" style={{background:BRAND.bg}}>
          <div className="flex items-center gap-3 mb-4">
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowLeft size={16} className="text-white"/>
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center font-black text-white text-lg">
                {(cliente.nombre||"?")[0].toUpperCase()}
              </div>
              <div>
                <h2 className="text-white font-black text-base leading-tight">{cliente.nombre}</h2>
                <p className="text-white/50 text-xs">DNI {cliente.dni}</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white/10 rounded-xl p-3 border border-white/10">
              <p className="text-xs text-white/50">Financiaciones</p>
              <p className="text-xl font-black text-white">{fins.length}</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 border border-white/10">
              <p className="text-xs text-white/50">Total prestado</p>
              <p className="text-xl font-black text-white">{fmtK(totalPrestado)}</p>
            </div>
          </div>
        </div>

        {/* Info cliente */}
        {(cliente.telefono||cliente.domicilio)&&(
          <div className="px-4 py-3 bg-white border-b border-gray-100 flex-shrink-0 flex gap-4">
            {cliente.telefono&&cliente.telefono!=="0"&&(
              <a href={`tel:${cliente.telefono}`} className="flex items-center gap-2 text-xs text-blue-600 font-semibold">
                <Phone size={13}/> {cliente.telefono}
              </a>
            )}
            {cliente.domicilio&&(
              <p className="text-xs text-gray-400 truncate">{cliente.domicilio}</p>
            )}
          </div>
        )}

        {/* Lista financiaciones */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          <p className="text-xs font-black text-gray-400 uppercase tracking-wide px-1 mb-2">
            Financiaciones ({fins.length})
          </p>
          {loading ? (
            Array.from({length:3}).map((_,i)=>(
              <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100">
                <Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/><Skel cls="h-2 w-full"/>
              </div>
            ))
          ) : fins.length===0 ? (
            <Empty icon={CreditCard} title="Sin financiaciones" sub="Este cliente no tiene financiaciones"/>
          ) : fins.map(f=>{
            const pct=f.cantCuotas?Math.round(((f.cobradas||0)/f.cantCuotas)*100):0;
            return(
              <button key={f.id} onClick={()=>setFinSeleccionada(f)}
                className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:scale-98 transition-transform">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex-1 min-w-0 mr-2">
                    <p className="font-black text-gray-900 text-sm">{f.id}</p>
                    <p className="text-xs text-gray-400">{f.frecuencia} · {f.cobradas||0}/{f.cantCuotas} cuotas</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full">{f.estado}</span>
                    <ChevronRight size={14} className="text-gray-300"/>
                  </div>
                </div>
                <p className="text-lg font-black text-gray-900 mb-2">{fmt(f.monto)}</p>
                <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                  <span>{pct}% cobrado</span>
                  <span className="font-bold">{fmt(f.totalRecuperar||0)}</span>
                </div>
                <Bar pct={pct} color="bg-emerald-400"/>
              </button>
            );
          })}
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
    <div className="flex-1 overflow-y-auto pb-4">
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
                <div>
                  <p className="text-xs text-white/60">Total del día</p>
                  {/* Sin redondeo — muestra el número completo */}
                  <p className="text-3xl font-black text-white">{fmt(data?.totalDia||0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-white/60">Cobrado</p>
                  <p className="text-2xl font-black" style={{color:BRAND.acc2}}>{fmt(data?.totalCobrado||0)}</p>
                </div>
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
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp size={13} className="text-orange-500"/>
            <p className="text-xs font-black text-orange-500 uppercase tracking-wide">Total a recuperar</p>
          </div>
          <p className="text-2xl font-black text-orange-700">{fmt(data.totalPendiente||0)}</p>
          <p className="text-xs text-orange-400 mt-0.5">NO PAGO + PENDIENTE + VENCIDA</p>
        </div>
      </div>}

      {cobras.length>0&&<div className="px-4 pt-4 pb-2">
        <p className="text-sm font-black text-gray-700 mb-3">👤 Por cobrador</p>
        <div className="space-y-2">
          {cobras.map(c=>(
            <div key={c.nombre} className="bg-white rounded-xl p-3 border border-gray-100 flex items-center justify-between">
              <div><p className="text-sm font-bold text-gray-800">{c.nombre}</p><p className="text-xs text-gray-400">{c.cuotas} cuotas</p></div>
              <p className="text-sm font-black text-gray-800">{fmt(c.total)}</p>
            </div>
          ))}
        </div>
      </div>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB COBROS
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

  const marcar = async (id, pago) => {
    setMarcando(id);
    try {
      await apiPost("marcarPago", { idCuota: id, pago, fecha });
      // Recargar desde el servidor para mostrar estado real + fecha de pago
      const d = await apiGet("cierreDiario", { fecha });
      setCuotas(d.cuotas || []);
    } catch {
      // Si falla, al menos actualizar local
      setCuotas(p => p.map(c => c.id === id ? { ...c, estado: pago ? "PAGADA" : "PENDIENTE" } : c));
    } finally {
      setMarcando(null);
    }
  };

  const lista=cuotas.filter(c=>(filtro==="TODOS"||c.estado===filtro)&&(!busq||c.nombre?.toLowerCase().includes(busq.toLowerCase())));

  return(
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100 flex-shrink-0">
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
          <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100">
            <Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/><div className="flex gap-2"><Skel cls="h-8 w-20"/><Skel cls="h-8 w-16"/></div>
          </div>
        )):lista.length===0?(
          <Empty icon={CheckCircle} title="Todo al día" sub="No hay cuotas con ese filtro"/>
        ):lista.map(c=>(
          <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1 min-w-0 mr-2">
                <p className="font-black text-gray-900 text-sm truncate">{c.nombre}</p>
                <p className="text-xs text-gray-400 mt-0.5">Cuota #{c.nroCuota}</p>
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
  const [seleccionada,setSeleccionada]=useState(null);

  const cargar=async()=>{
    setLoading(true);
    try{const d=await apiGet("financiaciones");setItems(d.financiaciones||[]);}
    catch{setItems(DEMO.fins);}
    finally{setLoading(false);}
  };
  useEffect(()=>{cargar();},[]);

  const lista=items.filter(f=>!busq||f.cliente?.toLowerCase().includes(busq.toLowerCase())||f.id?.toLowerCase().includes(busq.toLowerCase()));

  return(
    <>
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100 flex-shrink-0">
          <h2 className="text-lg font-black text-gray-900 mb-3">Financiaciones</h2>
          <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Buscar por nombre o ID..."
            className="w-full px-4 py-2.5 bg-gray-50 rounded-xl text-sm border border-gray-100 focus:outline-none"/>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {loading?Array.from({length:4}).map((_,i)=>(
            <div key={i} className="bg-white rounded-2xl p-4 space-y-2 border border-gray-100">
              <Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/><Skel cls="h-2 w-full"/>
            </div>
          )):lista.length===0?(
            <Empty icon={CreditCard} title="Sin financiaciones" sub="Todavía no hay registros"/>
          ):lista.map(f=>{
            const pct=f.cantCuotas?Math.round(((f.cobradas||0)/f.cantCuotas)*100):0;
            return(
              <button key={f.id} onClick={()=>setSeleccionada(f)}
                className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:scale-98 transition-transform">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex-1 min-w-0 mr-2">
                    <p className="font-black text-gray-900 text-sm truncate">{f.cliente}</p>
                    <p className="text-xs text-gray-400">{f.id} · {f.frecuencia}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full">{f.estado}</span>
                    <ChevronRight size={14} className="text-gray-300"/>
                  </div>
                </div>
                <p className="text-lg font-black text-gray-900 mb-2">{fmt(f.monto)}</p>
                <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                  <span>{f.cobradas||0}/{f.cantCuotas} cuotas</span>
                  <span className="font-bold">{pct}%</span>
                </div>
                <Bar pct={pct} color="bg-emerald-400"/>
              </button>
            );
          })}
        </div>
      </div>
      {seleccionada&&<ModalDetalleFinanciacion fin={seleccionada} onClose={()=>setSeleccionada(null)}/>}
    </>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB CLIENTES
// ══════════════════════════════════════════════════════════════════════════════
function TabClientes(){
  const [loading,setLoading]=useState(true);
  const [items,setItems]=useState([]);
  const [busq,setBusq]=useState("");
  const [seleccionado,setSeleccionado]=useState(null);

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
    <>
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-4 pt-5 pb-3 bg-white border-b border-gray-100 flex-shrink-0">
          <h2 className="text-lg font-black text-gray-900 mb-3">Clientes</h2>
          <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Buscar por nombre o DNI..."
            className="w-full px-4 py-2.5 bg-gray-50 rounded-xl text-sm border border-gray-100 focus:outline-none"/>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {loading?Array.from({length:5}).map((_,i)=>(
            <div key={i} className="bg-white rounded-2xl p-4 flex items-center gap-3 border border-gray-100">
              <Skel cls="w-10 h-10 shrink-0"/><div className="flex-1 space-y-2"><Skel cls="h-4 w-2/3"/><Skel cls="h-3 w-1/2"/></div>
            </div>
          )):lista.length===0?(
            <Empty icon={Users} title="Sin resultados" sub="Probá con otro nombre o DNI"/>
          ):lista.map(c=>(
            <button key={c.id} onClick={()=>setSeleccionado(c)}
              className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3 active:scale-98 transition-transform">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black text-sm text-white"
                style={{backgroundColor:BRAND.bg}}>
                {(c.nombre||"?")[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-black text-gray-900 text-sm truncate">{c.nombre}</p>
                <p className="text-xs text-gray-400">DNI {c.dni}</p>
                {c.domicilio&&<p className="text-xs text-gray-400 truncate">{c.domicilio}</p>}
              </div>
              <div className="flex items-center gap-2">
                {c.telefono&&c.telefono!=="0"&&(
                  <a href={`tel:${c.telefono}`} onClick={e=>e.stopPropagation()}
                    className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                    <Phone size={15} className="text-gray-500"/>
                  </a>
                )}
                <ChevronRight size={14} className="text-gray-300"/>
              </div>
            </button>
          ))}
        </div>
      </div>
      {seleccionado&&<ModalDetalleCliente cliente={seleccionado} onClose={()=>setSeleccionado(null)}/>}
    </>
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
    <div className="h-screen bg-gray-50 flex flex-col max-w-lg mx-auto overflow-hidden">
      {/* Header fijo */}
      <div className="flex-shrink-0 flex items-center justify-between px-4 pt-4 pb-3 bg-white border-b border-gray-100">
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

      {/* Contenido */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {tab==="inicio"  &&<TabInicio/>}
        {tab==="cobros"  &&<TabCobros/>}
        {tab==="fins"    &&<TabFinanciaciones/>}
        {tab==="clientes"&&<TabClientes/>}
      </div>

      {/* Tab bar fija */}
      <div className="flex-shrink-0 bg-white border-t border-gray-100 px-2">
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
