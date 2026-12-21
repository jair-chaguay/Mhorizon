/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Download, FileText, Folder, Search } from 'lucide-react';
import { ScrollReveal } from '../../ScrollReveal';
import api from '../../../api/axios';
import { EstadoVacio } from '../../pages/Intranet/PiezasVista';
import { TABLA_CABECERA, TH } from '../../pages/Intranet/estilos';

const fechaCorta = (f?: string) => (f ? new Date(f).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

const cuantos = (carpeta: any) => {
    const n = (carpeta.subcarpetas?.length ?? 0) + (carpeta.documentos?.length ?? 0);
    return n === 0 ? 'Sin elementos' : `${n} elemento${n === 1 ? '' : 's'}`;
};

const BibliotecaCliente: React.FC = () => {
    const BASE_URL = 'https://api.mhorizon.com.ec';

    const [loading, setLoading] = useState(false);
    const [clienteName, setClienteName] = useState<string>('');
    const [rootTree, setRootTree] = useState<any[]>([]); // El árbol completo que viene del backend
    const [folderPath, setFolderPath] = useState<any[]>([]); // Historial de navegación (Breadcrumb)
    const [busqueda, setBusqueda] = useState('');

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                if (user.cliente_id) {
                    fetchBiblioteca(user.cliente_id);
                }
            } catch (error) {
                console.error("Error al parsear el usuario", error);
            }
        }
    }, []);

    const fetchBiblioteca = async (cId: number) => {
        try {
            setLoading(true);
            const { data } = await api.get(`/biblioteca/arbol/${cId}`);
            setRootTree(data.biblioteca || []);
            setClienteName(data.cliente || 'Mi Biblioteca');
        } catch (error) {
            console.error("Error al cargar biblioteca: ", error);
        } finally {
            setLoading(false);
        }
    };

    // Calculamos qué mostrar en base a dónde estamos parados en el historial
    const currentFolder = folderPath.length > 0 ? folderPath[folderPath.length - 1] : null;
    const currentSubcarpetas = currentFolder ? (currentFolder.subcarpetas || []) : rootTree;
    const currentArchivos = currentFolder ? (currentFolder.documentos || []) : [];

    const texto = busqueda.trim().toLowerCase();
    const carpetas = texto ? currentSubcarpetas.filter((c: any) => (c.nombre || '').toLowerCase().includes(texto)) : currentSubcarpetas;
    const archivos = texto ? currentArchivos.filter((a: any) => (a.nombre_archivo || '').toLowerCase().includes(texto)) : currentArchivos;

    const handleFolderClick = (carpeta: any) => {
        setFolderPath([...folderPath, carpeta]);
        setBusqueda('');
    };

    const handleBack = () => {
        if (folderPath.length > 0) {
            const newPath = [...folderPath];
            newPath.pop();
            setFolderPath(newPath);
            setBusqueda('');
        }
    };

    const jumpToBreadcrumb = (index: number) => {
        setFolderPath(folderPath.slice(0, index + 1));
        setBusqueda('');
    };

    const isRoot = folderPath.length === 0;
    const vacia = currentSubcarpetas.length === 0 && currentArchivos.length === 0;

    return (
        <ScrollReveal>
            <div className='max-w-350 mx-auto space-y-5 reveal-element'>

                {/* Ruta */}
                {!isRoot && (
                    <nav aria-label="Ruta de carpetas" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-slate-500">
                        <button type="button" onClick={handleBack} className="mr-1 inline-flex cursor-pointer items-center gap-1 rounded-md py-1 pr-1.5 font-medium text-slate-600 transition hover:text-brand-700">
                            <ArrowLeft size={15} /> Volver
                        </button>
                        <span className="h-4 w-px bg-slate-200" aria-hidden />
                        <button type="button" onClick={() => { setFolderPath([]); setBusqueda(''); }} className="cursor-pointer rounded px-1 transition hover:text-brand-700">Biblioteca</button>
                        {folderPath.map((folder, index) => (
                            <React.Fragment key={folder.id}>
                                <ChevronRight size={14} className="text-slate-300" aria-hidden />
                                {index === folderPath.length - 1 ? (
                                    <span aria-current="page" className="max-w-48 truncate px-1 font-medium text-slate-900" title={folder.nombre}>{folder.nombre}</span>
                                ) : (
                                    <button type="button" onClick={() => jumpToBreadcrumb(index)} className="max-w-48 cursor-pointer truncate rounded px-1 transition hover:text-brand-700" title={folder.nombre}>{folder.nombre}</button>
                                )}
                            </React.Fragment>
                        ))}
                    </nav>
                )}

                {/* Encabezado */}
                <div className="min-w-0">
                    <h1 className="break-words text-[22px] font-semibold tracking-tight text-slate-900">{isRoot ? 'Biblioteca' : currentFolder.nombre}</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {isRoot
                            ? <>Documentos de {clienteName || 'su empresa'} organizados por carpeta. Abra una carpeta para ver y descargar sus archivos.</>
                            : 'Descargue los documentos que el equipo de MHORIZON dejó en esta carpeta.'}
                    </p>
                </div>

                {/* Búsqueda */}
                {!loading && !vacia && (
                    <div className="relative">
                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="search"
                            aria-label="Buscar carpeta o archivo"
                            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                            placeholder={isRoot ? 'Buscar carpeta' : 'Buscar carpeta o archivo'}
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                    </div>
                )}

                {loading && (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-xl bg-white" />)}
                    </div>
                )}

                {/* Carpetas */}
                {!loading && currentSubcarpetas.length > 0 && (
                    <section aria-labelledby="bib-carpetas">
                        <h2 id="bib-carpetas" className="mb-2.5 text-xs font-medium text-slate-500">Carpetas ({carpetas.length})</h2>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {carpetas.map((sub: any) => (
                                <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleFolderClick(sub)}
                                    className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-600 hover:shadow-[0_6px_18px_-12px_rgba(23,30,39,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                                >
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                                        <Folder size={19} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-slate-900" title={sub.nombre}>{sub.nombre}</span>
                                        <span className="block truncate text-xs text-slate-500">{cuantos(sub)}</span>
                                    </span>
                                    <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:text-brand-600" />
                                </button>
                            ))}
                        </div>
                        {carpetas.length === 0 && <p className="py-4 text-sm text-slate-500">Ninguna carpeta coincide con la búsqueda.</p>}
                    </section>
                )}

                {/* Archivos (solo dentro de una carpeta) */}
                {!loading && !isRoot && currentArchivos.length > 0 && (
                    <section aria-labelledby="bib-archivos" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <h2 id="bib-archivos" className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Archivos ({archivos.length})</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px] text-left">
                                <thead className={TABLA_CABECERA}>
                                    <tr>
                                        <th scope="col" className={TH}>Archivo</th>
                                        <th scope="col" className={TH}>Subido por</th>
                                        <th scope="col" className={TH}>Fecha</th>
                                        <th scope="col" className={TH}>Observación</th>
                                        <th scope="col" className="px-5 py-3"><span className="sr-only">Descargar</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {archivos.map((archivo: any) => (
                                        <tr key={archivo.id} className="transition-colors hover:bg-slate-50/70">
                                            <td className="px-5 py-3">
                                                <span className="flex items-center gap-3">
                                                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${archivo.tipo === 'pdf' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                                                        <FileText size={16} />
                                                    </span>
                                                    <span className="max-w-72 truncate font-medium text-slate-900" title={archivo.nombre_archivo}>{archivo.nombre_archivo}</span>
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-3 text-slate-700">{archivo.subido_por?.nombre} {archivo.subido_por?.apellido}</td>
                                            <td className="whitespace-nowrap px-5 py-3 tabular-nums text-slate-600">{fechaCorta(archivo.created_at)}</td>
                                            <td className="px-5 py-3 text-[13px] text-slate-500">{archivo.observacion_cliente || <span className="text-slate-400">Sin observación</span>}</td>
                                            <td className="px-5 py-3 text-right">
                                                <a
                                                    href={`${BASE_URL}/storage/${archivo.url_archivo}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    title={`Descargar ${archivo.nombre_archivo}`}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                                                >
                                                    <Download size={14} /> Descargar
                                                </a>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {archivos.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">Ningún archivo coincide con la búsqueda.</p>}
                    </section>
                )}

                {/* Estado vacío */}
                {!loading && vacia && (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white">
                        <EstadoVacio
                            icono={<Folder size={30} />}
                            titulo={isRoot ? 'Todavía no hay carpetas en su biblioteca' : 'Esta carpeta está vacía'}
                            texto="Cuando el equipo de MHORIZON suba documentos para su empresa, aparecerán aquí."
                        />
                    </div>
                )}
            </div>
        </ScrollReveal>
    );
};

export default BibliotecaCliente;
