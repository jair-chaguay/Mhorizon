import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, LogOut, MessageSquarePlus } from 'lucide-react';
import { actualizarSesion, cerrarSesion, type Sesion } from '../../sesion';

// Cuenta con la sesión iniciada. Ocupa el lugar del botón "Portal Cliente" del menú: iniciales con un punto
// verde (en línea), el nombre de la empresa o del usuario y, al tocarlo, el acceso a su portal o a la intranet.
//  - escritorio: botón en el menú con su panel desplegable
//  - movil: solo las iniciales, junto al botón del menú; abre el mismo panel
//  - panel: dentro del menú del celular, ya desplegado

const ESTADO_MEMBRESIA: Record<string, { texto: string; clase: string }> = {
    prueba: { texto: 'Prueba gratis', clase: 'text-sky-700' },
    activa: { texto: 'Membresía activa', clase: 'text-emerald-700' },
    por_renovar: { texto: 'Por renovar', clase: 'text-amber-700' },
    vencida: { texto: 'Membresía vencida', clase: 'text-rose-700' },
    desactivada: { texto: 'Membresía desactivada', clase: 'text-slate-600' },
};

// Lo que se muestra: el equipo con su nombre; clientes y miembros con su empresa
const nombreCuenta = (s: Sesion) => (s.tipo === 'equipo' ? s.usuario.nombre : s.empresa || s.usuario.nombre);

// "Constructora Andina S.A." → CA · "Ana Valarezo" → AV
const iniciales = (texto: string) => {
    const palabras = texto
        .replace(/\b(S\.?\s?A\.?|C[ií]a\.?|Ltda\.?|S\.?A\.?S\.?|de|del|la|las|los|y)\b/gi, ' ')
        .split(/\s+/)
        .filter((p) => /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(p));
    return ((palabras[0]?.[0] ?? '') + (palabras[1]?.[0] ?? '')).toUpperCase() || 'M';
};

const Avatar = ({ texto, claro = false, grande = false }: { texto: string; claro?: boolean; grande?: boolean }) => (
    <span
        aria-hidden
        className={`relative grid shrink-0 place-items-center rounded-full font-bold tracking-wide ${grande ? 'h-10 w-10 text-[0.8rem]' : 'h-8 w-8 text-[0.7rem]'} ${
            claro ? 'bg-navy-900 text-white' : 'bg-white/10 text-white ring-1 ring-white/25'
        }`}
    >
        {iniciales(texto)}
        <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ${claro ? 'ring-white' : 'ring-blue-200'}`} />
    </span>
);

const Opciones = ({ sesion, alElegir }: { sesion: Sesion; alElegir: () => void }) => {
    const m = sesion.membresia;
    const estado = m ? ESTADO_MEMBRESIA[m.estado] : null;
    const enlace = 'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-[0.88rem] text-navy-900 transition-colors hover:bg-slate-50';
    return (
        <>
            <div className="flex items-start gap-3 border-b border-slate-100 px-4 py-4">
                <Avatar texto={nombreCuenta(sesion)} claro grande />
                <div className="min-w-0">
                    <p className="truncate text-[0.9rem] font-semibold text-navy-900">{sesion.usuario.nombre}</p>
                    {sesion.empresa && sesion.tipo !== 'equipo' && <p className="truncate text-[0.8rem] text-slate-500">{sesion.empresa}</p>}
                    <p className="mt-1.5 flex items-center gap-1.5 text-[0.78rem] text-slate-600">
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> En línea
                        {m && estado && (
                            <>
                                <span aria-hidden className="text-slate-300">|</span>
                                <span className={`font-medium ${estado.clase}`}>{estado.texto}</span>
                            </>
                        )}
                    </p>
                    {m?.puede_consultar && (
                        <p className="mt-0.5 text-[0.78rem] text-slate-500">
                            {m.restantes} de {m.limite} consultas disponibles
                        </p>
                    )}
                </div>
            </div>
            <nav className="p-1.5" aria-label="Su cuenta">
                <Link to={sesion.portal} onClick={alElegir} className={enlace}>
                    <LayoutDashboard size={16} className="text-slate-400" />
                    {sesion.tipo === 'equipo' ? 'Ir a la intranet' : 'Ir a mi Portal Cliente'}
                </Link>
                {m?.puede_consultar && (
                    <Link to="/consulta-tributaria" onClick={alElegir} className={enlace}>
                        <MessageSquarePlus size={16} className="text-slate-400" /> Hacer una consulta
                    </Link>
                )}
                <button
                    type="button"
                    onClick={() => {
                        alElegir();
                        cerrarSesion();
                    }}
                    className={`${enlace} w-full cursor-pointer text-slate-600 hover:text-navy-900`}
                >
                    <LogOut size={16} className="text-slate-400" /> Cerrar sesión
                </button>
            </nav>
        </>
    );
};

export const MenuCuenta = ({ sesion, variante = 'escritorio' }: { sesion: Sesion; variante?: 'escritorio' | 'movil' | 'panel' }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef<HTMLDivElement>(null);
    const idMenu = useId();
    const nombre = nombreCuenta(sesion);

    useEffect(() => {
        if (!abierto) return;
        // Al abrirlo, el estado de la membresía y las consultas se muestran al día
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

    // Dentro del menú del celular: la cuenta ya desplegada, en una tarjeta blanca
    if (variante === 'panel') {
        return (
            <div className="mt-3 w-full overflow-hidden rounded-xl bg-white text-left font-intranet">
                <Opciones sesion={sesion} alElegir={() => undefined} />
            </div>
        );
    }

    return (
        <div ref={caja} className="relative font-intranet">
            <button
                type="button"
                onClick={() => setAbierto((a) => !a)}
                aria-expanded={abierto}
                aria-controls={idMenu}
                aria-label={`Su cuenta: ${nombre}, en línea`}
                className={
                    variante === 'movil'
                        ? 'flex cursor-pointer items-center rounded-full p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500'
                        : 'flex cursor-pointer items-center gap-2.5 rounded-sm border border-white/15 bg-white/5 py-1.5 pl-1.5 pr-2.5 text-left transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500'
                }
            >
                <Avatar texto={nombre} />
                {variante === 'escritorio' && (
                    <>
                        <span className="min-w-0 leading-tight">
                            <span className="block max-w-[9rem] min-[1440px]:max-w-[11.5rem] truncate text-[0.82rem] font-semibold normal-case tracking-normal text-white">{nombre}</span>
                            <span className="block text-[0.7rem] font-normal normal-case tracking-normal text-white/60">En línea</span>
                        </span>
                        <ChevronDown size={15} aria-hidden className={`shrink-0 text-white/60 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                    </>
                )}
            </button>

            {abierto && (
                <div id={idMenu} className="absolute right-0 top-full z-50 mt-2 w-76 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl">
                    <Opciones sesion={sesion} alElegir={() => setAbierto(false)} />
                </div>
            )}
        </div>
    );
};
