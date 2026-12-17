import { Calculator, Coins, FileCheck2, Globe2, Receipt, Scale, type LucideIcon } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"

// Ejemplos tomados del alcance aprobado en la ficha comercial ("Incluido en la membresía").
// Dic-2026: cada pregunta va en su propia tarjeta, con el tema arriba y un ícono, en lugar de la lista de dos columnas.
const casos: { tema: string; q: string; icono: LucideIcon }[] = [
    { tema: 'IVA y retenciones', q: '¿Cuánto debo retener en este pago a un proveedor?', icono: Receipt },
    { tema: 'Impuesto a la Renta', q: '¿Este gasto es deducible o lo van a glosar?', icono: Calculator },
    { tema: 'Obligaciones', q: '¿Estamos obligados a presentar este anexo?', icono: FileCheck2 },
    { tema: 'Dividendos', q: '¿Cómo tributan las utilidades que vamos a repartir?', icono: Coins },
    { tema: 'Pagos al exterior', q: '¿Qué porcentaje de retención debo aplicar?', icono: Globe2 },
    { tema: 'Reformas', q: '¿Qué cambia para nuestra empresa con la nueva reforma?', icono: Scale },
]

export const Casos = () => {
    return (
        <ScrollReveal as={"section"} id="casos" className="relative py-20 sm:py-24 bg-white border-b border-gray-200 overflow-hidden scroll-mt-20">
            <div aria-hidden className="absolute inset-0 fondo-puntos-claro [mask-image:linear-gradient(to_bottom,black,transparent_70%)]"></div>

            <div className="relative max-w-350 mx-auto px-5 sm:px-8 md:px-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">

                    <div className="lg:col-span-4 lg:sticky lg:top-28 reveal-element">
                        <span className="text-orange-500 font-bold tracking-[0.2em] text-[0.85rem] uppercase mb-2 block font-jakarta">
                            Qué puede consultar
                        </span>
                        <h2 className="text-[#151E28] font-extrabold text-[2rem] sm:text-[2.2rem] md:text-[2.5rem] tracking-tight leading-tight">
                            ¿LE SUENA ALGUNA DE ESTAS PREGUNTAS?
                        </h2>
                        <p className="mt-4 text-gray-600 font-light text-[1.15rem] texto-desc">
                            Son dudas reales del día a día de una PYME. Cada una cuenta como una consulta de su membresía y la respuesta le llega por escrito, con su base legal.
                        </p>

                        <div className="relative mt-8 hidden lg:block rounded-2xl overflow-hidden shadow-xl">
                            <img src="/images/ReduccionCostos.avif" alt="Especialista explicando una consulta tributaria" className="w-full h-56 object-cover" />
                            <div className="absolute inset-0 bg-linear-to-t from-[#151E28]/90 via-[#151E28]/30 to-transparent"></div>
                            <div className="absolute bottom-0 inset-x-0 p-6">
                                <p className="text-white font-extrabold text-[1.3rem] leading-tight">Antes de firmar, pagar o declarar.</p>
                                <p className="text-gray-300 font-light text-[1rem] mt-1">Ese es el momento de consultar.</p>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-8">
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                            {casos.map(({ tema, q, icono: Icono }, i) => (
                                <li
                                    key={q}
                                    className={`reveal-element delay-${Math.min(i, 4) * 100} flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-colors duration-300 hover:border-orange-500/60`}
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#151E28] text-white">
                                            <Icono size={19} strokeWidth={1.8} aria-hidden />
                                        </span>
                                        <span className="text-[0.85rem] font-semibold text-gray-500 font-jakarta">{tema}</span>
                                    </div>
                                    <p className="mt-4 text-[#151E28] font-bold text-[1.12rem] leading-snug">{q}</p>
                                </li>
                            ))}
                        </ul>

                        <div className="mt-10 flex flex-col sm:flex-row sm:items-center gap-5 reveal-element">
                            <a href="#planes" className="inline-block text-center bg-orange-500 text-white font-bold tracking-wider uppercase px-8 py-4 rounded-sm hover:bg-[#151E28] shadow-xl hover:shadow-orange-500/20 transition-all duration-300 font-jakarta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500">
                                Ver la membresía
                            </a>
                            <p className="text-gray-500 font-light text-[1.05rem] texto-desc">Impuesto a la Renta, IVA, retenciones, ISD, ICE, comprobantes y anexos.</p>
                        </div>
                    </div>

                </div>
            </div>
        </ScrollReveal>
    )
}
