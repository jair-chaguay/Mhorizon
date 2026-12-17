import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, Clock, CloudUpload, Copy, Download, ExternalLink, FileText, Inbox,
  Loader2, MessageSquareText, Paperclip, Plus, RefreshCw, Search, Send, X,
} from 'lucide-react';
import api from '../../../../api/axios';

type Tipo = 'tributaria' | 'contable' | 'otros' | 'tributaria_contable';
type Filtro = 'todas' | 'en_revision' | 'respondida';

interface Consulta {
  id: number;
  numero: string;
  tipo: Tipo | null;
  asunto: string | null;
  consulta: string;
  estado: 'en_revision' | 'respondida';
  creada: string | null;
  respondida: string | null;
  resuelta_por: string | null;
  tiene_informe: boolean;
  archivos: string[];
  seguimiento: string | null;
}

const TIPOS: {id: Tipo; texto: string}[] = [
    { id: 'tributaria', texto: 'Tributaria' },
    { id: 'contable', texto: 'Contable' },
    { id: 'tributaria-contable', texto: 'Ambas' },
];

const MIN = 30;
const MAX = 5000;
const MAX_ARCHIVOS = 5;
const MAX_MB = 10;
const BORRADOR = 'mh_mis_consultorias_borrador';

const CAMPO =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';

const mensajeError = (e: unknown, porDefecto: string) => {
  if (!axios.isAxiosError(e)) return porDefecto;
  const d = e.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
  return (d?.errors && Object.values(d.errors)[0]?.[0]) || d?.message || porDefecto;
};

const fechaHora = (f: string | null) => (f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

// "hace 5 min", "ayer", "12 dic"
const relativa = (f: string | null) => {
  if (!f) return '';
  const min = Math.round((Date.now() - new Date(f).getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  if (min < 60 * 24) return `hace ${Math.round(min / 60)} h`;
  if (min < 60 * 48) return 'ayer';
  return new Date(f).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }).replace('.', '');
};

const Estado = ({ estado }: { estado: Consulta['estado'] }) =>
  estado === 'respondida' ? (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Respondida</span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">En revisión</span>
  );

// Consultas propias del personal de MHORIZON: sin límite y con la misma revisión que las de los clientes.
// Lista a la izquierda, y a la derecha se redacta una consulta nueva o se ve el detalle de una enviada.
const MisConsultorias: React.FC = () => {
  const [lista, setLista] = useState<Consulta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [seleccion, setSeleccion] = useState<number | 'nueva'>('nueva');
  const [enDetalle, setEnDetalle] = useState(false); // en celular: false = lista, true = panel derecho
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');

  const [titulo, setTitulo] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [editaDatos, setEditaDatos] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [archivos, setArchivos] = useState<File[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [bajando, setBajando] = useState<number | null>(null);
  const [viendo, setViendo] = useState<number | null>(null);
  const [borradorGuardado, setBorradorGuardado] = useState(false);
  const inputArchivos = useRef<HTMLInputElement>(null);
  const areaConsulta = useRef<HTMLTextAreaElement>(null);
  const borradorListo = useRef(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get('/mis-consultorias');
      setLista(data.consultas);
      // No pisa lo que la persona ya esté escribiendo
      setTitulo((t) => t || data.perfil.titulo);
      setCiudad((c) => c || data.perfil.ciudad);
      setEditaDatos((e) => e || !data.perfil.titulo || !data.perfil.ciudad);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudieron cargar sus consultorías.') });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Borrador: lo que escribe se conserva si cambia de pantalla o cierra la pestaña
  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem(BORRADOR) || 'null');
      if (b) setConsulta(b.consulta ?? '');
    } catch {
      /* borrador dañado: se ignora */
    }
    borradorListo.current = true;
  }, []);

  useEffect(() => {
    if (!borradorListo.current) return;
    const t = setTimeout(() => {
      try {
        if (!consulta.trim()) localStorage.removeItem(BORRADOR);
        else localStorage.setItem(BORRADOR, JSON.stringify({ consulta }));
        setBorradorGuardado(!!consulta.trim());
      } catch {
        /* sin almacenamiento: no pasa nada */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [consulta]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return lista.filter((c) => (filtro === 'todas' || c.estado === filtro) && (!q || `${c.numero} ${c.asunto ?? ''} ${c.consulta}`.toLowerCase().includes(q)));
  }, [lista, filtro, busqueda]);

  const conteo = useMemo(
    () => ({ todas: lista.length, en_revision: lista.filter((c) => c.estado === 'en_revision').length, respondida: lista.filter((c) => c.estado === 'respondida').length }),
    [lista],
  );

  const elegida = typeof seleccion === 'number' ? lista.find((c) => c.id === seleccion) ?? null : null;

  const agregarArchivos = (nuevos: FileList | File[] | null) => {
    const elegidos = Array.from(nuevos ?? []);
    const validos = elegidos.filter((f) => (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) && f.size <= MAX_MB * 1024 * 1024);
    const sinRepetir = validos.filter((f) => !archivos.some((a) => a.name === f.name && a.size === f.size));
    if (validos.length < elegidos.length || archivos.length + sinRepetir.length > MAX_ARCHIVOS) {
      setAviso({ tipo: 'error', texto: `Solo se aceptan PDF de hasta ${MAX_MB} MB, máximo ${MAX_ARCHIVOS} archivos.` });
    }
    setArchivos((a) => [...a, ...sinRepetir].slice(0, MAX_ARCHIVOS));
    if (inputArchivos.current) inputArchivos.current.value = '';
  };

  const largo = consulta.trim().length;
  const faltan: string[] = [];
  if (largo < MIN) faltan.push(`la consulta (mínimo ${MIN} caracteres)`);
  if (!titulo.trim() || !ciudad.trim()) faltan.push('su título y ciudad');
  const completo = faltan.length === 0;

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (enviando) return;
    if (!completo) {
      if (!titulo.trim() || !ciudad.trim()) setEditaDatos(true);
      return setAviso({ tipo: 'error', texto: `Falta ${faltan.join(', ')}.` });
    }
    setEnviando(true);
    setAviso(null);
    const fd = new FormData();
    fd.append('titulo', titulo.trim());
    fd.append('ciudad', ciudad.trim());
    fd.append('consulta', consulta.trim());
    archivos.forEach((f) => fd.append('archivos[]', f));
    try {
      const { data } = await api.post('/mis-consultorias', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setLista((l) => [data.consulta, ...l]);
      setConsulta('');
      setArchivos([]);
      setBorradorGuardado(false);
      localStorage.removeItem(BORRADOR);
      setSeleccion(data.consulta.id);
      setEnDetalle(true);
      setAviso({ tipo: 'ok', texto: `Consulta ${data.consulta.numero} registrada en Consultorías. El informe llegará a su correo y aparecerá aquí.` });
    } catch (err) {
      setAviso({ tipo: 'error', texto: mensajeError(err, 'No se pudo enviar la consulta. Intente de nuevo; su texto sigue aquí.') });
    } finally {
      setEnviando(false);
    }
  };

  const descargar = async (c: Consulta) => {
    setBajando(c.id);
    try {
      const { data } = await api.get(`/mis-consultorias/${c.id}/documento`, { responseType: 'blob' });
      const url = URL.createObjectURL(data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Informe_Consulta_${c.numero}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo descargar el informe.' });
    } finally {
      setBajando(null);
    }
  };

  // Ver el informe en una pestaña aparte: la pestaña se abre en el mismo clic (si no, el navegador la bloquea)
  // y se llena cuando llega el PDF con la sesión del colaborador
  const verInforme = async (c: Consulta) => {
    const pestana = window.open('', '_blank');
    setViendo(c.id);
    try {
      const { data } = await api.get(`/mis-consultorias/${c.id}/documento`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([data as Blob], { type: 'application/pdf' }));
      if (pestana) {
        pestana.opener = null;
        pestana.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener');
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      pestana?.close();
      setAviso({ tipo: 'error', texto: 'No se pudo abrir el informe.' });
    } finally {
      setViendo(null);
    }
  };

  const nueva = () => {
    setSeleccion('nueva');
    setEnDetalle(true);
    setTimeout(() => areaConsulta.current?.focus(), 50);
  };

  const usarComoBase = (c: Consulta) => {
    setConsulta(c.consulta);
    nueva();
  };

  // ---------------------------------------------------------------- Paneles

  const Lista = (
    <section className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-white">
      <div className="space-y-3 border-b border-slate-100 p-4">
        <button type="button" onClick={nueva} className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700">
          <Plus size={16} /> Nueva consulta
        </button>
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por número o texto" aria-label="Buscar en mis consultas" className={`${CAMPO} pl-9`} />
        </div>
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Filtrar por estado">
          {([['todas', 'Todas'], ['en_revision', 'En revisión'], ['respondida', 'Respondidas']] as const).map(([id, texto]) => (
            <button key={id} type="button" role="tab" aria-selected={filtro === id} onClick={() => setFiltro(id)} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${filtro === id ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-brand-500'}`}>
              {texto} <span className="text-slate-400">{conteo[id]}</span>
            </button>
          ))}
          <button type="button" onClick={cargar} disabled={cargando} aria-label="Actualizar" title="Actualizar" className="ml-auto cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700 disabled:opacity-50">
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-slate-500">
          {cargando ? <Loader2 className="animate-spin" /> : <Inbox size={30} className="text-slate-300" />}
          {cargando ? 'Cargando…' : lista.length === 0 ? 'Todavía no ha hecho consultas.' : 'Nada coincide con el filtro.'}
        </div>
      ) : (
        <ul className="max-h-[calc(100vh-22rem)] min-h-40 divide-y divide-slate-100 overflow-y-auto lg:max-h-[calc(100vh-20rem)]">
          {visibles.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => { setSeleccion(c.id); setEnDetalle(true); }} aria-current={seleccion === c.id} className={`w-full cursor-pointer px-4 py-3 text-left transition hover:bg-slate-50 ${seleccion === c.id ? 'bg-brand-50/60 shadow-[inset_3px_0_0_var(--color-brand-600)]' : ''}`}>
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800">{c.numero}</span>
                  <Estado estado={c.estado} />
                  <span className="ml-auto text-xs text-slate-400">{relativa(c.creada)}</span>
                </span>
                <span className="mt-1 line-clamp-2 block text-[0.82rem] leading-snug text-slate-500">{c.asunto || c.consulta}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const Redactar = (
    <form onSubmit={enviar} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Nueva consulta</h2>
        <p className="mt-0.5 text-sm text-slate-500">Se registra en Consultorías para su revisión. Si es de un cliente, incluya sus datos en el texto.</p>
      </div>
      <div>
        <label htmlFor="mc-consulta" className="text-sm font-medium text-slate-700">Consulta</label>
        <textarea
          id="mc-consulta"
          ref={areaConsulta}
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              enviar();
            }
          }}
          maxLength={MAX}
          rows={10}
          placeholder="Describa el caso y lo que necesita resolver."
          className={`${CAMPO} mt-2 resize-y leading-relaxed`}
        />
        <div className="mt-1.5 flex items-center justify-between gap-3 text-xs">
          <span className={largo > 0 && largo < MIN ? 'text-amber-700' : 'text-slate-400'}>
            {largo > 0 && largo < MIN ? `Faltan ${MIN - largo} caracteres` : borradorGuardado ? 'Borrador guardado en este equipo' : `Mínimo ${MIN} caracteres`}
          </span>
          <span className="text-slate-400">{consulta.length.toLocaleString('es-EC')}/{MAX.toLocaleString('es-EC')}</span>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Documentos <span className="font-normal text-slate-400">(opcional)</span></p>
        <input ref={inputArchivos} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => agregarArchivos(e.target.files)} />
        <div
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastrando(false); agregarArchivos(e.dataTransfer.files); }}
          className={`mt-2 rounded-xl border-2 border-dashed p-4 text-center transition ${arrastrando ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-slate-50/50'}`}
        >
          <CloudUpload size={22} className="mx-auto text-slate-400" />
          <p className="mt-1 text-sm text-slate-600">
            Arrastre los PDF aquí o{' '}
            <button type="button" onClick={() => inputArchivos.current?.click()} disabled={archivos.length >= MAX_ARCHIVOS} className="cursor-pointer font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50">
              elíjalos
            </button>
          </p>
          <p className="text-xs text-slate-400">Hasta {MAX_ARCHIVOS} archivos de {MAX_MB} MB · {archivos.length}/{MAX_ARCHIVOS}</p>
        </div>
        {archivos.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {archivos.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-1.5 text-xs text-slate-700">
                <FileText size={14} className="shrink-0 text-brand-600" />
                <span className="max-w-48 truncate font-medium">{f.name}</span>
                <button type="button" onClick={() => setArchivos((a) => a.filter((_, j) => j !== i))} aria-label={`Quitar ${f.name}`} className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"><X size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
        {editaDatos ? (
          <div className="flex flex-wrap gap-3">
            <label className="text-xs font-medium text-slate-600">
              Su título
              <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={30} placeholder="Ing., CPA., Abg." className={`${CAMPO} mt-1 w-32`} />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Ciudad
              <input value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={100} placeholder="Guayaquil" className={`${CAMPO} mt-1 w-40`} />
            </label>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Se firma como <b className="text-slate-700">{titulo}</b> · <b className="text-slate-700">{ciudad}</b>{' '}
            <button type="button" onClick={() => setEditaDatos(true)} className="cursor-pointer font-semibold text-brand-600 hover:underline">Cambiar</button>
          </p>
        )}
        <div className="flex flex-col items-end gap-1">
          <button type="submit" disabled={enviando} aria-disabled={!completo} className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed ${completo ? 'bg-brand-600 hover:bg-brand-700' : 'bg-slate-300'}`}>
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {enviando ? 'Enviando…' : 'Enviar consulta'}
          </button>
          <span className="hidden text-[11px] text-slate-400 sm:block">o Ctrl + Enter</span>
        </div>
      </div>
      {!completo && largo > 0 && <p className="-mt-2 text-right text-xs text-slate-400">Falta {faltan.join(', ')}.</p>}
    </form>
  );

  const PASOS = ['Enviada', 'En revisión', 'Respondida'];

  const Detalle = ({ c }: { c: Consulta }) => {
    const etapa = c.estado === 'respondida' ? 3 : 2;
    return (
      <article className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-800">{c.numero}</h2>
          <Estado estado={c.estado} />
          <span className="ml-auto text-xs text-slate-400">{fechaHora(c.creada)}</span>
        </div>

        <ol className="grid grid-cols-3 gap-2" aria-label="Avance de la consulta">
          {PASOS.map((p, i) => (
            <li key={p} aria-current={i + 1 === etapa ? 'step' : undefined}>
              <div className={`h-1.5 rounded-full ${i < etapa ? 'bg-brand-600' : 'bg-slate-100'}`} />
              <p className={`mt-1.5 text-xs font-medium ${i < etapa ? 'text-slate-700' : 'text-slate-400'}`}>{p}</p>
            </li>
          ))}
        </ol>

        {c.estado === 'respondida' ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><CheckCircle2 size={16} /> Respondida el {fechaHora(c.respondida)}{c.resuelta_por ? ` por ${c.resuelta_por}` : ''}</p>
            <p className="mt-1 text-sm text-emerald-900/80">La respuesta también llegó a su correo, con el informe adjunto.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.tiene_informe && (
                <>
                  <button type="button" onClick={() => verInforme(c)} disabled={viendo === c.id} className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                    {viendo === c.id ? <Loader2 size={15} className="animate-spin" /> : <ExternalLink size={15} />} Ver informe PDF
                  </button>
                  <button type="button" onClick={() => descargar(c)} disabled={bajando === c.id} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-brand-500 hover:text-brand-700 disabled:opacity-50">
                    {bajando === c.id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Descargar
                  </button>
                </>
              )}
              {c.seguimiento && (
                <a href={c.seguimiento} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-brand-500 hover:text-brand-700">
                  <MessageSquareText size={15} /> Pedir una aclaración
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900">
            <p className="flex items-center gap-2 font-semibold"><Clock size={16} /> Pendiente en Consultorías</p>
            <p className="mt-1 text-amber-900/80">Cuando se responda, el informe llegará a su correo y quedará aquí.</p>
          </div>
        )}

        <div>
          <h3 className="text-sm font-semibold text-slate-800">Su consulta</h3>
          {c.asunto && <p className="mt-1 text-sm font-medium text-slate-700">{c.asunto}</p>}
          <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">{c.consulta}</p>
          {c.archivos.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {c.archivos.map((a) => (
                <li key={a} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"><Paperclip size={12} /> {a}</li>
              ))}
            </ul>
          )}
        </div>

        <button type="button" onClick={() => usarComoBase(c)} className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-500 hover:text-brand-700">
          <Copy size={14} /> Usar como base para una consulta nueva
        </button>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-350 space-y-4">
      {aviso && (
        <div role={aviso.tipo === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {aviso.tipo === 'ok' ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertTriangle size={17} className="mt-px shrink-0" />}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="cursor-pointer opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className={enDetalle ? 'hidden lg:block' : ''}>{Lista}</div>
        <div className={enDetalle ? '' : 'hidden lg:block'}>
          <button type="button" onClick={() => setEnDetalle(false)} className="mb-3 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-700 lg:hidden">
            <ArrowLeft size={16} /> Mis consultas
          </button>
          {seleccion === 'nueva' || !elegida ? Redactar : <Detalle c={elegida} />}
        </div>
      </div>
    </div>
  );
};

export default MisConsultorias;
