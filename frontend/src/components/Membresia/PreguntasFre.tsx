import { Mail, Phone } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"

const preguntas: { q: string; a: string }[] = [
    {
        q: '¿Cómo funciona la prueba de 30 días?',
        a: 'Cree su usuario con el RUC de su empresa en Consultoría tributaria. Durante 30 días puede enviar hasta 10 consultas. Al terminar, la prueba se cierra sola; si desea continuar, coordinamos el pago y activamos su membresía.',
    },
    {
        q: '¿Dónde envío mis consultas y veo las respuestas?',
        a: 'Las envía desde Consultoría tributaria, ingresando con el RUC de su empresa. La respuesta le llega por escrito a su correo y queda guardada en su Portal Cliente junto con el informe en PDF.',
    },
    {
        q: '¿Puedo cancelar cuando quiera?',
        a: 'Sí. La membresía se paga mes a mes por anticipado (USD 110 más IVA con el precio de lanzamiento) y puede cancelarla sin penalidad antes del siguiente ciclo. El período ya pagado sigue activo hasta su vencimiento.',
    },
    {
        q: '¿Reemplaza a mi contador?',
        a: 'No. Su contador lleva el cumplimiento del día a día. La membresía le da a usted y a su contador un respaldo especializado para las decisiones que exceden lo rutinario.',
    },
    {
        q: '¿Qué cuenta como una consulta?',
        a: 'Una pregunta principal sobre un mismo hecho u operación, período y tratamiento. Si envía varias preguntas independientes en un solo mensaje, pueden contarse por separado; siempre le avisamos antes.',
    },
    {
        q: '¿Cuánto tardan en responder?',
        a: 'Le enviamos una respuesta técnica y sustentada dentro de los 2 días hábiles siguientes a la fecha en que recibimos su consulta. Si es una urgencia, puede contactarnos para resolver su duda de inmediato.',
    },
    {
        q: '¿Las consultas que no uso se acumulan?',
        a: 'No. Las consultas de cada mes (hasta 10) corresponden a ese período y no se acumulan ni se transfieren.',
    },
    {
        q: '¿Puede utilizarse la misma membresía para varias compañías?',
        a: 'No. Cada membresía cubre un solo RUC. Las compañías relacionadas o grupos empresariales requieren una membresía por cada entidad.',
    },
]

export const PreguntasFre = () => {
    return (
        <ScrollReveal as={"section"} className="py-24 bg-white border-t border-gray-200" id="preguntas">
            <div className="max-w-250 mx-auto px-5 sm:px-8">
                <div className="text-center mb-16 reveal-element">
                    <span className="text-orange-500 font-bold tracking-[0.2em] text-[0.85rem] uppercase mb-2 block font-jakarta">
                        Preguntas Frecuentes
                    </span>
                    <h2 className="text-[#151E28] font-extrabold text-[2rem] sm:text-[2.5rem] tracking-tight leading-tight">
                        RESOLVEMOS SUS DUDAS ANTES DE ACTIVAR.
                    </h2>
                </div>

                <div className="space-y-4 reveal-element delay-100">
                    {preguntas.map((p, i) => (
                        <details key={p.q} className="group bg-[#151E28] border border-white/10 shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-2xl overflow-hidden" open={i === 0}>
                            <summary className="flex items-center justify-between gap-4 cursor-pointer p-6 sm:p-8 font-bold text-white text-[1.1rem] list-none focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-orange-500 rounded-2xl">
                                {p.q}
                                <span className="transition-transform duration-300 group-open:rotate-180 text-orange-500 bg-white/10 p-2 rounded-full shrink-0">
                                    <svg fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="20" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>
                                </span>
                            </summary>
                            <div className="px-6 sm:px-8 pb-8 text-gray-300 font-light text-[1.08rem] texto-desc border-t border-white/5 pt-5 mt-2">
                                {p.a}
                            </div>
                        </details>
                    ))}
                </div>

                {/* Contacto directo, presentado como en el resto del sitio (sin botón de WhatsApp) */}
                <div className="mt-14 flex flex-col gap-6 rounded-2xl border border-gray-200 bg-gray-50 p-6 sm:p-8 md:flex-row md:items-center md:justify-between reveal-element delay-200">
                    <div>
                        <p className="text-[#151E28] font-bold text-[1.25rem]">¿Tiene otra pregunta?</p>
                        <p className="mt-1 text-gray-600 font-light text-[1.05rem] texto-desc">Un asesor le responde y le ayuda a decidir si la membresía es para su empresa.</p>
                        <ul className="mt-4 flex flex-col gap-x-7 gap-y-2 text-[0.98rem] sm:flex-row">
                            <li>
                                <a href="mailto:consultores@mhorizon.com.ec" className="inline-flex items-center gap-2 text-[#151E28] font-medium hover:text-orange-500 transition-colors">
                                    <Mail size={17} className="text-orange-500" aria-hidden /> consultores@mhorizon.com.ec
                                </a>
                            </li>
                            <li>
                                <a href="https://wa.me/593983643310?text=Hola%2C%20tengo%20una%20consulta%20sobre%20la%20membres%C3%ADa%20tributaria" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#151E28] font-medium hover:text-orange-500 transition-colors">
                                    <Phone size={17} className="text-orange-500" aria-hidden /> +593 98 364 3310
                                </a>
                            </li>
                        </ul>
                    </div>
                    <a
                        href="#contacto"
                        className="shrink-0 inline-block text-center bg-[#151E28] text-white font-bold tracking-wider uppercase px-8 py-4 rounded-sm hover:bg-orange-500 transition-colors duration-300 font-jakarta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                    >
                        Hablar con un asesor
                    </a>
                </div>
            </div>
        </ScrollReveal>
    )
}
