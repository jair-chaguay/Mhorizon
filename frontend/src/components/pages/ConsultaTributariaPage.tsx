import { Helmet } from "react-helmet-async";
import { FileText, ShieldCheck, Sparkles, UserRoundCheck } from "lucide-react";
import { Header, Footer } from "..";
import { ChatConsulta } from "../ConsultaTributaria/ChatConsulta";
import { ComoFunciona, PreguntasConsulta, TarjetaMembresia, TarjetaWhatsApp } from "../ConsultaTributaria/PanelConsulta";
import { DIAS_PRUEBA, LIMITE, MAX_ARCHIVOS } from "../ConsultaTributaria/datos";
import "../ConsultaTributaria/consulta.css";

const VENTAJAS = [
  { icono: UserRoundCheck, texto: "Respondida por un especialista" },
  { icono: FileText, texto: "Respuesta por escrito con informe PDF" },
  { icono: ShieldCheck, texto: `Adjunte hasta ${MAX_ARCHIVOS} documentos` },
];

// Página pública del chat de consultoría tributaria y contable (con prueba gratis de 30 días por RUC). Las respuestas se revisan y envían
// desde la intranet (Consultorías). Estilo: el mismo del dashboard (Plus Jakarta, azul marino + naranja).
export const ConsultaTributariaPage = () => (
  <main className="consulta-tributaria bg-gray-800">
    <Helmet>
      <title>Consultoría tributaria y contable | MHORIZON</title>
      <meta
        name="description"
        content={`Envíe su consulta tributaria o contable y reciba por correo la respuesta escrita de un especialista de MHORIZON. Prueba gratis: ${DIAS_PRUEBA} días y hasta ${LIMITE} consultas.`}
      />
    </Helmet>

    <Header />

    <div className="font-intranet">
      {/* Encabezado */}
      <section className="relative overflow-hidden bg-navy-900 px-5 pb-28 pt-8 sm:px-8 sm:pt-12 md:pb-40 md:pt-16">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]"
        />
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/20 blur-3xl" />

        <div className="relative mx-auto max-w-6xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-brand-500">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            Consultoría tributaria y contable
          </span>
          <h1 className="mt-4 max-w-3xl text-[1.85rem] font-bold leading-[1.12] tracking-tight text-white sm:text-[2.5rem] md:text-[2.9rem]">
            Resuelva sus dudas tributarias y contables <span className="text-brand-500">con especialistas.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-white/70 md:text-[1.08rem]">
            Cree su usuario, cuéntenos su caso en el chat y un especialista de MHORIZON lo analiza y le envía la respuesta por
            escrito a su correo, con un criterio claro y aplicable a su empresa.
          </p>
          <ul className="mt-5 flex flex-wrap gap-1.5 sm:mt-6 sm:gap-2">
            {VENTAJAS.map(({ icono: Icono, texto }) => (
              <li
                key={texto}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[0.76rem] sm:px-3 sm:py-1.5 sm:text-[0.82rem] text-white/85"
              >
                <Icono size={15} className="text-brand-500" />
                {texto}
              </li>
            ))}
          </ul>

          <div className="mt-6 inline-flex max-w-full items-center gap-3 rounded-2xl border border-brand-500/40 bg-brand-600/10 py-2.5 pl-2.5 pr-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sparkles size={18} />
            </span>
            <p className="text-[0.88rem] leading-snug text-white/90">
              <span className="font-semibold text-white">Prueba gratis:</span> {DIAS_PRUEBA} días y hasta {LIMITE} consultas, sin tarjeta.
            </p>
          </div>
        </div>
      </section>

      {/* Chat + panel lateral */}
      <section className="relative px-4 pb-16 sm:px-8">
        <div className="mx-auto -mt-20 grid max-w-6xl gap-5 md:-mt-32 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div id="chat" className="scroll-mt-24">
            <ChatConsulta />
          </div>
          <aside className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1">
            <ComoFunciona />
            <TarjetaMembresia />
            <div className="md:col-span-2 lg:col-span-1">
              <TarjetaWhatsApp />
            </div>
          </aside>
        </div>

        <div className="mx-auto mt-14 max-w-3xl">
          <h2 className="text-center text-2xl font-bold tracking-tight text-navy-900">Preguntas frecuentes</h2>
          <p className="mb-6 mt-2 text-center text-sm text-slate-500">Lo que suelen preguntarnos antes de enviar su consulta.</p>
          <PreguntasConsulta />
          <div className="mt-8 text-center">
            <a
              href="#chat"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              Ir al chat y enviar mi consulta
            </a>
          </div>
        </div>
      </section>
    </div>

    <section className="bg-blue-200">
      <Footer />
    </section>
  </main>
);
