import { ScrollReveal } from "../ScrollReveal"

// Pedido de MHorizon: presentar la membresía como una decisión para el presupuesto 2027.
// Dic-2026: el "2027" que se llenaba al bajar no se sentía corporativo. Ahora es una línea de tiempo fija y
// fácil de leer: hoy se decide el presupuesto, de enero a abril llegan las fechas más exigentes y todo el año
// trae reformas. Sin animaciones propias: solo la entrada suave del resto de la página.
const hitos = [
    {
        cuando: 'Diciembre 2026',
        titulo: 'Defina su presupuesto',
        texto: 'Una cuota fija de USD 110 + IVA al mes con el precio de lanzamiento: un valor conocido que entra en su plan desde ahora.',
    },
    {
        cuando: 'Enero a abril 2027',
        titulo: 'Los meses más exigentes',
        texto: 'Cierre del ejercicio, declaración del Impuesto a la Renta y decisiones sobre utilidades. Llegue a esas fechas con respaldo, no con dudas.',
    },
    {
        cuando: 'Todo el 2027',
        titulo: 'Cambios en la normativa',
        texto: 'Cada año trae reformas y nuevas obligaciones. Reciba alertas de reformas y resuelva sus dudas antes de aplicarlas.',
    },
]

export const Planificacion2027 = () => {
    return (
        <ScrollReveal as={"section"} id="planificacion-2027" className="relative bg-gray-50 border-b border-gray-200 py-20 sm:py-24 overflow-hidden">
            <div aria-hidden className="absolute inset-0 fondo-puntos-claro"></div>

            <div className="relative max-w-350 mx-auto px-5 sm:px-8 md:px-12">
                <div className="max-w-3xl reveal-element">
                    <span className="text-orange-500 font-bold tracking-[0.2em] text-[0.85rem] uppercase mb-2 block font-jakarta">
                        Planificación 2027
                    </span>
                    <h2 className="text-[#151E28] font-extrabold text-[2rem] sm:text-[2.2rem] md:text-[2.5rem] tracking-tight leading-tight">
                        EL PRESUPUESTO DEL PRÓXIMO AÑO SE DECIDE AHORA
                    </h2>
                    <p className="texto-desc mt-4 text-gray-600 font-light text-[1.15rem]">
                        En estas semanas las empresas definen qué servicios contratan o renuevan para 2027. Si la membresía entra en ese presupuesto, su empresa empieza el año con criterio tributario a la mano.
                    </p>
                </div>

                {/* Línea de tiempo: horizontal desde 768 px, vertical en el celular */}
                <ol className="mt-12 md:mt-16 grid gap-0 md:grid-cols-3 md:gap-8 lg:gap-12 reveal-element delay-100">
                    {hitos.map((h, i) => (
                        <li key={h.cuando} className="relative pl-10 pb-10 md:pl-0 md:pb-0 md:pt-12 last:pb-0">
                            {/* Tramo de la línea hacia el siguiente hito */}
                            {i < hitos.length - 1 && (
                                <span aria-hidden className="absolute left-[0.6875rem] top-7 bottom-0 w-px bg-gray-300 md:left-7 md:right-[-2rem] lg:right-[-3rem] md:top-[0.6875rem] md:bottom-auto md:h-px md:w-auto"></span>
                            )}
                            <span
                                aria-hidden
                                className={`absolute left-0 top-1 md:top-0 flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full border-2 ${i === 0 ? 'border-orange-500 bg-orange-500' : 'border-[#151E28] bg-white'}`}
                            >
                                {i === 0 && <span className="h-2 w-2 rounded-full bg-white"></span>}
                            </span>
                            <p className={`font-jakarta text-[0.9rem] font-bold ${i === 0 ? 'text-orange-500' : 'text-gray-500'}`}>
                                {h.cuando}{i === 0 && <span className="font-medium text-gray-500"> · hoy</span>}
                            </p>
                            <h3 className="mt-2 text-[#151E28] font-bold text-[1.25rem] md:text-[1.35rem] leading-snug">{h.titulo}</h3>
                            <p className="texto-desc mt-2 text-gray-600 font-light text-[1.05rem] max-w-md">{h.texto}</p>
                        </li>
                    ))}
                </ol>

                {/* Cierre: el precio y el paso siguiente */}
                <div className="mt-14 md:mt-16 flex flex-col gap-6 rounded-2xl bg-[#151E28] px-6 py-7 sm:px-10 sm:py-8 md:flex-row md:items-center md:justify-between reveal-element delay-200 relative overflow-hidden">
                    <div aria-hidden className="absolute inset-0 fondo-puntos"></div>
                    <p className="relative texto-desc text-gray-300 font-light text-[1.1rem] max-w-2xl">
                        Precio de lanzamiento por tiempo limitado: <strong className="font-bold text-white whitespace-nowrap">USD 110 + IVA al mes</strong> en lugar de USD 150 + IVA.
                    </p>
                    <a
                        href="#planes"
                        className="relative shrink-0 inline-block text-center bg-orange-500 text-white font-bold tracking-wider uppercase px-8 py-4 rounded-sm hover:bg-white hover:text-[#151E28] transition-colors duration-300 font-jakarta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                    >
                        Incluirla en mi 2027
                    </a>
                </div>
            </div>
        </ScrollReveal>
    )
}
