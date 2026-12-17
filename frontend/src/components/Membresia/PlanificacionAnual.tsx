import { ScrollReveal } from "../ScrollReveal"

// Presentar la membresía como parte del presupuesto de la empresa. Dic-2026: el texto ya no nombra un mes ni
// un año ("Diciembre 2026", "Incluirla en mi 2027"): funciona igual en cualquier mes sin tener que editarlo.
// Línea de tiempo fija: desde el primer mes la cuota entra en el presupuesto, de enero a abril llegan las
// fechas más exigentes y todo el año trae reformas.
const hitos = [
    {
        cuando: 'Desde el primer mes',
        titulo: 'Una cuota que entra en su presupuesto',
        texto: 'Un valor mensual fijo y conocido, sin sorpresas: la membresía se planifica como cualquier otro servicio de su empresa.',
    },
    {
        cuando: 'Cada año, de enero a abril',
        titulo: 'Los meses más exigentes',
        texto: 'Cierre del ejercicio, declaración del Impuesto a la Renta y decisiones sobre utilidades. Llegue a esas fechas con respaldo, no con dudas.',
    },
    {
        cuando: 'Todo el año',
        titulo: 'Cambios en la normativa',
        texto: 'Cada año trae reformas y nuevas obligaciones. Reciba alertas de reformas y resuelva sus dudas antes de aplicarlas.',
    },
]

export const PlanificacionAnual = () => {
    return (
        <ScrollReveal as={"section"} id="planificacion" className="relative bg-gray-800 border-b border-gray-200 py-20 sm:py-24 overflow-hidden">
            <div aria-hidden className="absolute inset-0 fondo-puntos-claro"></div>

            <div className="relative max-w-350 mx-auto px-5 sm:px-8 md:px-12">
                <div className="max-w-3xl reveal-element">
                    <span className="etiqueta mb-2">
                        Planificación tributaria
                    </span>
                    <h2 className="text-[#151E28] font-extrabold text-[2rem] sm:text-[2.2rem] md:text-[2.5rem] tracking-tight leading-tight">
                        PLANIFIQUE HOY EL RESPALDO TRIBUTARIO DE TODO SU AÑO
                    </h2>
                    <p className="texto-desc mt-4 text-gray-600 font-light text-[1.15rem]">
                        Cualquier mes es buen momento para empezar. Con la membresía dentro de su presupuesto, cada declaración, cierre o reforma encuentra a su empresa con criterio tributario a la mano.
                    </p>
                </div>

                {/* Línea de tiempo: horizontal desde 768 px, vertical en el celular */}
                <ol className="mt-12 md:mt-16 grid gap-0 md:grid-cols-3 md:gap-8 lg:gap-12 reveal-element delay-100">
                    {hitos.map((h, i) => (
                        <li key={h.cuando} className="relative pl-10 pb-10 md:pl-0 md:pb-0 md:pt-12 last:pb-0">
                            {/* Tramo de la línea: va del centro de este círculo al centro del siguiente (los círculos quedan encima) */}
                            {i < hitos.length - 1 && (
                                <span aria-hidden className="absolute left-[0.6875rem] top-3 -bottom-1 w-px bg-gray-300 md:left-[0.6875rem] md:right-[calc(-2rem-0.6875rem)] lg:right-[calc(-3rem-0.6875rem)] md:top-[0.6875rem] md:bottom-auto md:h-px md:w-auto"></span>
                            )}
                            <span
                                aria-hidden
                                className={`absolute left-0 top-1 md:top-0 z-10 box-border flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full border-2 ${i === 0 ? 'border-orange-500 bg-orange-500' : 'border-[#151E28] bg-white'}`}
                            >
                                {i === 0 && <span className="h-2 w-2 rounded-full bg-white"></span>}
                            </span>
                            <p className={`font-jakarta text-[0.9rem] font-bold ${i === 0 ? 'text-orange-500' : 'text-gray-500'}`}>
                                {h.cuando}
                            </p>
                            <h3 className="mt-2 text-[#151E28] font-bold text-[1.25rem] md:text-[1.35rem] leading-snug">{h.titulo}</h3>
                            <p className="texto-desc mt-2 text-gray-600 font-light text-[1.05rem] max-w-md">{h.texto}</p>
                        </li>
                    ))}
                </ol>

                {/* Cierre: el precio y el paso siguiente */}
                <div className="mt-14 md:mt-16 flex flex-col gap-6 rounded-2xl bg-blue-200 px-6 py-7 sm:px-10 sm:py-8 md:flex-row md:items-center md:justify-between reveal-element delay-200 relative overflow-hidden">
                    <div aria-hidden className="absolute inset-0 fondo-puntos"></div>
                    <p className="relative texto-desc text-gray-300 font-light text-[1.1rem] max-w-2xl">
                        Precio de lanzamiento por tiempo limitado: <strong className="font-bold text-white whitespace-nowrap">USD 110 + IVA al mes</strong> en lugar de USD 150 + IVA.
                    </p>
                    <a
                        href="#planes"
                        className="relative shrink-0 inline-block text-center bg-orange-500 text-white font-bold tracking-wider uppercase px-8 py-4 rounded-sm hover:bg-white hover:text-[#151E28] transition-colors duration-300 font-jakarta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                    >
                        Incluirla en mi presupuesto
                    </a>
                </div>
            </div>
        </ScrollReveal>
    )
}
