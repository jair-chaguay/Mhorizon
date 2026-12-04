import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import axios from "axios";
import { Paperclip, Send, X, FileText, Loader2 } from "lucide-react";
import api from "../../api/axios";
import { Header, Footer } from "..";

type Campo = "nombres" | "correo" | "telefono" | "cargo" | "empresa";
type Mensaje = { de: "bot" | "usuario"; texto: string; archivos?: string[] };
type Paso = {
  campo: Campo;
  pregunta: string;
  tipo: string;
  placeholder: string;
  validar: (v: string) => string | null;
};

const LIMITE = 2;
const MAX_ARCHIVOS = 5;
const MAX_MB = 10;

const PASOS: Paso[] = [
  {
    campo: "nombres",
    pregunta: "Hola, soy el asistente tributario de MHORIZON. Para empezar, ¿cuáles son sus nombres y apellidos?",
    tipo: "text",
    placeholder: "Ej.: María Fernanda López Pérez",
    validar: (v) => (v.trim().split(/\s+/).length < 2 ? "Escriba al menos un nombre y un apellido." : null),
  },
  {
    campo: "correo",
    pregunta: "Gracias, {nombre}. ¿A qué correo electrónico le enviamos la respuesta?",
    tipo: "email",
    placeholder: "nombre@empresa.com",
    validar: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : "Ese correo no parece válido."),
  },
  {
    campo: "telefono",
    pregunta: "¿Cuál es su número de teléfono?",
    tipo: "tel",
    placeholder: "Ej.: 0991234567",
    validar: (v) => (/^[0-9+\s()-]{7,20}$/.test(v.trim()) ? null : "Escriba un número válido (mínimo 7 dígitos)."),
  },
  {
    campo: "cargo",
    pregunta: "¿Qué cargo ocupa en su empresa?",
    tipo: "text",
    placeholder: "Ej.: Gerente financiero",
    validar: (v) => (v.trim().length < 2 ? "Escriba su cargo." : null),
  },
  {
    campo: "empresa",
    pregunta: "¿En qué empresa trabaja?",
    tipo: "text",
    placeholder: "Nombre de la empresa",
    validar: (v) => (v.trim().length < 2 ? "Escriba el nombre de la empresa." : null),
  },
];

const PASO_CONSULTA = PASOS.length; // 5
const PASO_FIN = PASOS.length + 1;  // 6

const PREGUNTA_CONSULTA =
  "Perfecto. Ahora escriba su consulta tributaria con el mayor detalle posible. " +
  `Si tiene documentos que la acompañen, puede adjuntar hasta ${MAX_ARCHIVOS} PDF (máx. ${MAX_MB} MB cada uno).`;

const MSG_LIMITE =
  `Este correo ya usó sus ${LIMITE} consultas gratuitas. ` +
  "Si necesita más asesoría, conozca nuestra Membresía o escríbanos por WhatsApp.";

const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? "";
const textoRestantes = (r: number) =>
  r === 1 ? "1 consulta gratuita disponible" : `${r} consultas gratuitas disponibles`;

export const ConsultaTributariaPage = () => {
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ de: "bot", texto: PASOS[0].pregunta }]);
  const [paso, setPaso] = useState(0);
  const [datos, setDatos] = useState<Record<Campo, string>>({
    nombres: "", correo: "", telefono: "", cargo: "", empresa: "",
  });
  const [entrada, setEntrada] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [restantes, setRestantes] = useState<number | null>(null);

  const chatRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensajes, escribiendo]);

  const decir = async (texto: string) => {
    setEscribiendo(true);
    await new Promise((r) => setTimeout(r, 550));
    setEscribiendo(false);
    setMensajes((m) => [...m, { de: "bot", texto }]);
  };

  const consultarRestantes = async (correo: string): Promise<number | null> => {
    try {
      const { data } = await api.post("/consulta-tributaria/verificar", { correo });
      return typeof data.restantes === "number" ? data.restantes : null;
    } catch {
      return null; // si falla, se sigue; el servidor igual controla el límite al enviar
    }
  };

  const agregarArchivos = (lista: FileList | null) => {
    if (!lista) return;
    const nuevos = [...archivos];
    setError(null);
    for (const f of Array.from(lista)) {
      if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
        setError(`"${f.name}" no es un PDF.`);
        continue;
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        setError(`"${f.name}" pesa más de ${MAX_MB} MB.`);
        continue;
      }
      if (nuevos.length >= MAX_ARCHIVOS) {
        setError(`Puede adjuntar máximo ${MAX_ARCHIVOS} archivos.`);
        break;
      }
      nuevos.push(f);
    }
    setArchivos(nuevos);
    if (fileRef.current) fileRef.current.value = "";
  };

  const responderDato = async (valor: string) => {
    const p = PASOS[paso];
    const err = p.validar(valor);
    if (err) return setError(err);

    setError(null);
    setEntrada("");
    setMensajes((m) => [...m, { de: "usuario", texto: valor }]);
    const nuevos = { ...datos, [p.campo]: p.campo === "correo" ? valor.toLowerCase() : valor };
    setDatos(nuevos);
    setOcupado(true);

    try {
      if (p.campo === "correo") {
        const r = await consultarRestantes(nuevos.correo);
        if (r === 0) {
          setRestantes(0);
          await decir(MSG_LIMITE);
          setPaso(PASO_FIN);
          return;
        }
        if (r !== null) {
          setRestantes(r);
          await decir(`Este correo tiene ${textoRestantes(r)}.`);
        }
      }
      const siguiente = paso + 1;
      await decir(
        siguiente < PASOS.length
          ? PASOS[siguiente].pregunta.replace("{nombre}", primerNombre(nuevos.nombres))
          : PREGUNTA_CONSULTA
      );
      setPaso(siguiente);
    } finally {
      setOcupado(false);
    }
  };

  const enviarConsulta = async (valor: string) => {
    if (valor.length < 10) return setError("Describa su consulta con un poco más de detalle (mínimo 10 caracteres).");

    setError(null);
    setOcupado(true);
    setMensajes((m) => [...m, { de: "usuario", texto: valor, archivos: archivos.map((a) => a.name) }]);

    const fd = new FormData();
    (Object.keys(datos) as Campo[]).forEach((k) => fd.append(k, datos[k]));
    fd.append("consulta", valor);
    archivos.forEach((a) => fd.append("archivos[]", a));

    try {
      const { data } = await api.post("/consulta-tributaria", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setEntrada("");
      setArchivos([]);
      setRestantes(data.restantes);
      await decir(
        `Gracias, ${primerNombre(datos.nombres)}. Recibimos su consulta (N.º ${data.consulta_id}). ` +
        `Su consulta será respondida en breve mediante su correo electrónico ${datos.correo}. ` +
        (data.restantes > 0
          ? `Le queda ${textoRestantes(data.restantes)}.`
          : "Con esta usó todas sus consultas gratuitas.")
      );
      setPaso(PASO_FIN);
    } catch (e) {
      setMensajes((m) => m.slice(0, -1)); // se quita el mensaje para que pueda reintentar
      if (axios.isAxiosError(e) && e.response) {
        const { status, data } = e.response;
        if (status === 403) {
          setRestantes(0);
          await decir(MSG_LIMITE);
          setPaso(PASO_FIN);
        } else if (status === 422 && data?.errors) {
          setError(String(Object.values(data.errors).flat()[0]));
        } else if (status === 413) {
          setError("Los archivos pesan demasiado. Intente con menos archivos o más livianos.");
        } else if (status === 429) {
          setError("Demasiados intentos. Espere un minuto y vuelva a intentar.");
        } else {
          setError("No pudimos enviar su consulta. Intente de nuevo.");
        }
      } else {
        setError("No hay conexión. Revise su internet e intente de nuevo.");
      }
    } finally {
      setOcupado(false);
    }
  };

  const enviar = () => {
    if (ocupado || escribiendo) return;
    const valor = entrada.trim();
    if (paso < PASO_CONSULTA) responderDato(valor);
    else if (paso === PASO_CONSULTA) enviarConsulta(valor);
  };

  const otraConsulta = async () => {
    setPaso(PASO_CONSULTA);
    await decir(PREGUNTA_CONSULTA);
  };

  const bloqueado = ocupado || escribiendo;

  return (
    <main>
      <Helmet>
        <title>Consulta tributaria gratuita | MHORIZON</title>
        <meta
          name="description"
          content={`Envíe su consulta tributaria y reciba la respuesta de nuestros especialistas. ${LIMITE} consultas gratuitas.`}
        />
      </Helmet>

      <Header />

      <section className="bg-gray-800 px-4 py-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-center text-3xl font-extrabold text-navy-900 md:text-4xl">
            Consulta tributaria <span className="text-brand-600">gratuita</span>
          </h1>
          <p className="texto-desc mx-auto mt-3 max-w-xl text-center text-navy-800/80">
            Responda unas preguntas y cuéntenos su caso. Tiene {LIMITE} consultas sin costo.
          </p>

          <div className="mt-8 overflow-hidden rounded-2xl border border-navy-50 bg-white shadow-xl">
            {/* Cabecera */}
            <div className="flex items-center gap-3 bg-navy-900 px-5 py-4 text-white">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 font-bold">M</div>
              <div className="flex-1">
                <p className="font-semibold leading-tight">Asistente tributario</p>
                <p className="text-xs text-white/70">{escribiendo ? "escribiendo..." : "en línea"}</p>
              </div>
              {restantes !== null && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                  {restantes} de {LIMITE} disponibles
                </span>
              )}
            </div>

            {/* Mensajes */}
            <div ref={chatRef} className="h-[55vh] min-h-[360px] space-y-3 overflow-y-auto bg-navy-50/40 p-4 md:p-6">
              {mensajes.map((m, i) => (
                <div key={i} className={`flex ${m.de === "usuario" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${m.de === "usuario"
                        ? "rounded-br-sm bg-brand-600 text-white"
                        : "rounded-bl-sm bg-white text-navy-900"
                      }`}
                  >
                    {m.texto}
                    {m.archivos && m.archivos.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-white/30 pt-2">
                        {m.archivos.map((a) => (
                          <li key={a} className="flex items-center gap-1 text-xs opacity-90">
                            <FileText size={14} /> {a}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
              {escribiendo && (
                <div className="flex justify-start">
                  <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-navy-700/50" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-navy-700/50 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-navy-700/50 [animation-delay:300ms]" />
                  </div>
                </div>
              )}
            </div>

            {/* Zona de escritura */}
            <div className="border-t border-navy-50 bg-white p-3 md:p-4">
              {error && <p className="mb-2 text-sm text-red-600">{error}</p>}

              {paso < PASO_CONSULTA && (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    enviar();
                  }}
                >
                  <input
                    key={paso}
                    autoFocus={paso > 0}
                    type={PASOS[paso].tipo}
                    value={entrada}
                    onChange={(e) => setEntrada(e.target.value)}
                    placeholder={PASOS[paso].placeholder}
                    disabled={bloqueado}
                    className="flex-1 rounded-xl border border-navy-50 px-4 py-3 text-sm outline-none focus:border-brand-500 disabled:bg-gray-800"
                  />
                  <button
                    type="submit"
                    disabled={bloqueado || !entrada.trim()}
                    className="flex items-center justify-center rounded-xl bg-brand-600 px-4 text-white transition hover:bg-brand-700 disabled:opacity-50"
                    aria-label="Enviar"
                  >
                    <Send size={18} />
                  </button>
                </form>
              )}

              {paso === PASO_CONSULTA && (
                <div className="space-y-2">
                  <textarea
                    autoFocus
                    rows={4}
                    value={entrada}
                    onChange={(e) => setEntrada(e.target.value)}
                    placeholder="Escriba aquí su consulta tributaria..."
                    disabled={bloqueado}
                    maxLength={5000}
                    className="w-full resize-none rounded-xl border border-navy-50 px-4 py-3 text-sm outline-none focus:border-brand-500 disabled:bg-gray-800"
                  />

                  {archivos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {archivos.map((a, i) => (
                        <span key={a.name + i} className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs text-brand-700">
                          <FileText size={14} />
                          <span className="max-w-[160px] truncate">{a.name}</span>
                          <button
                            type="button"
                            onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}
                            disabled={bloqueado}
                            aria-label={`Quitar ${a.name}`}
                          >
                            <X size={14} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      hidden
                      onChange={(e) => agregarArchivos(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={bloqueado || archivos.length >= MAX_ARCHIVOS}
                      className="flex items-center gap-2 rounded-xl border border-navy-50 px-3 py-2 text-sm text-navy-800 transition hover:border-brand-500 disabled:opacity-50"
                    >
                      <Paperclip size={16} /> Adjuntar PDF ({archivos.length}/{MAX_ARCHIVOS})
                    </button>
                    <button
                      type="button"
                      onClick={enviar}
                      disabled={bloqueado || entrada.trim().length < 10}
                      className="flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                    >
                      {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                      {ocupado ? "Enviando..." : "Enviar consulta"}
                    </button>
                  </div>

                  <p className="text-[11px] text-navy-800/60">
                    Al enviar acepta nuestra{" "}
                    <Link to="/politicas-de-privacidad" className="underline">
                      política de privacidad
                    </Link>
                    .
                  </p>
                </div>
              )}

              {paso === PASO_FIN && (
                <div className="flex flex-wrap items-center justify-center gap-3 py-1">
                  {restantes !== null && restantes > 0 ? (
                    <button
                      type="button"
                      onClick={otraConsulta}
                      disabled={bloqueado}
                      className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      Hacer otra consulta
                    </button>
                  ) : (
                    <Link
                      to="/soluciones/membresia"
                      className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                    >
                      Conocer la Membresía
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-blue-200">
        <Footer />
      </section>
    </main>
  );
};