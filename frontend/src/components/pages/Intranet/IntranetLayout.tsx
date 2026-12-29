/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Sidebar from './SideBar';
import Header from './Header';
import Directorio from './views/Directorio';
import Biblioteca from './views/Biblioteca';
import Informativos from './views/Informativos';
import Noticias from './views/Noticia';
import Configuracion from './views/Configuracion';
import ModalCrearCarpeta from './modals/ModalCrearCarpeta';
import ModalRedactarInformativo from './modals/ModalRedactarInformativo';
import ModalRedactarNoticia from './modals/ModalRedactarNoticia';
import ModalEliminar from './modals/ModalEliminar';
import ModalSubirArchivo from './modals/ModalSubirArchivo';
import ModalEditarCarpeta from './modals/ModalEditarCarpeta';
import { type ViewID, type Cliente } from './types';
import api from '../../../api/axios';
import { ModalAñadirCliente } from './modals/ModalAñadirCliente';
import PerfilCliente from './views/PerfilCliente';
import ModalAñadirObligacion from './modals/ModalAñadirObligacion';
import ModalEditarObligacion from './modals/ModalEditarObligacion';
import { Usuario } from './views/Usuario';
import ModalCrearUsuario from './modals/ModalCrearUsuario';
import ConsultasTributarias, { type LugarConsultorias } from './views/ConsultasTributarias';
import MisConsultorias from './views/MisConsultorias';
import ConsultoriasEquipo from './views/ConsultoriasEquipo';
import Membresias from './views/Membresias';
import { AvisoNueva, Campana } from './Notificaciones';
import { useAclaracionesPendientes, type RefAclaracion } from './aclaraciones';
import { useSolicitudesMembresia } from './solicitudesMembresia';
import { textoPlazo } from '../../Membresia/plazo';

const aclaracionDelEnlace = (valor: string | null): RefAclaracion | null => {
    const [, consulta, id] = valor?.match(/^(\d+)-(\d+)$/) ?? [];
    return id ? { id: Number(id), consulta_id: Number(consulta) } : null;
};

const IntranetLayout: React.FC = () => {
    const [crearConfig, setCrearConfig] = useState<any>({ title: '', placeholder: '', type: 'ROOT', parentId: null });
    const [refreshSignal, setRefreshSignal] = useState(0);
    const triggerRefresh = () => setRefreshSignal(prev => prev + 1);
    // Los correos que recibe el equipo abren directamente lo que hay que atender: /intranet?aclaracion=18-2 es la aclaración 2
    // de la CTC-18 y /intranet?solicitud=7, la solicitud de membresía 7
    const [parametros, setParametros] = useSearchParams();
    const [enlazada] = useState(() => aclaracionDelEnlace(parametros.get('aclaracion')));
    const [solicitudEnlazada] = useState(() => Number(parametros.get('solicitud')) || null);
    const [consultaEnlazada, setConsultaEnlazada] = useState(() => Number(parametros.get('firmar')) || null);
    const [activeView, setActiveView] = useState<ViewID>(enlazada || consultaEnlazada ? 'view-consultas' : solicitudEnlazada ? 'view-membresias' : 'view-directorio');
    const [bibliotecaDirectTo, setBibliotecaDirectTo] = useState<{ clienteId: number; periodoId: number } | null>(null); const [viewTitle, setViewTitle] = useState(enlazada || consultaEnlazada ? 'Consultorías' : solicitudEnlazada ? 'Membresías tributarias' : 'Directorio de Clientes');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [infoAEditar, setInfoAEditar] = useState<any>(null);

    const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null);
    const [isDeclaracionModalOpen, setIsDeclaracionModalOpen] = useState(false);
    const [isCrearFolderOpen, setIsCrearFolderOpen] = useState(false);

    const [isRedactarModalOpen, setIsRedactarModalOpen] = useState(false);

    const [isEditarCarpetaOpen, setIsEditarCarpetaOpen] = useState(false);
    const [editarCarpetaConfig, setEditarCarpetaConfig] = useState<{ endpoint: string; currentName: string; title: string } | null>(null);
    const [isEliminarModalOpen, setIsEliminarModalOpen] = useState(false);
    const [itemAEliminar, setItemAEliminar] = useState<{ id: number | string; title: string }>({
        id: 0,
        title: ''
    });
    const [isSubirArchivoOpen, setIsSubirArchivoOpen] = useState(false);
    const [uploadConfig, setUploadConfig] = useState<{ type: 'archivo' | 'obligacion', targetId: number | null, tipoImpuesto?: string }>({ type: 'archivo', targetId: null }); const [isRedactarNoticiaOpen, setIsRedactarNoticiaOpen] = useState(false);
    const [isAñadirClienteOpen, setIsAñadirClienteOpen] = useState(false);
    const [isCrearUsuarioOpen, setIsCrearUsuarioOpen] = useState(false);
    const [usuarioAEditar, setUsuarioAEditar] = useState<any>(null);
    const [isEditarObligacionOpen, setIsEditarObligacionOpen] = useState(false);
    const [obligacionAEditar, setObligacionAEditar] = useState<any>(null);

    // Aclaraciones de los clientes: campana, aviso al llegar una nueva y sección de Consultorías
    const { pendientes, error: errorPendientes, actualizar: actualizarPendientes, nueva, cerrarNueva } = useAclaracionesPendientes();
    const [lugarConsultorias, setLugarConsultorias] = useState<LugarConsultorias>({ seccion: enlazada ? 'aclaraciones' : 'consultas', aclaracion: enlazada });
    const abrirAclaraciones = (aclaracion: RefAclaracion | null) => {
        cerrarNueva();
        setLugarConsultorias({ seccion: 'aclaraciones', aclaracion: aclaracion && { id: aclaracion.id, consulta_id: aclaracion.consulta_id } });
        setActiveView('view-consultas');
        setViewTitle('Consultorías');
    };

    // Empresas que quieren contratar la membresía sin la prueba: se atienden en Membresías
    const { pendientes: solicitudes, actualizar: actualizarSolicitudes, nueva: solicitudNueva, cerrarNueva: cerrarSolicitudNueva } = useSolicitudesMembresia();
    const [solicitudAbierta, setSolicitudAbierta] = useState<number | null>(solicitudEnlazada);
    const abrirSolicitud = (id: number | null) => {
        cerrarSolicitudNueva();
        handleViewChange('view-membresias', 'Membresías tributarias');
        setSolicitudAbierta(id);
    };

    // Ya abierta, se quita de la dirección para que al recargar la página no vuelva a abrirse
    useEffect(() => {
        if (enlazada || solicitudEnlazada || consultaEnlazada) setParametros({}, { replace: true });
    }, [enlazada, solicitudEnlazada, consultaEnlazada, setParametros]);

    const handleConfirmEliminar = async () => {
        try {
            let endpoint = typeof itemAEliminar.id === 'string' ? itemAEliminar.id : "";

            if (!endpoint) {
                if (activeView === 'view-informativos') {
                    endpoint = `/informativo/${itemAEliminar.id}`;
                } else if (activeView === 'view-noticias') {
                    endpoint = `/noticia/${itemAEliminar.id}`;
                }
            }

            if (endpoint) {
                await api.delete(endpoint);
                triggerRefresh();
                setIsEliminarModalOpen(false);

                if (endpoint.includes('/cliente/')) {
                    handleViewChange('view-directorio', 'Directorio de Clientes');
                    setClienteSeleccionado(null);
                }
            }
        } catch (error) {
            console.error("Error al eliminar:", error);
            alert("No se pudo eliminar el registro.");
        }
    }


    const handleJumpToBiblioteca = (clienteId: number, periodoId: number) => {
        setBibliotecaDirectTo({ clienteId, periodoId });
        handleViewChange('view-repositorio-root', 'Biblioteca Operativa', true);
    };


    // Volver de la biblioteca al perfil del cliente, a la altura de su sección Biblioteca
    const handleVolverAlPerfil = () => {
        handleViewChange('view-perfil-cliente', 'Perfil Editable');
        const ubicar = (n = 0) => {
            const el = document.getElementById('perfil-biblioteca');
            if (el) el.scrollIntoView({ block: 'start' });
            else if (n < 20) setTimeout(() => ubicar(n + 1), 100);
        };
        setTimeout(ubicar, 50);
    };

    const handleOpenRedactar = (info?: any) => {
        setInfoAEditar(info || null);
        setIsRedactarModalOpen(true);
    };

    const handleOpenRedactarNoticia = (noticia?: any) => {
        setInfoAEditar(noticia || null);
        setIsRedactarNoticiaOpen(true);
    };


    const handleOpenGestion = (cliente: Cliente) => {
        setClienteSeleccionado(cliente);
        handleViewChange('view-perfil-cliente', 'Perfil Editable');
    };

    const handleOpenEliminar = (id: number | string, title: string) => {
        setItemAEliminar({ id, title });
        setIsEliminarModalOpen(true);
    };

    const handleViewChange = (viewId: ViewID, title: string, isJump: boolean = false) => {
        setActiveView(viewId);
        setViewTitle(title);
        setLugarConsultorias({ seccion: 'consultas', aclaracion: null });
        setSolicitudAbierta(null);
        setIsSidebarOpen(false);
        if (!isJump) {
            setBibliotecaDirectTo(null);
        }
    };

    return (
        <div className="font-intranet antialiased bg-[#f4f5f7] text-slate-800 h-screen overflow-hidden flex relative">
            <Sidebar
                activeView={activeView}
                onViewChange={handleViewChange}
                isOpen={isSidebarOpen}
                setIsOpen={setIsSidebarOpen}
            />

            {solicitudNueva ? (
                <AvisoNueva
                    key={`solicitud-${solicitudNueva.id}`}
                    titulo={`${solicitudNueva.empresa} solicitó la membresía`}
                    texto={`${textoPlazo(solicitudNueva.meses)}, sin período de prueba.`}
                    onAbrir={() => abrirSolicitud(solicitudNueva.id)}
                    onCerrar={cerrarSolicitudNueva}
                />
            ) : nueva && (
                <AvisoNueva key={`aclaracion-${nueva.id}`} titulo={`${nueva.cliente} pidió una aclaración`} texto={nueva.pregunta} onAbrir={() => abrirAclaraciones(nueva)} onCerrar={cerrarNueva} />
            )}

            <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden bg-[#f4f5f7] relative">
                <Header
                    title={viewTitle}
                    onOpenSidebar={() => setIsSidebarOpen(true)}
                    notificaciones={
                        <Campana
                            onDesplegar={() => { cerrarNueva(); cerrarSolicitudNueva(); }}
                            grupos={[
                                {
                                    titulo: 'Solicitudes de membresía',
                                    items: (solicitudes ?? []).map((s) => ({ id: s.id, titulo: s.empresa, texto: `Quiere contratar por ${textoPlazo(s.meses)}, sin la prueba.`, creada: s.creada })),
                                    onAbrir: abrirSolicitud,
                                    onVerTodas: () => abrirSolicitud(null),
                                },
                                {
                                    titulo: 'Aclaraciones por responder',
                                    items: (pendientes ?? []).map((a) => ({ id: a.id, titulo: a.cliente ?? a.empresa ?? 'Cliente', texto: a.pregunta, creada: a.creada })),
                                    onAbrir: (id) => abrirAclaraciones(pendientes?.find((a) => a.id === id) ?? null),
                                    onVerTodas: () => abrirAclaraciones(null),
                                },
                            ]}
                        />
                    }
                />

                <main className="flex-1 overflow-y-auto p-4 lg:p-8 no-scrollbar relative z-10 bg-[#f4f5f7]">
                    <div className="animate-fadeIn">
                        {activeView === 'view-directorio' && (
                            <Directorio onOpenGestion={handleOpenGestion}
                                onOpenAñadir={() => setIsAñadirClienteOpen(true)}
                                refreshSignal={refreshSignal}
                            />
                        )}

                        {activeView === 'view-consultas' && (
                            <ConsultasTributarias
                                lugar={lugarConsultorias}
                                consultaInicial={consultaEnlazada}
                                onConsultaInicial={() => setConsultaEnlazada(null)}
                                onLugar={(l) => {
                                    if (l.seccion === 'aclaraciones') cerrarNueva();
                                    setLugarConsultorias(l);
                                }}
                                pendientes={pendientes}
                                errorPendientes={errorPendientes}
                                actualizarPendientes={actualizarPendientes}
                            />
                        )}

                        {activeView === 'view-mis-consultorias' && (
                            <MisConsultorias />
                        )}

                        {activeView === 'view-consultorias-equipo' && (
                            <ConsultoriasEquipo />
                        )}

                        {activeView === 'view-membresias' && (
                            <Membresias solicitudes={solicitudes} actualizarSolicitudes={actualizarSolicitudes} abierta={solicitudAbierta} onAbrir={setSolicitudAbierta} />
                        )}

                        {activeView === 'view-perfil-cliente' && clienteSeleccionado && (
                            <PerfilCliente
                                cliente={clienteSeleccionado}
                                refreshSignal={refreshSignal}
                                onBack={() => handleViewChange('view-directorio', 'Directorio de Clientes')}
                                onOpenDeclaracion={() => setIsDeclaracionModalOpen(true)}
                                onOpenSubir={(obligacionId, tipoImpuesto) => {
                                    setUploadConfig({ type: 'obligacion', targetId: obligacionId, tipoImpuesto: tipoImpuesto });
                                    setIsSubirArchivoOpen(true);
                                }}
                                onOpenEliminar={handleOpenEliminar}
                                onUpdateSuccess={(updatedCliente) => {
                                    setClienteSeleccionado(updatedCliente);
                                    triggerRefresh();
                                }}
                                onJumpToBiblioteca={handleJumpToBiblioteca}
                                onOpenCrearPeriodo={() => {
                                    setCrearConfig({ title: 'Nuevo Periodo Fiscal', placeholder: 'Ej. 2026', type: 'PERIODOS', parentId: clienteSeleccionado.id });
                                    setIsCrearFolderOpen(true);
                                }}
                                onOpenEditarObligacion={(obligacion) => {
                                    setObligacionAEditar(obligacion);
                                    setIsEditarObligacionOpen(true);
                                }}
                            />
                        )}

                        {activeView === 'view-repositorio-root' && (
                            <Biblioteca
                                onOpenCrear={(conf) => { setCrearConfig(conf); setIsCrearFolderOpen(true); }}
                                onOpenSubir={(id) => {
                                    setUploadConfig({ type: 'archivo', targetId: id });
                                    setIsSubirArchivoOpen(true);
                                }}
                                refreshSignal={refreshSignal}
                                directTo={bibliotecaDirectTo}
                                onVolverAlPerfil={bibliotecaDirectTo && clienteSeleccionado ? handleVolverAlPerfil : undefined}
                                onOpenEliminar={(endpoint, title) => {
                                    setItemAEliminar({ id: endpoint, title: title });
                                    setIsEliminarModalOpen(true);
                                }}
                                onOpenEditar={(conf) => {
                                    setEditarCarpetaConfig(conf);
                                    setIsEditarCarpetaOpen(true);
                                }}
                            />
                        )}

                        {activeView === 'view-informativos' && (
                            <Informativos
                                key={`info-${refreshSignal}`}
                                onOpenRedactar={handleOpenRedactar}
                                onOpenEliminar={handleOpenEliminar}
                            />
                        )}

                        {activeView === 'view-noticias' && (
                            <Noticias
                                key={`info-${refreshSignal}`}
                                onOpenRedactar={handleOpenRedactarNoticia}
                                onOpenEliminar={handleOpenEliminar}
                            />
                        )}

                        {activeView === 'view-usuarios' && (
                            <Usuario
                                refreshSignal={refreshSignal}
                                onOpenCrear={() => { setUsuarioAEditar(null); setIsCrearUsuarioOpen(true); }}
                                onOpenEditar={(usuario) => { setUsuarioAEditar(usuario); setIsCrearUsuarioOpen(true); }}
                                onOpenEliminar={handleOpenEliminar}
                            />
                        )}

                        {activeView === 'view-configuracion' && (
                            <Configuracion />
                        )}

                    </div>

                    <footer className="mt-10 pt-5 border-t border-slate-200/80 text-center text-slate-400 text-xs max-w-350 mx-auto pb-2">
                        &copy; 2026 MHORIZON ECUADOR. Intranet Confidencial Operativa.
                    </footer>
                </main>
            </div>

            <ModalCrearCarpeta
                isOpen={isCrearFolderOpen}
                onClose={() => setIsCrearFolderOpen(false)}
                onSuccess={triggerRefresh}
                config={crearConfig}
            />

            <ModalRedactarInformativo
                isOpen={isRedactarModalOpen}
                onClose={() => setIsRedactarModalOpen(false)}
                onSuccess={triggerRefresh}
                datosEdicion={infoAEditar}

            />

            <ModalEditarObligacion
                isOpen={isEditarObligacionOpen}
                onClose={() => {
                    setIsEditarObligacionOpen(false);
                    setObligacionAEditar(null);
                }}
                onSuccess={triggerRefresh}
                obligacionId={obligacionAEditar?.id || null}
                currentUserId={obligacionAEditar?.creador?.id}
                tipoImpuesto={obligacionAEditar?.tipo_impuesto}
                gestoresCliente={clienteSeleccionado?.gestores || []}
            />


            <ModalAñadirObligacion
                isOpen={isDeclaracionModalOpen}
                onClose={() => setIsDeclaracionModalOpen(false)}
                clienteId={clienteSeleccionado?.id}
                onSuccess={triggerRefresh}
                gestoresCliente={clienteSeleccionado?.gestores || []}
            />
            <ModalEditarCarpeta
                isOpen={isEditarCarpetaOpen}
                onClose={() => setIsEditarCarpetaOpen(false)}
                onSuccess={triggerRefresh}
                config={editarCarpetaConfig}
            />

            <ModalEliminar
                isOpen={isEliminarModalOpen}
                onClose={() => setIsEliminarModalOpen(false)}
                onConfirm={handleConfirmEliminar}
                itemTitle={itemAEliminar.title}
            />

            <ModalAñadirCliente
                isOpen={isAñadirClienteOpen}
                onClose={() => setIsAñadirClienteOpen(false)}
                onSuccess={triggerRefresh}
            />

            <ModalSubirArchivo
                isOpen={isSubirArchivoOpen}
                onClose={() => setIsSubirArchivoOpen(false)}
                targetId={uploadConfig.targetId}
                uploadType={uploadConfig.type}
                tipoImpuesto={uploadConfig.tipoImpuesto}
                onSuccess={() => {
                    triggerRefresh();
                }}
            />

            <ModalRedactarNoticia
                isOpen={isRedactarNoticiaOpen}
                onClose={() => setIsRedactarNoticiaOpen(false)}
                onSuccess={triggerRefresh}
                datosEdicion={infoAEditar}
            />

            <ModalCrearUsuario
                isOpen={isCrearUsuarioOpen}
                onClose={() => setIsCrearUsuarioOpen(false)}
                onSuccess={triggerRefresh}
                usuarioAEditar={usuarioAEditar}
            />

        </div>
    );
};

export default IntranetLayout;