import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, FileCheck2, Mail, MessagesSquare, Phone, UserRoundCheck } from "lucide-react";
import { DIAS_PRUEBA, LIMITE, MAX_ARCHIVOS, MAX_MB, MEMBRESIA } from "./datos";

const PASOS_PROCESO = [
  {
    icono: MessagesSquare,
    titulo: "Cree su usuario o ingrese",
    texto: "Cree su usuario en un minuto y active 30 días gratis, o ingrese con su correo y contraseña. Complete el perfil de su empresa una sola vez y escriba su consulta.",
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

// Pasos de "cómo funciona", en una tarjeta como las del dashboard. enFila: uno al lado del otro (pantalla de acceso)
export const ComoFunciona = ({ enFila = false }: { enFila?: boolean }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5">
    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Cómo funciona</p>
    <ol className={`mt-4 ${enFila ? "grid gap-5 md:grid-cols-3 md:gap-6" : "space-y-4"}`}>
      {PASOS_PROCESO.map(({ icono: Icono, titulo, texto }, i) => (
        <li key={titulo} className="relative flex gap-3.5">
          {i < PASOS_PROCESO.length - 1 && (
            <span aria-hidden className={`absolute left-[17px] top-10 h-[calc(100%-1.75rem)] w-px bg-slate-200 ${enFila ? "md:hidden" : ""}`} />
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

// La membresía, contada como información (no como anuncio): qué es y dónde conocerla. Mismas reglas que /soluciones/membresia
export const TarjetaMembresia = () => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5">
    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Membresía tributaria</p>
    <p className="mt-2 text-[0.95rem] font-semibold leading-snug text-navy-900">Esta consulta tributaria es parte de la Membresía MHORIZON</p>
    <p className="mt-1.5 text-[0.82rem] leading-relaxed text-slate-500">
      Después de la prueba puede seguir con hasta 10 consultas al mes por una cuota fija (USD 110 + IVA), sin permanencia.
    </p>
    <Link
      to={MEMBRESIA}
      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
    >
      Qué incluye la membresía <ArrowRight size={15} />
    </Link>
  </div>
);

// Contacto directo para lo urgente: correo y teléfono como texto, igual que en el resto del sitio
export const TarjetaContacto = () => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4">
    <p className="text-sm font-semibold text-navy-900">¿Es urgente?</p>
    <p className="mt-0.5 text-[0.82rem] text-slate-500">Hable directamente con un asesor.</p>
    <ul className="mt-3 space-y-2 text-[0.85rem]">
      <li>
        <a href="tel:+593983643310" className="inline-flex items-center gap-2 font-medium text-navy-900 hover:text-brand-700">
          <Phone size={15} className="text-brand-600" aria-hidden /> +593 98 364 3310
        </a>
      </li>
      <li>
        <a href="mailto:consultores@mhorizon.com.ec" className="inline-flex items-center gap-2 font-medium text-navy-900 hover:text-brand-700">
          <Mail size={15} className="text-brand-600" aria-hidden /> consultores@mhorizon.com.ec
        </a>
      </li>
    </ul>
  </div>
);

const PREGUNTAS = [
  {
    p: "¿Cómo funciona la prueba gratis?",
    r: `Al crear su usuario se activa su prueba: ${DIAS_PRUEBA} días y hasta ${LIMITE} consultas tributarias o contables sin costo, contados desde ese momento. Es una prueba por RUC. Al terminar los ${DIAS_PRUEBA} días se desactiva sola.`,
  },
  {
    p: "¿Qué tipo de consultas puedo enviar?",
    r: "Consultas tributarias o contables de su empresa o negocio en Ecuador: impuestos, declaraciones, retenciones, facturación, notificaciones del SRI, registros contables y decisiones que tengan un efecto tributario.",
  },
  {
    p: "¿Para qué me piden mi RUC?",
    r: "El RUC identifica la membresía de su empresa: así sabemos cuántas consultas le quedan. Para ingresar al chat usa su correo y su contraseña, y con su correo y su celular le enviamos la respuesta y podemos aclarar su caso si hace falta.",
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
    r: "Su prueba se desactiva sola. Si desea seguir, un asesor de MHORIZON coordina con usted la Membresía: hasta 10 consultas al mes por una cuota fija; al pagar, se activa por los meses que elija y tiene 10 días de plazo para el siguiente pago. Las consultas de cada mes no se acumulan.",
  },
  {
    p: "¿Dónde veo mis consultas?",
    r: "En el Portal Cliente: entra con su correo y la contraseña que creó al registrarse. Ahí verá cada consulta, su estado y el informe en PDF de las que ya fueron respondidas.",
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
