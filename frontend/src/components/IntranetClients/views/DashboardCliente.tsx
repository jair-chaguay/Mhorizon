/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ChevronRight, FileText, Folder, Star } from 'lucide-react';
import { type ViewClienteID } from '../type';
import { ScrollReveal } from '../../ScrollReveal';
import api from '../../../api/axios';
import { BOTON_SECUNDARIO } from '../../pages/Intranet/estilos';

import Score from '../modals/Score';

interface Props {
    onNavigate: (viewId: ViewClienteID, title: string) => void;
}

interface Pendiente {
    id: number;
    tipo_impuesto: string;
    fecha_vencimiento_exacta: string;
    dias: number;
}

const DIA = 1000 * 60 * 60 * 24;

const fechaLarga = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });
const fechaCorta = (f?: string) => (f ? new Date(f).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// Plazo en palabras; el color solo acompaña al texto
const plazo = (dias: number) => {
    if (dias < 0) return { texto: `Venció hace ${-dias} día${dias === -1 ? '' : 's'}`, clase: 'text-rose-600' };
    if (dias === 0) return { texto: 'Vence hoy', clase: 'text-rose-600' };
    if (dias <= 3) return { texto: `En ${dias} día${dias === 1 ? '' : 's'}`, clase: 'text-amber-700' };
    return { texto: `En ${dias} días`, clase: 'text-slate-600' };
};

const Tarjeta = ({ titulo, accion, children, className = '' }: { titulo: string; accion?: React.ReactNode; children: React.ReactNode; className?: string }) => (
    <section className={`flex flex-col rounded-xl border border-slate-200 bg-white ${className}`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-6">
            <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
            {accion}
        </div>
        {children}
    </section>
);

const DashboardCliente: React.FC<Props> = ({ onNavigate }) => {

    const [score, setScore] = useState<number>(0);
    const [empresa, setEmpresa] = useState<string>('');
    const [pendientes, setPendientes] = useState<Pendiente[]>([]);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState<boolean>(true);
    const [isScoreOpen, setIsScoreOpen] = useState(false);

    const [clienteId, setClienteId] = useState<number | null>(null);
    const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

    const [anioCarpetas, setAnioCarpetas] = useState<number>(new Date().getFullYear());
    const [carpetasActuales, setCarpetasActuales] = useState<any[]>([]);
    const [ultimosArchivos, setUltimosArchivos] = useState<any[]>([]);

    useEffect(() => {
        const fetchDashboardData = async () => {
            const userStr = localStorage.getItem('user');
            if (!userStr) return;
            const user = JSON.parse(userStr);
            const currentClienteId = user.cliente_id;

            if (!currentClienteId) return;

            setClienteId(currentClienteId); // Guardamos el ID en el estado

            try {
                setLoading(true);
                setError(false);

                const clienteRes = await api.get(`/cliente/${currentClienteId}`);
                setScore(clienteRes.data.cliente.score_tributario || 0);
                setEmpresa(clienteRes.data.cliente.razon_social_nombres || '');

                const obligacionRes = await api.get(`/cliente/${currentClienteId}/obligaciones`);
                const obligaciones = obligacionRes.data.obligaciones || [];

                const hoy = new Date();
                hoy.setHours(0, 0, 0, 0);
                setPendientes(
                    obligaciones
                        .filter((o: any) => o.estado === 'Pendiente')
                        .map((o: any) => ({
                            id: o.id,
                            tipo_impuesto: o.tipo_impuesto,
                            fecha_vencimiento_exacta: o.fecha_vencimiento_exacta,
                            dias: Math.ceil((new Date(o.fecha_vencimiento_exacta + 'T00:00:00').getTime() - hoy.getTime()) / DIA),
                        }))
                        .sort((a: Pendiente, b: Pendiente) => a.dias - b.dias)
                );

                const arbolRes = await api.get(`/biblioteca/arbol/${currentClienteId}`);
                const tree = arbolRes.data.biblioteca || [];

                const currentYear = new Date().getFullYear().toString();
                const periodoActual = tree.find((p: any) => p.anio.toString() === currentYear);

                setAnioCarpetas(Number(currentYear));
                setCarpetasActuales(periodoActual?.subcarpetas?.slice(0, 4) || []);

                const allDocs: any[] = [];
                tree.forEach((periodo: any) => {
                    const traverseFolders = (folders: any[], ruta: string) => {
                        if (!folders) return;
                        folders.forEach(sub => {
                            if (sub.documentos && sub.documentos.length > 0) {
                                allDocs.push(...sub.documentos.map((d: any) => ({ ...d, carpeta: `${ruta}${sub.nombre}` })));
                            }
                            if (sub.subcarpetas && sub.subcarpetas.length > 0) {
                                traverseFolders(sub.subcarpetas, `${ruta}${sub.nombre} / `);
                            }
                        });
                    };
                    traverseFolders(periodo.subcarpetas, `${periodo.anio ?? periodo.nombre} / `);
                });

                allDocs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
                setUltimosArchivos(allDocs.slice(0, 4));

            } catch (error) {
                console.error("Error al cargar datos del dashboard:", error);
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, [refreshTrigger]);

    useEffect(()=>{
        const revisarPrimerDiaDelMes = () =>{
            const hoy = new Date();
            if(hoy.getDate()===1){
                const mesAnioActual = `${hoy.getMonth()}-${hoy.getFullYear()}`;
                const mesMostrado = localStorage.getItem('score_mostrado_mes');
                if(mesMostrado !== mesAnioActual){
                    setIsScoreOpen(true);
                    localStorage.setItem('score_mostrado_mes', mesAnioActual);
                }
            }
        };
        revisarPrimerDiaDelMes();

    }, []);

    const estadoScore =
        score >= 80 ? { texto: 'Óptimo', clase: 'text-emerald-700', barra: 'bg-emerald-600', pista: 'bg-emerald-100' }
        : score >= 50 ? { texto: 'Regular', clase: 'text-brand-700', barra: 'bg-brand-600', pista: 'bg-brand-100' }
        : { texto: 'Crítico', clase: 'text-rose-600', barra: 'bg-rose-600', pista: 'bg-rose-100' };

    const handleScoreActualizado = useCallback(() => {
        setRefreshTrigger(prev => prev + 1);
    }, []);

    const irABiblioteca = () => onNavigate('biblioteca-view', 'Biblioteca Completa');
    const proxima = pendientes[0];
    const siguientes = pendientes.slice(1, 5);
    const hoyTexto = new Date().toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <ScrollReveal>
            <div className="max-w-350 mx-auto space-y-5 reveal-element">
                <div>
                    <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Resumen</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {empresa ? <>Situación de <span className="font-medium text-slate-700">{empresa}</span> al {hoyTexto}.</> : <>Situación al {hoyTexto}.</>}
                    </p>
                </div>

                {error && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        No se pudo cargar el resumen. Actualice la página en unos minutos.
                    </div>
                )}

                {loading ? (
                    <div className="grid gap-5 lg:grid-cols-3">
                        <div className="h-56 animate-pulse rounded-xl bg-white lg:col-span-2" />
                        <div className="h-56 animate-pulse rounded-xl bg-white" />
                    </div>
                ) : (
                    <div className="grid gap-5 lg:grid-cols-3">

                        {/* Próxima obligación */}
                        <Tarjeta titulo="Próxima obligación tributaria" className="lg:col-span-2">
                            {proxima ? (
                                <>
                                    <div className="flex flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                                        <div className="flex min-w-0 items-start gap-3.5">
                                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                                                <CalendarClock size={19} />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-lg font-semibold leading-snug text-slate-900">{proxima.tipo_impuesto}</p>
                                                <p className="mt-0.5 text-sm text-slate-500">Vence el {fechaLarga(proxima.fecha_vencimiento_exacta)}</p>
                                            </div>
                                        </div>
                                        <div className="shrink-0 sm:text-right">
                                            {proxima.dias >= 0 ? (
                                                <>
                                                    <p className={`text-5xl font-semibold leading-none tabular-nums ${proxima.dias <= 3 ? 'text-rose-600' : 'text-slate-900'}`}>{proxima.dias}</p>
                                                    <p className="mt-1.5 text-xs font-medium text-slate-500">{proxima.dias === 1 ? 'día restante' : 'días restantes'}</p>
                                                </>
                                            ) : (
                                                <p className="text-sm font-semibold text-rose-600">{plazo(proxima.dias).texto}</p>
                                            )}
                                        </div>
                                    </div>
                                    {siguientes.length > 0 && (
                                        <div className="border-t border-slate-100">
                                            <p className="px-5 pb-1 pt-3.5 text-xs font-medium text-slate-500 sm:px-6">Después</p>
                                            <ul className="divide-y divide-slate-100">
                                                {siguientes.map((o) => {
                                                    const p = plazo(o.dias);
                                                    return (
                                                        <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 py-2.5 text-sm sm:px-6">
                                                            <span className="min-w-0 font-medium text-slate-800">{o.tipo_impuesto}</span>
                                                            <span className="flex shrink-0 items-baseline gap-3 tabular-nums">
                                                                <span className="text-slate-500">{fechaCorta(o.fecha_vencimiento_exacta + 'T00:00:00')}</span>
                                                                <span className={`w-28 text-right text-[13px] font-medium ${p.clase}`}>{p.texto}</span>
                                                            </span>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="flex items-center gap-3.5 px-5 py-8 sm:px-6">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                                        <CalendarClock size={19} />
                                    </span>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">No tiene obligaciones pendientes</p>
                                        <p className="mt-0.5 text-sm text-slate-500">Cuando se registre la siguiente, aparecerá aquí con su fecha de vencimiento.</p>
                                    </div>
                                </div>
                            )}
                        </Tarjeta>

                        {/* Score */}
                        <Tarjeta titulo="Score tributario">
                            <div className="flex flex-1 flex-col px-5 py-5 sm:px-6">
                                <p className="flex items-baseline gap-2">
                                    <span className="text-5xl font-semibold leading-none tabular-nums text-slate-900">{score}</span>
                                    <span className="text-sm text-slate-500">de 100</span>
                                    <span className={`ml-auto text-sm font-semibold ${estadoScore.clase}`}>{estadoScore.texto}</span>
                                </p>
                                <div
                                    role="meter"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={score}
                                    aria-label={`Score tributario: ${score} de 100, ${estadoScore.texto}`}
                                    className={`mt-4 h-2 w-full overflow-hidden rounded-full ${estadoScore.pista}`}
                                >
                                    <div className={`h-full rounded-full ${estadoScore.barra} transition-[width] duration-700 ease-out`} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
                                </div>
                                <p className="mt-4 text-[13px] leading-relaxed text-slate-500">Se actualiza con la evaluación mensual de nuestro servicio. Su opinión nos ayuda a mejorar la atención.</p>
                                <div className="mt-auto pt-5">
                                    <button type="button" onClick={() => setIsScoreOpen(true)} className={`${BOTON_SECUNDARIO} w-full`}>
                                        <Star size={15} /> Calificar el servicio
                                    </button>
                                </div>
                            </div>
                        </Tarjeta>
                    </div>
                )}

                {/* Biblioteca */}
                <Tarjeta
                    titulo={`Biblioteca ${anioCarpetas}`}
                    accion={
                        <button type="button" onClick={irABiblioteca} className="inline-flex cursor-pointer items-center gap-1 rounded-md text-[13px] font-semibold text-brand-700 transition hover:text-brand-600">
                            Abrir la biblioteca <ChevronRight size={15} />
                        </button>
                    }
                >
                    {loading ? (
                        <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
                            {[0, 1, 2, 3].map((i) => <div key={i} className="h-[66px] animate-pulse rounded-xl bg-slate-100" />)}
                        </div>
                    ) : (
                        <div className="grid lg:grid-cols-5">
                            <div className="p-5 sm:p-6 lg:col-span-3 lg:border-r lg:border-slate-100">
                                <p className="mb-3 text-xs font-medium text-slate-500">Carpetas del año</p>
                                {carpetasActuales.length > 0 ? (
                                    <div className="grid gap-2.5 sm:grid-cols-2">
                                        {carpetasActuales.map((carpeta) => {
                                            const n = (carpeta.subcarpetas?.length ?? 0) + (carpeta.documentos?.length ?? 0);
                                            return (
                                                <button
                                                    key={carpeta.id}
                                                    type="button"
                                                    onClick={irABiblioteca}
                                                    className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-3 text-left transition hover:border-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                                                >
                                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                                                        <Folder size={17} />
                                                    </span>
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-sm font-semibold text-slate-900" title={carpeta.nombre}>{carpeta.nombre}</span>
                                                        <span className="block text-xs text-slate-500">{n === 0 ? 'Sin elementos' : `${n} elemento${n === 1 ? '' : 's'}`}</span>
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">Todavía no hay carpetas para {anioCarpetas}.</p>
                                )}
                            </div>
                            <div className="border-t border-slate-100 p-5 sm:p-6 lg:col-span-2 lg:border-t-0">
                                <p className="mb-3 text-xs font-medium text-slate-500">Últimos archivos recibidos</p>
                                {ultimosArchivos.length > 0 ? (
                                    <ul className="space-y-3">
                                        {ultimosArchivos.map((archivo) => (
                                            <li key={archivo.id} className="flex items-start gap-3">
                                                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${archivo.tipo === 'pdf' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                                                    <FileText size={15} />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-medium text-slate-900" title={archivo.nombre_archivo}>{archivo.nombre_archivo}</span>
                                                    <span className="block truncate text-xs text-slate-500" title={archivo.carpeta}>{archivo.carpeta}</span>
                                                </span>
                                                <span className="shrink-0 pt-0.5 text-xs tabular-nums text-slate-500">{fechaCorta(archivo.created_at)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-sm text-slate-500">Aún no se han subido archivos.</p>
                                )}
                            </div>
                        </div>
                    )}
                </Tarjeta>
            </div>

            {isScoreOpen && clienteId !== null && (
                <Score onClose={()=>setIsScoreOpen(false)}
                clienteId={clienteId}
                    onScoreActualizado={handleScoreActualizado}/>

            )}
        </ScrollReveal>
    );
};

export default DashboardCliente;
