import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { CalendarDays, ChevronRight, Headset, Mail, MessageCircle, Phone, X } from "lucide-react";
import { ContactModal } from "./ContactModal";

// Contacto flotante (dic-2026). Antes era un círculo con el logo de WhatsApp; ahora es un botón "Hable con un
// asesor" que abre los canales de MHORIZON: agendar una reunión, WhatsApp, llamada o correo. Se muestra en las
// mismas páginas que antes.

const visiblePaths = new Set([
    "/",
    "/soluciones/membresia",
    "/soluciones",
    "/sectores",
    "/novedades",
    "/nosotros",
    "/soluciones/consultoria-empresarial",
    "/soluciones/auditoria",
    "/calculadora",
    "/sectores/industrial-comercial",
    "/soluciones/gestion-tributaria",
    "/soluciones/outsourcing",
    "/sectores/financiero",
    "/sectores/logistico-portuario",
    "/sectores/servicios-empresariales",
    "/soluciones/sistema-normativo",
    "/politicas-de-privacidad",
    "/terminos-de-uso",
]);

const TELEFONO = "+593 98 364 3310";
const WHATSAPP = "https://wa.me/593983643310?text=Hola%2C%20quisiera%20recibir%20m%C3%A1s%20informaci%C3%B3n";
const CORREO = "consultores@mhorizon.com.ec";

const Detalle = ({ titulo, texto }: { titulo: string; texto: string }) => (
    <span className="min-w-0 flex-1">
        <span className="block text-[0.88rem] font-semibold text-navy-900">{titulo}</span>
        <span className="block truncate text-[0.78rem] text-slate-500">{texto}</span>
    </span>
);
const Flecha = () => <ChevronRight size={16} aria-hidden className="shrink-0 text-slate-300 transition-colors group-hover:text-orange-500" />;

export const WhatsAppFlot = () => {
    const { pathname } = useLocation();
    const [abierto, setAbierto] = useState(false);
    const [agenda, setAgenda] = useState(false);
    const caja = useRef<HTMLDivElement>(null);
    const idPanel = useId();

    // Al cambiar de página el panel se cierra (sin efecto: se ajusta durante el render)
    const [ruta, setRuta] = useState(pathname);
    if (ruta !== pathname) {
        setRuta(pathname);
        setAbierto(false);
    }
    useEffect(() => {
        if (!abierto) return;
        const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
        const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
        document.addEventListener("pointerdown", fuera);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("pointerdown", fuera);
            document.removeEventListener("keydown", tecla);
        };
    }, [abierto]);

    const isNovedadDetail = /^\/novedades-sub\/[^/]+\/?$/.test(pathname);
    if (!visiblePaths.has(pathname) && !isNovedadDetail) {
        return null;
    }

    const fila = "group flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-slate-50";
    const icono = "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-navy-900 transition-colors group-hover:bg-orange-500 group-hover:text-white";

    return (
        <>
            <div ref={caja} className="fixed bottom-5 right-5 z-50 font-intranet sm:bottom-6 sm:right-6">
                {abierto && (
                    <div
                        id={idPanel}
                        role="dialog"
                        aria-label="Hable con un asesor"
                        className="absolute bottom-full right-0 mb-3 w-80 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="fondo-puntos relative bg-blue-200 px-5 py-4">
                            <p className="relative text-[0.95rem] font-semibold text-white">Hable con un asesor</p>
                            <p className="relative mt-0.5 text-[0.8rem] leading-relaxed text-white/70">Elija cómo prefiere comunicarse con MHORIZON.</p>
                        </div>
                        <div className="p-2">
                            <button type="button" className={fila} onClick={() => { setAbierto(false); setAgenda(true); }}>
                                <span className={icono}><CalendarDays size={17} /></span>
                                <Detalle titulo="Agendar una reunión" texto="Coordine una sesión con nuestro equipo" />
                                <Flecha />
                            </button>
                            <a className={fila} href={WHATSAPP} target="_blank" rel="noopener noreferrer">
                                <span className={icono}><MessageCircle size={17} /></span>
                                <Detalle titulo="Escribir por WhatsApp" texto={TELEFONO} />
                                <Flecha />
                            </a>
                            <a className={fila} href="tel:+593983643310">
                                <span className={icono}><Phone size={17} /></span>
                                <Detalle titulo="Llamar" texto={TELEFONO} />
                                <Flecha />
                            </a>
                            <a className={fila} href={`mailto:${CORREO}`}>
                                <span className={icono}><Mail size={17} /></span>
                                <Detalle titulo="Enviar un correo" texto={CORREO} />
                                <Flecha />
                            </a>
                        </div>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setAbierto((a) => !a)}
                    aria-expanded={abierto}
                    aria-controls={idPanel}
                    aria-label={abierto ? "Cerrar contacto" : "Hable con un asesor"}
                    className="flex h-12 cursor-pointer items-center gap-2.5 rounded-sm border border-white/10 bg-blue-200 px-3.5 text-[0.85rem] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(0,0,0,0.55)] transition-colors hover:bg-[#222c38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 sm:px-4"
                >
                    {abierto ? <X size={19} aria-hidden /> : <Headset size={19} aria-hidden className="text-orange-500" />}
                    <span className="hidden sm:inline">{abierto ? "Cerrar" : "Hable con un asesor"}</span>
                </button>
            </div>

            <ContactModal isOpen={agenda} onClose={() => setAgenda(false)} />
        </>
    );
};
