import { Link } from "react-router-dom"
import { ArrowRight, Mail } from "lucide-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faInstagram, faLinkedinIn, faTiktok } from "@fortawesome/free-brands-svg-icons"
import { ScrollReveal } from "../ScrollReveal"

// Home: "Experiencia técnica y visión gerencial". El texto de la firma a la izquierda y
// los socios a la derecha, con foto, cargo y sus contactos a la vista.

interface Socio {
  nombre: string
  cargo: string
  foto: string
  correo: string
  linkedin: string
  redes?: { nombre: string; url: string; icono: typeof faTiktok }[]
}

const SOCIOS: Socio[] = [
  {
    nombre: "Milton Montecé Q.",
    cargo: "Partner Manager",
    foto: "/images/Milton_Montece.webp",
    correo: "mmontece@mhorizon.com.ec",
    linkedin: "https://ec.linkedin.com/in/milton-montec%C3%A9-94283029",
    redes: [
      { nombre: "TikTok", url: "https://www.tiktok.com/@milton_montece", icono: faTiktok },
      { nombre: "Instagram", url: "https://www.instagram.com/milton.montece", icono: faInstagram },
    ],
  },
  {
    nombre: "Violeta Rodriguez",
    cargo: "Tax Partner",
    foto: "/images/Violeta_Rodriguez.webp",
    correo: "vrodriguez@mhorizon.com.ec",
    linkedin: "https://ec.linkedin.com/in/violeta-rodriguez-35a658a1",
  },
]

const claseIcono =
  "flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-blue-200 transition-colors hover:border-blue-200 hover:bg-blue-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"

const TarjetaSocio = ({ s }: { s: Socio }) => (
  <article className="flex min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:flex-col">
    <div className="w-32 shrink-0 bg-[#e9ebee] sm:w-full">
      <img src={s.foto} alt={`${s.nombre}, ${s.cargo} de MHORIZON`} loading="lazy" width={298} height={338} className="h-full w-full object-cover object-top sm:aspect-[298/338] sm:h-auto" />
    </div>
    <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-6">
      <h3 className="text-[1.1rem] font-extrabold leading-tight tracking-tight text-blue-200 sm:text-[1.3rem]">{s.nombre}</h3>
      <p className="mt-1 text-sm font-semibold text-orange-500">{s.cargo}</p>

      <a
        href={`mailto:${s.correo}`}
        className="mt-3 inline-flex min-w-0 items-start gap-2 text-[0.85rem] text-slate-600 transition-colors hover:text-orange-500 sm:mt-4"
      >
        <Mail size={15} className="mt-0.5 shrink-0 text-slate-400" />
        {/* Si no cabe, corta en la arroba y no a mitad del dominio */}
        <span className="min-w-0 break-words">{s.correo.split("@")[0]}<wbr />@{s.correo.split("@")[1]}</span>
      </a>

      <div className="mt-3 flex items-center gap-2 sm:mt-auto sm:pt-5">
        <a href={s.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${s.nombre}`} className={claseIcono}>
          <FontAwesomeIcon icon={faLinkedinIn} className="h-3.5 w-3.5" />
        </a>
        {s.redes?.map((r) => (
          <a key={r.nombre} href={r.url} target="_blank" rel="noopener noreferrer" aria-label={`${r.nombre} de ${s.nombre}`} className={claseIcono}>
            <FontAwesomeIcon icon={r.icono} className="h-3.5 w-3.5" />
          </a>
        ))}
      </div>
    </div>
  </article>
)

export const EquipoHome = () => (
  <section className="bg-gray-800 py-20 md:py-24 fondo-puntos-claro" aria-labelledby="equipo-home-titulo">
    <ScrollReveal className="mx-auto grid max-w-350 grid-cols-1 gap-12 px-5 sm:px-8 md:px-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16">
      <div className="reveal-element min-w-0">
        <h2 id="equipo-home-titulo" className="text-[2rem] font-extrabold uppercase leading-[1.08] tracking-tight text-blue-200 sm:text-[2.5rem] md:text-[2.8rem]">
          Experiencia técnica y visión gerencial
        </h2>
        <p className="mt-5 max-w-xl text-[1.08rem] font-light leading-relaxed text-blue-200/75">
          Nuestro equipo combina más de dos décadas de experiencia en tributación, finanzas, contabilidad, auditoría y control para atender
          consultas recurrentes, proyectos especializados y situaciones de alta complejidad.
        </p>

        <div className="mt-8 max-w-xl border-l-4 border-orange-500 pl-5">
          <h3 className="font-bold text-blue-200">Conocimiento local y visión empresarial</h3>
          <p className="mt-2 text-[0.98rem] leading-relaxed text-blue-200/70">
            Conocemos el entorno tributario, regulatorio y empresarial ecuatoriano y lo convertimos en recomendaciones claras, aplicables y
            alineadas con los objetivos de cada organización.
          </p>
        </div>

        <Link
          to="/nosotros"
          className="group mt-8 inline-flex items-center gap-2 rounded-sm bg-blue-200 px-5 py-3 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-orange-500"
        >
          Conocer a la firma
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="reveal-element delay-200 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
        {SOCIOS.map((s) => (
          <TarjetaSocio key={s.nombre} s={s} />
        ))}
      </div>
    </ScrollReveal>
  </section>
)
