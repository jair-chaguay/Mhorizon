import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, FileText, Paperclip, SendHorizontal } from 'lucide-react'
import { ScrollReveal } from '../ScrollReveal'
import { Isotipo } from '../ConsultaTributaria/Isotipo'

// "Cómo funciona" con imágenes del chat real de Consultoría tributaria: tres pantallas en orden (entrar con el RUC,
// enviar la consulta con sus documentos, recibir el informe). Copian el estilo del chat para que el cliente vea
// exactamente lo que va a usar. Son ilustraciones: no muestran datos de ningún cliente ni el contenido de un informe.

const Ventana = ({ consultas, children }: { consultas?: string; children: ReactNode }) => (
    <div aria-hidden="true" className="font-intranet flex h-full flex-col overflow-hidden rounded-2xl bg-white text-left shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-white/10">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
            <div className="relative">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900">
                    <Isotipo className="h-5 w-5" abajo="#ffffff" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold leading-tight text-navy-900">Asistente MHORIZON</p>
                <p className="truncate text-[11px] text-slate-500">Consultoría tributaria y contable</p>
            </div>
            {consultas && (
                <span className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-navy-900">
                    {consultas} <span className="font-normal text-slate-500">consultas</span>
                </span>
            )}
        </div>
        <div className="flex flex-1 flex-col gap-3 bg-slate-50/70 px-3.5 py-4">{children}</div>
        <div className="flex items-center gap-2 border-t border-slate-200 px-3.5 py-2.5">
            <Paperclip size={15} className="shrink-0 text-slate-400" />
            <span className="flex-1 truncate text-[12px] text-slate-400">Escriba su consulta…</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white">
                <SendHorizontal size={14} />
            </span>
        </div>
    </div>
)

const Bot = ({ children }: { children: ReactNode }) => (
    <div className="flex items-end gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white">
            <Isotipo className="h-3.5 w-3.5" />
        </span>
        <div className="max-w-[86%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-navy-900">{children}</div>
    </div>
)

const Usuario = ({ children }: { children: ReactNode }) => (
    <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-navy-900 px-3 py-2.5 text-[12.5px] leading-relaxed text-white">{children}</div>
    </div>
)

const Opciones = ({ opciones, elegida }: { opciones: string[]; elegida: number }) => (
    <div className="ml-8 flex flex-wrap gap-1.5">
        {opciones.map((o, i) => (
            <span
                key={o}
                className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium ${i === elegida ? 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600' : 'border-slate-200 bg-white text-navy-900'}`}
            >
                {o}
            </span>
        ))}
    </div>
)

const pasos = [
    {
        titulo: 'Entre con el RUC de su empresa',
        texto: 'Cree su usuario una sola vez. Luego, su RUC le abre el chat y le muestra cuántas consultas le quedan.',
        pantalla: (
            <Ventana>
                <Bot>Bienvenido a la consultoría tributaria y contable de MHORIZON. ¿Ya tiene una cuenta activa?</Bot>
                <Opciones opciones={['Ingresar mi RUC', 'Crear mi usuario']} elegida={0} />
                <Bot>
                    Bienvenido de nuevo. Su empresa tiene <b>10 consultas</b> disponibles en este período.
                    <span className="mt-2 flex gap-0.5">
                        {Array.from({ length: 10 }, (_, i) => (
                            <span key={i} className="h-1.5 flex-1 rounded-full bg-brand-600" />
                        ))}
                    </span>
                </Bot>
            </Ventana>
        ),
    },
    {
        titulo: 'Cuéntenos su duda',
        texto: 'Elija el tema, escriba su caso y adjunte contratos, facturas o notificaciones en PDF.',
        pantalla: (
            <Ventana consultas="10 de 10">
                <Bot>¿Su consulta es tributaria, contable u otro tema relacionado?</Bot>
                <Opciones opciones={['Tributaria', 'Contable', 'Otros relacionados']} elegida={0} />
                <Usuario>
                    <span className="mb-1 inline-block rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand-500">Consulta tributaria</span>
                    <span className="block">Vamos a pagar servicios a una empresa de Panamá. ¿Qué retención aplica y debemos declarar algo adicional?</span>
                    <span className="mt-2 flex items-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-[11px]">
                        <Paperclip size={12} className="shrink-0" /> Contrato de servicios.pdf
                    </span>
                </Usuario>
            </Ventana>
        ),
    },
    {
        titulo: 'Reciba la respuesta por escrito',
        texto: 'Un especialista le responde con sustento técnico dentro de los 2 días hábiles siguientes. Si es urgente, lo atendemos de inmediato.',
        pantalla: (
            <Ventana consultas="9 de 10">
                <Bot>Recibimos su consulta. Un especialista de MHORIZON la revisa y le responde por escrito.</Bot>
                <Bot>
                    Su informe está listo.
                    <span className="mt-2 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                            <FileText size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11.5px] font-semibold">Informe de su consulta</span>
                            <span className="block text-[10.5px] text-slate-500">PDF</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-600 px-2 py-1 text-[10.5px] font-semibold text-white">
                            <ExternalLink size={11} /> Ver
                        </span>
                    </span>
                    <span className="mt-2 block text-[11.5px] text-slate-500">También le llega a su correo y queda en su Portal Cliente.</span>
                </Bot>
            </Ventana>
        ),
    },
]

export const ChatMembresia = () => (
    <ScrollReveal as={'section'} id="como-funciona" className="relative overflow-hidden border-b border-white/5 bg-blue-200 py-20 sm:py-24">
      <div aria-hidden className="pointer-events-none absolute inset-0 fondo-puntos" />
        <div className="relative mx-auto max-w-350 px-5 sm:px-8 md:px-12">
            <div className="reveal-element mx-auto mb-12 max-w-3xl text-center sm:mb-14">
                <span className="etiqueta mb-2">Cómo funciona</span>
                <h2 className="text-[2rem] font-extrabold leading-tight tracking-tight text-white sm:text-[2.5rem]">CONSULTE POR CHAT, RECIBA SU RESPUESTA POR ESCRITO</h2>
                <p className="texto-desc mt-4 text-[1.15rem] font-light text-gray-300">
                    Así se ve la consultoría por dentro: escribe cuando lo necesita y cada respuesta queda guardada para su empresa.
                </p>
            </div>

            {/* En celular las pantallas se deslizan de lado para no alargar la página */}
            <ol className="reveal-element delay-100 -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-[repeat(3,minmax(0,1fr))] md:grid-rows-[auto_auto] md:gap-x-8 md:gap-y-0 md:overflow-visible md:px-0 md:pb-0">
                {pasos.map((p, i) => (
                    <li key={p.titulo} className="flex w-[84%] shrink-0 snap-center flex-col sm:w-[60%] min-w-0 md:row-span-2 md:grid md:w-auto md:grid-cols-[minmax(0,1fr)] md:grid-rows-subgrid">
                        {/* Cada pantalla crece hasta mostrar todo su contenido; con subgrid las tres miden lo mismo
                            y los pasos de abajo quedan alineados */}
                        <div className="min-h-[23rem]">{p.pantalla}</div>
                        <div className="mt-6 flex gap-4">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500 font-jakarta text-base font-extrabold text-white">{i + 1}</span>
                            <div>
                                <h3 className="text-[1.15rem] font-bold text-white">{p.titulo}</h3>
                                <p className="texto-desc mt-1.5 text-[1rem] font-light text-gray-300">{p.texto}</p>
                            </div>
                        </div>
                    </li>
                ))}
            </ol>

            <div className="reveal-element delay-200 mt-12 text-center sm:mt-14">
                <Link
                    to="/consulta-tributaria"
                    className="inline-block rounded-sm bg-orange-500 px-10 py-4 font-jakarta font-bold uppercase tracking-wider text-white shadow-xl transition-all duration-300 hover:bg-white hover:text-orange-600 hover:shadow-orange-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                >
                    Probar 30 días sin costo
                </Link>
                <p className="texto-desc mt-4 text-[0.92rem] font-light text-gray-400">Al terminar la prueba, continúe por USD 110 + IVA al mes · Sin permanencia</p>
            </div>
        </div>
    </ScrollReveal>
)
