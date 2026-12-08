import { Link } from "react-router-dom"
import { ArrowRight, CheckCircle2, FileText, MessagesSquare, Paperclip, Sparkles, UserRoundCheck } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"
import { Isotipo } from "../ConsultaTributaria/Isotipo"
import { DIAS_PRUEBA, LIMITE, MEMBRESIA } from "../ConsultaTributaria/datos"
import "./home.css"

// Home: presenta el servicio nuevo de consultoría tributaria y contable y lleva al chat (/consulta-tributaria)
const PASOS = [
    { icono: MessagesSquare, titulo: "Cuéntenos su caso", texto: "En el chat, con sus documentos en PDF." },
    { icono: UserRoundCheck, titulo: "Lo analiza un especialista", texto: "Con el criterio aplicado a su empresa." },
    { icono: FileText, titulo: "Reciba su informe", texto: "Respuesta escrita en su correo, en PDF." },
]

// Ilustración del servicio: un chat de ejemplo que se arma al aparecer la sección
const ChatEjemplo = () => (
    <div className="mh-demo reveal-element delay-200 relative">
        <div aria-hidden className="absolute -inset-6 rounded-[2rem] bg-orange-500/10 blur-2xl" />
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl shadow-black/30">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
                <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-blue-200">
                    <Isotipo className="h-5 w-5" abajo="#ffffff" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                </span>
                <div className="leading-tight">
                    <p className="text-sm font-semibold text-blue-200">Asistente MHORIZON</p>
                    <p className="text-xs text-slate-500">Consultoría tributaria y contable</p>
                </div>
                <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">Ejemplo</span>
            </div>

            <div aria-hidden className="space-y-3 bg-slate-50 px-4 py-5 text-[0.84rem] leading-relaxed">
                <div className="mh-demo-paso flex items-end gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                        <Isotipo className="h-4 w-4" />
                    </span>
                    <p className="max-w-[85%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-2.5 text-blue-200">
                        ¿Cuál es su consulta? Cuéntenos qué pasó, fechas, montos y qué necesita decidir.
                    </p>
                </div>

                <div className="mh-demo-paso flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-blue-200 px-3.5 py-2.5 text-white">
                        <span className="mb-1 inline-block rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-500">
                            Consulta tributaria
                        </span>
                        <p>Recibimos una notificación del SRI por diferencias en el IVA del año pasado. ¿Qué debemos revisar y cómo respondemos?</p>
                        <p className="mt-2 flex items-center gap-1.5 border-t border-white/15 pt-2 text-[11px] text-white/75">
                            <Paperclip size={12} className="text-orange-500" /> Notificacion_SRI.pdf
                        </p>
                    </div>
                </div>

                <div className="mh-demo-paso flex items-end gap-2">
                    <span className="w-7 shrink-0" />
                    <div className="w-full max-w-[85%] overflow-hidden rounded-2xl border border-emerald-200 bg-white">
                        <p className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 size={15} className="text-emerald-600" /> Consulta recibida
                        </p>
                        <p className="px-3.5 py-2.5 text-xs text-slate-600">Un especialista revisa su caso y le envía la respuesta por escrito a su correo.</p>
                    </div>
                </div>

                <div className="mh-demo-paso flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <FileText size={18} />
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate text-xs font-semibold text-blue-200">Informe de su consulta.pdf</p>
                        <p className="text-[11px] text-slate-500">Respondida por un especialista MHORIZON</p>
                    </div>
                    <span className="rounded-md bg-orange-500 px-2 py-1 text-[11px] font-semibold text-white">PDF</span>
                </div>
            </div>
        </div>
    </div>
)

export const ConsultoriaHome = () => (
    <ScrollReveal as="section" aria-labelledby="titulo-consultoria" className="relative overflow-hidden bg-blue-200 px-5 py-20 sm:px-8 sm:py-24 md:px-12">
        <div aria-hidden className="absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden className="absolute -left-32 -top-32 h-80 w-80 rounded-full bg-orange-500/15 blur-[120px]" />

        <div className="relative mx-auto grid max-w-350 items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
            <div className="reveal-element">
                <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-white/5 px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.2em] text-orange-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" /> Nuevo servicio
                </span>
                <h2 id="titulo-consultoria" className="mt-4 text-[2rem] font-extrabold uppercase leading-[1.08] tracking-tight text-white sm:text-[2.5rem] md:text-[2.8rem]">
                    Consultoría tributaria y contable <span className="text-orange-500">resuelta por especialistas</span>
                </h2>
                <p className="mt-5 max-w-xl text-[1.08rem] font-light leading-relaxed text-white/75">
                    Envíe su caso desde nuestro chat, adjunte sus documentos y reciba en su correo una respuesta escrita, con informe en
                    PDF, preparada por el equipo de MHORIZON para su empresa.
                </p>

                <ol className="mt-8 grid gap-3 sm:grid-cols-3">
                    {PASOS.map(({ icono: Icono, titulo, texto }, i) => (
                        <li key={titulo} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                            <div className="flex items-center gap-2">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 text-orange-500">
                                    <Icono size={17} />
                                </span>
                                <span className="text-xs font-bold text-white/40">0{i + 1}</span>
                            </div>
                            <p className="mt-3 text-sm font-semibold text-white">{titulo}</p>
                            <p className="mt-0.5 text-[0.8rem] leading-snug text-white/60">{texto}</p>
                        </li>
                    ))}
                </ol>

                <div className="mt-7 inline-flex max-w-full items-center gap-3 rounded-2xl border border-orange-500/40 bg-orange-500/10 py-2.5 pl-2.5 pr-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
                        <Sparkles size={18} />
                    </span>
                    <p className="text-[0.9rem] leading-snug text-white/90">
                        <span className="font-semibold text-white">Prueba por tiempo limitado:</span> {LIMITE} consultas sin costo durante {DIAS_PRUEBA} días.
                    </p>
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <Link
                        to="/consulta-tributaria"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-white shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-[#b4560f]"
                    >
                        Hacer mi consulta <ArrowRight size={17} />
                    </Link>
                    <Link
                        to={MEMBRESIA}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-white/10"
                    >
                        Ver la Membresía
                    </Link>
                </div>
            </div>

            <ChatEjemplo />
        </div>
    </ScrollReveal>
)
