import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Inbox,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react';
import api from '../../../api/axios';

// Portal del cliente: consultas de consultoría tributaria y contable de su empresa,
// con el informe PDF, los documentos que adjuntó y quién la resolvió.

type Tipo = 'tributaria' | 'contable' | 'tributaria_contable' | null;
type Estado = 'respondida' | 'en_revision';

export interface ConsultaCliente {
  id: number;
  numero: string;
  tipo: Tipo;
  asunto: string | null;
  consulta: string;
  estado: Estado;
  creada: string | null;
  respondida: string | null;
  solicitante: { nombres: string; correo: string; cargo: string | null } | null;
  resuelta_por: { nombre: string; cargo: string | null } | null;
  respuesta: string | null;
  tiene_informe: boolean;
  archivos: { indice: number; nombre: string; tamano: number | null }[];
}

type Filtro = 'todas' | Estado;

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todas', texto: 'Todas' },
  { id: 'respondida', texto: 'Respondidas' },
  { id: 'en_revision', texto: 'En revisión' },
];

const TIPO_TEXTO: Record<string, string> = {
  tributaria: 'Tributaria',
  contable: 'Contable',
  tributaria_contable: 'Tributaria y contable',
};

const fecha = (iso: string | null, conHora = false) =>
  iso
    ? new Date(iso).toLocaleDateString('es-EC', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(conHora ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '';

const tamano = (b: number | null) =>
  !b ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const titulo = (c: ConsultaCliente) => c.asunto || (c.consulta.length > 90 ? `${c.consulta.slice(0, 90).trim()}…` : c.consulta);

// Descarga con la sesión del cliente (el enlace directo no lleva el token)
const descargar = async (url: string, nombre: string) => {
  const { data } = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(data as Blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};

const Insignia = ({ estado }: { estado: Estado }) =>
  estado === 'respondida' ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/15">
      <CheckCircle2 size={13} /> Respondida
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-600/15">
      <Clock3 size={13} /> En revisión
    </span>
  );

// ------------------------------------------------------------------ Detalle

const Detalle = ({ c, onVolver }: { c: ConsultaCliente; onVolver: () => void }) => {
  const [bajando, setBajando] = useState<string | null>(null);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  const bajar = async (clave: string, url: string, nombre: string) => {
    setBajando(clave);
    setErrorDescarga(null);
    try {
      await descargar(url, nombre);
    } catch {
      setErrorDescarga('No se pudo descargar el archivo. Intente de nuevo en un momento.');
    } finally {
      setBajando(null);
    }
  };

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <header className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <button
          type="button"
          onClick={onVolver}
          className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 lg:hidden"
        >
          <ArrowLeft size={16} /> Volver a mis consultas
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">{c.numero}</span>
          {c.tipo && <span className="rounded-md bg-brand-600/10 px-2 py-0.5 text-xs font-semibold text-brand-700">{TIPO_TEXTO[c.tipo]}</span>}
          <Insignia estado={c.estado} />
        </div>
        <h2 className="mt-2.5 text-lg font-semibold leading-snug text-slate-900">{titulo(c)}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={13} /> Enviada el {fecha(c.creada, true)}
          </span>
          {c.solicitante && (
            <span className="inline-flex items-center gap-1">
              <UserRound size={13} /> {c.solicitante.nombres}
              {c.solicitante.cargo ? `, ${c.solicitante.cargo}` : ''}
            </span>
          )}
        </p>
      </header>

      <div className="space-y-6 px-5 py-5 sm:px-6">
        {/* Quién la resolvió + informe */}
        {c.estado === 'respondida' ? (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">
                {c.resuelta_por ? iniciales(c.resuelta_por.nombre) : 'MH'}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Resuelta por</p>
                <p className="truncate text-sm font-semibold text-slate-900">{c.resuelta_por?.nombre ?? 'Equipo MHORIZON'}</p>
                <p className="truncate text-xs text-slate-500">
                  {c.resuelta_por?.cargo || 'Especialista MHORIZON'} · {fecha(c.respondida)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <FileText size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Informe de la consulta</p>
                <p className="truncate text-sm font-semibold text-slate-900">Informe_Consulta_{c.numero}.pdf</p>
              </div>
              {c.tiene_informe ? (
                <button
                  type="button"
                  onClick={() => bajar('informe', `/mis-consultas/${c.id}/documento`, `Informe_Consulta_${c.numero}.pdf`)}
                  disabled={bajando === 'informe'}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {bajando === 'informe' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                  PDF
                </button>
              ) : (
                <span className="text-xs text-slate-400">No disponible</span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <Clock3 size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <p>
              Un especialista de MHORIZON está revisando esta consulta. Cuando esté lista verá aquí la respuesta, el informe en PDF y quién
              la resolvió; también le llegará por correo{c.solicitante ? ` a ${c.solicitante.correo}` : ''}.
            </p>
          </div>
        )}

        {errorDescarga && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorDescarga}</p>}

        {/* Consulta */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Consulta</h3>
          <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">{c.consulta}</p>

          {c.archivos.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Documentos adjuntos">
              {c.archivos.map((a) => (
                <li key={a.indice}>
                  <button
                    type="button"
                    onClick={() => bajar(`a${a.indice}`, `/mis-consultas/${c.id}/archivo/${a.indice}`, a.nombre)}
                    disabled={bajando === `a${a.indice}`}
                    className="inline-flex max-w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-3 text-xs text-slate-700 transition hover:border-brand-600 hover:text-brand-700"
                  >
                    {bajando === `a${a.indice}` ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} className="text-slate-400" />}
                    <span className="max-w-[220px] truncate font-medium">{a.nombre}</span>
                    {a.tamano ? <span className="text-slate-400">{tamano(a.tamano)}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Respuesta */}
        {c.estado === 'respondida' && c.respuesta && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Respuesta de MHORIZON</h3>
            <div
              className="prose prose-sm max-w-none rounded-xl border border-slate-200 px-5 py-4 text-slate-700 prose-headings:text-slate-900 prose-a:text-brand-700"
              dangerouslySetInnerHTML={{ __html: c.respuesta }}
            />
          </section>
        )}
      </div>
    </article>
  );
};

// ------------------------------------------------------------------ Vista

const ConsultasCliente: React.FC = () => {
  const [consultas, setConsultas] = useState<ConsultaCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [elegida, setElegida] = useState<number | null>(null);
  const [verDetalle, setVerDetalle] = useState(false); // en celular la lista y el detalle se alternan

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(false);
    try {
      const { data } = await api.get<ConsultaCliente[]>('/mis-consultas');
      setConsultas(Array.isArray(data) ? data : []);
      setElegida((e) => e ?? (Array.isArray(data) && data.length ? data[0].id : null));
    } catch {
      setError(true);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const total = consultas.length;
  const respondidas = consultas.filter((c) => c.estado === 'respondida').length;

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return consultas.filter(
      (c) =>
        (filtro === 'todas' || c.estado === filtro) &&
        (!q || `${c.numero} ${c.consulta} ${c.asunto ?? ''} ${c.solicitante?.nombres ?? ''} ${c.resuelta_por?.nombre ?? ''}`.toLowerCase().includes(q)),
    );
  }, [consultas, filtro, busqueda]);

  const actual = consultas.find((c) => c.id === elegida) ?? null;

  const resumen = [
    { texto: 'Consultas', valor: total, icono: Inbox, clase: 'bg-slate-100 text-slate-600' },
    { texto: 'Respondidas', valor: respondidas, icono: CheckCircle2, clase: 'bg-emerald-50 text-emerald-600' },
    { texto: 'En revisión', valor: total - respondidas, icono: Clock3, clase: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <div className="mx-auto max-w-350 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900 sm:text-[22px]">Mis consultas</h1>
          <p className="mt-1 text-sm text-slate-500">Consultas tributarias y contables de su empresa, con la respuesta y el informe de MHORIZON.</p>
        </div>
        <Link
          to="/consulta-tributaria"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          <MessageSquarePlus size={16} /> Nueva consulta
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {resumen.map(({ texto, valor, icono: Icono, clase }) => (
          <div key={texto} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 sm:p-4">
            <span className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg sm:flex ${clase}`}>
              <Icono size={19} />
            </span>
            <div>
              <p className="text-xl font-bold leading-none text-slate-900 sm:text-2xl">{cargando ? '–' : valor}</p>
              <p className="mt-1 text-xs text-slate-500">{texto}</p>
            </div>
          </div>
        ))}
      </div>

      {error ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm text-slate-600">No pudimos cargar sus consultas.</p>
          <button
            type="button"
            onClick={cargar}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-700"
          >
            <RefreshCw size={15} /> Intentar de nuevo
          </button>
        </div>
      ) : cargando ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
            ))}
          </div>
          <div className="hidden h-96 animate-pulse rounded-xl bg-slate-200/70 lg:block" />
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600/10 text-brand-600">
            <MessageSquarePlus size={22} />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Aún no hay consultas de su empresa</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Cuando usted o alguien de su empresa envíe una consulta con su correo registrado, aparecerá aquí con su respuesta.
          </p>
          <Link
            to="/consulta-tributaria"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Hacer una consulta
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* Lista */}
          <section className={`min-w-0 space-y-3 ${verDetalle ? 'hidden lg:block' : ''}`} aria-label="Lista de consultas">
            <div className="rounded-xl border border-slate-200 bg-white p-2">
              <label className="relative block">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por número, tema o persona"
                  aria-label="Buscar consultas"
                  className="w-full rounded-lg bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-600/20"
                />
              </label>
              <div role="tablist" aria-label="Filtrar" className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                {FILTROS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={filtro === f.id}
                    onClick={() => setFiltro(f.id)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                      filtro === f.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {f.texto}
                  </button>
                ))}
              </div>
            </div>

            {visibles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
                No hay consultas con ese filtro.
              </p>
            ) : (
              <ul className="space-y-2">
                {visibles.map((c) => {
                  const activa = c.id === elegida;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setElegida(c.id);
                          setVerDetalle(true);
                        }}
                        aria-current={activa}
                        className={`w-full cursor-pointer rounded-xl border bg-white p-4 text-left transition ${
                          activa ? 'border-brand-600/50 ring-2 ring-brand-600/15' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-500">{c.numero}</span>
                          <Insignia estado={c.estado} />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-slate-900">{titulo(c)}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span>{fecha(c.creada)}</span>
                          {c.tipo && <span>· {TIPO_TEXTO[c.tipo]}</span>}
                          {c.resuelta_por && <span className="truncate">· {c.resuelta_por.nombre}</span>}
                          {c.tiene_informe && (
                            <span className="inline-flex items-center gap-0.5 text-rose-600">
                              · <FileText size={12} /> PDF
                            </span>
                          )}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Detalle */}
          <section className={`min-w-0 ${verDetalle ? '' : 'hidden lg:block'} lg:sticky lg:top-0`} aria-label="Detalle de la consulta">
            {actual ? (
              <Detalle c={actual} onVolver={() => setVerDetalle(false)} />
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center text-sm text-slate-500">
                Elija una consulta para ver el detalle.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default ConsultasCliente;
