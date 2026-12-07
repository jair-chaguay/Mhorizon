import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  CloudUpload,
  FileText,
  LoaderCircle,
  Lock,
  MessageCircle,
  Paperclip,
  Pencil,
  RotateCcw,
  SendHorizontal,
  X,
} from "lucide-react";
import api from "../../api/axios";
import { Isotipo } from "./Isotipo";
import {
  CAMPOS,
  CONSEJOS,
  DIAS_PRUEBA,
  LIMITE,
  MAX_ARCHIVOS,
  MAX_CONSULTA,
  MAX_MB,
  MEMBRESIA,
  MIN_CONSULTA,
  TIPOS,
  VACIO,
  WHATSAPP,
  errorDe,
  fechaCorta,
  fechaLarga,
  guardarDatos,
  leerGuardados,
  numeroConsulta,
  primerNombre,
  sugerirCorreo,
  tamanoLegible,
  textoRestantes,
  type Campo,
  type Datos,
  type DefCampo,
  type Tipo,
} from "./datos";

type Adjunto = { nombre: string; tamano: number };
type Variante = "agotada" | "vencida";
type Pregunta = Campo | "tipo";
type Mensaje =
  | { id: number; de: "bot"; texto: string }
  | { id: number; de: "usuario"; texto: string; campo?: Pregunta; archivos?: Adjunto[] }
  | { id: number; de: "datos"; datos: Datos }
  | { id: number; de: "exito"; numero: string; correo: string }
  | { id: number; de: "limite"; correo: string; variante: Variante; vence: string | null };

// datos = el asistente pregunta un dato · espera = está respondiendo y no hay nada que llenar
type Fase = "retorno" | "datos" | "espera" | "consulta" | "fin";
type Prueba = { restantes: number; limite: number; vence: string | null };
type Estado = Prueba & { estado: "nuevo" | "activa" | "agotada" | "vencida" | "conflicto"; message?: string };

let contador = 0;
const nuevoId = () => ++contador;

const sinMovimiento = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const ETAPAS = ["Sus datos", "Su consulta", "Enviada"];
const PASO_TIPO = CAMPOS.length; // después de los datos se pregunta el tipo de consulta
const TOTAL_PREGUNTAS = CAMPOS.length + 1;

const DEF_TIPO: DefCampo = {
  campo: "ingresos", // no se usa: el tipo va aparte
  etiqueta: "Tipo de consulta",
  pregunta: "¿Su consulta es tributaria, contable o ambas?",
  falta: "Debe elegir el tipo de consulta para continuar.",
  opciones: TIPOS.map((t) => t.texto),
};

const PREGUNTA_CONSULTA =
  "Ahora cuéntenos su consulta con el mayor detalle posible: qué pasó, fechas, montos y qué necesita decidir. " +
  `Si tiene documentos, adjunte hasta ${MAX_ARCHIVOS} PDF de ${MAX_MB} MB cada uno.`;

const ETIQUETA_CORTA: Record<Campo, string> = {
  nombres: "Nombre",
  correo: "Correo",
  telefono: "Celular",
  empresa: "Empresa",
  cargo: "Cargo",
  actividad_economica: "Actividad",
  ingresos: "Ingresos",
};

const textoTipo = (t: Tipo) => (t === "tributaria_contable" ? "Consulta tributaria y contable" : `Consulta ${t}`);
const textoPrueba = (r: Estado, nombre: string) =>
  r.estado === "activa"
    ? `Perfecto, ${nombre}. Le quedan ${r.restantes} de ${r.limite} consultas de su prueba${r.vence ? `, hasta el ${fechaLarga(r.vence)}` : ""}.`
    : `Perfecto, ${nombre}. Su prueba incluye ${LIMITE} consultas durante ${DIAS_PRUEBA} días, contados desde su primera consulta.`;

// ------------------------------------------------------------------ Piezas visuales

const Avatar = () => (
  <div
    aria-hidden
    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)]"
  >
    <Isotipo className="h-[18px] w-[18px]" />
  </div>
);

const BurbujaBot = ({ children, sinAvatar = false }: { children: ReactNode; sinAvatar?: boolean }) => (
  <div className="flex items-end gap-2.5 animate-[aparecer_.25s_ease-out]">
    {sinAvatar ? <div className="w-8 shrink-0" /> : <Avatar />}
    <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-[0.92rem] leading-relaxed text-navy-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:max-w-[80%]">
      {children}
    </div>
  </div>
);

const BotonPrincipal = ({ children, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    {...props}
    className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none ${className}`}
  >
    {children}
  </button>
);

const claseSecundario =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-navy-900 transition hover:border-brand-500 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50";

const claseOpcion =
  "cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm font-medium text-navy-900 transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50";

// ------------------------------------------------------------------ Componente

export const ChatConsulta = () => {
  const guardados = useRef<Datos | null>(leerGuardados());

  const [mensajes, setMensajes] = useState<Mensaje[]>(() => [
    {
      id: nuevoId(),
      de: "bot",
      texto: guardados.current
        ? `Hola de nuevo, ${primerNombre(guardados.current.nombres)}. Tenemos guardados sus datos (${guardados.current.correo}). ¿Continuamos con ellos?`
        : CAMPOS[0].pregunta,
    },
  ]);
  const [fase, setFase] = useState<Fase>(guardados.current ? "retorno" : "datos");
  const [paso, setPaso] = useState(0);
  const [editando, setEditando] = useState<Pregunta | null>(null);
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [agotado, setAgotado] = useState(false);

  const [entrada, setEntrada] = useState("");
  const [sugerencia, setSugerencia] = useState<string | null>(null);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [progresoEnvio, setProgresoEnvio] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const chatRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const interactuo = useRef(false);
  const sugerenciaVista = useRef(false);
  // Tras resolver un conflicto de correo/celular, falta repetir la pregunta en la que iba
  const preguntaPendiente = useRef(false);

  const bloqueado = ocupado || escribiendo;
  const actual: Pregunta = editando ?? (paso < PASO_TIPO ? CAMPOS[paso].campo : "tipo");
  const def: DefCampo = actual === "tipo" ? DEF_TIPO : CAMPOS.find((c) => c.campo === actual)!;
  const preguntando = (fase === "datos" || editando !== null) && fase !== "espera";

  // Baja el chat (solo el chat, no la página) cuando llega un mensaje
  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: sinMovimiento() ? "auto" : "smooth" });
  }, [mensajes, escribiendo]);

  // Devuelve el foco al campo cuando el asistente termina (no al cargar, para no abrir el teclado del celular)
  useEffect(() => {
    if (interactuo.current && !bloqueado) campoRef.current?.focus({ preventScroll: true });
  }, [bloqueado, fase, paso, editando]);

  const agregar = (m: Mensaje) => setMensajes((prev) => [...prev, m]);
  const pausa = (ms: number) => new Promise((r) => setTimeout(r, sinMovimiento() ? 150 : ms));

  const decir = async (texto: string) => {
    setEscribiendo(true);
    await pausa(550);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "bot", texto });
  };

  const preguntar = async (n: number, d: Datos) => {
    if (n < PASO_TIPO) await decir(CAMPOS[n].pregunta.replace("{nombre}", primerNombre(d.nombres)));
    else await decir(DEF_TIPO.pregunta);
    setPaso(n);
  };

  // Estado de la prueba (el servidor reconoce a la persona por correo o por celular)
  const verificar = async (d: Datos): Promise<Estado | null> => {
    try {
      const { data } = await api.post("/consulta-tributaria/verificar", { correo: d.correo, telefono: d.telefono });
      return typeof data?.estado === "string" ? (data as Estado) : null;
    } catch {
      return null; // si falla se sigue: el servidor igual controla todo al enviar
    }
  };

  const mostrarLimite = async (correo: string, variante: Variante, vence: string | null) => {
    setPrueba((p) => (p ? { ...p, restantes: 0 } : { restantes: 0, limite: LIMITE, vence }));
    setAgotado(true);
    setEditando(null);
    setFase("espera");
    setEscribiendo(true);
    await pausa(600);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "limite", correo, variante, vence });
    setFase("fin");
  };

  // Revisa la prueba con correo y celular. Devuelve false si no se puede seguir.
  const revisarPrueba = async (d: Datos, anunciar: boolean): Promise<boolean> => {
    const r = await verificar(d);
    if (!r) return true;
    if (r.estado === "conflicto") {
      await decir(`${r.message ?? "Este celular ya está registrado con otro correo."} Escriba ese correo o corrija su celular.`);
      preguntaPendiente.current = true;
      setEditando("correo");
      setEntrada("");
      return false;
    }
    if (r.estado === "agotada" || r.estado === "vencida") {
      await mostrarLimite(d.correo, r.estado, r.vence);
      return false;
    }
    setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence });
    if (anunciar) await decir(textoPrueba(r, primerNombre(d.nombres)));
    return true;
  };

  // ---------------------------------------------------------------- Respuestas a las preguntas

  const responder = async (crudo: string) => {
    interactuo.current = true;
    if (bloqueado) return;

    // Tipo de consulta (se elige con un botón)
    if (actual === "tipo") {
      const t = TIPOS.find((x) => x.texto === crudo);
      if (!t) return setError(DEF_TIPO.falta);
      setError(null);
      setTipo(t.id);
      if (editando) {
        setMensajes((prev) => prev.map((m) => (m.de === "usuario" && m.campo === "tipo" ? { ...m, texto: textoTipo(t.id) } : m)));
        setEditando(null);
        return;
      }
      agregar({ id: nuevoId(), de: "usuario", texto: textoTipo(t.id), campo: "tipo" });
      setFase("espera");
      await decir(PREGUNTA_CONSULTA);
      setFase("consulta");
      return;
    }

    const campo = actual as Campo;
    const valor = campo === "correo" ? crudo.trim().toLowerCase() : crudo.trim().replace(/\s+/g, " ");
    const err = errorDe(def, valor);
    if (err) return setError(err);

    // Aviso amable para dominios mal escritos; si insiste, se acepta tal cual
    if (campo === "correo" && !sugerenciaVista.current) {
      const s = sugerirCorreo(valor);
      if (s) {
        sugerenciaVista.current = true;
        return setSugerencia(s);
      }
    }

    setError(null);
    setSugerencia(null);
    sugerenciaVista.current = false;
    setEntrada("");
    const nuevos = { ...datos, [campo]: valor };
    setDatos(nuevos);
    setOcupado(true);

    try {
      // Corrección de un dato ya dado: se cambia la burbuja y se sigue donde iba
      if (editando) {
        setMensajes((prev) => prev.map((m) => (m.de === "usuario" && m.campo === campo ? { ...m, texto: valor } : m)));
        setEditando(null);
        const yaTieneAmbos = paso > CAMPOS.findIndex((c) => c.campo === "telefono");
        if ((campo === "correo" || campo === "telefono") && yaTieneAmbos) {
          const ok = await revisarPrueba(nuevos, preguntaPendiente.current);
          if (!ok) return;
        }
        if (preguntaPendiente.current) {
          preguntaPendiente.current = false;
          if (fase === "datos") await preguntar(paso, nuevos);
        }
        return;
      }

      agregar({ id: nuevoId(), de: "usuario", texto: valor, campo });
      setFase("espera");

      // Con correo y celular ya se sabe si puede usar la prueba
      if (campo === "telefono") {
        const ok = await revisarPrueba(nuevos, true);
        if (!ok) {
          setPaso(paso + 1);
          setFase((f) => (f === "fin" ? f : "datos"));
          return;
        }
      }

      await preguntar(paso + 1, nuevos);
      setFase("datos");
    } finally {
      setOcupado(false);
    }
  };

  const empezarEdicion = (campo: Pregunta) => {
    interactuo.current = true;
    setError(null);
    setSugerencia(null);
    sugerenciaVista.current = false;
    setEditando(campo);
    setEntrada(campo === "tipo" ? "" : datos[campo]);
  };

  const cancelarEdicion = () => {
    setEditando(null);
    setError(null);
    setSugerencia(null);
    setEntrada("");
  };

  // ---------------------------------------------------------------- Persona que vuelve

  const continuarGuardados = async () => {
    const d = guardados.current;
    if (!d) return;
    interactuo.current = true;
    setOcupado(true);
    setDatos(d);
    agregar({ id: nuevoId(), de: "datos", datos: d });
    setFase("espera");
    try {
      const r = await verificar(d);
      if (r?.estado === "conflicto") {
        await decir(`${r.message} Revisemos sus datos.`);
        return usarOtrosDatos(false);
      }
      if (r?.estado === "agotada" || r?.estado === "vencida") return mostrarLimite(d.correo, r.estado, r.vence);
      if (r) {
        setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence });
        await decir(textoPrueba(r, primerNombre(d.nombres)));
      }
      await preguntar(PASO_TIPO, d);
      setFase("datos");
    } finally {
      setOcupado(false);
    }
  };

  const usarOtrosDatos = async (conBurbuja = true) => {
    interactuo.current = true;
    guardados.current = null;
    if (conBurbuja) agregar({ id: nuevoId(), de: "usuario", texto: "Usar otros datos" });
    setDatos(VACIO);
    setFase("espera");
    await decir("Claro. ¿Cuáles son sus nombres y apellidos?");
    setPaso(0);
    setFase("datos");
  };

  // ---------------------------------------------------------------- Archivos

  const agregarArchivos = (lista: FileList | null) => {
    if (!lista || lista.length === 0) return;
    const nuevos = [...archivos];
    const problemas: string[] = [];
    for (const f of Array.from(lista)) {
      if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
        problemas.push(`"${f.name}" no es un PDF`);
      } else if (f.size > MAX_MB * 1024 * 1024) {
        problemas.push(`"${f.name}" pesa más de ${MAX_MB} MB`);
      } else if (nuevos.some((a) => a.name === f.name && a.size === f.size)) {
        problemas.push(`"${f.name}" ya está adjunto`);
      } else if (nuevos.length >= MAX_ARCHIVOS) {
        problemas.push(`solo se permiten ${MAX_ARCHIVOS} archivos`);
        break;
      } else {
        nuevos.push(f);
      }
    }
    setArchivos(nuevos);
    setError(problemas.length ? `No se adjuntó: ${problemas.join("; ")}.` : null);
    if (archivoRef.current) archivoRef.current.value = "";
  };

  // ---------------------------------------------------------------- Envío de la consulta

  const enviarConsulta = async () => {
    interactuo.current = true;
    if (bloqueado) return;
    const valor = entrada.trim();
    if (!valor) return setError("Debe escribir su consulta para continuar.");
    if (valor.length < MIN_CONSULTA)
      return setError(`Describa su consulta con más detalle para que el especialista pueda analizarla (mínimo ${MIN_CONSULTA} caracteres).`);
    if (!tipo) return setError(DEF_TIPO.falta);

    setError(null);
    setOcupado(true);
    setProgresoEnvio(archivos.length ? 0 : null);

    const fd = new FormData();
    (Object.keys(datos) as Campo[]).forEach((k) => fd.append(k, datos[k]));
    fd.append("tipo", tipo);
    fd.append("consulta", valor);
    archivos.forEach((a) => fd.append("archivos[]", a));

    try {
      const { data } = await api.post("/consulta-tributaria", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => {
          if (archivos.length && e.total) setProgresoEnvio(Math.round((e.loaded / e.total) * 100));
        },
      });
      agregar({ id: nuevoId(), de: "usuario", texto: valor, archivos: archivos.map((a) => ({ nombre: a.name, tamano: a.size })) });
      setEntrada("");
      setArchivos([]);
      if (typeof data.restantes === "number") setPrueba({ restantes: data.restantes, limite: data.limite ?? LIMITE, vence: data.vence ?? null });
      guardarDatos(datos);
      setFase("espera");
      setEscribiendo(true);
      await pausa(700);
      setEscribiendo(false);
      agregar({ id: nuevoId(), de: "exito", numero: numeroConsulta(data.consulta_id), correo: datos.correo });
      setFase("fin");
    } catch (e) {
      if (axios.isAxiosError(e) && e.response) {
        const { status, data } = e.response;
        if (status === 403) return mostrarLimite(datos.correo, data?.codigo === "PRUEBA_VENCIDA" ? "vencida" : "agotada", data?.vence ?? null);
        if (status === 409) {
          setError(`${data?.message ?? "Estos datos ya están registrados con otro correo."} Corrija su correo arriba y vuelva a enviar.`);
          return;
        }
        if (status === 422 && data?.errors) setError(String(Object.values(data.errors).flat()[0]));
        else if (status === 413) setError("Los archivos pesan demasiado en total. Quite alguno o adjunte versiones más livianas.");
        else if (status === 429) setError("Hubo demasiados intentos seguidos. Espere un minuto y vuelva a enviar; su texto sigue aquí.");
        else setError("No pudimos enviar su consulta por un problema de nuestro lado. Intente de nuevo; su texto sigue aquí.");
      } else {
        setError("No hay conexión. Revise su internet e intente de nuevo; su texto sigue aquí.");
      }
    } finally {
      setOcupado(false);
      setProgresoEnvio(null);
    }
  };

  const otraConsulta = async () => {
    interactuo.current = true;
    setTipo(null);
    setFase("espera");
    await decir("Claro. Usaremos los mismos datos.");
    await preguntar(PASO_TIPO, datos);
    setFase("datos");
  };

  // ---------------------------------------------------------------- Progreso

  const etapa = fase === "fin" ? 2 : fase === "consulta" || paso >= PASO_TIPO ? 1 : 0;
  const avance = fase === "fin" ? 100 : etapa === 1 ? 70 : Math.round((paso / TOTAL_PREGUNTAS) * 60) + 4;
  const largo = entrada.trim().length;
  const editables = (fase === "datos" || fase === "consulta") && !bloqueado;
  const sinCaja = fase === "espera" || (fase === "fin" && agotado);
  const conOpciones = !!def.opciones;

  // ---------------------------------------------------------------- Render

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_-12px_rgba(23,30,39,0.18)]">
      {/* Cabecera */}
      <div className="border-b border-slate-200 px-4 pb-3 pt-4 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900">
              <Isotipo className="h-6 w-6" abajo="#ffffff" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight text-navy-900">Asistente MHORIZON</p>
            <p className="truncate text-xs text-slate-500" aria-live="polite">
              {escribiendo ? "Escribiendo…" : "Consultoría tributaria y contable"}
            </p>
          </div>
          {prueba && (
            <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5" title={textoRestantes(prueba.restantes)}>
              <p className="text-xs font-semibold text-navy-900">
                {prueba.restantes} de {prueba.limite}
                <span className="font-normal text-slate-500"> consultas</span>
              </p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden>
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${(prueba.restantes / prueba.limite) * 100}%` }} />
              </div>
              {prueba.vence && prueba.restantes > 0 && (
                <p className="mt-0.5 hidden text-[10px] text-slate-500 sm:block">Prueba hasta el {fechaCorta(prueba.vence)}</p>
              )}
            </div>
          )}
        </div>

        {/* Etapas (no aplican si ya no tiene consultas) */}
        <div className={agotado ? "hidden" : "mt-4"}>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600 transition-[width] duration-500 ease-out" style={{ width: `${avance}%` }} />
          </div>
          <ol className="mt-2 flex justify-between text-[11px] font-medium sm:text-xs">
            {ETAPAS.map((e, i) => (
              <li
                key={e}
                aria-current={i === etapa ? "step" : undefined}
                className={i < etapa ? "text-navy-800" : i === etapa ? "text-brand-700" : "text-slate-400"}
              >
                {i < etapa && <CircleCheck size={12} className="mr-1 inline -translate-y-px" />}
                {e}
                {i === 0 && etapa === 0 && fase !== "retorno" && (
                  <span className="ml-1 font-normal text-slate-400">
                    ({Math.min(paso + 1, CAMPOS.length)}/{CAMPOS.length})
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Conversación */}
      <div
        ref={chatRef}
        role="log"
        aria-live="polite"
        aria-label="Conversación con el asistente"
        className="h-[min(56vh,500px)] min-h-[320px] space-y-3 overflow-y-auto bg-slate-50/70 px-3 py-5 sm:px-5"
      >
        {mensajes.map((m, i) => {
          const anterior = mensajes[i - 1];
          const seguido = anterior && ["bot", "exito", "limite"].includes(anterior.de) && m.de !== "usuario" && m.de !== "datos";

          if (m.de === "bot")
            return (
              <BurbujaBot key={m.id} sinAvatar={!!seguido}>
                {m.texto}
              </BurbujaBot>
            );

          if (m.de === "datos")
            return (
              <div key={m.id} className="flex flex-col items-end animate-[aparecer_.25s_ease-out]">
                <div className="w-full max-w-[88%] rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-white sm:max-w-md">
                  <p className="text-[0.92rem] font-semibold">{m.datos.nombres}</p>
                  <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
                    {CAMPOS.filter((c) => c.campo !== "nombres").map((c) => (
                      <div key={c.campo} className="contents">
                        <dt className="text-white/50">{ETIQUETA_CORTA[c.campo]}</dt>
                        <dd className="truncate text-white/90">{m.datos[c.campo]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            );

          if (m.de === "usuario")
            return (
              <div key={m.id} className="group flex flex-col items-end animate-[aparecer_.25s_ease-out]">
                <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-[0.92rem] leading-relaxed text-white sm:max-w-[80%]">
                  {m.texto}
                  {m.archivos && m.archivos.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-white/15 pt-3">
                      {m.archivos.map((a) => (
                        <li key={a.nombre} className="flex items-center gap-2 text-xs text-white/85">
                          <FileText size={14} className="shrink-0 text-brand-500" />
                          <span className="truncate">{a.nombre}</span>
                          <span className="shrink-0 text-white/50">{tamanoLegible(a.tamano)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {m.campo && editables && editando !== m.campo && (
                  <button
                    type="button"
                    onClick={() => empezarEdicion(m.campo!)}
                    className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 text-[11px] font-medium text-slate-500 transition-opacity hover:text-brand-700 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-500 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Pencil size={11} /> Corregir
                  </button>
                )}
              </div>
            );

          if (m.de === "exito")
            return (
              <div key={m.id} className="flex gap-2.5 animate-[aparecer_.3s_ease-out]">
                {seguido ? <div className="w-8 shrink-0" /> : <Avatar />}
                <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
                  <div className="flex items-center gap-3 border-b border-emerald-100 bg-emerald-50 px-4 py-3">
                    <CircleCheck size={22} className="shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-sm font-semibold text-emerald-800">Consulta recibida</p>
                      <p className="text-xs text-emerald-700">
                        Número <span className="font-semibold">{m.numero}</span>
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3 px-4 py-4 text-sm text-navy-800">
                    <p>
                      Gracias, {primerNombre(datos.nombres)}. Enviaremos la respuesta por escrito a{" "}
                      <span className="font-semibold text-navy-900">{m.correo}</span>.
                    </p>
                    <ol className="space-y-2 text-[0.85rem] text-slate-600">
                      {[
                        "Un especialista de MHORIZON revisa su caso y los documentos.",
                        "Recibe la respuesta en su correo, con un informe en PDF.",
                        "Si falta algún dato, podríamos contactarle al celular que nos dejó.",
                      ].map((t, j) => (
                        <li key={t} className="flex gap-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-navy-800">
                            {j + 1}
                          </span>
                          {t}
                        </li>
                      ))}
                    </ol>
                    <p className="text-xs text-slate-500">Si no la ve en su bandeja de entrada, revise la carpeta de correo no deseado.</p>
                  </div>
                </div>
              </div>
            );

          return (
            <div key={m.id} className="flex gap-2.5 animate-[aparecer_.3s_ease-out]">
              {seguido ? <div className="w-8 shrink-0" /> : <Avatar />}
              <div className="w-full max-w-md overflow-hidden rounded-2xl bg-navy-900 text-white shadow-lg">
                <div className="space-y-3 px-5 py-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-brand-500">
                    {m.variante === "vencida" ? "Su prueba terminó" : "Usó todas sus consultas de prueba"}
                  </p>
                  <p className="text-[0.95rem] leading-relaxed text-white/90">
                    {m.variante === "vencida"
                      ? `La prueba de ${m.correo}${m.vence ? ` terminó el ${fechaLarga(m.vence)}` : " ya terminó"}.`
                      : `${m.correo} ya usó las ${LIMITE} consultas de su prueba.`}{" "}
                    Para seguir contando con nuestros especialistas, continúe con la Membresía: hasta 10 consultas tributarias
                    o contables al mes, respondidas por escrito.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={MEMBRESIA}
                      className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
                    >
                      Conocer la Membresía <ArrowRight size={16} />
                    </Link>
                    <a
                      href={WHATSAPP}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                      <MessageCircle size={16} /> Escribir por WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {escribiendo && (
          <div className="flex items-end gap-2.5">
            <Avatar />
            <div className="flex gap-1 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3.5" aria-label="El asistente está escribiendo">
              {[0, 150, 300].map((d) => (
                <span
                  key={d}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none"
                  style={{ animationDelay: `${d}ms` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Zona de respuesta */}
      <div
        className={`relative border-t border-slate-200 bg-white p-3 sm:p-4 ${arrastrando ? "bg-brand-50" : ""} ${sinCaja ? "hidden" : ""}`}
        onDragOver={(e) => {
          if (fase !== "consulta" || editando) return;
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          if (fase !== "consulta" || editando) return;
          e.preventDefault();
          setArrastrando(false);
          agregarArchivos(e.dataTransfer.files);
        }}
      >
        {arrastrando && (
          <div className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-500 bg-brand-50/95 text-sm font-semibold text-brand-700">
            <CloudUpload size={20} /> Suelte aquí sus PDF
          </div>
        )}

        {error && (
          <p role="alert" id="error-chat" className="mb-2.5 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            <CircleAlert size={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}

        {/* Persona que vuelve */}
        {fase === "retorno" && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <BotonPrincipal onClick={continuarGuardados} disabled={bloqueado} className="flex-1">
              Sí, continuar con mis datos
            </BotonPrincipal>
            <button type="button" onClick={() => usarOtrosDatos()} disabled={bloqueado} className={`${claseSecundario} flex-1`}>
              Usar otros datos
            </button>
          </div>
        )}

        {/* Una pregunta a la vez (o la corrección de una respuesta) */}
        {preguntando && (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p id="etiqueta-chat" className="text-xs font-semibold text-navy-800">
                {editando ? `Corregir: ${def.etiqueta.toLowerCase()}` : def.etiqueta}{" "}
                <span className="font-normal text-slate-400">· obligatorio</span>
              </p>
              {editando && !preguntaPendiente.current && (
                <button type="button" onClick={cancelarEdicion} className="cursor-pointer text-xs font-medium text-slate-500 hover:text-navy-900">
                  Cancelar
                </button>
              )}
            </div>

            {conOpciones ? (
              <div role="group" aria-labelledby="etiqueta-chat" className={`grid gap-2 ${def.opciones!.length > 3 ? "sm:grid-cols-2" : "grid-cols-3"}`}>
                {def.opciones!.map((o) => (
                  <button key={o} type="button" disabled={bloqueado} onClick={() => responder(o)} className={claseOpcion}>
                    {o}
                  </button>
                ))}
              </div>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  responder(entrada);
                }}
              >
                <div className="flex gap-2">
                  <input
                    id="campo-chat"
                    key={actual}
                    ref={(el) => {
                      campoRef.current = el;
                    }}
                    type={def.tipo ?? "text"}
                    inputMode={def.inputMode}
                    autoComplete={def.autoComplete}
                    autoCapitalize={actual === "correo" ? "none" : "sentences"}
                    spellCheck={actual !== "correo"}
                    enterKeyHint="send"
                    aria-labelledby="etiqueta-chat"
                    aria-required
                    value={entrada}
                    onChange={(e) => {
                      setEntrada(e.target.value);
                      if (error) setError(null);
                      if (sugerencia) {
                        setSugerencia(null);
                        sugerenciaVista.current = false;
                      }
                    }}
                    placeholder={def.placeholder}
                    disabled={bloqueado}
                    aria-invalid={!!error}
                    aria-describedby={error ? "error-chat" : undefined}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 aria-invalid:border-rose-400 sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={bloqueado}
                    aria-label={editando ? "Guardar corrección" : "Enviar respuesta"}
                    className="flex w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {ocupado ? <LoaderCircle size={18} className="animate-spin" /> : <SendHorizontal size={18} />}
                  </button>
                </div>

                {sugerencia && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    ¿Quiso decir <span className="font-semibold">{sugerencia}</span>?
                    <button
                      type="button"
                      onClick={() => {
                        setEntrada(sugerencia);
                        setSugerencia(null);
                        campoRef.current?.focus();
                      }}
                      className="cursor-pointer rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      Sí, corregir
                    </button>
                    <button type="button" onClick={() => responder(entrada)} className="cursor-pointer text-xs font-medium underline">
                      No, está bien así
                    </button>
                  </div>
                )}

                {def.sugerencias && !entrada && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {def.sugerencias.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={bloqueado}
                        onClick={() => responder(s)}
                        className="cursor-pointer rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-navy-800 transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            )}
          </div>
        )}

        {/* La consulta */}
        {fase === "consulta" && !editando && (
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
                <label htmlFor="consulta-chat" className="text-xs font-semibold text-navy-800">
                  Su consulta <span className="font-normal text-slate-400">· obligatorio</span>
                </label>
                <span className="hidden text-[11px] text-slate-400 sm:inline">Incluya: {CONSEJOS.join(" · ").toLowerCase()}</span>
              </div>
              <textarea
                id="consulta-chat"
                ref={(el) => {
                  campoRef.current = el;
                }}
                rows={4}
                value={entrada}
                onChange={(e) => {
                  setEntrada(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    enviarConsulta();
                  }
                }}
                placeholder="Ej.: Somos una PYME de servicios y en marzo recibimos una notificación del SRI por diferencias en el IVA de 2025. ¿Qué debemos revisar y cómo respondemos?"
                disabled={ocupado}
                maxLength={MAX_CONSULTA}
                aria-required
                aria-invalid={!!error}
                aria-describedby={error ? "error-chat" : "ayuda-consulta"}
                className="block max-h-56 min-h-28 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-base leading-relaxed text-navy-900 outline-none transition [field-sizing:content] placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 sm:text-sm"
              />
            </div>

            {archivos.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Archivos adjuntos">
                {archivos.map((a, i) => (
                  <li
                    key={a.name + a.size}
                    className="flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-1.5 text-xs text-navy-800"
                  >
                    <FileText size={15} className="shrink-0 text-brand-600" />
                    <span className="max-w-[150px] truncate font-medium sm:max-w-[200px]">{a.name}</span>
                    <span className="text-slate-400">{tamanoLegible(a.size)}</span>
                    <button
                      type="button"
                      onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}
                      disabled={ocupado}
                      aria-label={`Quitar ${a.name}`}
                      className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-navy-900"
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input ref={archivoRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => agregarArchivos(e.target.files)} />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => archivoRef.current?.click()}
                  disabled={ocupado || archivos.length >= MAX_ARCHIVOS}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-navy-800 transition hover:border-brand-500 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Paperclip size={16} />
                  Adjuntar PDF
                  <span className="text-xs text-slate-400">
                    {archivos.length}/{MAX_ARCHIVOS}
                  </span>
                </button>
                <span id="ayuda-consulta" className={`text-xs ${largo > 0 && largo < MIN_CONSULTA ? "text-amber-700" : "text-slate-400"}`}>
                  {largo > 0 && largo < MIN_CONSULTA
                    ? `Faltan ${MIN_CONSULTA - largo} caracteres`
                    : `${entrada.length.toLocaleString("es-EC")}/${MAX_CONSULTA.toLocaleString("es-EC")}`}
                </span>
              </div>
              <BotonPrincipal onClick={enviarConsulta} disabled={bloqueado} className="w-full sm:w-auto">
                {ocupado ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" />
                    {progresoEnvio !== null && progresoEnvio < 100 ? `Subiendo archivos ${progresoEnvio}%` : "Enviando…"}
                  </>
                ) : (
                  <>
                    Enviar consulta <SendHorizontal size={16} />
                  </>
                )}
              </BotonPrincipal>
            </div>

            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
              <Lock size={12} className="mt-px shrink-0" />
              <span>
                Sus documentos se guardan de forma privada y solo los ve nuestro equipo. Al enviar acepta la{" "}
                <Link to="/politicas-de-privacidad" className="underline hover:text-navy-800">
                  política de privacidad
                </Link>
                .<span className="hidden sm:inline"> Puede enviar con Ctrl + Enter.</span>
              </span>
            </p>
          </div>
        )}

        {/* Cierre */}
        {fase === "fin" && !agotado && (
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              {prueba && prueba.restantes > 0
                ? `Le quedan ${prueba.restantes} consultas de prueba${prueba.vence ? `, hasta el ${fechaLarga(prueba.vence)}` : ""}.`
                : "Usó todas sus consultas de prueba."}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              {prueba && prueba.restantes > 0 ? (
                <>
                  <Link to={MEMBRESIA} className={claseSecundario}>
                    Conocer la Membresía
                  </Link>
                  <BotonPrincipal onClick={otraConsulta} disabled={bloqueado}>
                    <RotateCcw size={16} /> Hacer otra consulta
                  </BotonPrincipal>
                </>
              ) : (
                <Link
                  to={MEMBRESIA}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
                >
                  Conocer la Membresía <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
