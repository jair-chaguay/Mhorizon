import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Check, ChevronDown, MessagesSquare } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"
import { Consultoria, Gestion, Maletin, GraficoLupa } from "../IconosSVG"
import "./home.css"

// Home: soluciones presentadas como selector. A la izquierda los 4 servicios con la
// pregunta que resuelven; a la derecha el servicio elegido con imagen, qué incluye y
// enlace a su página. En celular se vuelve un acordeón.

interface Servicio {
  id: string
  icono: React.ReactNode
  titulo: string
  pregunta: string
  texto: string
  incluye: string[]
  imagen: string
  ruta: string
}

const SERVICIOS: Servicio[] = [
  {
    id: "consultoria",
    icono: <Consultoria className="h-6 w-6" />,
    titulo: "Consultoría empresarial",
    pregunta: "¿Necesita claridad para decidir y crecer?",
    texto:
      "Analizamos la información financiera, los procesos y los controles de su empresa para identificar riesgos, mejorar la gestión de caja y respaldar decisiones de crecimiento.",
    incluye: ["Análisis de información financiera, procesos y controles", "Identificación de riesgos y mejora de la gestión de caja", "Respaldo para decisiones de crecimiento"],
    imagen: "/images/ConsultoriaHero.webp",
    ruta: "/soluciones/consultoria-empresarial",
  },
  {
    id: "tributaria",
    icono: <Gestion className="h-6 w-6" />,
    titulo: "Estrategia y defensa tributaria",
    pregunta: "¿Una notificación del SRI o un impuesto por recuperar?",
    texto:
      "Prevenimos contingencias, resolvemos consultas, gestionamos devoluciones de impuestos y acompañamos a su empresa en procesos administrativos y controversias tributarias.",
    incluye: ["Prevención de contingencias y consultas tributarias", "Gestión de devoluciones de impuestos", "Acompañamiento en procesos administrativos y controversias"],
    imagen: "/images/HeroEstrategia.webp",
    ruta: "/soluciones/gestion-tributaria",
  },
  {
    id: "outsourcing",
    icono: <Maletin className="h-6 w-6" />,
    titulo: "Outsourcing contable, tributario y de nómina",
    pregunta: "¿Su equipo dedica demasiado tiempo a contabilidad y nómina?",
    texto:
      "Permita que su equipo se concentre en el negocio mientras MHORIZON gestiona sus procesos contables, tributarios y de nómina con controles, supervisión y reportes oportunos.",
    incluye: ["Procesos contables, tributarios y de nómina", "Controles y supervisión de cada proceso", "Reportes oportunos para su gerencia"],
    imagen: "/images/OutsourcingHero.webp",
    ruta: "/soluciones/outsourcing",
  },
  {
    id: "auditoria",
    icono: <GraficoLupa className="h-6 w-6" />,
    titulo: "Auditoría financiera",
    pregunta: "¿Necesita estados financieros auditados y confiables?",
    texto:
      "Auditamos estados financieros bajo Normas Internacionales de Auditoría y evaluamos su presentación conforme a NIIF, fortaleciendo la confianza en la información de la empresa.",
    incluye: ["Auditoría bajo Normas Internacionales de Auditoría", "Evaluación de la presentación conforme a NIIF", "Mayor confianza en la información de la empresa"],
    imagen: "/images/AuditoriaHero.webp",
    ruta: "/soluciones/auditoria",
  },
]

const Detalle = ({ s, compacto = false }: { s: Servicio; compacto?: boolean }) => (
  <div className={compacto ? "pb-6" : "mh-servicio-detalle grid h-full grid-rows-[220px_1fr] xl:grid-rows-[260px_1fr]"} key={s.id}>
    <div className={`relative overflow-hidden ${compacto ? "mb-5 h-44 rounded-xl" : "rounded-t-2xl"}`}>
      <img src={s.imagen} alt="" loading="lazy" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-blue-200/85 via-blue-200/25 to-transparent" />
      {!compacto && (
        <p className="absolute bottom-4 left-6 right-6 text-[1.05rem] font-semibold leading-snug text-white">{s.pregunta}</p>
      )}
    </div>

    <div className={compacto ? "" : "flex flex-col px-6 py-6 xl:px-8 xl:py-7"}>
      <p className="text-[0.98rem] leading-relaxed text-blue-200/75">{s.texto}</p>
      <ul className="mt-5 space-y-2.5">
        {s.incluye.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-[0.95rem] font-medium text-blue-200">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-500">
              <Check size={13} strokeWidth={3} />
            </span>
            {item}
          </li>
        ))}
      </ul>
      <div className={compacto ? "mt-6" : "mt-auto pt-7"}>
        <Link
          to={s.ruta}
          className="group inline-flex items-center gap-2 rounded-md bg-blue-200 px-5 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-md transition-colors duration-300 hover:bg-orange-500"
        >
          Conocer el servicio
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  </div>
)

export const SolucionesHome = () => {
  const [activo, setActivo] = useState(0)
  const [abierto, setAbierto] = useState<number | null>(0) // acordeón en celular
  const actual = SERVICIOS[activo]

  return (
    <section className="overflow-hidden border-b border-gray-200 bg-gray-800 py-20 md:py-24" aria-labelledby="soluciones-home-titulo">
      <ScrollReveal className="mx-auto max-w-350 px-5 sm:px-8 md:px-12">
        <div className="reveal-element mx-auto mb-12 max-w-3xl text-center md:mb-16">
          <span className="mb-2 block text-[0.85rem] font-bold uppercase tracking-[0.2em] text-orange-500">Soluciones integrales</span>
          <h2 id="soluciones-home-titulo" className="text-[2rem] font-extrabold leading-tight tracking-tight text-blue-200 sm:text-[2.5rem] md:text-[2.9rem]">
            ¿Qué necesita resolver su empresa?
          </h2>
          <p className="mt-4 text-[1.05rem] font-light leading-relaxed text-blue-200/70 sm:text-[1.1rem]">
            Combinamos experiencia tributaria, financiera, contable y de control para resolver problemas concretos, reducir riesgos y
            acompañar las decisiones de su empresa.
          </p>
        </div>

        {/* Pantallas grandes: selector + panel */}
        <div className="reveal-element delay-100 hidden gap-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-8">
          <div role="tablist" aria-label="Servicios de MHORIZON" aria-orientation="vertical" className="flex flex-col gap-3">
            {SERVICIOS.map((s, i) => {
              const sel = i === activo
              return (
                <button
                  key={s.id}
                  id={`tab-${s.id}`}
                  type="button"
                  role="tab"
                  aria-selected={sel}
                  aria-controls="panel-servicio"
                  tabIndex={sel ? 0 : -1}
                  onClick={() => setActivo(i)}
                  onMouseEnter={() => setActivo(i)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault()
                      const n = (i + (e.key === "ArrowDown" ? 1 : -1) + SERVICIOS.length) % SERVICIOS.length
                      setActivo(n)
                      document.getElementById(`tab-${SERVICIOS[n].id}`)?.focus()
                    }
                  }}
                  className={`group relative flex flex-1 cursor-pointer items-center gap-4 overflow-hidden rounded-2xl border px-5 py-5 text-left transition-all duration-300 xl:px-6 ${
                    sel
                      ? "border-blue-200 bg-blue-200 text-white shadow-xl shadow-blue-200/20"
                      : "border-slate-200 bg-white text-blue-200 hover:border-blue-200/30 hover:shadow-md"
                  }`}
                >
                  <span className={`absolute inset-y-0 left-0 w-1 transition-colors ${sel ? "bg-orange-500" : "bg-transparent"}`} />
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      sel ? "bg-white/10 text-orange-500" : "bg-gray-800 text-blue-200 group-hover:text-orange-500"
                    }`}
                  >
                    {s.icono}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[0.7rem] font-bold tracking-[0.18em] ${sel ? "text-orange-500" : "text-blue-200/40"}`}>
                      0{i + 1}
                    </span>
                    <span className="mt-0.5 block text-[1.02rem] font-bold uppercase leading-snug tracking-tight">{s.titulo}</span>
                    <span className={`mt-1 block text-sm leading-snug ${sel ? "text-white/70" : "text-blue-200/60"}`}>{s.pregunta}</span>
                  </span>
                  <ArrowRight size={18} className={`shrink-0 transition-all ${sel ? "translate-x-0 text-orange-500" : "-translate-x-1 text-blue-200/25"}`} />
                </button>
              )
            })}
          </div>

          <div
            id="panel-servicio"
            role="tabpanel"
            aria-labelledby={`tab-${actual.id}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-blue-200/5"
          >
            <Detalle s={actual} />
          </div>
        </div>

        {/* Celular y tableta: acordeón */}
        <div className="reveal-element space-y-3 lg:hidden">
          {SERVICIOS.map((s, i) => {
            const sel = abierto === i
            return (
              <div key={s.id} className={`overflow-hidden rounded-2xl border bg-white transition-shadow ${sel ? "border-blue-200/20 shadow-lg" : "border-slate-200"}`}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={sel}
                    aria-controls={`acordeon-${s.id}`}
                    onClick={() => setAbierto(sel ? null : i)}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-4 text-left sm:px-5"
                  >
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${sel ? "bg-blue-200 text-orange-500" : "bg-gray-800 text-blue-200"}`}>
                      {s.icono}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.95rem] font-bold uppercase leading-snug text-blue-200">{s.titulo}</span>
                      <span className="mt-0.5 block text-[0.83rem] leading-snug text-blue-200/60">{s.pregunta}</span>
                    </span>
                    <ChevronDown size={20} className={`shrink-0 text-blue-200/50 transition-transform duration-300 ${sel ? "rotate-180 text-orange-500" : ""}`} />
                  </button>
                </h3>
                <div id={`acordeon-${s.id}`} hidden={!sel} className="px-4 sm:px-5">
                  <Detalle s={s} compacto />
                </div>
              </div>
            )
          })}
        </div>

        {/* Si no sabe por dónde empezar */}
        <div className="reveal-element delay-200 mt-8 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-blue-200/20 bg-white/60 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center gap-4">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-500 sm:flex">
              <MessagesSquare size={20} />
            </span>
            <div>
              <p className="font-bold text-blue-200">¿No sabe por dónde empezar?</p>
              <p className="text-sm text-blue-200/65">Cuéntenos su caso en el chat de consultoría y un especialista le orienta.</p>
            </div>
          </div>
          <Link
            to="/consulta-tributaria"
            className="group inline-flex shrink-0 items-center gap-2 text-sm font-bold uppercase tracking-wider text-orange-500 transition-colors hover:text-blue-200"
          >
            Hacer mi consulta <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </ScrollReveal>
    </section>
  )
}
