import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { isAxiosError } from "axios";
import { CheckCircle2, Clock, FileText, Loader2, MessageCircleQuestion, Paperclip, Send, X } from "lucide-react";
import { Header, Footer } from "..";
import api from "../../api/axios";
import { MAX_ARCHIVOS, MAX_MB, MEMBRESIA, WHATSAPP } from "../ConsultaTributaria/datos";
import "../ConsultaTributaria/consulta.css";

type Aclaracion = {
  pregunta: string;
  estado: "en_revision" | "respondida";
  respuesta: string | null;
  creada: string | null;
  respondida: string | null;
};

type Seguimiento = {
  numero: string;
  asunto: string | null;
  nombre: string;
  estado: "en_revision" | "respondida" | "esperando_info" | "reestructurada";
  creada: string | null;
  respondida: string | null;
  consulta: string;
  aclaraciones: Aclaracion[];
  aclaraciones_restantes: number;
  aclaraciones_max: number;
  aclaracion_hasta: string | null;
  solicitud: string | null;
  cupos: number;
  limite: number;
  nueva: { numero: string; token: string } | null;
};

const MAX_PREGUNTA = 800;
const MAX_INFO = 5000;

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" }) : "";

const mensajeError = (e: unknown, defecto: string) => {
  if (isAxiosError(e)) {
    const d = e.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const primero = d?.errors ? Object.values(d.errors)[0]?.[0] : undefined;
    if (e.response?.status === 429) return "Hizo demasiados intentos. Espere un minuto y vuelva a intentarlo.";
    return primero || d?.message || defecto;
  }
  return defecto;
};

const Tarjeta = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 ${className}`}>{children}</div>
);

const ESTADOS: Record<Seguimiento["estado"], { texto: string; clase: string }> = {
  en_revision: { texto: "En revisión", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  respondida: { texto: "Respondida", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  esperando_info: { texto: "Esperando su información", clase: "bg-brand-50 text-brand-700 ring-brand-200" },
  reestructurada: { texto: "Reestructurada", clase: "bg-slate-100 text-slate-600 ring-slate-200" },
};

// Formulario: pregunta de aclaración sobre una respuesta ya enviada
function FormAclaracion({ token, datos, onListo }: { token: string; datos: Seguimiento; onListo: (d: Seguimiento) => void }) {
  const [pregunta, setPregunta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [enviada, setEnviada] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (pregunta.trim().length < 10) return setError("Escriba su pregunta con un poco más de detalle.");
    setEnviando(true);
    setError("");
    try {
      const { data } = await api.post(`/consulta-tributaria/seguimiento/${encodeURIComponent(token)}/aclaracion`, {
        pregunta: pregunta.trim(),
      });
      setPregunta("");
      setEnviada(true);
      onListo(data as Seguimiento);
    } catch (err) {
      setError(mensajeError(err, "No pudimos enviar su pregunta. Inténtelo de nuevo."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Tarjeta>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600/10 text-brand-600">
          <MessageCircleQuestion size={20} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-navy-900">¿Tiene una duda puntual sobre la respuesta?</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Puede hacer {datos.aclaraciones_restantes === 1 ? "1 pregunta más" : `${datos.aclaraciones_restantes} preguntas`} de
            aclaración sobre esta consulta hasta el {fecha(datos.aclaracion_hasta)}. No se descuentan de sus consultas.
            Para un tema distinto, envíe una{" "}
            <Link to="/consulta-tributaria" className="font-semibold text-brand-600 underline underline-offset-2">
              consulta nueva
            </Link>
            .
          </p>
        </div>
      </div>

      {enviada && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <CheckCircle2 size={18} /> Recibimos su pregunta. Le responderemos a su correo.
        </p>
      )}

      {datos.aclaraciones_restantes > 0 && (
        <form onSubmit={enviar} className="mt-5">
          <label htmlFor="pregunta" className="text-sm font-semibold text-navy-900">
            Su pregunta
          </label>
          <textarea
            id="pregunta"
            value={pregunta}
            onChange={(e) => setPregunta(e.target.value.slice(0, MAX_PREGUNTA))}
            rows={4}
            placeholder="Ej.: ¿La retención del 100% también aplica al IVA de esa factura?"
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-[0.95rem] text-slate-800 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span>Sea breve y específico: una sola pregunta.</span>
            <span>
              {pregunta.length}/{MAX_PREGUNTA}
            </span>
          </div>
          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Enviar pregunta
          </button>
        </form>
      )}
    </Tarjeta>
  );
}

// Formulario: completar la información que pidió MHORIZON (reestructura la consulta y usa una consulta)
function FormCompletar({ token, datos, onListo }: { token: string; datos: Seguimiento; onListo: () => void }) {
  const [info, setInfo] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sinCupos = datos.cupos <= 0;

  const agregar = (lista: FileList | null) => {
    if (!lista) return;
    const nuevos = Array.from(lista);
    const malo = nuevos.find((f) => f.type !== "application/pdf" || f.size > MAX_MB * 1024 * 1024);
    if (malo) setError(`"${malo.name}": solo se aceptan PDF de hasta ${MAX_MB} MB.`);
    else setError("");
    const validos = nuevos.filter((f) => f.type === "application/pdf" && f.size <= MAX_MB * 1024 * 1024);
    setArchivos((a) => [...a, ...validos].slice(0, MAX_ARCHIVOS));
    if (input.current) input.current.value = "";
  };

  const revisar = (e: FormEvent) => {
    e.preventDefault();
    if (info.trim().length < 10) return setError("Escriba la información con un poco más de detalle.");
    setError("");
    setConfirmar(true);
  };

  const enviar = async () => {
    setEnviando(true);
    setError("");
    const fd = new FormData();
    fd.append("informacion", info.trim());
    archivos.forEach((f) => fd.append("archivos[]", f));
    try {
      await api.post(`/consulta-tributaria/seguimiento/${encodeURIComponent(token)}/completar`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onListo();
    } catch (err) {
      setConfirmar(false);
      setError(mensajeError(err, "No pudimos enviar la información. Inténtelo de nuevo."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Tarjeta>
      <h2 className="text-lg font-bold text-navy-900">Información que necesitamos</h2>
      <div className="mt-3 whitespace-pre-line rounded-xl border-l-4 border-brand-500 bg-slate-50 px-4 py-3 text-[0.93rem] leading-relaxed text-slate-700">
        {datos.solicitud}
      </div>

      {sinCupos ? (
        <div className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Ya no le quedan consultas disponibles para reestructurar esta consultoría. Puede{" "}
          <Link to={MEMBRESIA} className="font-semibold underline underline-offset-2">
            conocer la membresía
          </Link>{" "}
          o{" "}
          <a href={WHATSAPP} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">
            escribirnos por WhatsApp
          </a>
          .
        </div>
      ) : (
        <form onSubmit={revisar} className="mt-5">
          <label htmlFor="info" className="text-sm font-semibold text-navy-900">
            Su respuesta
          </label>
          <textarea
            id="info"
            value={info}
            onChange={(e) => setInfo(e.target.value.slice(0, MAX_INFO))}
            rows={7}
            placeholder="Escriba aquí los datos que le pedimos."
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-[0.95rem] text-slate-800 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
          <div className="mt-1 text-right text-xs text-slate-500">
            {info.length}/{MAX_INFO}
          </div>

          <div className="mt-3">
            <input ref={input} type="file" accept="application/pdf" multiple hidden onChange={(e) => agregar(e.target.files)} />
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={archivos.length >= MAX_ARCHIVOS}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Paperclip size={16} /> Adjuntar PDF (opcional)
            </button>
            {archivos.length > 0 && (
              <ul className="mt-2 space-y-1">
                {archivos.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-sm text-slate-700">
                    <FileText size={15} className="text-slate-400" />
                    <span className="truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setArchivos((a) => a.filter((_, j) => j !== i))}
                      className="rounded p-0.5 text-slate-400 hover:text-red-600"
                      aria-label={`Quitar ${f.name}`}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          {!confirmar ? (
            <button
              type="submit"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              <Send size={16} /> Continuar
            </button>
          ) : (
            <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4" role="alertdialog" aria-live="polite">
              <p className="text-sm leading-relaxed text-slate-800">
                Con esta información reestructuraremos su consultoría. Se contabiliza como una de sus consultas: luego de
                enviarla le quedarán <b>{datos.cupos - 1}</b> de {datos.limite}. ¿Desea enviarla?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={enviar}
                  disabled={enviando}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {enviando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Sí, enviar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmar(false)}
                  disabled={enviando}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-white"
                >
                  Revisar de nuevo
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </Tarjeta>
  );
}

// Página que abre el cliente desde el enlace de sus correos: /consulta-tributaria/seguimiento/:token
export const SeguimientoConsultaPage = () => {
  const { token = "" } = useParams();
  const [datos, setDatos] = useState<Seguimiento | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = async () => {
    setCargando(true);
    try {
      const { data } = await api.get(`/consulta-tributaria/seguimiento/${encodeURIComponent(token)}`);
      setDatos(data as Seguimiento);
      setError("");
    } catch (e) {
      setError(
        isAxiosError(e) && e.response?.status === 404
          ? "Este enlace no es válido. Revise que lo haya copiado completo desde su correo."
          : mensajeError(e, "No pudimos cargar su consulta. Inténtelo más tarde."),
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const estado = datos ? ESTADOS[datos.estado] : null;

  return (
    <main className="consulta-tributaria bg-gray-800">
      <Helmet>
        <title>Seguimiento de su consulta | MHORIZON</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <Header />

      <div className="font-intranet bg-slate-50">
        <section className="bg-navy-900 px-5 pb-24 pt-10 sm:px-8">
          <div className="mx-auto max-w-3xl">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-brand-500">Consultoría tributaria y contable</span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {datos ? `Su consulta ${datos.numero}` : "Su consulta"}
            </h1>
            {datos?.asunto && <p className="mt-1 text-white/70">{datos.asunto}</p>}
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-8">
          <div className="mx-auto -mt-16 grid max-w-3xl gap-5">
            {cargando && !datos && (
              <Tarjeta className="flex items-center gap-3 text-slate-600">
                <Loader2 className="animate-spin" size={20} /> Cargando su consulta…
              </Tarjeta>
            )}

            {error && !datos && (
              <Tarjeta>
                <p className="text-slate-700">{error}</p>
                <Link to="/consulta-tributaria" className="mt-4 inline-block font-semibold text-brand-600 underline underline-offset-2">
                  Ir a la consultoría
                </Link>
              </Tarjeta>
            )}

            {datos && estado && (
              <>
                <Tarjeta>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-slate-700">
                      Hola{datos.nombre ? `, ${datos.nombre}` : ""}. Enviada el {fecha(datos.creada)}
                      {datos.respondida ? ` · respondida el ${fecha(datos.respondida)}` : ""}.
                    </p>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${estado.clase}`}>{estado.texto}</span>
                  </div>
                  <details className="mt-4 group">
                    <summary className="cursor-pointer text-sm font-semibold text-navy-900">Ver mi consulta</summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{datos.consulta}</p>
                  </details>
                </Tarjeta>

                {datos.estado === "en_revision" && (
                  <Tarjeta className="flex items-start gap-3 text-slate-700">
                    <Clock className="mt-0.5 shrink-0 text-amber-600" size={20} />
                    <p>Un especialista está revisando su consulta. Le enviaremos la respuesta a su correo.</p>
                  </Tarjeta>
                )}

                {datos.estado === "reestructurada" && (
                  <Tarjeta className="flex items-start gap-3 text-slate-700">
                    <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={20} />
                    <p>
                      Recibimos la información que le pedimos y reestructuramos su consultoría
                      {datos.nueva ? (
                        <>
                          {" "}como la consulta{" "}
                          <Link
                            to={`/consulta-tributaria/seguimiento/${datos.nueva.token}`}
                            className="font-semibold text-brand-600 underline underline-offset-2"
                          >
                            {datos.nueva.numero}
                          </Link>
                        </>
                      ) : null}
                      . Le enviaremos la respuesta a su correo.
                    </p>
                  </Tarjeta>
                )}

                {datos.estado === "esperando_info" && <FormCompletar token={token} datos={datos} onListo={() => void cargar()} />}

                {datos.aclaraciones.length > 0 && (
                  <Tarjeta>
                    <h2 className="text-lg font-bold text-navy-900">Sus aclaraciones</h2>
                    <ol className="mt-4 space-y-5">
                      {datos.aclaraciones.map((a, i) => (
                        <li key={i} className="border-l-2 border-slate-200 pl-4">
                          <p className="text-sm font-semibold text-navy-900">{a.pregunta}</p>
                          {a.respuesta ? (
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{a.respuesta}</p>
                          ) : (
                            <p className="mt-2 flex items-center gap-2 text-sm text-amber-700">
                              <Clock size={15} /> En revisión: le responderemos a su correo.
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </Tarjeta>
                )}

                {datos.estado === "respondida" &&
                  (datos.aclaraciones_restantes > 0 ? (
                    <FormAclaracion token={token} datos={datos} onListo={setDatos} />
                  ) : (
                    <Tarjeta className="text-sm text-slate-600">
                      Ya no es posible hacer aclaraciones sobre esta consulta. Para un tema nuevo, envíe una{" "}
                      <Link to="/consulta-tributaria" className="font-semibold text-brand-600 underline underline-offset-2">
                        consulta nueva
                      </Link>
                      .
                    </Tarjeta>
                  ))}
              </>
            )}
          </div>
        </section>
      </div>

      <section className="bg-blue-200">
        <Footer />
      </section>
    </main>
  );
};
