import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SidebarCliente from './SidebarCliente';
import HeaderCliente from './HeaderCliente';
import DashboardCliente from './views/DashboardCliente';
import BibliotecaCliente from './views/BibliotecaCliente';
import InformativosCliente from './views/InformativosCliente';
import AjustesCliente from './views/AjustesCliente';
import ConsultasCliente from './views/ConsultasCliente';
import { type ViewClienteID, esMiembro } from './type';
import { ScrollReveal } from '../ScrollReveal';
import api from '../../api/axios';

const LayoutCliente: React.FC = () => {
    // Los miembros de la membresía no tienen Panel ni Biblioteca: entran directo a Mis Consultas
    const [miembro] = useState(esMiembro);
    const inicio: [ViewClienteID, string] = miembro ? ['consultas-view', 'Mis Consultas'] : ['dashboard-view', 'Dashboard'];
    // /intranetClientes?consulta=163 (enlace de "Consulta recibida") abre Mis Consultas con esa consulta
    const [parametros] = useSearchParams();
    const [entrada] = useState<[ViewClienteID, string]>(parametros.has('consulta') ? ['consultas-view', 'Mis Consultas'] : inicio);
    const [activeView, setActiveView] = useState<ViewClienteID>(entrada[0]);
    const [viewTitle, setViewTitle] = useState(entrada[1]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    useEffect(() => {
        api.get('/user').then(({data}) => {
            const guardado = JSON.parse(localStorage.getItem('user') || '{}');
            if (data?.id === guardado.id && (data.rol_id !== guardado.rol_id || data.cliente_id !== guardado.cliente_id)) {
                localStorage.setItem('user', JSON.stringify({ ...guardado, ...data }));
                window.location.reload();
            }
        }).catch(() => undefined);
    }, []);

    const handleViewChange = (viewId: ViewClienteID, title: string) => {
        setActiveView(viewId);
        setViewTitle(title);
        setIsSidebarOpen(false);
    };

    return (
        <ScrollReveal className="font-intranet antialiased bg-[#f4f5f7] text-slate-800 h-screen overflow-hidden flex relative">
            <SidebarCliente
                activeView={activeView}
                onViewChange={handleViewChange}
                isOpen={isSidebarOpen}
                setIsOpen={setIsSidebarOpen}
            />

            <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden bg-[#f4f5f7] relative">
                <HeaderCliente
                    title={viewTitle}
                    onOpenSidebar={() => setIsSidebarOpen(true)}
                    onGoHome={() => handleViewChange(inicio[0], inicio[1])}
                />

                <main className="flex-1 overflow-y-auto p-4 lg:p-8 no-scrollbar relative z-10 bg-[#f4f5f7]">
                    <div className="animate-fadeIn">
                        {!miembro && activeView === 'dashboard-view' && <DashboardCliente onNavigate={handleViewChange} />}
                        {!miembro && activeView === 'biblioteca-view' && <BibliotecaCliente />}
                        {activeView === 'informativos-view' && <InformativosCliente />}
                        {activeView === 'consultas-view' && <ConsultasCliente />}
                        {activeView === 'ajustes-view' && <AjustesCliente />}
                    </div>

                    <footer className="mt-10 pt-5 border-t border-slate-200/80 text-center text-slate-400 text-xs max-w-350 mx-auto pb-2">
                        &copy; 2026 MHORIZON ECUADOR. Intranet Confidencial Clientes.
                    </footer>
                </main>
            </div>
        </ScrollReveal>
    );
};

export default LayoutCliente;