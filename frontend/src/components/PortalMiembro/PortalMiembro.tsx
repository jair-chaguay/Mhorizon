import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ConfiguracionMiembro } from './ConfiguracionMiembro';

type Vista = 'membresia' | 'configuracion';

const VISTAS: { id: Vista; label: string; icono: string }[] = [
    {
        id: 'membresia',
        label: 'Mi membresía',
        icono: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
    },
    {
        id: 'configuracion',
        label: 'Configuración',
        icono: 'M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    },
];

const Icono = ({ d }: { d: string }) => (
    <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
);

const PortalMiembro: React.FC = () => {
    const navigate = useNavigate();
    const usuario = JSON.parse(localStorage.getItem('user') || '{}');
    const [vista, setVista] = useState<Vista>('membresia');
    const [menuAbierto, setMenuAbierto] = useState(false);

    const cambiarVista = (v: Vista) => {
        setVista(v);
        setMenuAbierto(false);
    };

    const cerrarSesion = async () => {
        try {
            await api.post('/miembro/logout');
        } catch {
            // aunque falle en el servidor, la sesión se cierra en este equipo
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/loginPage');
    };

    const titulo = VISTAS.find((v) => v.id === vista)?.label;

    return (
        <div className="font-intranet antialiased bg-[#f4f5f7] text-slate-800 h-screen overflow-hidden flex relative">
            <div
                className={`fixed inset-0 bg-slate-900/50 z-40 lg:hidden transition-opacity ${menuAbierto ? 'opacity-100 visible' : 'opacity-0 invisible'}`}
                onClick={() => setMenuAbierto(false)}
            />

            <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-60 bg-navy-900 text-white flex flex-col transform transition-transform duration-200 ${menuAbierto ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
                <div className="h-16 flex items-center px-5 text-xl font-extrabold tracking-[0.2em]">
                    MH<span className="text-brand-600">O</span>RIZON
                </div>
                <p className="px-6 pb-4 text-[11px] text-slate-400">Portal de Miembros</p>

                <nav className="flex-1 px-3 space-y-0.5">
                    {VISTAS.map((v) => (
                        <button
                            key={v.id}
                            onClick={() => cambiarVista(v.id)}
                            className={`cursor-pointer w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                vista === v.id ? 'bg-white/10 text-white' : 'text-slate-300/80 hover:bg-white/5 hover:text-white'
                            }`}
                        >
                            <Icono d={v.icono} />
                            {v.label}
                        </button>
                    ))}
                </nav>

                <div className="p-3 border-t border-white/10">
                    <p className="px-3 pb-2 text-xs text-slate-400 truncate">{usuario.nombre} {usuario.apellido}</p>
                    <button
                        onClick={cerrarSesion}
                        className="cursor-pointer w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300/80 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                    >
                        <Icono d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        Cerrar sesión
                    </button>
                </div>
            </aside>

            <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
                <header className="h-16 shrink-0 flex items-center gap-3 px-4 lg:px-8 bg-white border-b border-slate-200">
                    <button onClick={() => setMenuAbierto(true)} className="lg:hidden cursor-pointer text-slate-500" aria-label="Abrir menú">
                        <Icono d="M4 6h16M4 12h16M4 18h16" />
                    </button>
                    <h1 className="text-lg font-semibold text-slate-800">{titulo}</h1>
                </header>

                <main className="flex-1 overflow-y-auto p-4 lg:p-8">
                    {vista === 'membresia' && (
                        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
                            <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Próximamente</p>
                            <h2 className="mt-2 text-2xl font-bold text-slate-800">Bienvenido(a), {usuario.nombre}</h2>
                            <p className="mt-3 text-slate-500">Esta sección estará disponible muy pronto.</p>
                        </div>
                    )}
                    {vista === 'configuracion' && <ConfiguracionMiembro />}

                    <footer className="mt-10 pt-5 border-t border-slate-200/80 text-center text-slate-400 text-xs">
                        &copy; 2026 MHORIZON ECUADOR. Portal de Miembros.
                    </footer>
                </main>
            </div>
        </div>
    );
};

export default PortalMiembro;