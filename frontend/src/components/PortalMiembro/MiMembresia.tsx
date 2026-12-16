import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
    CircleAlert, Download, FileText, Inbox, Loader2, MessageCircle, MessageSquarePlus, Paperclip, RefreshCw, Search, X,
} from 'lucide-react';
import api from '../../api/axios';
import { WHATSAPP } from '../ConsultaTributaria/datos';
import { diasHasta, fechaCorta, fechaLarga, formatearRuc, guardarRuc, type EstadoMembresia } from '../Membresia/membresiaApi';
import { RenovarMembresia } from './RenovarMembresia';

// Portal de Miembros → "Mi membresía". Lo primero que ve el cliente: cuántas consultas le quedan y hasta cuándo,
// y sus consultas con el informe listo para descargar desde la lista (sin abrir nada). El detalle de cada consulta
// se abre en un panel. Datos: GET /miembro/membresia.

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
    contacto?: { nombre: string; correo: string; telefono: string; ciudad: string; perfil: string };
}

interface Consulta {
    id: number;
    numero: string;
    tipo: string | null;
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

type Filtro = 'todas' | 'en_revision' | 'respondida';

// Mismas etiquetas y colores que la intranet: solo texto, sin punto
const ESTADOS: Record<Membresia['estado'], { texto: string; clase: string }> = {
    prueba: { texto: 'Prueba gratis', clase: 'bg-sky-50 text-sky-700' },
    activa: { texto: 'Activa', clase: 'bg-emerald-50 text-emerald-700' },
    por_renovar: { texto: 'Pendiente de pago', clase: 'bg-amber-50 text-amber-700' },
    vencida: { texto: 'Vencida', clase: 'bg-rose-50 text-rose-700' },
    desactivada: { texto: 'Desactivada', clase: 'bg-slate-100 text-slate-600' },
};

const ESTADO_CONSULTA: Record<Consulta['estado'], { texto: string; clase: string }> = {
    respondida: { texto: 'Respondida', clase: 'bg-emerald-50 text-emerald-700' },
    en_revision: { texto: 'En revisión', clase: 'bg-amber-50 text-amber-700' },
    esperando_info: { texto: 'Falta información', clase: 'bg-sky-50 text-sky-700' },
};

const Etiqueta = ({ texto, clase }: { texto: string; clase: string }) => (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${clase}`}>{texto}</span>
);

const mensajeError = (e: unknown, porDefecto: string) =>
    axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : porDefecto;

const titulo = (c: Consulta) => c.asunto || c.consulta.split('\n')[0];

const BOTON = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';
const PRIMARIO = `${BOTON} bg-brand-600 text-white hover:bg-brand-700`;
const SECUNDARIO = `${BOTON} border border-slate-300 bg-white text-navy-900 hover:bg-slate-50`;

// Diez casillas, una por consulta: las que quedan en naranja
const Medidor = ({ restantes, limite }: { restantes: number; limite: number }) => (
    <div className="mt-3 flex gap-1" role="img" aria-label={`Quedan ${restantes} de ${limite} consultas`}>
        {Array.from({ length: limite }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < restantes ? 'bg-brand-600' : 'bg-slate-200'}`} />
        ))}
    </div>
);

export const MiMembresia = () => {
    const [membresia, setMembresia] = useState<Membresia | null>(null);
    const [consultas, setConsultas] = useState<Consulta[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [filtro, setFiltro] = useState<Filtro>('todas');
    const [busqueda, setBusqueda] = useState('');
    const [detalle, setDetalle] = useState<Consulta | null>(null);
    const [bajando, setBajando] = useState<number | null>(null);
    const [avisoDescarga, setAvisoDescarga] = useState('');
    const [renovar, setRenovar] = useState(false);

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

    const conteo = useMemo(() => ({
        todas: consultas.length,
        en_revision: consultas.filter((c) => c.estado !== 'respondida').length,
        respondida: consultas.filter((c) => c.estado === 'respondida').length,
    }), [consultas]);

    // Lo que necesita al cliente va primero; luego las más recientes
    const visibles = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return consultas
            .filter((c) => filtro === 'todas' || (filtro === 'respondida' ? c.estado === 'respondida' : c.estado !== 'respondida'))
            .filter((c) => !q || `${c.numero} ${c.asunto ?? ''} ${c.consulta}`.toLowerCase().includes(q))
            .sort((a, b) => Number(b.estado === 'esperando_info') - Number(a.estado === 'esperando_info'));
    }, [consultas, filtro, busqueda]);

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
                <button onClick={cargar} className={`${PRIMARIO} mt-4`}><RefreshCw size={15} /> Reintentar</button>
            </div>
        );
    }

    // Cuenta del portal sin membresía de consultas (por ejemplo, pagó por PayPhone y aún no se la asociamos)
    if (!membresia) {
        return (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
                <h2 className="text-xl font-bold text-navy-900">Aún no tiene una membresía de consultas</h2>
                <p className="mt-2 text-slate-500">
                    Cree su usuario con el RUC de su empresa y active 30 días de prueba con hasta 10 consultas. Si ya realizó el pago de la membresía, escríbanos y la activamos.
                </p>
                <Link to="/consulta-tributaria" className={`${PRIMARIO} mt-6`}>
                    <MessageSquarePlus size={16} /> Activar mi prueba de 30 días
                </Link>
            </div>
        );
    }

    const m = membresia;
    const porRenovar = m.estado === 'por_renovar';
    const fechaClave = porRenovar ? m.acceso_hasta : m.periodo_vence;
    const dias = diasHasta(fechaClave);
    const vigente = m.estado === 'prueba' || m.estado === 'activa' || porRenovar;
    // El botón de renovar se destaca cuando falta poco, cuando venció o cuando la prueba está por terminar
    const urgente = porRenovar || m.estado === 'vencida' || (vigente && dias <= 7);
    const puedeRenovar = m.estado !== 'desactivada';
    const textoRenovar = m.es_prueba ? 'Activar membresía' : 'Renovar membresía';

    const aviso = (() => {
        if (porRenovar) return { clase: 'border-amber-200 bg-amber-50 text-amber-900', titulo: `Renueve antes del ${fechaLarga(m.acceso_hasta)}`, texto: 'Su período terminó. Mientras tanto puede usar las consultas que le quedan.' };
        if (m.estado === 'vencida') return { clase: 'border-rose-200 bg-rose-50 text-rose-900', titulo: m.es_prueba ? 'Su prueba de 30 días terminó' : 'Su membresía venció', texto: 'Sus consultas e informes siguen aquí. Para volver a consultar, active su membresía.' };
        if (m.estado === 'desactivada') return { clase: 'border-slate-200 bg-slate-50 text-slate-800', titulo: 'Su membresía está desactivada', texto: 'Si cree que es un error o desea reactivarla, escríbanos y lo resolvemos.' };
        if (vigente && dias <= 7) return { clase: 'border-amber-200 bg-amber-50 text-amber-900', titulo: dias === 0 ? 'Su período termina hoy' : `Su período termina en ${dias} ${dias === 1 ? 'día' : 'días'}`, texto: m.es_prueba ? 'Active su membresía para seguir consultando sin interrupciones.' : 'Renueve ahora y los días que le quedan no se pierden.' };
        return null;
    })();

    const FILTROS: { id: Filtro; texto: string }[] = [
        { id: 'todas', texto: 'Todas' },
        { id: 'en_revision', texto: 'En revisión' },
        { id: 'respondida', texto: 'Respondidas' },
    ];

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            {/* Estado de la membresía */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-labelledby="tit-estado">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 id="tit-estado" className="text-lg font-bold text-navy-900">{m.empresa}</h2>
                            <Etiqueta {...ESTADOS[m.estado]} />
                        </div>
                        <p className="mt-0.5 text-sm text-slate-500">RUC {formatearRuc(m.ruc)}</p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        {m.puede_consultar && (
                            <Link to="/consulta-tributaria" className={urgente ? SECUNDARIO : PRIMARIO}>
                                <MessageSquarePlus size={16} /> Hacer una consulta
                            </Link>
                        )}
                        {puedeRenovar && (
                            <button type="button" onClick={() => setRenovar(true)} className={urgente || !m.puede_consultar ? PRIMARIO : SECUNDARIO}>
                                <RefreshCw size={16} /> {textoRenovar}
                            </button>
                        )}
                        {!puedeRenovar && (
                            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={SECUNDARIO}>
                                <MessageCircle size={16} /> Escribirnos
                            </a>
                        )}
                    </div>
                </div>

                <div className="grid border-t border-slate-100 sm:grid-cols-2">
                    <div className="p-5 sm:p-6">
                        <p className="text-sm text-slate-500">Consultas de este período</p>
                        <p className="mt-1 text-navy-900">
                            <span className="text-2xl font-bold">{m.restantes}</span>
                            <span className="text-sm text-slate-500"> de {m.limite} disponibles</span>
                        </p>
                        <Medidor restantes={m.restantes} limite={m.limite} />
                        <p className="mt-2 text-xs text-slate-500">No se acumulan para el siguiente período.</p>
                    </div>
                    <div className="border-t border-slate-100 p-5 sm:border-l sm:border-t-0 sm:p-6">
                        <p className="text-sm text-slate-500">{porRenovar ? 'Plazo para renovar' : m.es_prueba ? 'Prueba gratis hasta' : 'Membresía hasta'}</p>
                        <p className="mt-1 text-lg font-bold text-navy-900">{fechaLarga(fechaClave)}</p>
                        <p className="mt-1 text-sm text-slate-500">
                            {!vigente ? 'Sin acceso a nuevas consultas' : dias === 0 ? 'Termina hoy' : dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`}
                        </p>
                    </div>
                </div>

                {aviso && (
                    <div className={`flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${aviso.clase}`} role="status">
                        <div className="flex gap-2.5">
                            <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
                            <div>
                                <p className="text-sm font-semibold">{aviso.titulo}</p>
                                <p className="mt-0.5 text-sm opacity-90">{aviso.texto}</p>
                            </div>
                        </div>
                        {puedeRenovar && (
                            <button type="button" onClick={() => setRenovar(true)} className={`${PRIMARIO} shrink-0`}>
                                {m.es_prueba ? 'Activar ahora' : 'Renovar ahora'}
                            </button>
                        )}
                    </div>
                )}
            </section>

            {/* Consultas */}
            <section aria-labelledby="tit-consultas">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h2 id="tit-consultas" className="text-base font-bold text-navy-900">Mis consultas</h2>
                    {consultas.length > 0 && (
                        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                            <div className="flex rounded-xl bg-slate-200/60 p-1" role="tablist" aria-label="Filtrar consultas">
                                {FILTROS.map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={filtro === f.id}
                                        onClick={() => setFiltro(f.id)}
                                        className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                                            filtro === f.id ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
                                        }`}
                                    >
                                        {f.texto} <span className="text-slate-400">{conteo[f.id]}</span>
                                    </button>
                                ))}
                            </div>
                            {consultas.length > 5 && (
                                <label className="relative min-w-[180px] flex-1 sm:flex-none">
                                    <span className="sr-only">Buscar en mis consultas</span>
                                    <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={busqueda}
                                        onChange={(e) => setBusqueda(e.target.value)}
                                        placeholder="Buscar"
                                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15"
                                    />
                                </label>
                            )}
                        </div>
                    )}
                </div>

                {avisoDescarga && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{avisoDescarga}</p>}

                {consultas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                        <FileText size={28} className="mx-auto text-slate-300" />
                        <p className="mt-3 font-semibold text-navy-900">Todavía no ha hecho consultas</p>
                        <p className="mt-1 text-sm text-slate-500">Cuando envíe la primera, aquí verá su avance y podrá descargar el informe.</p>
                        {m.puede_consultar && (
                            <Link to="/consulta-tributaria" className={`${PRIMARIO} mt-5`}><MessageSquarePlus size={16} /> Hacer mi primera consulta</Link>
                        )}
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                        <Inbox size={24} className="mx-auto mb-2 text-slate-300" />
                        No hay consultas en esta vista.
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        {visibles.map((c) => {
                            const falta = c.estado === 'esperando_info';
                            return (
                                <li key={c.id} className={`relative flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:gap-5 sm:px-5 ${falta ? 'bg-sky-50/40' : ''}`}>
                                    <button type="button" onClick={() => setDetalle(c)} className="min-w-0 flex-1 cursor-pointer text-left after:absolute after:inset-0" aria-label={`Ver ${c.numero}`}>
                                        <p className="line-clamp-2 font-medium text-navy-900">{titulo(c)}</p>
                                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                            <span className="font-semibold text-slate-600">{c.numero}</span>
                                            <span>Enviada el {fechaCorta(c.creada)}</span>
                                            {c.respondida && <span>Respondida el {fechaCorta(c.respondida)}</span>}
                                        </p>
                                    </button>
                                    <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                                        <Etiqueta {...ESTADO_CONSULTA[c.estado]} />
                                        {c.tiene_informe ? (
                                            <button type="button" onClick={() => descargar(c)} disabled={bajando === c.id} className={`${SECUNDARIO} py-2`}>
                                                {bajando === c.id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Informe PDF
                                            </button>
                                        ) : falta && c.seguimiento ? (
                                            <a href={c.seguimiento} className={`${PRIMARIO} py-2`}>Completar información</a>
                                        ) : null}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {detalle && <DetalleConsulta c={detalle} onCerrar={() => setDetalle(null)} onDescargar={() => descargar(detalle)} bajando={bajando === detalle.id} />}
            {renovar && <RenovarMembresia m={m} onCerrar={() => setRenovar(false)} />}
        </div>
    );
};

// Panel lateral con todo lo de una consulta: en qué va, qué preguntó y su informe
const DetalleConsulta = ({ c, onCerrar, onDescargar, bajando }: { c: Consulta; onCerrar: () => void; onDescargar: () => void; bajando: boolean }) => {
    useEffect(() => {
        const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [onCerrar]);

    const pasos = [
        { texto: 'Enviada', fecha: fechaCorta(c.creada), hecho: true },
        { texto: c.estado === 'esperando_info' ? 'Falta información' : 'En revisión', fecha: '', hecho: true },
        { texto: 'Respondida', fecha: c.respondida ? fechaCorta(c.respondida) : '', hecho: c.estado === 'respondida' },
    ];

    return createPortal(
        <div className="font-intranet fixed inset-0 z-[60] flex justify-end bg-slate-900/40 text-slate-800" onClick={onCerrar}>
            <aside role="dialog" aria-modal="true" aria-labelledby="detalle-titulo" onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
                <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 id="detalle-titulo" className="text-base font-bold text-navy-900">{c.numero}</h2>
                            <Etiqueta {...ESTADO_CONSULTA[c.estado]} />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">Enviada el {fechaLarga(c.creada)}</p>
                    </div>
                    <button type="button" onClick={onCerrar} aria-label="Cerrar" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
                </header>

                <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
                    <ol className="grid grid-cols-3 gap-2" aria-label="Avance de la consulta">
                        {pasos.map((p) => (
                            <li key={p.texto}>
                                <span className={`block h-1 rounded-full ${p.hecho ? 'bg-brand-600' : 'bg-slate-200'}`} />
                                <p className={`mt-2 text-xs font-medium ${p.hecho ? 'text-navy-900' : 'text-slate-400'}`}>{p.texto}</p>
                                {p.fecha && <p className="text-xs text-slate-500">{p.fecha}</p>}
                            </li>
                        ))}
                    </ol>

                    {c.estado === 'respondida' ? (
                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><FileText size={20} /></span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-navy-900">Informe_{c.numero}.pdf</p>
                                    <p className="text-xs text-slate-500">{c.resuelta_por ? `Resuelta por ${c.resuelta_por}` : 'Respuesta de MHORIZON'}</p>
                                </div>
                            </div>
                            {c.tiene_informe && (
                                <button type="button" onClick={onDescargar} disabled={bajando} className={`${PRIMARIO} mt-4 w-full`}>
                                    {bajando ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Descargar informe
                                </button>
                            )}
                            {c.seguimiento && (
                                <a href={c.seguimiento} className="mt-3 block text-center text-sm font-medium text-brand-700 hover:underline">¿Dudas sobre la respuesta? Pida una aclaración</a>
                            )}
                        </div>
                    ) : c.estado === 'esperando_info' ? (
                        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-900">
                            <p className="text-sm font-semibold">Necesitamos un dato más para responderle</p>
                            <p className="mt-1 text-sm opacity-90">Revise lo que le pedimos y complete la información para continuar.</p>
                            {c.seguimiento && <a href={c.seguimiento} className={`${PRIMARIO} mt-3 w-full`}>Completar información</a>}
                        </div>
                    ) : (
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-sm font-semibold text-navy-900">Un especialista está revisando su consulta</p>
                            <p className="mt-1 text-sm text-slate-600">Cuando esté lista, le enviamos el informe a su correo y también podrá descargarlo aquí.</p>
                        </div>
                    )}

                    <div>
                        <h3 className="text-sm font-semibold text-navy-900">Su consulta</h3>
                        <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">{c.consulta}</p>
                        {c.archivos.length > 0 && (
                            <ul className="mt-3 space-y-1.5">
                                {c.archivos.map((a) => (
                                    <li key={a} className="flex items-center gap-2 text-sm text-slate-600"><Paperclip size={14} className="text-slate-400" /> {a}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </aside>
        </div>,
        document.body,
    );
};
