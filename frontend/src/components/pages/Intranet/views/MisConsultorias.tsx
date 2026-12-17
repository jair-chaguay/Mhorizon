import React, {useCallback, useEffect, useRef, useState} from 'react';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, Clock, Download, FileText, Inbox, Loader2, MessageSquareText, Paperclip, RefreshCw, Send, X } from 'lucide-react';
import api from '../../../../api/axios';

type Tipo = 'tributaria' | 'contable' | 'tributaria-contable';

interface Consulta {
    id: number;
    numero:string;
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


const CAMPO =
  'mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';

const fecha = (f: string | null) => (f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const mensajeError = (e: unknown, porDefecto: string) => {
  if (!axios.isAxiosError(e)) return porDefecto;
  const d = e.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
  return (d?.errors && Object.values(d.errors)[0]?.[0]) || d?.message || porDefecto;
};

// Consultas propias del personal de MHORIZON: sin límite y con la misma revisión que las de los clientes
const MisConsultorias: React.FC = () => {
  const [lista, setLista] = useState<Consulta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const [titulo, setTitulo] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [tipo, setTipo] = useState<Tipo | ''>('');
  const [consulta, setConsulta] = useState('');
  const [archivos, setArchivos] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [bajando, setBajando] = useState<number | null>(null);
  const inputArchivos = useRef<HTMLInputElement>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get('/mis-consultorias');
      setLista(data.consultas);
      // No pisa lo que la persona ya esté escribiendo
      setTitulo((t) => t || data.perfil.titulo);
      setCiudad((c) => c || data.perfil.ciudad);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudieron cargar sus consultorías.') });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const agregarArchivos = (nuevos: FileList | null) => {
    const elegidos = Array.from(nuevos ?? []);
    const validos = elegidos.filter((f) => f.type === 'application/pdf' && f.size <= MAX_MB * 1024 * 1024);
    if (validos.length < elegidos.length || archivos.length + validos.length > MAX_ARCHIVOS) {
      setAviso({ tipo: 'error', texto: `Solo se aceptan PDF de hasta ${MAX_MB} MB, máximo ${MAX_ARCHIVOS} archivos.` });
    }
    setArchivos((a) => [...a, ...validos].slice(0, MAX_ARCHIVOS));
    if (inputArchivos.current) inputArchivos.current.value = '';
  };

  const completo = !!titulo.trim() && !!ciudad.trim() && !!tipo && consulta.trim().length >= MIN;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completo || enviando) return;
    setEnviando(true);
    setAviso(null);
    const fd = new FormData();
    fd.append('titulo', titulo.trim());
    fd.append('ciudad', ciudad.trim());
    fd.append('tipo', tipo);
    fd.append('consulta', consulta.trim());
    archivos.forEach((f) => fd.append('archivos[]', f));
    try {
      const { data } = await api.post('/mis-consultorias', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setLista((l) => [data.consulta, ...l]);
      setConsulta('');
      setTipo('');
      setArchivos([]);
      setAviso({ tipo: 'ok', texto: `Consulta ${data.consulta.numero} enviada. La respuesta llegará a su correo y aparecerá aquí.` });
    } catch (err) {
      setAviso({ tipo: 'error', texto: mensajeError(err, 'No se pudo enviar la consulta. Intente de nuevo.') });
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

  return (
    <div className="mx-auto max-w-350 space-y-4">
      {aviso && (
        <div
          role={aviso.tipo === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
        >
          {aviso.tipo === 'ok' ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertTriangle size={17} className="mt-px shrink-0" />}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="cursor-pointer opacity-60 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* Nueva consulta */}
        <form onSubmit={enviar} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Nueva consulta</h2>
            <p className="mt-0.5 text-sm text-slate-500">Sin límite de consultas. Si es sobre un cliente, incluya los datos del caso en el texto.</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Su título
              <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={30} placeholder="Ej.: Ing., CPA., Abg." className={CAMPO} />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Ciudad
              <input value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={100} placeholder="Ej.: Guayaquil" className={CAMPO} />
            </label>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Tipo de consulta</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {TIPOS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={tipo === t.id}
                  onClick={() => setTipo(t.id)}
                  className={`cursor-pointer rounded-lg border px-3.5 py-2 text-sm transition ${tipo === t.id ? 'border-brand-500 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 text-slate-600 hover:border-brand-500'}`}
                >
                  {t.texto}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm font-medium text-slate-700">
            Consulta
            <textarea
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              maxLength={MAX}
              rows={9}
              placeholder="Describa el caso: qué operación es, montos, fechas o período fiscal, quiénes intervienen y qué necesita saber."
              className={`${CAMPO} resize-y leading-relaxed`}
            />
            <span className="mt-1 block text-right text-xs font-normal text-slate-400">
              {consulta.trim().length < MIN && `Mínimo ${MIN} caracteres · `}
              {consulta.length}/{MAX}
            </span>
          </label>

          <div>
            <input ref={inputArchivos} type="file" accept="application/pdf" multiple hidden onChange={(e) => agregarArchivos(e.target.files)} />
            <button
              type="button"
              onClick={() => inputArchivos.current?.click()}
              disabled={archivos.length >= MAX_ARCHIVOS}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-700 hover:border-brand-500 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Paperclip size={15} /> Adjuntar PDF (opcional)
            </button>
            {archivos.map((f, i) => (
              <p key={`${f.name}-${i}`} className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <FileText size={15} className="shrink-0 text-brand-600" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <button type="button" onClick={() => setArchivos((a) => a.filter((_, j) => j !== i))} aria-label={`Quitar ${f.name}`} className="cursor-pointer text-slate-400 hover:text-rose-600">
                  <X size={15} />
                </button>
              </p>
            ))}
          </div>

          <button
            type="submit"
            disabled={!completo || enviando}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {enviando ? 'Enviando…' : 'Enviar consulta'}
          </button>
        </form>

        {/* Mis consultas */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-base font-semibold text-slate-800">Mis consultas ({lista.length})</h2>
            <button type="button" onClick={cargar} disabled={cargando} className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-500 hover:text-brand-700 disabled:opacity-50">
              <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
            </button>
          </div>

          {lista.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-14 text-center text-sm text-slate-500">
              {cargando ? <Loader2 className="animate-spin" /> : <Inbox size={32} className="text-slate-300" />}
              {cargando ? 'Cargando…' : 'Todavía no ha hecho consultas.'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lista.map((c) => (
                <li key={c.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-700">{c.numero}</span>
                    {c.estado === 'respondida' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 size={12} /> Respondida
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                        <Clock size={12} /> En revisión
                      </span>
                    )}
                    <span className="ml-auto text-xs text-slate-400">{fecha(c.creada)}</span>
                  </div>

                  <details>
                    <summary className="cursor-pointer text-sm text-slate-700">
                      {c.asunto || `${c.consulta.slice(0, 110)}${c.consulta.length > 110 ? '…' : ''}`}
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-600">{c.consulta}</p>
                    {c.archivos.length > 0 && <p className="mt-1 text-xs text-slate-400">Adjuntos: {c.archivos.join(', ')}</p>}
                  </details>

                  {c.estado === 'respondida' && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                      {c.tiene_informe && (
                        <button type="button" onClick={() => descargar(c)} disabled={bajando === c.id} className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 disabled:opacity-50">
                          {bajando === c.id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Informe PDF
                        </button>
                      )}
                      {c.seguimiento && (
                        <a href={c.seguimiento} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-brand-700">
                          <MessageSquareText size={15} /> Pedir aclaración
                        </a>
                      )}
                      <span className="text-xs text-slate-400">
                        {fecha(c.respondida)}
                        {c.resuelta_por && ` · ${c.resuelta_por}`}
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default MisConsultorias;