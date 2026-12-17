import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, LogOut, MessageSquarePlus } from 'lucide-react';
import { actualizarSesion, cerrarSesion, useSesion, type Sesion } from '../../sesion';

// Pestaña bajo el menú, en la esquina derecha: quién tiene la sesión iniciada, con un punto verde.
// Al tocarla muestra el estado de su membresía, el acceso a su portal y "Cerrar sesión".

const ESTADO_MEMBRESIA: Record<string, { texto: string; clase: string }> = {
    prueba: { texto: 'Prueba gratis', clase: 'text-sky-700' },
    activa: { texto: 'Membresía activa', clase: 'text-emerald-700' },
    por_renovar: { texto: 'Por renovar', clase: 'text-amber-700' },
    vencida: { texto: 'Membresía vencida', clase: 'text-rose-700' },
    desactivada: { texto: 'Membresía desactivada', clase: 'text-slate-600' },
};

const etiqueta = (s: Sesion) => (s.tipo === 'equipo' ? s.usuario.nombre : s.empresa || s.usuario.nombre);

export const IndicadorSesion = () => {
    const sesion = useSesion();
    const [abierto, setAbierto] = useState(false);
    const caja = useRef<HTMLDivElement>(null);
    const idMenu = useId();

    useEffect(() => {
        if (!abierto) return;
        // Al abrirla, el estado de la membresía y las consultas se muestran al día
        actualizarSesion();
        const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
        const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', tecla);
        return () => {
            document.removeEventListener('pointerdown', fuera);
            document.removeEventListener('keydown', tecla);
        };
    }, [abierto]);

    if (!sesion) return null;

    const m = sesion.membresia;
    const estado = m ? ESTADO_MEMBRESIA[m.estado] : null;
    const nombre = etiqueta(sesion);

    return (
        <div ref={caja} className="absolute right-5 top-full font-intranet sm:right-8 md:right-10">
            <button
                type="button"
                onClick={() => setAbierto((a) => !a)}
                aria-expanded={abierto}
                aria-controls={idMenu}
                aria-label={`Sesión iniciada: ${nombre}`}
                className="flex max-w-[15rem] cursor-pointer items-center gap-2 rounded-b-lg bg-blue-200 py-1.5 pl-3 pr-2.5 text-[0.78rem] font-medium text-white/90 shadow-[0_6px_14px_-6px_rgba(0,0,0,0.45)] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 sm:max-w-[19rem]"
            >
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 ring-[3px] ring-emerald-400/20" />
                <span className="truncate">{nombre}</span>
                <ChevronDown size={14} aria-hidden className={`shrink-0 opacity-70 transition-transform ${abierto ? 'rotate-180' : ''}`} />
            </button>

            {abierto && (
                <div
                    id={idMenu}
                    className="absolute right-0 top-full mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl"
                >
                    <div className="border-b border-slate-100 px-4 py-3.5">
                        <p className="truncate text-sm font-semibold text-navy-900">{sesion.usuario.nombre}</p>
                        {sesion.empresa && <p className="truncate text-[0.8rem] text-slate-500">{sesion.empresa}</p>}
                        <p className="mt-2 flex items-center gap-1.5 text-[0.78rem] text-slate-600">
                            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Sesión iniciada
                        </p>
                        {m && estado && (
                            <p className="mt-1 text-[0.78rem]">
                                <span className={`font-medium ${estado.clase}`}>{estado.texto}</span>
                                {m.puede_consultar && <span className="text-slate-500"> · {m.restantes} de {m.limite} consultas</span>}
                            </p>
                        )}
                    </div>
                    <nav className="p-1.5 text-sm" aria-label="Su cuenta">
                        <Link
                            to={sesion.portal}
                            onClick={() => setAbierto(false)}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-navy-900 transition-colors hover:bg-slate-50"
                        >
                            <LayoutDashboard size={16} className="text-slate-400" />
                            {sesion.tipo === 'equipo' ? 'Ir a la intranet' : 'Ir a mi Portal Cliente'}
                        </Link>
                        {m?.puede_consultar && (
                            <Link
                                to="/consulta-tributaria"
                                onClick={() => setAbierto(false)}
                                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-navy-900 transition-colors hover:bg-slate-50"
                            >
                                <MessageSquarePlus size={16} className="text-slate-400" /> Hacer una consulta
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setAbierto(false);
                                cerrarSesion();
                            }}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-navy-900"
                        >
                            <LogOut size={16} className="text-slate-400" /> Cerrar sesión
                        </button>
                    </nav>
                </div>
            )}
        </div>
    );
};
