import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { CalendarClock, ChevronDown, Download, ExternalLink, FileText, Loader2, MessageCircle, MessageSquarePlus, RefreshCw } from 'lucide-react';
import api from '../../api/axios';
import { WHATSAPP } from '../ConsultaTributaria/datos';
import { diasHasta, fechaCorta, fechaLarga, formatearRuc, guardarRuc, type EstadoMembresia } from '../Membresia/membresiaApi';

// Portal de Miembros → "Mi membresía": el estado de la prueba o del período, las consultas que quedan
// y las consultas ya hechas con su informe en PDF. Datos: GET /miembro/membresia.

interface Membresia {
    ruc: string;
    empresa: string;
    estado: Exclude<EstadoMembresia, 'no_registrado'>;
    es_prueba: boolean;
    limite: number;
    usadas: number;
    restantes: number;
    periodo_inicia: string | null;
    periodo_vence: string | null;
    acceso_hasta: string | null;
    puede_consultar: boolean;
}

interface Consulta {
    id: number;
    numero: string;
    tipo: string;
    asunto: string | null;
    consulta: string;
    estado: 'respondida' | 'en_revision' | 'esperando_info';
    creada: string;
    respondida: string | null;
    resuelta_por: string | null;
    tiene_informe: boolean;
    archivos: string[];
    seguimiento: string | null;
}

const ESTADOS: Record<Membresia['estado'], { texto: string; clase: string; punto: string }> = {
    prueba: { texto: 'Prueba gratis activa', clase: 'bg-sky-50 text-sky-700', punto: 'bg-sky-500' },
    activa: { texto: 'Membresía activa', clase: 'bg-emerald-50 text-emerald-700', punto: 'bg-emerald-500' },
    por_renovar: { texto: 'Pendiente de pago', clase: 'bg-amber-50 text-amber-700', punto: 'bg-amber-500' },
    vencida: { texto: 'Vencida', clase: 'bg-rose-50 text-rose-700', punto: 'bg-rose-500' },
    desactivada: { texto: 'Desactivada', clase: 'bg-slate-100 text-slate-600', punto: 'bg-slate-400' },
};

const ESTADO_CONSULTA = {
    respondida: { texto: 'Respondida', clase: 'bg-emerald-50 text-emerald-700' },
    en_revision: { texto: 'En revisión', clase: 'bg-amber-50 text-amber-700' },
    esperando_info: { texto: 'Falta información', clase: 'bg-sky-50 text-sky-700' },
} as const;

const TIPOS: Record<string, string> = {
    tributaria: 'Tributaria',
    contable: 'Contable',
    tributaria_contable: 'Tributaria y contable',
    ambas: 'Tributaria y contable',
};

const mensajeError = (e: unknown, porDefecto: string) => {
    if (axios.isAxiosError(e) && e.response?.data?.message) return String(e.response.data.message);
    return porDefecto;
};

const AVISO_ESTADO = (m: Membresia): { clase: string; titulo: string; texto: string } | null => {
    switch (m.estado) {
        case 'por_renovar':
            return {
                clase: 'border-amber-200 bg-amber-50 text-amber-900',
                titulo: 'Su período terminó: tiene hasta el ' + fechaLarga(m.acceso_hasta) + ' para renovar',
                texto: 'Mientras tanto puede seguir usando las consultas que le queden. Cuando realice el pago, nuestro equipo activa 30 días nuevos con 10 consultas.',
            };
        case 'vencida':
            return {
                clase: 'border-rose-200 bg-rose-50 text-rose-900',
                titulo: m.es_prueba ? 'Su prueba de 30 días terminó' : 'Su membresía venció',
                texto: 'Sus consultas anteriores siguen disponibles aquí. Para volver a consultar, escríbanos y activamos su membresía apenas se confirme el pago.',
            };
        case 'desactivada':
            return {
                clase: 'border-slate-200 bg-slate-50 text-slate-800',
                titulo: 'Su membresía está desactivada',
                texto: 'Si cree que es un error o desea reactivarla, escríbanos y lo resolvemos.',
            };
        default:
            return null;
    }
};

const Insignia = ({ estado }: { estado: Membresia['estado'] }) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS[estado].clase}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${ESTADOS[estado].punto}`} /> {ESTADOS[estado].texto}
    </span>
);

export const MiMembresia = () => {
    const [membresia, setMembresia] = useState<Membresia | null>(null);
    const [consultas, setConsultas] = useState<Consulta[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [abierta, setAbierta] = useState<number | null>(null);
    const [bajando, setBajando] = useState<number | null>(null);
    const [avisoDescarga, setAvisoDescarga] = useState('');

    const cargar = useCallback(async () => {
        setCargando(true);
        setError('');
        try {
            const { data } = await api.get('/miembro/membresia');
            setMembresia(data.membresia);
            setConsultas(data.consultas ?? []);
            // El chat de la página pública reconoce el RUC en este navegador
            if (data.membresia?.ruc) guardarRuc(data.membresia.ruc);
        } catch (e) {
            setError(mensajeError(e, 'No pudimos cargar su membresía. Intente de nuevo en unos minutos.'));
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar();
    }, [cargar]);

    const descargar = async (c: Consulta) => {
        setBajando(c.id);
        setAvisoDescarga('');
        try {
            const { data } = await api.get(`/miembro/consultas/${c.id}/documento`, { responseType: 'blob' });
            const url = URL.createObjectURL(data as Blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Informe_${c.numero}.pdf`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            setAvisoDescarga('No se pudo descargar el informe. Intente de nuevo o escríbanos.');
        } finally {
            setBajando(null);
        }
    };

    if (cargando) {
        return (
            <div className="mx-auto flex max-w-4xl items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-16 text-sm text-slate-500" role="status">
                <Loader2 size={18} className="animate-spin" /> Cargando su membresía…
            </div>
        );
    }

    if (error) {
        return (
            <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-slate-700">{error}</p>
                <button onClick={cargar} className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                    <RefreshCw size={15} /> Reintentar
                </button>
            </div>
        );
    }

    // Cuenta del portal sin membresía de consultas (por ejemplo, pagó por PayPhone y aún no se la asociamos)
    if (!membresia) {
        return (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
                <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Consultas tributarias y contables</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-800">Aún no tiene una membresía de consultas</h2>
                <p className="mt-3 text-slate-500">
                    Cree su usuario con el RUC de su empresa y active 30 días de prueba con hasta 10 consultas. Si ya realizó el pago de la membresía, escríbanos y la activamos.
                </p>
                <Link
                    to="/consulta-tributaria"
                    className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
                >
                    <MessageSquarePlus size={16} /> Activar mi prueba de 30 días
                </Link>
            </div>
        );
    }

    const aviso = AVISO_ESTADO(membresia);
    const dias = diasHasta(membresia.estado === 'por_renovar' ? membresia.acceso_hasta : membresia.periodo_vence);
    const porcentaje = membresia.limite ? Math.min(100, Math.round((membresia.usadas / membresia.limite) * 100)) : 0;
    const etiquetaFecha = membresia.estado === 'por_renovar' ? 'Plazo de pago hasta' : membresia.es_prueba ? 'Prueba gratis hasta' : 'Período hasta';
    const fechaClave = membresia.estado === 'por_renovar' ? membresia.acceso_hasta : membresia.periodo_vence;

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="tit-estado">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <Insignia estado={membresia.estado} />
                        <h2 id="tit-estado" className="mt-3 text-xl font-bold text-slate-800 sm:text-2xl">{membresia.empresa}</h2>
                        <p className="mt-0.5 text-sm text-slate-500">RUC {formatearRuc(membresia.ruc)}</p>
                    </div>
                    {membresia.puede_consultar ? (
                        <Link
                            to="/consulta-tributaria"
                            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                        >
                            <MessageSquarePlus size={16} /> Hacer una consulta
                        </Link>
                    ) : (
                        <a
                            href={WHATSAPP}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                        >
                            <MessageCircle size={16} /> Escribirnos por WhatsApp
                        </a>
                    )}
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Consultas disponibles</p>
                        <p className="mt-1 text-3xl font-bold text-slate-800">
                            {membresia.restantes}
                            <span className="text-base font-medium text-slate-400"> / {membresia.limite}</span>
                        </p>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={membresia.limite} aria-valuenow={membresia.usadas} aria-label="Consultas usadas">
                            <div className="h-full rounded-full bg-brand-600 transition-[width] duration-500" style={{ width: `${porcentaje}%` }} />
                        </div>
                        <p className="mt-2 text-xs text-slate-500">Ha usado {membresia.usadas}. No se acumulan al renovar.</p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{etiquetaFecha}</p>
                        <p className="mt-1 text-lg font-bold text-slate-800">{fechaLarga(fechaClave)}</p>
                        {(membresia.estado === 'prueba' || membresia.estado === 'activa' || membresia.estado === 'por_renovar') && (
                            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <CalendarClock size={14} /> {dias === 0 ? 'Termina hoy' : dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`}
                            </p>
                        )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Respuesta</p>
                        <p className="mt-1 text-lg font-bold text-slate-800">2 días hábiles</p>
                        <p className="mt-2 text-xs text-slate-500">Si es urgente, escríbanos y la priorizamos.</p>
                    </div>
                </div>

                {aviso && (
                    <div className={`mt-5 rounded-xl border p-4 text-sm ${aviso.clase}`} role="status">
                        <p className="font-semibold">{aviso.titulo}</p>
                        <p className="mt-1 opacity-90">{aviso.texto}</p>
                    </div>
                )}
            </section>

            <section aria-labelledby="tit-consultas">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 id="tit-consultas" className="text-base font-semibold text-slate-800">
                        Mis consultas <span className="font-normal text-slate-400">({consultas.length})</span>
                    </h2>
                    <button onClick={cargar} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
                        <RefreshCw size={13} /> Actualizar
                    </button>
                </div>

                {avisoDescarga && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{avisoDescarga}</p>}

                {consultas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                        <FileText size={28} className="mx-auto text-slate-300" />
                        <p className="mt-3 font-medium text-slate-700">Todavía no ha hecho consultas</p>
                        <p className="mt-1 text-sm text-slate-500">Cuando haga la primera aparecerá aquí con su informe en PDF.</p>
                        {membresia.puede_consultar && (
                            <Link to="/consulta-tributaria" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700">
                                Hacer mi primera consulta <ExternalLink size={14} />
                            </Link>
                        )}
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        {consultas.map((c) => {
                            const est = ESTADO_CONSULTA[c.estado];
                            const desplegada = abierta === c.id;
                            return (
                                <li key={c.id}>
                                    <button
                                        onClick={() => setAbierta(desplegada ? null : c.id)}
                                        aria-expanded={desplegada}
                                        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-slate-50 sm:p-5"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs font-semibold text-slate-500">{c.numero}</span>
                                                <span className="text-xs text-slate-400">{TIPOS[c.tipo] ?? c.tipo}</span>
                                                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${est.clase}`}>{est.texto}</span>
                                            </div>
                                            <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-800">{c.asunto || c.consulta}</p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Enviada el {fechaCorta(c.creada)}
                                                {c.respondida && <> · Respondida el {fechaCorta(c.respondida)}</>}
                                                {c.resuelta_por && <> · Resuelta por {c.resuelta_por}</>}
                                            </p>
                                        </div>
                                        <ChevronDown size={18} className={`mt-1 shrink-0 text-slate-400 transition-transform ${desplegada ? 'rotate-180' : ''}`} />
                                    </button>

                                    {desplegada && (
                                        <div className="space-y-4 bg-slate-50/70 px-4 pb-5 pt-1 sm:px-5">
                                            <div>
                                                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Su consulta</p>
                                                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{c.consulta}</p>
                                                {c.archivos.length > 0 && (
                                                    <p className="mt-2 text-xs text-slate-500">Adjuntos: {c.archivos.join(', ')}</p>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-3">
                                                {c.tiene_informe ? (
                                                    <button
                                                        onClick={() => descargar(c)}
                                                        disabled={bajando === c.id}
                                                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                                                    >
                                                        {bajando === c.id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                                                        Descargar informe PDF
                                                    </button>
                                                ) : (
                                                    <p className="text-sm text-slate-500">
                                                        {c.estado === 'esperando_info'
                                                            ? 'Nuestro equipo necesita un dato más para responderle.'
                                                            : 'Un especialista está revisando su consulta. Le llegará el informe a su correo.'}
                                                    </p>
                                                )}
                                                {c.seguimiento && (
                                                    <a
                                                        href={c.seguimiento}
                                                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
                                                    >
                                                        {c.estado === 'esperando_info' ? 'Completar la información' : 'Aclaraciones y seguimiento'} <ExternalLink size={14} />
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
};
