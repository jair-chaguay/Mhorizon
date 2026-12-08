import { Link } from "react-router-dom"
import { ArrowRight, Building2, Calculator, Lock, MessagesSquare, UserRound } from "lucide-react"
import { ScrollReveal } from "../ScrollReveal"
import "./home.css"

// Home: promoción de la calculadora del Impuesto a la Renta. El cliente empieza aquí
// mismo eligiendo para quién es el cálculo y llega al simulador con esa opción marcada.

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
        <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-white/5 px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.2em] text-orange-500">
          <Calculator size={14} /> Herramienta sin costo
        </span>
        <h2 id="calculadora-home-titulo" className="mt-4 text-[2rem] font-extrabold uppercase leading-[1.08] tracking-tight text-white sm:text-[2.5rem] md:text-[2.8rem]">
          Proyecte su Impuesto a la Renta antes del cierre
        </h2>
        <p className="mt-5 max-w-xl text-[1.08rem] font-light leading-relaxed text-white/75">
          Obtenga en pocos minutos una estimación preliminar del impuesto de este año y detecte a tiempo posibles diferencias o
          decisiones pendientes.
        </p>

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

          <h3 className="text-[1.35rem] font-extrabold leading-tight tracking-tight text-blue-200">¿Para quién es el cálculo?</h3>
          <p className="mt-1 text-sm text-slate-500">Elija una opción y el simulador se abre listo para usted.</p>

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
            <p className="mb-3 text-sm font-bold text-blue-200">Lo que obtendrá</p>
            <ul className="space-y-2.5">
              {RESULTADOS.map((r, i) => (
                <li key={r} className="flex items-center justify-between gap-3 text-sm">
                  <span className={`font-medium ${i === RESULTADOS.length - 1 ? "text-blue-200" : "text-slate-600"}`}>{r}</span>
                  <span aria-hidden className="h-2.5 w-20 shrink-0 rounded-full bg-slate-300/70" />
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
