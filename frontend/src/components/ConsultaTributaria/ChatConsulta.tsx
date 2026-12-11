import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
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
  EJEMPLOS_CONSULTA,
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
  limpiar,
  numeroConsulta,
  primerNombre,
  sugerirCorreo,
  tamanoLegible,
  textoRestantes,
  type Campo,
  type Datos,
  type Tipo,
} from "./datos";

type Adjunto = { nombre: string; tamano: number };
type Variante = "agotada" | "vencida";
type Errores = Partial<Record<Campo, string>>;
type Mensaje =
  | { id: number; de: "bot"; texto: string }
  | { id: number; de: "formulario" }
  | { id: number; de: "usuario"; texto: string; tipo?: Tipo; archivos?: Adjunto[] }
  | { id: number; de: "datos"; datos: Datos }
  | { id: number; de: "exito"; numero: string; correo: string }
  | { id: number; de: "limite"; correo: string; variante: Variante; vence: string | null };

// datos = el formulario de datos está abierto en el chat · espera = el asistente está respondiendo
type Fase = "retorno" | "datos" | "espera" | "consulta" | "fin";
type Prueba = { restantes: number; limite: number; vence: string | null };
type Estado = Prueba & { estado: "nuevo" | "activa" | "agotada" | "vencida" | "conflicto"; message?: string };

let contador = 0;
const nuevoId = () => ++contador;

const sinMovimiento = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const ETAPAS = ["Sus datos", "Su consulta", "Enviada"];

const SALUDO =
  "Hola, soy el asistente de MHORIZON. Para preparar su consultoría necesito algunos datos en dos pasos cortos: " +
  "primero su contacto y luego su empresa.";

const PREGUNTA_CONSULTA =
  "¿Cuál es su consulta? Elija si es tributaria, contable o ambas y cuéntenos con el mayor detalle posible: qué pasó, fechas, montos y qué necesita decidir. " +
  `Si tiene documentos, adjunte hasta ${MAX_ARCHIVOS} PDF de ${MAX_MB} MB cada uno.`;

const FALTA_TIPO = "Debe elegir si su consulta es tributaria, contable o ambas para continuar.";

const ETIQUETA_CORTA: Record<Campo, string> = {
  nombres: "Nombre",
  titulo: "Título",
  correo: "Correo",
  telefono: "Celular",
  empresa: "Empresa",
  cargo: "Cargo",
  ciudad: "Ciudad",
  actividad_economica: "Actividad",
  ingresos: "Ingresos",
};

// El formulario va en dos partes para que cada una se vea completa sin bajar
const PARTES: { titulo: string; campos: Campo[] }[] = [
  { titulo: "Sus datos de contacto", campos: ["nombres", "correo","titulo", "telefono"] },
  { titulo: "Datos de su empresa", campos: ["empresa", "cargo","ciudad", "actividad_economica", "ingresos"] },
];
// Campos que ocupan las dos columnas
const ANCHO_COMPLETO: Campo[] = ["nombres", "correo", "empresa", "actividad_economica", "ingresos"];
const DEF = (c: Campo) => CAMPOS.find((x) => x.campo === c)!;

const textoTipo = (t: Tipo) => (t === "tributaria_contable" ? "Tributaria y contable" : t === "tributaria" ? "Tributaria" : "Contable");
const textoPrueba = (r: Estado, nombre: string) =>
  r.estado === "activa"
    ? `Gracias, ${nombre}. Sus datos están listos. Le quedan ${r.restantes} de ${r.limite} consultas de su prueba${r.vence ? `, hasta el ${fechaLarga(r.vence)}` : ""}.`
    : `Gracias, ${nombre}. Sus datos están listos. Su prueba incluye ${LIMITE} consultas durante ${DIAS_PRUEBA} días, contados desde su primera consulta.`;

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

const claseOpcion = (activa: boolean) =>
  `cursor-pointer rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
    activa
      ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600"
      : "border-slate-200 bg-white text-navy-900 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
  }`;

// ------------------------------------------------------------------ Formulario de datos dentro del chat

type PropsFormulario = {
  parte: 0 | 1;
  valores: Datos;
  errores: Errores;
  aviso: string | null;
  sugerencia: string | null;
  ocupado: boolean;
  onCambio: (campo: Campo, valor: string) => void;
  onSalir: (campo: Campo) => void;
  onAceptar: () => void;
  onAtras?: () => void;
  onCancelar?: () => void;
  onSugerencia: (usar: boolean) => void;
};

const FormularioDatos = ({
  parte,
  valores,
  errores,
  aviso,
  sugerencia,
  ocupado,
  onCambio,
  onSalir,
  onAceptar,
  onAtras,
  onCancelar,
  onSugerencia,
}: PropsFormulario) => {
  const { titulo, campos } = PARTES[parte];

  return (
    <form
      noValidate
      aria-label={titulo}
      onSubmit={(e) => {
        e.preventDefault();
        onAceptar();
      }}
      className="w-full overflow-hidden rounded-2xl rounded-tl-md border border-slate-200 bg-white shadow-[0_6px_24px_-12px_rgba(23,30,39,0.25)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">Paso {parte + 1} de 2</p>
          <p className="truncate text-sm font-semibold text-navy-900">{titulo}</p>
        </div>
        <ol aria-hidden className="flex shrink-0 items-center gap-1.5">
          {PARTES.map((_, i) => (
            <li key={i} className={`h-1.5 rounded-full transition-all ${i === parte ? "w-6 bg-brand-600" : i < parte ? "w-3 bg-brand-600/50" : "w-3 bg-slate-200"}`} />
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-3 px-4 py-3.5">
        {campos.map((campo) => {
          const c = DEF(campo);
          const id = `dato-${c.campo}`;
          const err = errores[c.campo];
          const ok = !err && !!valores[c.campo] && !errorDe(c, valores[c.campo]);
          return (
            <div key={c.campo} className={ANCHO_COMPLETO.includes(c.campo) ? "col-span-2" : "col-span-2 min-[420px]:col-span-1"}>
              <label htmlFor={c.opciones ? undefined : id} id={`${id}-etiqueta`} className="mb-1 flex items-center gap-1 text-xs font-semibold text-navy-800">
                {c.etiqueta}
                <span className="text-brand-600" aria-hidden>
                  *
                </span>
                {ok && <CircleCheck size={13} className="ml-auto text-emerald-600" aria-label="Completo" />}
              </label>

              {c.opciones ? (
                <div role="radiogroup" aria-labelledby={`${id}-etiqueta`} aria-invalid={!!err} className="grid grid-cols-2 gap-2">
                  {c.opciones.map((o, i) => (
                    <button
                      key={o}
                      id={i === 0 ? id : undefined}
                      type="button"
                      role="radio"
                      aria-checked={valores[c.campo] === o}
                      disabled={ocupado}
                      onClick={() => onCambio(c.campo, o)}
                      className={`${claseOpcion(valores[c.campo] === o)} !py-2 text-[13px] ${err ? "border-rose-300" : ""}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <input
                    id={id}
                    name={c.campo}
                    type={c.tipo ?? "text"}
                    inputMode={c.inputMode}
                    autoComplete={c.autoComplete}
                    autoCapitalize={c.campo === "correo" ? "none" : "sentences"}
                    spellCheck={c.campo !== "correo"}
                    list={c.sugerencias ? `${id}-lista` : undefined}
                    value={valores[c.campo]}
                    placeholder={c.placeholder}
                    disabled={ocupado}
                    aria-required
                    aria-invalid={!!err}
                    aria-describedby={err ? `${id}-error` : undefined}
                    onChange={(e) => onCambio(c.campo, e.target.value)}
                    onBlur={() => onSalir(c.campo)}
                    className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 aria-invalid:border-rose-400 aria-invalid:bg-rose-50/40 sm:text-sm"
                  />
                  {c.sugerencias && (
                    <datalist id={`${id}-lista`}>
                      {c.sugerencias.map((sug) => (
                        <option key={sug} value={sug} />
                      ))}
                    </datalist>
                  )}
                </>
              )}

              {err && (
                <p id={`${id}-error`} role="alert" className="mt-1 flex items-start gap-1 text-xs text-rose-700">
                  <CircleAlert size={13} className="mt-px shrink-0" />
                  {err}
                </p>
              )}

              {c.campo === "correo" && sugerencia && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  ¿Quiso decir <span className="font-semibold">{sugerencia}</span>?
                  <button
                    type="button"
                    onClick={() => onSugerencia(true)}
                    className="cursor-pointer rounded-md bg-white px-2 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    Sí, corregir
                  </button>
                  <button type="button" onClick={() => onSugerencia(false)} className="cursor-pointer font-medium underline">
                    No, está bien
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-100 px-4 py-3">
        {aviso && (
          <p role="alert" className="mb-2.5 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            <CircleAlert size={16} className="mt-0.5 shrink-0" />
            {aviso}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <p className="hidden items-start gap-1.5 text-[11px] leading-snug text-slate-400 sm:flex">
            <Lock size={12} className="mt-px shrink-0" />
            Todos los campos son obligatorios.
          </p>
          <div className="flex flex-1 justify-end gap-2 sm:flex-none">
            {onAtras ? (
              <button type="button" onClick={onAtras} disabled={ocupado} className={`${claseSecundario} !px-4`}>
                <ArrowLeft size={16} /> Atrás
              </button>
            ) : (
              onCancelar && (
                <button type="button" onClick={onCancelar} disabled={ocupado} className={`${claseSecundario} !px-4`}>
                  Cancelar
                </button>
              )
            )}
            <BotonPrincipal type="submit" disabled={ocupado} className="flex-1 sm:flex-none">
              {ocupado ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" /> Revisando…
                </>
              ) : parte === 0 ? (
                <>
                  Continuar <ArrowRight size={16} />
                </>
              ) : (
                <>
                  Aceptar datos <CircleCheck size={16} />
                </>
              )}
            </BotonPrincipal>
          </div>
        </div>
      </div>
    </form>
  );
};

// ------------------------------------------------------------------ Componente

export const ChatConsulta = () => {
  const guardados = useRef<Datos | null>(leerGuardados());

  const [mensajes, setMensajes] = useState<Mensaje[]>(() =>
    guardados.current
      ? [
          {
            id: nuevoId(),
            de: "bot",
            texto: `Hola de nuevo, ${primerNombre(guardados.current.nombres)}. Tenemos guardados sus datos (${guardados.current.correo}). ¿Continuamos con ellos?`,
          },
        ]
      : [
          { id: nuevoId(), de: "bot", texto: SALUDO },
          { id: nuevoId(), de: "formulario" },
        ],
  );
  const [fase, setFase] = useState<Fase>(guardados.current ? "retorno" : "datos");
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [borrador, setBorrador] = useState<Datos>(VACIO);
  const [parte, setParte] = useState<0 | 1>(0);
  // Resultado de revisar la prueba al terminar el paso 1 (se anuncia al aceptar el paso 2)
  const estadoPrueba = useRef<Estado | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [sugerencia, setSugerencia] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [agotado, setAgotado] = useState(false);

  const [entrada, setEntrada] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [progresoEnvio, setProgresoEnvio] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  // Confirmación antes de enviar: 1) ¿está completa? 2) aviso de que una consulta incompleta se repite y descuenta
  const [confirmar, setConfirmar] = useState<null | "completa" | "uso">(null);

  const chatRef = useRef<HTMLDivElement>(null);
  const consultaRef = useRef<HTMLTextAreaElement | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const interactuo = useRef(false);
  const sugerenciaVista = useRef(false);
  // Ya se aceptaron datos una vez: una corrección vuelve a la consulta sin repetir la pregunta
  const datosAceptados = useRef(false);

  const bloqueado = ocupado || escribiendo;
  const ultimo = mensajes[mensajes.length - 1];

  // Baja el chat (solo el chat, no la página). Si aparece el formulario, se muestra desde su inicio.
  useEffect(() => {
    const el = chatRef.current;
    if (!el) return;
    const comportamiento = sinMovimiento() ? "auto" : "smooth";
    if (ultimo?.de === "formulario") {
      const f = el.querySelector<HTMLElement>(`[data-mensaje="${ultimo.id}"]`);
      if (f) {
        // Muestra el formulario desde su inicio; si cabe completo, también se ve el botón sin bajar
        const arriba = el.scrollTop + f.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
        el.scrollTo({ top: Math.max(0, arriba), behavior: comportamiento });
        return;
      }
    }
    el.scrollTo({ top: el.scrollHeight, behavior: comportamiento });
  }, [mensajes, escribiendo, ultimo, parte]);

  // Lleva el foco a la consulta cuando el asistente la pide (no al cargar, para no abrir el teclado del celular)
  useEffect(() => {
    if (interactuo.current && !bloqueado && fase === "consulta") consultaRef.current?.focus({ preventScroll: true });
  }, [bloqueado, fase]);

  const agregar = (...m: Mensaje[]) => setMensajes((prev) => [...prev, ...m]);
  const pausa = (ms: number) => new Promise((r) => setTimeout(r, sinMovimiento() ? 150 : ms));

  const decir = async (texto: string) => {
    setEscribiendo(true);
    await pausa(550);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "bot", texto });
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
    setFase("espera");
    setEscribiendo(true);
    await pausa(600);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "limite", correo, variante, vence });
    setFase("fin");
  };

  // Abre el formulario al final del chat (para corregir datos o tras un conflicto)
  const abrirFormulario = async (inicial: Datos, texto: string, erroresIniciales: Errores = {}, avisoInicial: string | null = null) => {
    interactuo.current = true;
    setMensajes((prev) => prev.filter((m) => m.de !== "formulario"));
    setBorrador(inicial);
    setParte(0);
    setErrores(erroresIniciales);
    setAviso(avisoInicial);
    setSugerencia(null);
    sugerenciaVista.current = false;
    setFase("espera");
    await decir(texto);
    agregar({ id: nuevoId(), de: "formulario" });
    setFase("datos");
  };

  // ---------------------------------------------------------------- Formulario de datos

  const cambiarCampo = (campo: Campo, valor: string) => {
    interactuo.current = true;
    setBorrador((b) => ({ ...b, [campo]: valor }));
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: undefined }));
    if (aviso) setAviso(null);
    if (campo === "correo" && sugerencia) {
      setSugerencia(null);
      sugerenciaVista.current = false;
    }
  };

  // Al salir de un campo con algo escrito se revisa su formato (el "falta" se muestra al aceptar)
  const salirCampo = (campo: Campo) => {
    const def = CAMPOS.find((c) => c.campo === campo)!;
    const v = borrador[campo].trim();
    if (!v) return;
    const err = errorDe(def, campo === "correo" ? v.toLowerCase() : v);
    setErrores((e) => ({ ...e, [campo]: err ?? undefined }));
  };

  // Valida los campos de una parte; marca los que faltan y devuelve false si hay alguno
  const validarParte = (d: Datos, n: 0 | 1): boolean => {
    const nuevos: Errores = {};
    PARTES[n].campos.forEach((campo) => {
      const err = errorDe(DEF(campo), d[campo]);
      if (err) nuevos[campo] = err;
    });
    const faltan = Object.keys(nuevos).length;
    if (!faltan) return true;
    setErrores(nuevos);
    setAviso(faltan === 1 ? "Debe completar el campo marcado para continuar." : `Debe completar los ${faltan} campos marcados para continuar.`);
    const primero = PARTES[n].campos.find((c) => nuevos[c])!;
    document.getElementById(`dato-${primero}`)?.focus();
    return false;
  };

  const enfocar = (campo: Campo) => setTimeout(() => document.getElementById(`dato-${campo}`)?.focus({ preventScroll: true }), 30);

  const aceptarDatos = async (ignorarSugerencia = false) => {
    interactuo.current = true;
    if (bloqueado) return;
    const d = limpiar(borrador);
    setBorrador(d);
    if (!validarParte(d, parte)) return;

    // ---- Paso 1: contacto. Aquí ya se sabe si la persona puede usar la prueba.
    if (parte === 0) {
      // Aviso amable para dominios mal escritos; si insiste, se acepta tal cual
      if (!ignorarSugerencia && !sugerenciaVista.current) {
        const s = sugerirCorreo(d.correo);
        if (s) {
          sugerenciaVista.current = true;
          setSugerencia(s);
          return;
        }
      }
      setErrores({});
      setAviso(null);
      setSugerencia(null);
      setOcupado(true);
      try {
        const r = await verificar(d);
        if (r?.estado === "conflicto") {
          setErrores({
            correo: `${r.message ?? "Este celular ya está registrado con otro correo."} Escriba ese correo o corrija su celular.`,
            telefono: "Este celular ya tiene una prueba registrada.",
          });
          document.getElementById("dato-correo")?.focus();
          return;
        }
        if (r?.estado === "agotada" || r?.estado === "vencida") {
          setDatos(d);
          setMensajes((prev) => [...prev.filter((m) => m.de !== "formulario"), { id: nuevoId(), de: "usuario", texto: `${d.nombres}\n${d.correo} · ${d.telefono}` }]);
          return mostrarLimite(d.correo, r.estado, r.vence);
        }
        estadoPrueba.current = r;
        setParte(1);
        enfocar("empresa");
      } finally {
        setOcupado(false);
      }
      return;
    }

    // ---- Paso 2: empresa. Los datos quedan aceptados y el formulario se convierte en el resumen.
    setErrores({});
    setAviso(null);
    const r = estadoPrueba.current;
    setDatos(d);
    setMensajes((prev) => [...prev.filter((m) => m.de !== "formulario" && m.de !== "datos"), { id: nuevoId(), de: "datos", datos: d }]);
    if (r) setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence });

    setFase("espera");
    if (datosAceptados.current) {
      await decir("Listo, actualicé sus datos. Puede continuar con su consulta.");
    } else {
      datosAceptados.current = true;
      if (r) await decir(textoPrueba(r, primerNombre(d.nombres)));
      await decir(PREGUNTA_CONSULTA);
    }
    setFase("consulta");
  };

  const volverParte1 = () => {
    setErrores({});
    setAviso(null);
    setParte(0);
    enfocar("nombres");
  };

  const editarDatos = () => {
    if (bloqueado) return;
    setError(null);
    abrirFormulario(datos, "Claro. Corrija lo que necesite; son los mismos dos pasos.");
  };

  const cancelarEdicion = () => {
    setMensajes((prev) => [...prev.filter((m) => m.de !== "formulario"), { id: nuevoId(), de: "datos", datos }]);
    setErrores({});
    setAviso(null);
    setSugerencia(null);
    setFase("consulta");
  };

  // ---------------------------------------------------------------- Persona que vuelve

  const continuarGuardados = async () => {
    const d = guardados.current;
    if (!d) return;
    interactuo.current = true;
    setOcupado(true);
    setFase("espera");
    try {
      const r = await verificar(d);
      if (r?.estado === "conflicto") {
        setOcupado(false);
        return abrirFormulario(d, `${r.message} Revisemos sus datos.`, { correo: r.message ?? "Revise su correo." });
      }
      setDatos(d);
      datosAceptados.current = true;
      agregar({ id: nuevoId(), de: "datos", datos: d });
      if (r?.estado === "agotada" || r?.estado === "vencida") return mostrarLimite(d.correo, r.estado, r.vence);
      if (r) {
        setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence });
        await decir(textoPrueba(r, primerNombre(d.nombres)));
      }
      await decir(PREGUNTA_CONSULTA);
      setFase("consulta");
    } finally {
      setOcupado(false);
    }
  };

  const revisarGuardados = () => {
    const d = guardados.current ?? VACIO;
    guardados.current = null;
    agregar({ id: nuevoId(), de: "usuario", texto: "Revisar mis datos" });
    abrirFormulario(d, "Claro. Revise sus datos y corrija lo que haga falta; son dos pasos cortos.");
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

  const errorConsulta = (): string | null => {
    const valor = entrada.trim();
    if (!tipo) return FALTA_TIPO;
    if (!valor) return "Debe escribir su consulta para continuar.";
    if (valor.length < MIN_CONSULTA)
      return `Describa su consulta con más detalle para que el especialista pueda analizarla (mínimo ${MIN_CONSULTA} caracteres).`;
    return null;
  };

  // El botón "Enviar consulta" primero pide confirmación
  const revisarAntesDeEnviar = () => {
    interactuo.current = true;
    if (bloqueado) return;
    const problema = errorConsulta();
    if (problema) return setError(problema);
    setError(null);
    setConfirmar("completa");
  };

  const volverAConsulta = () => {
    setConfirmar(null);
    consultaRef.current?.focus();
  };

  const enviarConsulta = async () => {
    interactuo.current = true;
    if (bloqueado) return;
    const valor = entrada.trim();
    const problema = errorConsulta();
    if (problema || !tipo) {
      setConfirmar(null);
      return setError(problema ?? FALTA_TIPO);
    }

    setError(null);
    setConfirmar(null);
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
      agregar({ id: nuevoId(), de: "usuario", texto: valor, tipo, archivos: archivos.map((a) => ({ nombre: a.name, tamano: a.size })) });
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
          setOcupado(false);
          return abrirFormulario(
            datos,
            "Antes de enviar, revisemos sus datos: su texto sigue guardado.",
            { correo: `${data?.message ?? "Estos datos ya están registrados con otro correo."} Escriba ese correo o corrija su celular.` },
          );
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
    await decir("Claro, usaremos los mismos datos. ¿Cuál es su nueva consulta? Elija el tipo y cuéntenos el caso.");
    setFase("consulta");
  };

  // ---------------------------------------------------------------- Progreso

  const completos = parte === 1 ? 3 + PARTES[1].campos.filter((c) => !errorDe(DEF(c), borrador[c])).length : PARTES[0].campos.filter((c) => !errorDe(DEF(c), borrador[c])).length;
  const etapa = fase === "fin" ? 2 : datosAceptados.current && fase !== "datos" ? 1 : 0;
  const avance = fase === "fin" ? 100 : etapa === 1 ? 70 : Math.round((completos / CAMPOS.length) * 56) + 4;
  const largo = entrada.trim().length;
  const sinCaja = fase === "espera" || fase === "datos" || (fase === "fin" && agotado);
  const puedeEditar = fase === "consulta" && !bloqueado;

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
        className="relative h-[min(68vh,600px)] min-h-[380px] space-y-3 overflow-y-auto bg-slate-50/70 px-3 py-5 sm:px-5"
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

          if (m.de === "formulario")
            return (
              <div key={m.id} data-mensaje={m.id} className="flex gap-2.5 animate-[aparecer_.3s_ease-out]">
                <div className="w-8 shrink-0 max-sm:hidden" />
                <FormularioDatos
                  parte={parte}
                  valores={borrador}
                  errores={errores}
                  aviso={aviso}
                  sugerencia={sugerencia}
                  ocupado={bloqueado}
                  onCambio={cambiarCampo}
                  onSalir={salirCampo}
                  onAceptar={() => aceptarDatos()}
                  onAtras={parte === 1 ? volverParte1 : undefined}
                  onCancelar={datosAceptados.current ? cancelarEdicion : undefined}
                  onSugerencia={(usar) => {
                    if (usar && sugerencia) {
                      setBorrador((b) => ({ ...b, correo: sugerencia }));
                      setSugerencia(null);
                    } else {
                      setSugerencia(null);
                      aceptarDatos(true);
                    }
                  }}
                />
              </div>
            );

          if (m.de === "datos")
            return (
              <div key={m.id} className="flex flex-col items-end animate-[aparecer_.25s_ease-out]">
                <div className="w-full max-w-[88%] rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-white sm:max-w-md">
                  <p className="flex items-center gap-2 text-[0.92rem] font-semibold">
                    <CircleCheck size={16} className="text-brand-500" />
                    {m.datos.nombres}
                  </p>
                  <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
                    {CAMPOS.filter((c) => c.campo !== "nombres").map((c) => (
                      <div key={c.campo} className="contents">
                        <dt className="text-white/50">{ETIQUETA_CORTA[c.campo]}</dt>
                        <dd className="truncate text-white/90">{m.datos[c.campo]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {puedeEditar && m.id === mensajes.filter((x) => x.de === "datos").at(-1)?.id && (
                  <button
                    type="button"
                    onClick={editarDatos}
                    className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 text-[11px] font-medium text-slate-500 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500"
                  >
                    <Pencil size={11} /> Editar datos
                  </button>
                )}
              </div>
            );

          if (m.de === "usuario")
            return (
              <div key={m.id} className="flex flex-col items-end animate-[aparecer_.25s_ease-out]">
                <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-[0.92rem] leading-relaxed text-white sm:max-w-[80%]">
                  {m.tipo && (
                    <span className="mb-1.5 inline-block rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-brand-500">
                      Consulta {textoTipo(m.tipo).toLowerCase()}
                    </span>
                  )}
                  {m.tipo && <br />}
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
          if (fase !== "consulta") return;
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          if (fase !== "consulta") return;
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
            <button type="button" onClick={revisarGuardados} disabled={bloqueado} className={`${claseSecundario} flex-1`}>
              Revisar mis datos
            </button>
          </div>
        )}

        {/* La consulta, como respuesta en el chat */}
        {fase === "consulta" && (
          <div className="space-y-3">
            <div>
              <p id="tipo-chat" className="mb-1.5 text-xs font-semibold text-navy-800">
                Tipo de consulta <span className="font-normal text-slate-400">· obligatorio</span>
              </p>
              <div role="radiogroup" aria-labelledby="tipo-chat" className="grid grid-cols-3 gap-2">
                {TIPOS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={tipo === t.id}
                    disabled={ocupado}
                    onClick={() => {
                      setTipo(t.id);
                      setConfirmar(null);
                      if (error === FALTA_TIPO) setError(null);
                    }}
                    className={`${claseOpcion(tipo === t.id)} text-center`}
                  >
                    {t.texto}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
                <label htmlFor="consulta-chat" className="text-xs font-semibold text-navy-800">
                  Su consulta <span className="font-normal text-slate-400">· obligatorio</span>
                </label>
                <span className="hidden text-[11px] text-slate-400 sm:inline">Incluya: {CONSEJOS.join(" · ").toLowerCase()}</span>
              </div>
              <textarea
                id="consulta-chat"
                ref={consultaRef}
                rows={3}
                value={entrada}
                onChange={(e) => {
                  setEntrada(e.target.value);
                  if (confirmar) setConfirmar(null);
                  if (error && error !== FALTA_TIPO) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    revisarAntesDeEnviar();
                  }
                }}
                placeholder="Escriba aquí su consulta: qué pasó, fechas, montos y qué necesita decidir."
                disabled={ocupado}
                maxLength={MAX_CONSULTA}
                aria-required
                aria-invalid={!!error && error !== FALTA_TIPO}
                aria-describedby={error ? "error-chat" : "ayuda-consulta"}
                className="block max-h-56 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-base leading-relaxed text-navy-900 outline-none transition [field-sizing:content] placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 sm:text-sm"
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
              {!confirmar && (
                <BotonPrincipal onClick={revisarAntesDeEnviar} disabled={bloqueado} className="w-full sm:w-auto">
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
              )}
            </div>

            {confirmar === "completa" && tipo && (
              <div
                role="alertdialog"
                aria-labelledby="confirmar-titulo"
                className="rounded-xl border border-brand-500/30 bg-brand-500/5 p-4 animate-[aparecer_.25s_ease-out]"
              >
                <p id="confirmar-titulo" className="text-sm font-semibold text-navy-900">
                  ¿Su consulta tiene todos los datos necesarios?
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                  Para darle una respuesta específica y puntual, revise que haya incluido, si aplican a su caso:
                </p>
                <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-navy-800">
                  {EJEMPLOS_CONSULTA[tipo].map((ej) => (
                    <li key={ej} className="flex gap-2">
                      <CircleCheck size={14} className="mt-0.5 shrink-0 text-brand-600" />
                      <span>{ej}</span>
                    </li>
                  ))}
                  {archivos.length === 0 && (
                    <li className="flex gap-2">
                      <Paperclip size={14} className="mt-0.5 shrink-0 text-brand-600" />
                      <span>Los documentos de respaldo en PDF, si los tiene (contratos, facturas, notificaciones del SRI).</span>
                    </li>
                  )}
                </ul>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button type="button" onClick={volverAConsulta} className={claseSecundario}>
                    <Pencil size={15} /> Agregar más detalles
                  </button>
                  <BotonPrincipal onClick={() => setConfirmar("uso")}>Sí, está completa</BotonPrincipal>
                </div>
              </div>
            )}

            {confirmar === "uso" && (
              <div
                role="alertdialog"
                aria-labelledby="aviso-uso-titulo"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 animate-[aparecer_.25s_ease-out]"
              >
                <p id="aviso-uso-titulo" className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                  <CircleAlert size={16} className="shrink-0 text-amber-600" /> Antes de enviar
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">
                  Si al analizar su caso nos falta información para responderle, deberá enviar la consulta nuevamente por
                  este medio con los datos que falten. Esa nueva consulta se descontará de sus consultas disponibles
                  {prueba ? ` (hoy le quedan ${prueba.restantes} de ${prueba.limite})` : ""}.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button type="button" onClick={volverAConsulta} className={claseSecundario}>
                    <ArrowLeft size={15} /> Volver a mi consulta
                  </button>
                  <BotonPrincipal onClick={enviarConsulta} disabled={bloqueado}>
                    Entendido, enviar consulta <SendHorizontal size={16} />
                  </BotonPrincipal>
                </div>
              </div>
            )}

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
