import { Link } from "react-router-dom"
import { ArrowRight, Building2, Calculator, CheckCircle2, Clock3, Lock, MessagesSquare, UserRound } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"
import "./home.css"

// Home: promoción de la calculadora del Impuesto a la Renta. El cliente empieza aquí
// mismo eligiendo para quién es el cálculo y llega al simulador con esa opción marcada.

const VENTAJAS = [
  { icono: UserRound, texto: "Persona natural o sociedad" },
  { icono: CheckCircle2, texto: "Régimen general o RIMPE" },
  { icono: Clock3, texto: "Resultado en pocos minutos" },
]

const PASOS = [
  { titulo: "Elija su tipo de contribuyente", texto: "Persona natural o sociedad, general o RIMPE." },
  { titulo: "Ingrese sus valores del año", texto: "Ingresos, costos y gastos proyectados." },
  { titulo: "Revise su proyección", texto: "Base imponible, impuesto causado y valor a pagar o saldo a favor." },
]

const RESULTADOS = ["Base imponible", "Impuesto causado", "Valor a pagar o saldo a favor"]

export const CalculadoraHome = () => (
  <section id="calculadora" className="relative overflow-hidden bg-blue-200 py-20 md:py-24" aria-labelledby="calculadora-home-titulo">
    <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-orange-500/10 blur-3xl" />
    <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-40 h-[30rem] w-[30rem] rounded-full bg-white/5 blur-3xl" />

    <ScrollReveal className="relative z-10 mx-auto grid max-w-350 grid-cols-1 items-center gap-12 px-5 sm:px-8 md:px-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
      {/* Texto */}
      <div className="reveal-element min-w-0">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-orange-500/15 px-3 py-1 text-[0.75rem] font-bold uppercase tracking-[0.18em] text-orange-500">
          <Calculator size={14} /> Herramienta sin costo
        </span>
        <h2 id="calculadora-home-titulo" className="text-[2rem] font-extrabold leading-[1.1] tracking-tight text-white sm:text-[2.5rem] md:text-[2.8rem]">
          Proyecte su Impuesto a la Renta <span className="text-orange-500">antes del cierre</span>
        </h2>
        <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-gray-300 sm:text-[1.12rem]">
          Obtenga una estimación preliminar del impuesto de este año y detecte a tiempo posibles diferencias o decisiones pendientes.
        </p>

        <ul className="mt-7 flex flex-wrap gap-2.5">
          {VENTAJAS.map(({ icono: Icono, texto }) => (
            <li key={texto} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-white">
              <Icono size={15} className="text-orange-500" /> {texto}
            </li>
          ))}
        </ul>

        <ol className="mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-3">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="flex gap-4 sm:block">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-orange-500 text-sm font-extrabold text-orange-500">{i + 1}</span>
              <div>
                <p className="font-bold leading-snug text-white sm:mt-3">{p.titulo}</p>
                <p className="mt-1 text-sm leading-relaxed text-gray-400">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Inicio del cálculo */}
      <div className="reveal-element delay-200 min-w-0">
        <div className="relative mx-auto w-full max-w-125 rounded-2xl bg-white p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="absolute -right-4 -top-4 flex h-14 w-14 items-center justify-center rounded-full border-4 border-blue-200 bg-orange-500 text-white shadow-lg sm:-right-6 sm:-top-6 sm:h-16 sm:w-16">
            <Calculator size={26} />
          </div>

          <p className="text-[0.72rem] font-bold uppercase tracking-[0.18em] text-orange-500">Empiece aquí</p>
          <h3 className="mt-1 text-[1.35rem] font-extrabold leading-tight tracking-tight text-blue-200">¿Para quién es el cálculo?</h3>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { tipo: "natural", icono: UserRound, titulo: "Persona natural", texto: "Con o sin RIMPE" },
              { tipo: "juridica", icono: Building2, titulo: "Sociedad", texto: "Persona jurídica" },
            ].map(({ tipo, icono: Icono, titulo, texto }) => (
              <Link
                key={tipo}
                to={`/calculadora?tipo=${tipo}`}
                className="group flex items-center gap-3 rounded-xl border-2 border-slate-200 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-500 hover:shadow-lg sm:flex-col sm:items-start"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-800 text-blue-200 transition-colors group-hover:bg-orange-500 group-hover:text-white">
                  <Icono size={21} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-blue-200">{titulo}</span>
                  <span className="block text-xs text-slate-500">{texto}</span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-orange-500 sm:hidden" />
              </Link>
            ))}
          </div>

          {/* Lo que obtendrá (sin cifras inventadas) */}
          <div className="mt-6 rounded-xl bg-gray-800 p-4">
            <p className="mb-3 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-slate-500">Lo que obtendrá</p>
            <ul className="space-y-2.5">
              {RESULTADOS.map((r, i) => (
                <li key={r} className="flex items-center justify-between gap-3 text-sm">
                  <span className={`font-medium ${i === RESULTADOS.length - 1 ? "text-blue-200" : "text-slate-600"}`}>{r}</span>
                  <span aria-hidden className="mh-cifra-oculta h-2.5 w-20 shrink-0 rounded-full bg-slate-300/80" style={{ animationDelay: `${i * 0.25}s` }} />
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <Lock size={13} className="mt-0.5 shrink-0" /> Es una estimación preliminar y sin costo. El simulador solo le pide su correo.
          </p>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <Link to="/consulta-tributaria" className="group inline-flex items-center gap-2 text-sm font-semibold text-blue-200 transition-colors hover:text-orange-500">
              <MessagesSquare size={16} className="text-orange-500" />
              ¿Prefiere que lo revise un especialista? Haga su consulta
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </ScrollReveal>
  </section>
)
