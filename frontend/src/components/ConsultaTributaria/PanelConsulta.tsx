import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, FileCheck2, MessageCircle, MessagesSquare, UserRoundCheck } from "lucide-react";
import { DIAS_PRUEBA, LIMITE, MAX_ARCHIVOS, MAX_MB, MEMBRESIA, WHATSAPP } from "./datos";

const PASOS_PROCESO = [
  {
    icono: MessagesSquare,
    titulo: "Cuéntenos su caso",
    texto: "Complete sus datos en el chat y luego escriba su consulta. Puede adjuntar sus documentos en PDF.",
  },
  {
    icono: UserRoundCheck,
    titulo: "Lo revisa un especialista",
    texto: "Nuestro equipo tributario analiza su caso y prepara una respuesta clara y aplicable.",
  },
  {
    icono: FileCheck2,
    titulo: "Recibe la respuesta por correo",
    texto: "Le llega por escrito a su correo, con un informe en PDF que puede guardar.",
  },
];

// Pasos de "cómo funciona", en una tarjeta como las del dashboard
export const ComoFunciona = () => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5">
    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Cómo funciona</p>
    <ol className="mt-4 space-y-4">
      {PASOS_PROCESO.map(({ icono: Icono, titulo, texto }, i) => (
        <li key={titulo} className="relative flex gap-3.5">
          {i < PASOS_PROCESO.length - 1 && (
            <span aria-hidden className="absolute left-[17px] top-10 h-[calc(100%-1.75rem)] w-px bg-slate-200" />
          )}
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icono size={18} />
          </span>
          <div>
            <p className="text-sm font-semibold text-navy-900">{titulo}</p>
            <p className="mt-0.5 text-[0.82rem] leading-relaxed text-slate-500">{texto}</p>
          </div>
        </li>
      ))}
    </ol>
  </div>
);

// Llamada a la membresía: misma oferta y reglas que la página /soluciones/membresia
export const TarjetaMembresia = () => (
  <div className="relative overflow-hidden rounded-2xl bg-navy-900 p-5 text-white">
    <div aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-600/25 blur-2xl" />
    <p className="relative text-xs font-semibold uppercase tracking-widest text-brand-500">Después de la prueba</p>
    <p className="relative mt-2 text-lg font-bold leading-snug">Siga con la Membresía tributaria</p>
    <p className="relative mt-2 text-[0.85rem] leading-relaxed text-white/70">
      Hasta 10 consultas tributarias o contables al mes, respondidas por escrito en 2 días hábiles. Sin penalidad por
      cancelar.
    </p>
    <div className="relative mt-4 flex items-end gap-1.5">
      <span className="text-xs text-white/50">Lanzamiento</span>
      <span className="text-2xl font-extrabold leading-none">USD 110</span>
      <span className="text-xs text-white/60">+ IVA / mes</span>
    </div>
    <Link
      to={MEMBRESIA}
      className="relative mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
    >
      Conocer la Membresía <ArrowRight size={16} />
    </Link>
  </div>
);

export const TarjetaWhatsApp = () => (
  <a
    href={WHATSAPP}
    target="_blank"
    rel="noopener noreferrer"
    className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-300"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
      <MessageCircle size={20} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-navy-900">¿Es urgente?</span>
      <span className="block text-[0.82rem] text-slate-500">Escríbanos por WhatsApp</span>
    </span>
    <ArrowRight size={16} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
  </a>
);

const PREGUNTAS = [
  {
    p: "¿Cómo funciona la prueba?",
    r: `Por tiempo limitado, cada cliente nuevo puede enviar hasta ${LIMITE} consultas sin costo durante ${DIAS_PRUEBA} días, contados desde su primera consulta. La prueba es una por persona: la reconocemos por su correo y por su celular.`,
  },
  {
    p: "¿Qué tipo de consultas puedo enviar?",
    r: "Consultas tributarias o contables de su empresa o negocio en Ecuador: impuestos, declaraciones, retenciones, facturación, notificaciones del SRI, registros contables y decisiones que tengan un efecto tributario.",
  },
  {
    p: "¿Por qué me piden tantos datos?",
    r: "La actividad de su empresa y sus ingresos definen su régimen y sus obligaciones, así que cambian la respuesta. Con su correo y su celular le enviamos la respuesta y podemos aclarar su caso si hace falta.",
  },
  {
    p: "¿Cómo recibo la respuesta?",
    r: "Por escrito, en el correo que nos indique, con un informe en PDF. Un especialista revisa cada consulta antes de enviarla. Si no la ve, revise su carpeta de correo no deseado.",
  },
  {
    p: "¿Puedo adjuntar documentos?",
    r: `Sí, hasta ${MAX_ARCHIVOS} archivos PDF de ${MAX_MB} MB cada uno: notificaciones, facturas, declaraciones o contratos que ayuden a entender su caso.`,
  },
  {
    p: "¿Qué pasa cuando termina la prueba?",
    r: "Puede seguir con la Membresía de Consultoría Tributaria: hasta 10 consultas al mes por una cuota fija. También puede escribirnos por WhatsApp.",
  },
];

export const PreguntasConsulta = () => {
  const [abierta, setAbierta] = useState<number | null>(0);
  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {PREGUNTAS.map(({ p, r }, i) => {
        const open = abierta === i;
        return (
          <div key={p}>
            <h3>
              <button
                type="button"
                id={`pregunta-${i}`}
                aria-expanded={open}
                aria-controls={`respuesta-${i}`}
                onClick={() => setAbierta(open ? null : i)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[0.95rem] font-semibold text-navy-900 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
              >
                {p}
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180 text-brand-600" : ""}`}
                />
              </button>
            </h3>
            <div
              id={`respuesta-${i}`}
              role="region"
              aria-labelledby={`pregunta-${i}`}
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600">{r}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
