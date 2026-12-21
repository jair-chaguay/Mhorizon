import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  Inbox,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  UserRound,
  X,
} from 'lucide-react';
import api from '../../../api/axios';
import { esMiembro } from '../type';
import { SinMembresia, TarjetaMembresia, type MembresiaPortal } from '../TarjetaMembresia';

// Portal Cliente → Mis consultas (clientes y miembros de la membresía ven lo mismo).
// Arriba, si la empresa tiene membresía de consultoría, su estado y el botón para renovar.
// Lista tipo tabla (estado, quién la resolvió y el informe PDF a un clic) y un panel
// lateral con el seguimiento de cada consulta.

type Tipo = 'tributaria' | 'contable' | 'otros' | 'tributaria_contable' | null;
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
  tiene_informe: boolean;
  archivos: { indice: number; nombre: string; tamano: number | null }[];
}

type Filtro = 'todas' | Estado;

const TIPO_TEXTO: Record<string, string> = {
  tributaria: 'Tributaria',
  contable: 'Contable',
  otros: 'Otros relacionados',
  tributaria_contable: 'Tributaria y contable', // consultas anteriores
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

const titulo = (c: ConsultaCliente) => c.asunto || (c.consulta.length > 110 ? `${c.consulta.slice(0, 110).trim()}…` : c.consulta);

const nombreInforme = (c: ConsultaCliente) => `Informe_Consulta_${c.numero}.pdf`;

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

// Ver el PDF en una pestaña aparte. La pestaña se abre en el mismo clic (si no, el navegador la bloquea)
// y se llena cuando llega el archivo con la sesión del cliente.
const verEnPestana = async (url: string) => {
  const pestana = window.open('', '_blank');
  try {
    const { data } = await api.get(url, { responseType: 'blob' });
    const pdf = new Blob([data as Blob], { type: 'application/pdf' });
    const href = URL.createObjectURL(pdf);
    if (pestana) {
      pestana.opener = null;
      pestana.location.href = href;
    } else {
      window.open(href, '_blank', 'noopener');
    }
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
  } catch (e) {
    pestana?.close();
    throw e;
  }
};

// Un solo estado de descarga para toda la vista
const useDescarga = () => {
  const [bajando, setBajando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bajar = useCallback(async (clave: string, url: string, nombre: string) => {
    setBajando(clave);
    setError(null);
    try {
      await descargar(url, nombre);
    } catch {
      setError('No se pudo descargar el archivo. Intente de nuevo en un momento.');
    } finally {
      setBajando(null);
    }
  }, []);
  const ver = useCallback(async (clave: string, url: string) => {
    setBajando(clave);
    setError(null);
    try {
      await verEnPestana(url);
    } catch {
      setError('No se pudo abrir el informe. Intente de nuevo en un momento.');
    } finally {
      setBajando(null);
    }
  }, []);
  return { bajando, error, bajar, ver, limpiarError: () => setError(null) };
};

// Mismas etiquetas que el resto de la intranet: solo texto, sin punto ni ícono
const Insignia = ({ estado }: { estado: Estado }) =>
  estado === 'respondida' ? (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Respondida</span>
  ) : (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">En revisión</span>
  );

const BotonInforme = ({
  c,
  bajando,
  onBajar,
  grande = false,
}: {
  c: ConsultaCliente;
  bajando: boolean;
  onBajar: () => void;
  grande?: boolean;
}) =>
  c.estado === 'respondida' && c.tiene_informe ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onBajar();
      }}
      disabled={bajando}
      aria-label={`Descargar informe de la consulta ${c.numero}`}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition disabled:opacity-60 ${
        grande
          ? 'w-full bg-brand-600 px-4 py-3 text-sm text-white shadow-sm hover:bg-brand-700'
          : 'border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 hover:border-brand-600 hover:text-brand-700'
      }`}
    >
      {bajando ? <Loader2 size={grande ? 17 : 14} className="animate-spin" /> : <Download size={grande ? 17 : 14} />}
      {grande ? 'Descargar PDF' : 'Informe PDF'}
    </button>
  ) : (
    <span className={`inline-flex items-center gap-1.5 text-slate-400 ${grande ? 'text-sm' : 'text-xs'}`}>
      <Clock3 size={grande ? 16 : 13} /> En preparación
    </span>
  );

// ------------------------------------------------------------------ Panel lateral

const Paso = ({
  hecho,
  actual,
  ultimo,
  titulo: t,
  detalle,
}: {
  hecho: boolean;
  actual?: boolean;
  ultimo?: boolean;
  titulo: string;
  detalle?: string;
}) => (
  <li className="relative flex gap-3 pb-5 last:pb-0">
    {!ultimo && (
      <span className={`absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-0.5 ${hecho ? 'bg-emerald-500' : 'bg-slate-200'}`} aria-hidden="true" />
    )}
    <span
      className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
        hecho ? 'bg-emerald-500 text-white' : actual ? 'bg-amber-100 text-amber-600 ring-4 ring-amber-50' : 'bg-slate-100 text-slate-400'
      }`}
    >
      {hecho ? <CheckCircle2 size={14} /> : actual ? <Loader2 size={13} className="animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    </span>
    <div className="min-w-0">
      <p className={`text-sm font-semibold ${hecho || actual ? 'text-slate-900' : 'text-slate-400'}`}>{t}</p>
      {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
    </div>
  </li>
);

const PanelDetalle = ({
  c,
  onCerrar,
  bajando,
  errorDescarga,
  bajar,
  ver,
}: {
  c: ConsultaCliente;
  onCerrar: () => void;
  bajando: string | null;
  errorDescarga: string | null;
  bajar: (clave: string, url: string, nombre: string) => void;
  ver: (clave: string, url: string) => void;
}) => {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const lista = c.estado === 'respondida';

  useEffect(() => {
    cerrarRef.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  return createPortal(
    <div className="font-intranet fixed inset-0 z-[300] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="detalle-consulta-titulo">
      <button type="button" aria-label="Cerrar detalle" onClick={onCerrar} className="mh-fondo-panel absolute inset-0 cursor-default bg-slate-900/40" />

      <aside className="mh-panel-lateral relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <header className="flex items-start gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-500">{c.numero}</span>
              {c.tipo && <span className="rounded-md bg-brand-600/10 px-2 py-0.5 text-xs font-semibold text-brand-700">{TIPO_TEXTO[c.tipo]}</span>}
              <Insignia estado={c.estado} />
            </div>
            <h2 id="detalle-consulta-titulo" className="mt-2.5 text-lg font-semibold leading-snug text-slate-900">
              {titulo(c)}
            </h2>
          </div>
          <button
            ref={cerrarRef}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mr-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={19} />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Lo primero: el informe */}
          {lista ? (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <FileText size={21} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Su informe está listo</p>
                  <p className="truncate text-xs text-slate-500">
                    {nombreInforme(c)} · entregado el {fecha(c.respondida)}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => ver(`v${c.id}`, `/mis-consultas/${c.id}/documento`)}
                  disabled={bajando === `v${c.id}`}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700 disabled:opacity-60"
                >
                  {bajando === `v${c.id}` ? <Loader2 size={17} className="animate-spin" /> : <ExternalLink size={17} />}
                  Ver informe
                </button>
                <BotonInforme
                  c={c}
                  grande
                  bajando={bajando === `i${c.id}`}
                  onBajar={() => bajar(`i${c.id}`, `/mis-consultas/${c.id}/documento`, nombreInforme(c))}
                />
              </div>
            </section>
          ) : (
            <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
              <Clock3 size={18} className="mt-0.5 shrink-0 text-amber-600" />
              <p>
                Un especialista de MHORIZON está revisando su consulta. Cuando el informe esté listo podrá descargarlo aquí
                {c.solicitante ? ` y también le llegará a ${c.solicitante.correo}` : ''}.
              </p>
            </section>
          )}

          {errorDescarga && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorDescarga}</p>}

          {/* Quién la resolvió */}
          {lista && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-800">Resuelta por</h3>
              <p className="text-sm font-semibold text-slate-900">{c.resuelta_por?.nombre ?? 'Equipo MHORIZON'}</p>
              <p className="text-xs text-slate-500">{c.resuelta_por?.cargo || 'Especialista MHORIZON'}</p>
            </section>
          )}

          {/* Seguimiento */}
          <section>
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Seguimiento</h3>
            <ol>
              <Paso
                hecho
                titulo="Consulta recibida"
                detalle={`${fecha(c.creada, true)}${c.solicitante ? ` · ${c.solicitante.nombres}` : ''}`}
              />
              <Paso hecho={lista} actual={!lista} titulo="Revisión de un especialista" detalle={lista ? undefined : 'En curso'} />
              <Paso ultimo hecho={lista} titulo="Informe entregado" detalle={lista ? fecha(c.respondida, true) : 'Pendiente'} />
            </ol>
          </section>

          {/* Lo que preguntó */}
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800">Su consulta</h3>
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">{c.consulta}</p>
            {c.solicitante && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <UserRound size={13} /> Enviada por {c.solicitante.nombres}
                {c.solicitante.cargo ? `, ${c.solicitante.cargo}` : ''}
              </p>
            )}

            {c.archivos.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-slate-500">Documentos que adjuntó</p>
                <ul className="space-y-2">
                  {c.archivos.map((a) => (
                    <li key={a.indice}>
                      <button
                        type="button"
                        onClick={() => bajar(`a${c.id}-${a.indice}`, `/mis-consultas/${c.id}/archivo/${a.indice}`, a.nombre)}
                        disabled={bajando === `a${c.id}-${a.indice}`}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 transition hover:border-brand-600 hover:text-brand-700"
                      >
                        {bajando === `a${c.id}-${a.indice}` ? (
                          <Loader2 size={16} className="shrink-0 animate-spin" />
                        ) : (
                          <Paperclip size={16} className="shrink-0 text-slate-400" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-medium">{a.nombre}</span>
                        {a.tamano ? <span className="shrink-0 text-xs text-slate-400">{tamano(a.tamano)}</span> : null}
                        <Download size={15} className="shrink-0 text-slate-400" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:px-6">
          <p className="text-xs text-slate-500">¿Tiene otra duda?</p>
          <Link
            to="/consulta-tributaria"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700"
          >
            <Send size={13} /> Nueva consulta
          </Link>
        </footer>
      </aside>
    </div>,
    document.body,
  );
};

// ------------------------------------------------------------------ Vista

const ConsultasCliente: React.FC = () => {
  const [consultas, setConsultas] = useState<ConsultaCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  // Con ?consulta=163 en la dirección se abre el detalle de esa consulta
  const [parametros, setParametros] = useSearchParams();
  const [abierta, setAbierta] = useState<number | null>(() => Number(parametros.get('consulta')) || null);
  const { bajando, error: errorDescarga, bajar, ver, limpiarError } = useDescarga();
  const [miembro] = useState(esMiembro);
  // undefined: cargando; null: sin membresía de consultoría
  const [membresia, setMembresia] = useState<MembresiaPortal | null | undefined>(undefined);

  useEffect(() => {
    let vivo = true;
    api
      .get<{ membresia: MembresiaPortal | null }>('/mi-membresia')
      .then(({ data }) => vivo && setMembresia(data?.membresia ?? null))
      .catch(() => vivo && setMembresia(null));
    return () => {
      vivo = false;
    };
  }, []);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(false);
    try {
      const { data } = await api.get<ConsultaCliente[]>('/mis-consultas');
      setConsultas(Array.isArray(data) ? data : []);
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

  const actual = consultas.find((c) => c.id === abierta) ?? null;
  const cerrar = useCallback(() => {
    setAbierta(null);
    limpiarError();
    // Ya se vio: al volver a Mis consultas no se abre sola otra vez
    setParametros({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tarjetas: { id: Filtro; texto: string; valor: number; icono: typeof Inbox; color: string }[] = [
    { id: 'todas', texto: 'Todas sus consultas', valor: total, icono: Inbox, color: 'text-slate-600 bg-slate-100' },
    { id: 'respondida', texto: 'Con informe listo', valor: respondidas, icono: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { id: 'en_revision', texto: 'En revisión', valor: total - respondidas, icono: Clock3, color: 'text-amber-600 bg-amber-50' },
  ];

  const abrirInforme = (c: ConsultaCliente) => bajar(`i${c.id}`, `/mis-consultas/${c.id}/documento`, nombreInforme(c));

  return (
    <div className="mx-auto max-w-350 space-y-5">
      <style>{`
        @keyframes mhPanelEntra { from { transform: translateX(100%); } to { transform: none; } }
        @keyframes mhFondoEntra { from { opacity: 0; } to { opacity: 1; } }
        .mh-panel-lateral { animation: mhPanelEntra .28s cubic-bezier(.22,1,.36,1); }
        .mh-fondo-panel { animation: mhFondoEntra .2s ease-out; }
        @media (prefers-reduced-motion: reduce) { .mh-panel-lateral, .mh-fondo-panel { animation: none; } }
      `}</style>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900 sm:text-[22px]">Mis consultas</h1>
          <p className="mt-1 text-sm text-slate-500">Cada consulta de su empresa, en qué estado está y su informe en PDF cuando esté listo.</p>
        </div>
        {/* Con membresía, el botón para consultar (o renovar) va en su tarjeta */}
        {membresia === null && (
          <Link
            to="/consulta-tributaria"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <MessageSquarePlus size={16} /> Nueva consulta
          </Link>
        )}
      </div>

      {/* Membresía de consultoría: a los clientes sin membresía no se les muestra nada (no se vende aquí) */}
      {membresia ? <TarjetaMembresia m={membresia} /> : membresia === null && miembro ? <SinMembresia /> : null}

      {/* Resumen que también filtra */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4" role="tablist" aria-label="Filtrar consultas">
        {tarjetas.map(({ id, texto, valor, icono: Icono, color }) => {
          const activo = filtro === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activo}
              onClick={() => setFiltro(id)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 text-left transition sm:p-4 ${
                activo ? 'border-brand-600/60 ring-2 ring-brand-600/15' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg sm:flex ${color}`}>
                <Icono size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-xl font-bold leading-none text-slate-900 sm:text-2xl">{cargando ? '–' : valor}</span>
                <span className="mt-1 block text-[11px] leading-tight text-slate-500 sm:text-xs">{texto}</span>
              </span>
            </button>
          );
        })}
      </div>

      {errorDescarga && !actual && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorDescarga}</p>}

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
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600/10 text-brand-600">
            <MessageSquarePlus size={22} />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Aún no hay consultas de su empresa</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Cuando usted o alguien de su empresa envíe una consulta con su correo registrado, aparecerá aquí con su informe.
          </p>
          <Link
            to="/consulta-tributaria"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Hacer una consulta
          </Link>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Lista de consultas">
          <div className="border-b border-slate-100 p-3 sm:p-4">
            <label className="relative block sm:max-w-sm">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por número, tema o persona"
                aria-label="Buscar consultas"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-brand-600/50 focus:bg-white focus:ring-2 focus:ring-brand-600/15"
              />
            </label>
          </div>

          {visibles.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-slate-500">No hay consultas que coincidan.</p>
          ) : (
            <>
              {/* Encabezado de columnas (pantallas grandes) */}
              <div className="hidden grid-cols-[minmax(0,1fr)_150px_200px_150px_24px] items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-medium text-slate-400 lg:grid">
                <span>Consulta</span>
                <span>Estado</span>
                <span>Resuelta por</span>
                <span>Informe</span>
                <span />
              </div>

              <ul className="divide-y divide-slate-100">
                {visibles.map((c) => (
                  <li key={c.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setAbierta(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setAbierta(c.id);
                        }
                      }}
                      aria-label={`Ver detalle de la consulta ${c.numero}`}
                      className="group grid cursor-pointer grid-cols-1 gap-3 px-4 py-4 transition outline-none hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/30 sm:px-5 lg:grid-cols-[minmax(0,1fr)_150px_200px_150px_24px] lg:items-center lg:gap-4"
                    >
                      {/* Consulta */}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 lg:justify-start">
                          <span className="text-xs font-semibold text-slate-500">{c.numero}</span>
                          <span className="text-xs text-slate-400">
                            {fecha(c.creada)}
                            {c.tipo ? ` · ${TIPO_TEXTO[c.tipo]}` : ''}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-slate-900 group-hover:text-brand-700">{titulo(c)}</p>
                      </div>

                      {/* Estado */}
                      <div className="flex items-center justify-between gap-2 lg:block">
                        <Insignia estado={c.estado} />
                        <span className="lg:hidden">
                          <BotonInforme c={c} bajando={bajando === `i${c.id}`} onBajar={() => abrirInforme(c)} />
                        </span>
                      </div>

                      {/* Resuelta por */}
                      <div className="hidden min-w-0 lg:block">
                        {c.estado === 'respondida' ? (
                          <>
                            <span className="block truncate text-sm text-slate-800">{c.resuelta_por?.nombre ?? 'Equipo MHORIZON'}</span>
                            <span className="block truncate text-xs text-slate-400">{fecha(c.respondida)}</span>
                          </>
                        ) : (
                          <span className="text-sm text-slate-400">Asignando especialista</span>
                        )}
                      </div>

                      {/* Informe */}
                      <div className="hidden lg:block">
                        <BotonInforme c={c} bajando={bajando === `i${c.id}`} onBajar={() => abrirInforme(c)} />
                      </div>

                      <ChevronRight size={18} className="hidden text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 lg:block" />

                      {/* Resuelta por en celular */}
                      {c.estado === 'respondida' && (
                        <p className="-mt-1 flex items-center gap-1.5 text-xs text-slate-500 lg:hidden">
                          <UserRound size={13} /> Resuelta por {c.resuelta_por?.nombre ?? 'Equipo MHORIZON'}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {actual && <PanelDetalle c={actual} onCerrar={cerrar} bajando={bajando} errorDescarga={errorDescarga} bajar={bajar} ver={ver} />}
    </div>
  );
};

export default ConsultasCliente;
