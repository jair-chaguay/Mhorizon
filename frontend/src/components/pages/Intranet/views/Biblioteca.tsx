/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Download, FileText, Folder, LayoutGrid, List, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { ScrollReveal } from '../../../ScrollReveal';
import api from '../../../../api/axios';
import { BotonIcono, EstadoVacio } from '../PiezasVista';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, TABLA_CABECERA, TH } from '../estilos';

const fechaCorta = (f?: string) => (f ? new Date(f).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

interface BibliotecaProps {
  onOpenCrear: (config: { title: string; placeholder: string; type: 'ROOT' | 'PERIODOS' | 'SUBCARPETAS'; parentId: number | null }) => void;
  onOpenSubir: (subcarpetaId: number) => void;
  refreshSignal: number;
  directTo?: { clienteId: number; periodoId: number } | null;
  onOpenEliminar?: (endpoint: string, titulo: string) => void;
  onOpenEditar?: (config: { endpoint: string; currentName: string; title: string }) => void;
  // Si se entró desde "Gestionar" (perfil del cliente): Volver regresa al perfil en lugar de a la biblioteca general
  onVolverAlPerfil?: () => void;
}

// Tarjeta de cliente o carpeta: se abre con un clic; las acciones aparecen al pasar el mouse
const Elemento = ({ nombre, detalle, onAbrir, acciones, viewMode }: { nombre: string; detalle?: string; onAbrir: () => void; acciones?: React.ReactNode; viewMode: 'grid' | 'list' }) => (
  <div className={`group relative flex items-center gap-3 rounded-xl border border-slate-200 bg-white transition hover:border-brand-600 hover:shadow-[0_6px_18px_-12px_rgba(23,30,39,0.35)] ${viewMode === 'grid' ? 'p-4' : 'px-4 py-3'}`}>
    <button type="button" onClick={onAbrir} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-none">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
        <Folder size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-slate-900" title={nombre}>{nombre}</span>
        {detalle && <span className="block truncate text-xs text-slate-500">{detalle}</span>}
      </span>
      {!acciones && <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:text-brand-600" />}
    </button>
    {acciones && <div className="flex shrink-0 gap-1.5 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">{acciones}</div>}
  </div>
);

const Biblioteca: React.FC<BibliotecaProps> = ({ onOpenCrear, onOpenSubir, refreshSignal, directTo, onOpenEliminar, onOpenEditar, onVolverAlPerfil }) => {
  const BASE_URL = 'https://api.mhorizon.com.ec';
  const [userRole, setUserRole] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [clientes, setClientes] = useState<any[]>([]);
  const [clienteActual, setClienteActual] = useState<any | null>(null);
  const [pathStack, setPathStack] = useState<any[]>([]);
  const [currentItems, setCurrentItems] = useState<{ carpetas: any[], archivos: any[] }>({ carpetas: [], archivos: [] });

  const [searchTerm, setSearchTerm] = useState('');
  // NUEVO: Estado para alternar entre Cuadrícula ('grid') y Lista ('list')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const fetchClientes = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/clientes/biblioteca');
      setClientes(Array.isArray(data) ? data : data.clientes || []);
    } catch (error) {
      console.error("Error al cargar clientes:", error);
    } finally {
      setLoading(false);
    }
  };

  const refreshTree = async (cId: number, currentPath: any[] = pathStack) => {
    try {
      const { data } = await api.get(`/biblioteca/arbol/${cId}`);
      const arbolCompleto = data.biblioteca || [];

      let carpetasNivelActual = arbolCompleto;
      let archivosNivelActual: any[] = [];
      const nuevoStack = [];

      for (const step of currentPath) {
        const encontrada = carpetasNivelActual.find((c: any) => c.id === step.id);
        if (encontrada) {
          nuevoStack.push(encontrada);
          carpetasNivelActual = encontrada.subcarpetas || [];
          archivosNivelActual = encontrada.documentos || [];
        } else {
          break;
        }
      }

      setPathStack(nuevoStack);
      setCurrentItems({ carpetas: carpetasNivelActual, archivos: archivosNivelActual });
    } catch (error) {
      console.error("Error al refrescar el árbol:", error);
    }
  };

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUserRole(parsedUser.rol_id);
      } catch (error) {
        console.error("Error al parsear el usuario del localStorage:", error);
      }
    }
  }, []);

  useEffect(() => {
    if (!clienteActual) fetchClientes();
  }, [clienteActual]);

  useEffect(() => {
    if (refreshSignal > 0) {
      if (!clienteActual) {
        fetchClientes();
      } else {
        refreshTree(clienteActual.id);
      }
    }
  }, [refreshSignal]);

  useEffect(() => {
    if (directTo && directTo.clienteId) {
      const jump = async () => {
        setLoading(true);
        try {
          const { data } = await api.get(`/biblioteca/arbol/${directTo.clienteId}`);
          setClienteActual({ id: directTo.clienteId, razon_social_nombres: data.cliente });

          const arbolCompleto = data.biblioteca || [];
          const targetCarpeta = arbolCompleto.find((c: any) => c.id === directTo.periodoId);

          if (targetCarpeta) {
            setPathStack([targetCarpeta]);
            setCurrentItems({ carpetas: targetCarpeta.subcarpetas || [], archivos: targetCarpeta.documentos || [] });
          } else {
            setPathStack([]);
            setCurrentItems({ carpetas: arbolCompleto, archivos: [] });
          }
        } catch (error) {
          console.error("Error en salto directo:", error);
        } finally {
          setLoading(false);
        }
      };
      jump();
    }
  }, [directTo]);

  const handleDownload = async (_url: string, filename: string, rutaRelativa: string) => {
    try {
      const response = await api.get(`/descargar-archivo?ruta=${encodeURIComponent(rutaRelativa)}`, {
        responseType: 'blob' // Importante para recibir archivos binarios
      });

      const blob = new Blob([response.data]);
      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename || 'documento.pdf';
      document.body.appendChild(link);
      link.click();

      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Error al descargar el archivo:", error);
    }
  };

  const handleClientClick = async (cliente: any) => {
    setSearchTerm('');
    setClienteActual(cliente);
    setPathStack([]);
    setLoading(true);
    try {
      const { data } = await api.get(`/biblioteca/arbol/${cliente.id}`);
      setCurrentItems({ carpetas: data.biblioteca || [], archivos: [] });
    } catch (error) {
      console.error("Error al cargar la biblioteca:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (carpeta: any) => {
    setSearchTerm('');
    const newStack = [...pathStack, carpeta];
    setPathStack(newStack);
    setCurrentItems({ carpetas: carpeta.subcarpetas || [], archivos: carpeta.documentos || [] });
  };

  // Desde el perfil se llega a la carpeta del periodo: al salir de ella (o de la raíz del cliente) se vuelve al perfil
  const desdePerfil = Boolean(onVolverAlPerfil && directTo);

  const handleBack = () => {
    setSearchTerm('');
    if (desdePerfil && pathStack.length <= 1) {
      onVolverAlPerfil!();
      return;
    }
    if (pathStack.length > 0) {
      const newStack = [...pathStack];
      newStack.pop();
      refreshTree(clienteActual.id, newStack);
    } else {
      setClienteActual(null);
    }
  };

  const handleBreadcrumbClick = (index: number) => {
    setSearchTerm('');
    const newStack = pathStack.slice(0, index + 1);
    refreshTree(clienteActual.id, newStack);
  };

  const handleGoToRootClient = () => {
    setSearchTerm('');
    setPathStack([]);
    refreshTree(clienteActual.id, []);
  };

  const handleActionClick = () => {
    if (!clienteActual) {
      onOpenCrear({ title: 'Nuevo Cliente', placeholder: 'Razón Social...', type: 'ROOT', parentId: null });
    } else if (pathStack.length === 0) {
      onOpenCrear({ title: 'Nueva Carpeta Principal', placeholder: 'Ej. Obligaciones 2026', type: 'PERIODOS', parentId: clienteActual.id });
    } else {
      const currentFolder = pathStack[pathStack.length - 1];
      onOpenCrear({ title: 'Nueva Subcarpeta', placeholder: 'Ej. Enero', type: 'SUBCARPETAS', parentId: currentFolder.id });
    }
  };

  const filteredClientes = clientes?.filter(c =>
    c.razon_social_nombres?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredCarpetas = currentItems.carpetas?.filter(c =>
    c.nombre?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredArchivos = currentItems.archivos?.filter(a =>
    a.nombre_archivo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.observacion_cliente?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.subido_por?.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.subido_por?.apellido?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const nivel = !clienteActual ? 0 : pathStack.length + 1;
  const carpetaActual = pathStack.length ? pathStack[pathStack.length - 1] : null;
  const puedeSubir = !!clienteActual && (pathStack.length >= 4 || (pathStack.length === 3 && currentItems.carpetas.length === 0));
  const puedeCrear = !clienteActual || pathStack.length < 3 || (pathStack.length === 3 && currentItems.carpetas.length > 0);
  const titulo = nivel === 0 ? 'Biblioteca operativa' : nivel === 1 ? clienteActual.razon_social_nombres : carpetaActual.nombre;
  const descripcion =
    nivel === 0 ? 'Documentos de cada cliente, organizados en carpetas por período.' :
    nivel === 1 ? 'Carpetas principales del cliente.' :
    'Carpetas y archivos de esta carpeta.';

  const cuadricula = viewMode === 'grid' ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-col gap-2';

  return (
    <ScrollReveal>
      <div className="max-w-350 mx-auto space-y-5 reveal-element">

        {/* Ruta */}
        {clienteActual && (
          <nav aria-label="Ruta de carpetas" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-slate-500">
            <button type="button" onClick={handleBack} className="mr-1 inline-flex cursor-pointer items-center gap-1 rounded-md py-1 pr-1.5 font-medium text-slate-600 transition hover:text-brand-700">
              <ArrowLeft size={15} /> Volver
            </button>
            <span className="h-4 w-px bg-slate-200" aria-hidden />
            {desdePerfil ? (
              <button type="button" onClick={onVolverAlPerfil} className="cursor-pointer rounded px-1 transition hover:text-brand-700">Perfil del cliente</button>
            ) : (
              <button type="button" onClick={() => setClienteActual(null)} className="cursor-pointer rounded px-1 transition hover:text-brand-700">Biblioteca</button>
            )}
            <ChevronRight size={14} className="text-slate-300" aria-hidden />
            {pathStack.length === 0 ? (
              <span aria-current="page" className="max-w-60 truncate px-1 font-medium text-slate-900">{clienteActual.razon_social_nombres}</span>
            ) : (
              <button type="button" onClick={handleGoToRootClient} className="max-w-60 cursor-pointer truncate rounded px-1 transition hover:text-brand-700">{clienteActual.razon_social_nombres}</button>
            )}
            {pathStack.map((folder, index) => (
              <React.Fragment key={folder.id}>
                <ChevronRight size={14} className="text-slate-300" aria-hidden />
                {index === pathStack.length - 1 ? (
                  <span aria-current="page" className="max-w-40 truncate px-1 font-medium text-slate-900" title={folder.nombre}>{folder.nombre}</span>
                ) : (
                  <button type="button" onClick={() => handleBreadcrumbClick(index)} className="max-w-40 cursor-pointer truncate rounded px-1 transition hover:text-brand-700" title={folder.nombre}>{folder.nombre}</button>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="break-words text-[22px] font-semibold tracking-tight text-slate-900">{titulo}</h1>
            <p className="mt-1 text-sm text-slate-500">{descripcion}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            {puedeSubir && (
              <button type="button" onClick={() => onOpenSubir(carpetaActual.id)} className={BOTON_PRIMARIO}>
                <Upload size={16} /> Subir archivo
              </button>
            )}
            {puedeCrear && (
              <button type="button" onClick={handleActionClick} className={puedeSubir ? BOTON_SECUNDARIO : BOTON_PRIMARIO}>
                <Plus size={16} /> {!clienteActual ? 'Crear cliente' : 'Crear carpeta'}
              </button>
            )}
          </div>
        </div>

        {/* Búsqueda y vista */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label={!clienteActual ? 'Buscar cliente' : 'Buscar carpeta o archivo'}
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              placeholder={!clienteActual ? 'Buscar cliente por razón social' : 'Buscar carpeta o archivo'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div role="group" aria-label="Vista" className="flex shrink-0 rounded-lg border border-slate-200 bg-white p-1">
            {([['grid', LayoutGrid, 'Cuadrícula'], ['list', List, 'Lista']] as const).map(([modo, Icono, texto]) => (
              <button
                key={modo}
                type="button"
                onClick={() => setViewMode(modo)}
                aria-pressed={viewMode === modo}
                title={texto}
                aria-label={texto}
                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-md transition ${viewMode === modo ? 'bg-brand-50 text-brand-700' : 'text-slate-400 hover:text-slate-700'}`}
              >
                <Icono size={16} />
              </button>
            ))}
          </div>
        </div>

        {/* Clientes */}
        {!clienteActual && (
          loading ? (
            <div className={cuadricula}>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-xl bg-white" />)}</div>
          ) : filteredClientes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white">
              <EstadoVacio icono={<Folder size={30} />} titulo={searchTerm ? 'Ningún cliente coincide con la búsqueda' : 'Todavía no hay clientes en la biblioteca'} texto={searchTerm ? 'Revise el nombre escrito.' : undefined} />
            </div>
          ) : (
            <div className={cuadricula}>
              {filteredClientes.map((cliente) => (
                <Elemento key={cliente.id} viewMode={viewMode} nombre={cliente.razon_social_nombres} detalle="Carpeta del cliente" onAbrir={() => handleClientClick(cliente)} />
              ))}
            </div>
          )
        )}

        {/* Carpetas y archivos */}
        {clienteActual && (
          <div className="space-y-5">
            {loading && <div className={cuadricula}>{[0, 1, 2].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-xl bg-white" />)}</div>}

            {!loading && currentItems.carpetas.length > 0 && (
              <section aria-labelledby="bib-carpetas">
                <h2 id="bib-carpetas" className="mb-2.5 text-xs font-medium text-slate-500">Carpetas ({filteredCarpetas.length})</h2>
                <div className={cuadricula}>
                  {filteredCarpetas.map((carpeta) => (
                    <Elemento
                      key={carpeta.id}
                      viewMode={viewMode}
                      nombre={carpeta.nombre}
                      detalle={`${(carpeta.subcarpetas?.length ?? 0) + (carpeta.documentos?.length ?? 0) || 'Sin'} elemento${((carpeta.subcarpetas?.length ?? 0) + (carpeta.documentos?.length ?? 0)) === 1 ? '' : 's'}`}
                      onAbrir={() => handleFolderClick(carpeta)}
                      acciones={
                        <>
                          {userRole === 3 && (
                            <BotonIcono titulo={`Cambiar el nombre de ${carpeta.nombre}`} onClick={() => onOpenEditar && onOpenEditar({ endpoint: `/biblioteca/carpeta/subcarpeta/${carpeta.id}`, currentName: carpeta.nombre, title: 'Editar Carpeta' })}>
                              <Pencil size={14} />
                            </BotonIcono>
                          )}
                          <BotonIcono titulo={`Eliminar ${carpeta.nombre}`} tono="peligro" onClick={() => onOpenEliminar && onOpenEliminar(`/biblioteca/carpeta/subcarpeta/${carpeta.id}`, `Carpeta ${carpeta.nombre}`)}>
                            <Trash2 size={14} />
                          </BotonIcono>
                        </>
                      }
                    />
                  ))}
                </div>
                {filteredCarpetas.length === 0 && searchTerm && <p className="py-4 text-sm text-slate-500">Ninguna carpeta coincide con la búsqueda.</p>}
              </section>
            )}

            {!loading && currentItems.archivos.length > 0 && (
              <section aria-labelledby="bib-archivos" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <h2 id="bib-archivos" className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Archivos ({filteredArchivos.length})</h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                    <thead className={TABLA_CABECERA}>
                      <tr>
                        <th scope="col" className={TH}>Archivo</th>
                        <th scope="col" className={TH}>Subido por</th>
                        <th scope="col" className={TH}>Fecha</th>
                        <th scope="col" className={TH}>Observación</th>
                        <th scope="col" className="px-5 py-3"><span className="sr-only">Acciones</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredArchivos.map((archivo) => (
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
                          <td className="px-5 py-3">
                            <div className="flex justify-end gap-1.5">
                              <BotonIcono titulo={`Descargar ${archivo.nombre_archivo}`} onClick={() => handleDownload(`${BASE_URL}/storage/${archivo.url_archivo}`, archivo.nombre_archivo, archivo.url_archivo)}>
                                <Download size={14} />
                              </BotonIcono>
                              <BotonIcono titulo={`Eliminar ${archivo.nombre_archivo}`} tono="peligro" onClick={() => onOpenEliminar && onOpenEliminar(`/deleteDocumento/${archivo.id}`, `Archivo ${archivo.nombre_archivo}`)}>
                                <Trash2 size={14} />
                              </BotonIcono>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredArchivos.length === 0 && searchTerm && <p className="px-5 py-8 text-center text-sm text-slate-500">Ningún archivo coincide con la búsqueda.</p>}
              </section>
            )}

            {!loading && currentItems.archivos.length === 0 && currentItems.carpetas.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white">
                <EstadoVacio
                  icono={<Folder size={30} />}
                  titulo="Esta carpeta está vacía"
                  texto={puedeSubir ? 'Suba el primer archivo de esta carpeta.' : 'Cree la primera carpeta para organizar los documentos.'}
                  accion={
                    puedeSubir ? (
                      <button type="button" onClick={() => onOpenSubir(carpetaActual.id)} className={BOTON_SECUNDARIO}><Upload size={15} /> Subir archivo</button>
                    ) : puedeCrear ? (
                      <button type="button" onClick={handleActionClick} className={BOTON_SECUNDARIO}><Plus size={15} /> Crear carpeta</button>
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>
        )}
      </div>
    </ScrollReveal>
  );
};

export default Biblioteca;
