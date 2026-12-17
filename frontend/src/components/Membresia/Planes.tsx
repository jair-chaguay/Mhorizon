import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ScrollReveal } from "../ScrollReveal"
import { ModalMembresia } from './ModalMembresia'

// Una sola opción, igual que el flyer: precio de lanzamiento USD 110 + IVA (regular USD 150 + IVA).
const incluye = [
    'Hasta 10 consultas tributarias o contables al mes',
    'Respuesta escrita con base legal',
    'Aclaración telefónica de 15 minutos por cada respuesta',
    '2 contactos autorizados',
    'Alertas de reformas tributarias',
    'Historial de respuestas en su Portal Cliente',
    'Atención remota en todo el Ecuador',
]

const Check = () => (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
    </svg>
)

export const Planes = () => {
    const [isModalOpen, setIsModalOpen] = useState(false)

    return (
        <>
            <ScrollReveal as={"section"} id="planes" className="bg-[#151E28] py-24 px-5 sm:px-8 md:px-12 overflow-hidden border-b border-white/5 relative scroll-mt-20">
                <div aria-hidden className="absolute inset-0 fondo-puntos"></div>
                <div aria-hidden className="destello"></div>

                <div className="max-w-350 mx-auto relative z-10">
                    <div className="text-center mb-14 reveal-element">
                        <span className="text-orange-500 font-bold tracking-[0.2em] text-[0.85rem] uppercase mb-2 block font-jakarta">
                            Membresía MHORIZON
                        </span>
                        <h2 className="text-white font-extrabold text-[2rem] sm:text-[2.5rem] tracking-tight leading-tight">
                            RESPALDO TRIBUTARIO CON UNA CUOTA FIJA AL MES
                        </h2>
                    </div>

                    {/* Oferta única */}
                    <div className="group reveal-element delay-200 max-w-5xl mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden ring-1 ring-white/20 relative">
                        <div className="absolute top-0 left-0 w-full h-1.5 bg-orange-500"></div>
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr]">

                            <div className="p-8 sm:p-10 lg:p-12 flex flex-col">
                                <span className="self-start bg-orange-500 text-white font-bold tracking-widest uppercase text-[0.72rem] px-4 py-2 rounded-sm font-jakarta">
                                    Precio de lanzamiento
                                </span>
                                <p className="mt-6 text-gray-600 font-light text-[1.06rem] texto-desc">
                                    Para PYMES que toman decisiones tributarias todos los meses y quieren hacerlo con respaldo.
                                </p>

                                <p className="mt-8 text-gray-500 text-[0.95rem] font-jakarta">
                                    Precio regular{' '}
                                    {/* La raya se dibuja cuando la tarjeta aparece, para llamar la atención sobre el descuento */}
                                    <del className="relative inline-block no-underline [text-decoration:none]">
                                        USD 150 + IVA
                                        <span aria-hidden="true" className="absolute left-0 right-0 top-1/2 h-0.5 -translate-y-1/2 bg-orange-500 origin-left scale-x-0 group-[.active]:scale-x-100 transition-transform duration-700 delay-700 motion-reduce:scale-x-100 motion-reduce:transition-none"></span>
                                    </del>
                                </p>
                                <div className="flex items-end gap-2 mt-1 font-jakarta">
                                    <span className="text-[4.5rem] sm:text-[5rem] font-extrabold leading-none tracking-tighter text-[#151E28]">110</span>
                                    <div className="pb-2.5">
                                        <span className="block font-bold text-lg leading-none text-[#151E28]">USD</span>
                                        <span className="block text-orange-500 font-bold text-sm mt-1">+ IVA / mes</span>
                                    </div>
                                </div>
                                <p className="mt-3 text-[#151E28] font-medium text-[0.92rem]">Precio de lanzamiento por tiempo limitado.</p>

                                <div className="mt-auto pt-10">
                                    <Link
                                        to="/consulta-tributaria"
                                        className="block text-center bg-orange-500 text-white font-bold tracking-wider uppercase w-full px-8 py-4 rounded-sm hover:bg-[#151E28] shadow-xl hover:shadow-orange-500/20 transition-all duration-300 font-jakarta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                                    >
                                        Probar 30 días sin costo
                                    </Link>
                                    <p className="mt-3 text-center text-[0.875rem] font-light text-gray-500 texto-desc">
                                        Pruébela con sus propias consultas. Si decide continuar, activamos su membresía con el pago.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(true)}
                                        className="cursor-pointer mt-2 w-full text-center text-[0.9rem] font-semibold text-[#151E28] underline underline-offset-4 decoration-gray-300 hover:decoration-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                                    >
                                        Prefiero solicitarla ahora
                                    </button>
                                </div>
                            </div>

                            <div className="bg-gray-50 border-t lg:border-t-0 lg:border-l border-gray-200 p-8 sm:p-10 lg:p-12">
                                <p className="text-[0.8rem] font-bold uppercase tracking-wider mb-6 text-gray-500 font-jakarta">Su membresía incluye</p>
                                <ul className="space-y-4">
                                    {incluye.map((item) => (
                                        <li key={item} className="flex items-start gap-3">
                                            <span className="rounded-full p-1 border bg-orange-50 text-orange-500 border-orange-100">
                                                <Check />
                                            </span>
                                            <span className="text-[1.06rem] leading-snug pt-0.5 text-[#151E28] font-medium tracking-[0.01em]">{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                        </div>
                    </div>

                    <p className="text-center text-gray-400 text-[0.92rem] font-light mt-8 texto-desc">
                        Precio más IVA · Pago mensual anticipado · Un RUC por membresía · Las consultas no se acumulan
                    </p>
                </div>
            </ScrollReveal>

            <ModalMembresia isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
        </>
    )
}
