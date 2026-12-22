import { Helmet } from "react-helmet-async";
import { Header, Footer } from "..";
import { Consultoria } from "../ConsultaTributaria/AccesoConsulta";
import { PreguntasConsulta } from "../ConsultaTributaria/PanelConsulta";
import { DIAS_PRUEBA, LIMITE } from "../ConsultaTributaria/datos";
import "../ConsultaTributaria/consulta.css";

// Página pública del chat de consulta tributaria y contable (con prueba gratis de 30 días por RUC). Las respuestas se revisan y envían
// desde la intranet (Consultorías). Estilo: el mismo del dashboard (Plus Jakarta, azul marino + naranja).
export const ConsultaTributariaPage = () => (
  <main className="consulta-tributaria bg-gray-800">
    <Helmet>
      <title>Consulta tributaria y contable | MHORIZON</title>
      <meta
        name="description"
        content={`Envíe su consulta tributaria o contable y reciba por correo la respuesta escrita de un especialista de MHORIZON. Prueba gratis: ${DIAS_PRUEBA} días y hasta ${LIMITE} consultas.`}
      />
    </Helmet>

    <Header />

    <div className="font-intranet">
      {/* Encabezado */}
      <section className="relative overflow-hidden bg-navy-900 px-5 pb-28 pt-8 sm:px-8 sm:pt-12 md:pb-40 md:pt-16">
        <div aria-hidden className="absolute inset-0 fondo-puntos" />

        <div className="relative mx-auto max-w-6xl">
          <span className="etiqueta">Consulta tributaria y contable</span>
          <h1 className="mt-4 max-w-3xl text-[1.85rem] font-bold uppercase leading-[1.1] tracking-tight text-white sm:text-[2.4rem] md:text-[2.7rem]">
            El respaldo experto que su empresa necesita
          </h1>
          <p className="mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-white/70 md:text-[1.08rem]">
            Acceda a consultoría tributaria y contable especializada. Reciba respuestas escritas con sustento normativo, análisis y
            opinión profesional, elaboradas por nuestros especialistas y revisadas por un socio de la firma.
          </p>
        </div>
      </section>

      {/* Tarjetas de acceso (o el chat, con la sesión iniciada) y la información del servicio */}
      <section className="relative px-4 pb-16 sm:px-8">
        <div className="mx-auto -mt-20 max-w-6xl md:-mt-28">
          <Consultoria />
        </div>

        <div className="mx-auto mt-14 max-w-3xl">
          <h2 className="text-center text-2xl font-bold uppercase tracking-tight text-navy-900">Preguntas frecuentes</h2>
          <p className="mb-6 mt-2 text-center text-sm text-slate-500">Lo que suelen preguntarnos antes de enviar su consulta.</p>
          <PreguntasConsulta />
          <div className="mt-8 text-center">
            <a
              href="#chat"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              Enviar mi consulta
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
