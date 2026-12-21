import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CircleAlert,
  CircleCheck,
  CloudUpload,
  FileText,
  Info,
  LoaderCircle,
  Lock,
  Paperclip,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  X,
} from "lucide-react";
import api from "../../api/axios";
import { Isotipo } from "./Isotipo";
import { ListaDesplegable } from "../ListaDesplegable";
import { cerrarSesion, leerSesion, type Sesion } from "../../sesion";
import {
  guardarDatosEmpresa,
  guardarRuc,
  solicitarMembresia,
  type DatosPerfil,
  type EstadoRuc,
  type PerfilEmpresa,
  type RegistroOk,
  type TipoSolicitud,
} from "../Membresia/membresiaApi";
import {
  CONDICIONES,
  CONSEJOS,
  INGRESOS,
  MAX_ARCHIVOS,
  MAX_CONSULTA,
  MAX_MB,
  MIN_CONSULTA,
  OTRO_REGIMEN,
  OTRO_TIPO,
  REGIMENES,
  TIPOS,
  TIPOS_CONTRIBUYENTE,
  fechaCorta,
  fechaLarga,
  numeroConsulta,
  separarOtro,
  tamanoLegible,
  textoRestantes,
  type Tipo,
} from "./datos";

type Adjunto = { nombre: string; tamano: number };
// Por qué no puede consultar: la prueba terminó · la membresía venció · la desactivó el equipo · usó las del período
type Variante = "prueba_vencida" | "vencida" | "desactivada" | "agotada";
type Mensaje =
  | { id: number; de: "bot"; texto: string }
  | { id: number; de: "usuario"; texto: string; tipo?: Tipo; archivos?: Adjunto[] }
  | { id: number; de: "exito"; numero: string; correo: string; nombre: string }
  | { id: number; de: "limite"; variante: Variante; vence: string | null };

// El chat se abre ya con la sesión iniciada (o recién creado el usuario): la pantalla de acceso está en AccesoConsulta.
// datos = perfil tributario de la empresa (una sola vez) · cuenta = sesión del equipo o de un cliente sin membresía
// espera = el asistente está respondiendo
type Fase = "datos" | "cuenta" | "espera" | "consulta" | "fin";

const CAMPO_DATOS =
  "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 aria-invalid:border-rose-400 disabled:bg-slate-50 sm:text-sm";

type Prueba = { restantes: number; limite: number; vence: string | null; esPrueba: boolean };

let contador = 0;
const nuevoId = () => ++contador;

const sinMovimiento = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const ETAPAS = ["Perfil de su empresa", "Su consulta", "Enviada"];

const PREGUNTA_CONSULTA =
  "Elija el tema y cuéntenos su caso con el mayor detalle posible: qué pasó, fechas, montos y qué necesita decidir. " +
  `Si tiene documentos, adjunte hasta ${MAX_ARCHIVOS} PDF de ${MAX_MB} MB cada uno.`;

const FALTA_TIPO = "Debe elegir el tema de su consulta para continuar.";

const TEXTO_TIPO: Record<Tipo, string> = {
  tributaria: "Consulta tributaria",
  contable: "Consulta contable",
  otros: "Otro tema relacionado",
  tributaria_contable: "Consulta tributaria y contable",
};

const variantePara = (e: EstadoRuc): Variante =>
  e.estado === "desactivada" ? "desactivada" : e.estado === "vencida" ? (e.es_prueba ? "prueba_vencida" : "vencida") : "agotada";

const TITULO_LIMITE: Record<Variante, string> = {
  prueba_vencida: "Su prueba de 30 días terminó",
  vencida: "Su membresía venció",
  desactivada: "Su membresía está desactivada",
  agotada: "Usó todas sus consultas de este período",
};

const TEXTO_LIMITE = (v: Variante, vence: string | null) =>
  ({
    prueba_vencida: `Su prueba gratis terminó${vence ? ` el ${fechaLarga(vence)}` : ""}. Para seguir con nuestros especialistas, solicite la activación de la Membresía: hasta 10 consultas tributarias o contables al mes, respondidas por escrito.`,
    vencida: `Su membresía terminó${vence ? ` el ${fechaLarga(vence)}` : ""} y pasó el plazo de pago. Solicite la renovación y la activamos apenas se confirme el pago.`,
    desactivada: "Un asesor de MHORIZON desactivó esta membresía. Escríbanos y la revisamos con usted.",
    agotada: "Las consultas no se acumulan: cada período trae 10 nuevas al renovar. Si necesita más en este período, pídalas aquí y se las agregamos.",
  })[v];

// Pago manual (por ahora): el cliente solicita, un asesor le envía la factura y el equipo activa con el pago confirmado
const SOLICITUD_PARA: Record<Exclude<Variante, "desactivada">, { tipo: TipoSolicitud; boton: string }> = {
  prueba_vencida: { tipo: "activacion", boton: "Solicitar activación" },
  vencida: { tipo: "renovacion", boton: "Solicitar renovación" },
  agotada: { tipo: "consultas", boton: "Pedir más consultas" },
};

const TEXTO_SOLICITADA = (tipo: TipoSolicitud, correo: string) =>
  tipo === "consultas"
    ? `Recibimos su pedido. Un asesor le escribirá a ${correo} para coordinar las consultas adicionales.`
    : `Recibimos su solicitud. Un asesor le enviará la factura a ${correo} y activamos su membresía apenas se confirme el pago.`;

const Avatar = () => (
  <div
    aria-hidden
    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)]"
  >
    <Isotipo className="h-4.5 w-4.5" />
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

const claseEnlacePrincipal =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

const claseSecundario =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-navy-900 transition hover:border-brand-500 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50";

const claseOpcion = (activa: boolean) =>
  `cursor-pointer rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
    activa
      ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600"
      : "border-slate-200 bg-white text-navy-900 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
  }`;



// ------------------------------------------------------------------ Campos del perfil tributario

const CampoPerfilUI = ({
  id,
  etiqueta,
  error,
  lista,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  // La lista desplegable se nombra con aria-labelledby (no es un campo de texto)
  lista?: boolean;
  children: ReactNode;
}) => (
  <div>
    {lista ? (
      <p id={`perfil-${id}-etiqueta`} className="mb-1.5 text-xs font-semibold text-navy-800">
        {etiqueta}
      </p>
    ) : (
      <label id={`perfil-${id}-etiqueta`} htmlFor={`perfil-${id}`} className="mb-1.5 block text-xs font-semibold text-navy-800">
        {etiqueta}
      </label>
    )}
    {children}
    {error && (
      <p id={`perfil-${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-700">
        <CircleAlert size={13} className="mt-px shrink-0" /> {error}
      </p>
    )}
  </div>
);

const CampoEspecificar = ({
  id,
  etiqueta,
  valor,
  error,
  disabled,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  error?: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) => (
  <div className="animate-[aparecer_.2s_ease-out]">
    <label htmlFor={`perfil-${id}`} className="sr-only">
      {etiqueta}
    </label>
    <input
      id={`perfil-${id}`}
      value={valor}
      maxLength={120}
      autoComplete="off"
      placeholder={etiqueta}
      disabled={disabled}
      aria-invalid={!!error}
      aria-describedby={error ? `perfil-${id}-error` : undefined}
      onChange={(e) => onChange(e.target.value)}
      className={CAMPO_DATOS}
    />
    {error && (
      <p id={`perfil-${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-700">
        <CircleAlert size={13} className="mt-px shrink-0" /> {error}
      </p>
    )}
  </div>
);

// ------------------------------------------------------------------ Tarjeta "sin consultas": solicitar (pago manual)

const claseOscuraPrincipal =
  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70";
const claseOscuraSecundaria =
  "inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10";

const AccionesLimite = ({
  variante,
  estado,
  pendiente,
  conSesion,
  onSolicitar,
}: {
  variante: Variante;
  estado: "enviando" | { correo: string } | { error: string } | undefined;
  pendiente: { tipo: TipoSolicitud; fecha: string | null } | null;
  conSesion: boolean;
  onSolicitar: (tipo: TipoSolicitud) => void;
}) => {
  const secundario = conSesion ? (
    <Link to="/intranetClientes" className={claseOscuraSecundaria}>
      Ir a mi Portal Cliente
    </Link>
  ) : (
    <Link to="/soluciones/membresia#planes" className={claseOscuraSecundaria}>
      Conocer la Membresía <ArrowRight size={16} />
    </Link>
  );

  if (variante === "desactivada") {
    return (
      <div className="flex flex-wrap gap-2 pt-1">
        <Link to="/soluciones/membresia#contacto" className={claseOscuraSecundaria}>
          Hablar con un asesor <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const { tipo, boton } = SOLICITUD_PARA[variante];
  const hecha = estado && estado !== "enviando" && "correo" in estado ? estado : null;
  const yaPedida = !hecha && pendiente?.tipo === tipo;

  if (hecha || yaPedida) {
    return (
      <div className="space-y-3 pt-1">
        <p className="flex items-start gap-2 rounded-xl bg-white/10 px-3.5 py-3 text-sm leading-relaxed text-white">
          <CircleCheck size={17} className="mt-0.5 shrink-0 text-emerald-400" />
          {hecha
            ? TEXTO_SOLICITADA(tipo, hecha.correo)
            : `Ya recibimos su solicitud${pendiente?.fecha ? ` del ${fechaLarga(pendiente.fecha)}` : ""}. Un asesor le contactará para coordinar el pago.`}
        </p>
        <div className="flex flex-wrap gap-2">{secundario}</div>
      </div>
    );
  }

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onSolicitar(tipo)} disabled={estado === "enviando"} className={claseOscuraPrincipal}>
          {estado === "enviando" ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />} {boton}
        </button>
        {secundario}
      </div>
      {tipo !== "consultas" && (
        <p className="text-xs leading-relaxed text-white/60">Un asesor le enviará la factura y activamos su membresía apenas se confirme el pago.</p>
      )}
      {estado && estado !== "enviando" && "error" in estado && (
        <p role="alert" className="text-xs text-rose-300">{estado.error}</p>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ Componente

const PERFIL_VACIO: DatosPerfil = {
  actividad_economica: "",
  ingresos: "",
  tipo_contribuyente: "",
  tipo_contribuyente_otro: "",
  regimen_tributario: "",
  regimen_otro: "",
  condiciones: [],
  info_adicional: "",
};

// Lo guardado en la membresía, listo para el formulario ("Otros: cooperativa" se separa en la opción y el texto)
const perfilDesde = (p?: PerfilEmpresa | null): DatosPerfil => {
  if (!p) return PERFIL_VACIO;
  const tipo = separarOtro(p.tipo_contribuyente, OTRO_TIPO);
  const regimen = separarOtro(p.regimen_tributario, OTRO_REGIMEN);
  return {
    actividad_economica: p.actividad_economica ?? "",
    ingresos: p.ingresos ?? "",
    tipo_contribuyente: TIPOS_CONTRIBUYENTE.includes(tipo.opcion) ? tipo.opcion : "",
    tipo_contribuyente_otro: tipo.texto,
    regimen_tributario: REGIMENES.includes(regimen.opcion) ? regimen.opcion : "",
    regimen_otro: regimen.texto,
    condiciones: (p.condiciones ?? []).filter((c) => CONDICIONES.includes(c)),
    info_adicional: p.info_adicional ?? "",
  };
};

type CampoPerfil = keyof DatosPerfil;

const errorPerfil = (c: CampoPerfil, d: DatosPerfil): string | null => {
  switch (c) {
    case "actividad_economica":
      return d.actividad_economica.trim().length >= 3 ? null : "Escriba a qué se dedica su empresa.";
    case "ingresos":
      return d.ingresos ? null : "Elija el rango de ingresos anuales.";
    case "tipo_contribuyente":
      return d.tipo_contribuyente ? null : "Elija el tipo de contribuyente.";
    case "tipo_contribuyente_otro":
      return d.tipo_contribuyente !== OTRO_TIPO || d.tipo_contribuyente_otro.trim() ? null : "Especifique el tipo de contribuyente.";
    case "regimen_tributario":
      return d.regimen_tributario ? null : "Elija el régimen tributario.";
    case "regimen_otro":
      return d.regimen_tributario !== OTRO_REGIMEN || d.regimen_otro.trim() ? null : "Especifique el régimen tributario.";
    default:
      return null;
  }
};

const CAMPOS_PASO_1: CampoPerfil[] = [
  "actividad_economica",
  "ingresos",
  "tipo_contribuyente",
  "tipo_contribuyente_otro",
  "regimen_tributario",
  "regimen_otro",
];

// Resumen del perfil en la burbuja de la persona
const resumenPerfil = (d: DatosPerfil) =>
  [
    `Actividad: ${d.actividad_economica.trim()}`,
    `Ingresos anuales: ${d.ingresos}`,
    `Tipo de contribuyente: ${d.tipo_contribuyente === OTRO_TIPO ? `Otros (${d.tipo_contribuyente_otro.trim()})` : d.tipo_contribuyente}`,
    `Régimen: ${d.regimen_tributario === OTRO_REGIMEN ? `${OTRO_REGIMEN} (${d.regimen_otro.trim()})` : d.regimen_tributario}`,
    `Condiciones: ${d.condiciones.length ? d.condiciones.join(", ") : "ninguna"}`,
    d.info_adicional.trim() && `Otra información: ${d.info_adicional.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");

const PIDE_PERFIL = "Antes de su primera consulta, complete el perfil tributario de su empresa. Se lo pedimos una sola vez.";

interface PropsChat {
  // Recién creó su usuario en el modal y eligió "Realizar consulta"
  registro?: RegistroOk;
  // Sin sesión válida o cerró sesión: vuelve a la pantalla de acceso
  onSalir: () => void;
  // Se abrió porque la persona eligió entrar (no al cargar la página con la sesión ya iniciada)
  desdeAcceso?: boolean;
}

export const ChatConsulta = ({ registro, onSalir, desdeAcceso = false }: PropsChat) => {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [fase, setFase] = useState<Fase>("espera");
  // Activar, renovar o más consultas (pago manual): por tarjeta del chat, enviando · hecha (con el correo) · error
  const [solicitudes, setSolicitudes] = useState<Record<number, "enviando" | { correo: string } | { error: string }>>({});
  const [conSesion, setConSesion] = useState(false);
  const [cuenta, setCuenta] = useState<Sesion | null>(null);

  // Membresía con la que se está consultando
  const [ruc, setRuc] = useState<string | null>(null);
  const [miembro, setMiembro] = useState<EstadoRuc | null>(null);
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [agotado, setAgotado] = useState(false);

  // Perfil tributario de la empresa: 2 pasos (datos y tipo · condiciones)
  const [modoDatos, setModoDatos] = useState<"primera" | "actualizar">("primera");
  const [perfil, setPerfil] = useState<DatosPerfil>(PERFIL_VACIO);
  const [pasoPerfil, setPasoPerfil] = useState<0 | 1>(0);
  const [erroresPerfil, setErroresPerfil] = useState<Partial<Record<CampoPerfil, string>>>({});
  const perfilGuardado = useRef<DatosPerfil>(PERFIL_VACIO);

  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [entrada, setEntrada] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escribiendo, setEscribiendo] = useState(true);
  const [progresoEnvio, setProgresoEnvio] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  // Un solo aviso antes de enviar: que revise si falta información
  const [confirmar, setConfirmar] = useState(false);

  const raiz = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const consultaRef = useRef<HTMLTextAreaElement | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const actividadRef = useRef<HTMLInputElement>(null);
  const condicionesRef = useRef<HTMLParagraphElement>(null);
  // El foco va a los campos solo después de que la persona actúa (al cargar no, para no abrir el teclado del celular)
  const interactuo = useRef(desdeAcceso);

  const bloqueado = ocupado || escribiendo;
  const ultimo = mensajes[mensajes.length - 1];

  // Baja el chat (solo el chat, no la página)
  useEffect(() => {
    const el = chatRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: sinMovimiento() ? "auto" : "smooth" });
  }, [mensajes, escribiendo, ultimo]);

  // Lleva el foco al campo que el asistente pide
  useEffect(() => {
    if (!interactuo.current || bloqueado) return;
    if (fase === "consulta") consultaRef.current?.focus({ preventScroll: true });
    if (fase === "datos" && pasoPerfil === 0) actividadRef.current?.focus({ preventScroll: true });
    if (fase === "datos" && pasoPerfil === 1) condicionesRef.current?.focus({ preventScroll: true });
  }, [bloqueado, fase, pasoPerfil]);

  const agregar = (...m: Mensaje[]) => setMensajes((prev) => [...prev, ...m]);
  const pausa = (ms: number) => new Promise((r) => setTimeout(r, sinMovimiento() ? 150 : ms));

  const decir = async (texto: string) => {
    setEscribiendo(true);
    await pausa(550);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "bot", texto });
  };

  const mostrarLimite = async (variante: Variante, vence: string | null) => {
    setPrueba((p) => (p ? { ...p, restantes: 0 } : null));
    setAgotado(true);
    setFase("espera");
    setEscribiendo(true);
    await pausa(600);
    setEscribiendo(false);
    agregar({ id: nuevoId(), de: "limite", variante, vence });
    setFase("fin");
  };

  // Después de la bienvenida: el perfil (si falta) o directamente la consulta
  const seguir = (e: EstadoRuc) => {
    if (e.datos_completos === false) {
      setModoDatos("primera");
      setPerfil(perfilGuardado.current);
      setPasoPerfil(0);
      setErroresPerfil({});
      setFase("datos");
      return;
    }
    setFase("consulta");
  };

  // ---------------------------------------------------------------- Entrar con la membresía de su sesión

  const entrarConMembresia = async (rucOk: string, e: EstadoRuc) => {
    setRuc(rucOk);
    setMiembro(e);
    guardarRuc(rucOk);
    setFase("espera");

    if (!e.puede_consultar) {
      setPrueba({ restantes: 0, limite: e.limite, vence: e.vence, esPrueba: !!e.es_prueba });
      return mostrarLimite(variantePara(e), e.vence);
    }

    setAgotado(false);
    setPrueba({ restantes: e.restantes, limite: e.limite, vence: e.vence, esPrueba: !!e.es_prueba });
    const que = e.es_prueba ? "Su prueba gratis" : "Su membresía";
    const empresa = e.empresa ? ` de ${e.empresa}` : "";
    await decir(
      `Bienvenido, ${e.nombre ?? ""}. ${que}${empresa} está activa: le quedan ${e.restantes} de ${e.limite} consultas` +
        `${e.vence ? `, hasta el ${fechaLarga(e.vence)}` : ""}. ` +
        (e.datos_completos === false ? PIDE_PERFIL : PREGUNTA_CONSULTA),
    );
    if (e.estado === "por_renovar" && e.acceso_hasta) {
      await decir(`Su período terminó. Mantiene el acceso hasta el ${fechaLarga(e.acceso_hasta)} mientras se confirma el pago de su renovación.`);
    }
    seguir(e);
  };

  const iniciarConSesion = useEffectEvent(async () => {
    const s = await leerSesion(true);
    const m = s?.membresia;
    if (m && m.estado !== "no_registrado") {
      setConSesion(true);
      perfilGuardado.current = perfilDesde(m.perfil);
      await entrarConMembresia(m.ruc, m);
      return;
    }
    // La sesión venció: vuelve a la pantalla para ingresar
    if (!s) {
      onSalir();
      return;
    }
    // Es del equipo o un cliente sin membresía
    setCuenta(s);
    setConSesion(true);
    const nombre = s.usuario.nombre.split(" ")[0];
    await decir(
      s.tipo === "equipo"
        ? `Hola, ${nombre}. Inició sesión con su usuario de MHORIZON. Sus consultas, sin límite, se hacen desde la intranet, en Mis Consultorías.`
        : `Hola, ${nombre}. Su usuario${s.empresa ? ` de ${s.empresa.replace(/\.$/, "")}` : ""} no tiene activa la membresía de consultoría, así que desde aquí no puede enviar consultas. Un asesor puede activarla para su empresa.`,
    );
    setFase("cuenta");
  });

  // Recién creó su usuario: viene con los datos del registro
  const entrarTrasRegistro = useEffectEvent(async (r: RegistroOk) => {
    if (r.sesion?.token) setConSesion(true);
    setRuc(r.ruc);
    setMiembro(r);
    guardarRuc(r.ruc);
    setAgotado(false);
    setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence, esPrueba: true });
    await decir(
      `Bienvenido, ${r.nombre ?? ""}. Su prueba gratis de 30 días está activa${r.vence ? ` hasta el ${fechaLarga(r.vence)}` : ""} ` +
        `con ${r.restantes} consultas. ` +
        (r.datos_completos === false ? PIDE_PERFIL : PREGUNTA_CONSULTA),
    );
    seguir(r);
  });

  useEffect(() => {
    if (registro) entrarTrasRegistro(registro);
    else iniciarConSesion();
    // Solo al abrir el chat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const salirDeCuenta = async () => {
    if (bloqueado) return;
    setOcupado(true);
    await cerrarSesion();
    setOcupado(false);
    onSalir();
  };

  // Activar, renovar o pedir más consultas desde la tarjeta del chat
  const solicitar = async (idTarjeta: number, tipo: TipoSolicitud) => {
    if (!ruc || solicitudes[idTarjeta] === "enviando") return;
    setSolicitudes((p) => ({ ...p, [idTarjeta]: "enviando" }));
    try {
      const r = await solicitarMembresia(tipo, ruc);
      setSolicitudes((p) => ({ ...p, [idTarjeta]: { correo: r.correo } }));
    } catch (e) {
      const msg = axios.isAxiosError(e) && e.response?.status === 429
        ? "Hubo varios intentos seguidos. Espere un minuto y vuelva a intentar."
        : axios.isAxiosError(e) && e.response?.data?.message
        ? String(e.response.data.message)
        : "No se pudo enviar su solicitud. Intente de nuevo en unos minutos.";
      setSolicitudes((p) => ({ ...p, [idTarjeta]: { error: msg } }));
    }
  };

  // ---------------------------------------------------------------- Perfil tributario de la empresa

  const cambiarPerfil = <K extends CampoPerfil>(c: K, v: DatosPerfil[K]) => {
    setPerfil((p) => ({ ...p, [c]: v }));
    // El error se quita apenas lo corrige
    if (erroresPerfil[c]) setErroresPerfil((e) => ({ ...e, [c]: undefined }));
    if (c === "tipo_contribuyente") setErroresPerfil((e) => ({ ...e, tipo_contribuyente_otro: undefined }));
    if (c === "regimen_tributario") setErroresPerfil((e) => ({ ...e, regimen_otro: undefined }));
    if (error) setError(null);
  };

  const alternarCondicion = (c: string) =>
    cambiarPerfil("condiciones", perfil.condiciones.includes(c) ? perfil.condiciones.filter((x) => x !== c) : [...perfil.condiciones, c]);

  const continuarPerfil = () => {
    interactuo.current = true;
    const nuevos: Partial<Record<CampoPerfil, string>> = {};
    CAMPOS_PASO_1.forEach((c) => {
      const e = errorPerfil(c, perfil);
      if (e) nuevos[c] = e;
    });
    setErroresPerfil(nuevos);
    const primero = CAMPOS_PASO_1.find((c) => nuevos[c]);
    if (primero) {
      document.getElementById(`perfil-${primero}`)?.focus();
      return;
    }
    setPasoPerfil(1);
  };

  const abrirDatos = async () => {
    interactuo.current = true;
    if (bloqueado) return;
    setConfirmar(false);
    setError(null);
    setModoDatos("actualizar");
    setPerfil(perfilGuardado.current);
    setPasoPerfil(0);
    setErroresPerfil({});
    agregar({ id: nuevoId(), de: "usuario", texto: "Quiero actualizar el perfil de mi empresa" });
    setFase("espera");
    await decir("Claro. Cambie lo que necesite; su consulta sigue guardada.");
    setFase("datos");
  };

  const cancelarDatos = () => {
    setError(null);
    setErroresPerfil({});
    setFase("consulta");
  };

  const guardarDatos = async () => {
    if (bloqueado || !ruc) return;
    const d: DatosPerfil = {
      ...perfil,
      actividad_economica: perfil.actividad_economica.trim(),
      tipo_contribuyente_otro: perfil.tipo_contribuyente === OTRO_TIPO ? perfil.tipo_contribuyente_otro.trim() : "",
      regimen_otro: perfil.regimen_tributario === OTRO_REGIMEN ? perfil.regimen_otro.trim() : "",
      // En el orden de la lista
      condiciones: CONDICIONES.filter((c) => perfil.condiciones.includes(c)),
      info_adicional: perfil.info_adicional.trim(),
    };
    setError(null);
    setOcupado(true);
    try {
      const e = await guardarDatosEmpresa(ruc, d);
      setMiembro((m) => (m ? { ...m, ...e } : e));
      perfilGuardado.current = d;
      agregar({ id: nuevoId(), de: "usuario", texto: resumenPerfil(d) });
      setFase("espera");
      await decir(
        modoDatos === "primera"
          ? `Gracias, guardé el perfil de su empresa. ${PREGUNTA_CONSULTA}`
          : "Listo, actualicé el perfil de su empresa. Lo usaremos desde esta consulta.",
      );
      setFase("consulta");
    } catch (err) {
      const r = axios.isAxiosError(err) ? err.response : undefined;
      if (r?.status === 422) {
        const errs = (r.data?.errors ?? {}) as Record<string, string[]>;
        const campos = Object.keys(errs).filter((k): k is CampoPerfil => k in PERFIL_VACIO && !k.startsWith("condiciones"));
        if (campos.length) {
          setErroresPerfil(Object.fromEntries(campos.map((k) => [k, errs[k][0]])));
          if (campos.some((k) => CAMPOS_PASO_1.includes(k))) setPasoPerfil(0);
        } else {
          setError(String(Object.values(errs).flat()[0] ?? r.data?.message ?? "Revise los datos."));
        }
      } else if (r?.status === 429) {
        setError("Hubo demasiados intentos seguidos. Espere un minuto y vuelva a intentar.");
      } else {
        setError("No pudimos guardar el perfil de su empresa. Intente de nuevo en un momento.");
      }
    } finally {
      setOcupado(false);
    }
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

  // "Enviar consulta" primero muestra el aviso corto
  const revisarAntesDeEnviar = () => {
    interactuo.current = true;
    if (bloqueado) return;
    const problema = errorConsulta();
    if (problema) return setError(problema);
    setError(null);
    setConfirmar(true);
  };

  const volverAConsulta = () => {
    setConfirmar(false);
    consultaRef.current?.focus();
  };

  const enviarConsulta = async () => {
    if (bloqueado || !ruc) return;
    const valor = entrada.trim();
    const problema = errorConsulta();
    if (problema || !tipo) {
      setConfirmar(false);
      return setError(problema ?? FALTA_TIPO);
    }

    setError(null);
    setConfirmar(false);
    setOcupado(true);
    setProgresoEnvio(archivos.length ? 0 : null);

    const fd = new FormData();
    fd.append("ruc", ruc);
    fd.append("tipo", tipo);
    fd.append("consulta", valor);
    archivos.forEach((a) => fd.append("archivos[]", a));

    try {
      const { data } = await api.post("/membresia/consulta", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => {
          if (archivos.length && e.total) setProgresoEnvio(Math.round((e.loaded / e.total) * 100));
        },
      });
      agregar({ id: nuevoId(), de: "usuario", texto: valor, tipo, archivos: archivos.map((a) => ({ nombre: a.name, tamano: a.size })) });
      setEntrada("");
      setArchivos([]);
      if (typeof data.restantes === "number") {
        setPrueba({ restantes: data.restantes, limite: data.limite, vence: data.vence ?? null, esPrueba: !!data.es_prueba });
      }
      setFase("espera");
      setEscribiendo(true);
      await pausa(700);
      setEscribiendo(false);
      agregar({
        id: nuevoId(),
        de: "exito",
        numero: numeroConsulta(data.consulta_id),
        correo: data.correo_registrado ?? miembro?.correo_registrado ?? "",
        nombre: data.nombre ?? miembro?.nombre ?? "",
      });
      setFase("fin");
    } catch (e) {
      if (axios.isAxiosError(e) && e.response) {
        const { status, data } = e.response;
        if (status === 403) {
          const est = data as EstadoRuc;
          return mostrarLimite(data?.codigo === "LIMITE_ALCANZADO" ? "agotada" : variantePara({ ...est, estado: data?.codigo === "SUSCRIPCION_DESACTIVADA" ? "desactivada" : "vencida", es_prueba: data?.codigo === "PRUEBA_VENCIDA" }), est.vence ?? null);
        }
        if (status === 404) setError("No encontramos la membresía de su empresa. Cierre sesión e ingrese de nuevo; su texto sigue aquí.");
        else if (status === 422 && data?.errors) setError(String(Object.values(data.errors).flat()[0]));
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
    await decir("Claro. ¿Cuál es su nueva consulta? Elija el tema y cuéntenos el caso.");
    setFase("consulta");
  };

  // ---------------------------------------------------------------- Progreso

  const etapa = fase === "fin" ? 2 : fase === "consulta" || (fase === "datos" && modoDatos === "actualizar") ? 1 : 0;
  const avance = etapa === 2 ? 100 : etapa === 1 ? 66 : fase === "datos" ? (pasoPerfil === 0 ? 15 : 40) : 6;
  const largo = entrada.trim().length;
  const sinCaja = fase === "espera" || (fase === "fin" && agotado);

  // ---------------------------------------------------------------- Render

  return (
    <div ref={raiz} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_-12px_rgba(23,30,39,0.18)]">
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
              {escribiendo ? "Escribiendo…" : miembro?.empresa ? miembro.empresa : "Consultoría tributaria y contable"}
            </p>
          </div>
          {prueba && (
            <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5" title={textoRestantes(prueba.restantes)}>
              <p className="text-xs font-semibold text-navy-900">
                {prueba.restantes} de {prueba.limite}
                <span className="font-normal text-slate-500"> consultas</span>
              </p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden>
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${prueba.limite ? (prueba.restantes / prueba.limite) * 100 : 0}%` }} />
              </div>
              {prueba.vence && prueba.restantes > 0 && (
                <p className="mt-0.5 hidden text-[10px] text-slate-500 sm:block">
                  {prueba.esPrueba ? "Prueba" : "Período"} hasta el {fechaCorta(prueba.vence)}
                </p>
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
        className={`relative space-y-3 overflow-y-auto bg-slate-50/70 px-3 py-5 sm:px-5 ${
          // Mientras llena el perfil, la conversación se achica para que el formulario se vea sin bajar
          fase === "datos" ? "h-[min(34vh,300px)] min-h-56" : "h-[min(56vh,600px)] min-h-95 sm:h-[min(68vh,600px)]"
        }`}
      >
        {mensajes.map((m, i) => {
          const anterior = mensajes[i - 1];
          const seguido = anterior && ["bot", "exito", "limite"].includes(anterior.de) && m.de !== "usuario";

          if (m.de === "bot")
            return (
              <BurbujaBot key={m.id} sinAvatar={!!seguido}>
                {m.texto}
              </BurbujaBot>
            );

          if (m.de === "usuario")
            return (
              <div key={m.id} className="flex flex-col items-end animate-[aparecer_.25s_ease-out]">
                <div className="max-w-[88%] whitespace-pre-wrap wrap-break-word rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-[0.92rem] leading-relaxed text-white sm:max-w-[80%]">
                  {m.tipo && (
                    <span className="mb-1.5 inline-block rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-brand-500">
                      {TEXTO_TIPO[m.tipo]}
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
                      Gracias, {m.nombre}. Enviaremos la respuesta por escrito a <span className="font-semibold text-navy-900">{m.correo}</span>.
                    </p>
                    <ol className="space-y-2 text-[0.85rem] text-slate-600">
                      {[
                        "Un especialista de MHORIZON revisa su caso y los documentos.",
                        "Recibe la respuesta en su correo, con un informe en PDF (hasta 2 días hábiles).",
                        "Todas sus consultas quedan en el Portal Cliente.",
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
                  <p className="text-xs font-semibold uppercase tracking-widest text-brand-500">{TITULO_LIMITE[m.variante]}</p>
                  <p className="text-[0.95rem] leading-relaxed text-white/90">{TEXTO_LIMITE(m.variante, m.vence)}</p>
                  <AccionesLimite
                    variante={m.variante}
                    estado={solicitudes[m.id]}
                    pendiente={miembro?.solicitud ?? null}
                    conSesion={conSesion}
                    onSolicitar={(tipo) => solicitar(m.id, tipo)}
                  />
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

        {fase === "cuenta" && cuenta && (
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              {cuenta.tipo === "equipo" ? (
                <Link to="/intranet" className={`${claseEnlacePrincipal} flex-1`}>
                  Ir a Mis Consultorías <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/soluciones/membresia#contacto" className={`${claseEnlacePrincipal} flex-1`}>
                    Hablar con un asesor <ArrowRight size={16} />
                  </Link>
                  <Link to={cuenta.portal} className={`${claseSecundario} flex-1`}>
                    Ir a mi Portal Cliente
                  </Link>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={salirDeCuenta}
              disabled={bloqueado}
              className="cursor-pointer text-xs font-semibold text-slate-500 underline-offset-2 hover:text-brand-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              ¿Consulta por otra empresa? Cerrar sesión
            </button>
          </div>
        )}
        
        {/* Perfil tributario de la empresa: la primera vez (si falta) o cuando quiere actualizarlo. 2 pasos para verlo sin bajar */}
        {fase === "datos" && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (pasoPerfil === 0) continuarPerfil();
              else guardarDatos();
            }}
            className="space-y-3.5"
            aria-labelledby="perfil-titulo"
          >
            <div className="flex items-center justify-between gap-3">
              <p id="perfil-titulo" className="text-sm font-semibold text-navy-900">
                {pasoPerfil === 0 ? "Perfil tributario de su empresa" : "Condiciones que aplican a su empresa"}
              </p>
              <div className="flex shrink-0 items-center gap-2 text-[11px] font-medium text-slate-500">
                <span aria-live="polite">Paso {pasoPerfil + 1} de 2</span>
                <span className="flex gap-1" aria-hidden>
                  {[0, 1].map((i) => (
                    <span key={i} className={`h-1 w-5 rounded-full ${i <= pasoPerfil ? "bg-brand-600" : "bg-slate-200"}`} />
                  ))}
                </span>
              </div>
            </div>

            {pasoPerfil === 0 ? (
              <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">
                <CampoPerfilUI id="actividad_economica" etiqueta="Actividad económica" error={erroresPerfil.actividad_economica}>
                  <input
                    id="perfil-actividad_economica"
                    ref={actividadRef}
                    value={perfil.actividad_economica}
                    maxLength={255}
                    autoComplete="off"
                    disabled={ocupado}
                    aria-invalid={!!erroresPerfil.actividad_economica}
                    aria-describedby={erroresPerfil.actividad_economica ? "perfil-actividad_economica-error" : undefined}
                    onChange={(e) => cambiarPerfil("actividad_economica", e.target.value)}
                    className={CAMPO_DATOS}
                  />
                </CampoPerfilUI>
                <CampoPerfilUI id="ingresos" etiqueta="Ingresos anuales" error={erroresPerfil.ingresos} lista>
                  <ListaDesplegable
                    id="perfil-ingresos"
                    labelledBy="perfil-ingresos-etiqueta"
                    opciones={INGRESOS.map((i) => ({ valor: i, texto: i }))}
                    value={perfil.ingresos}
                    onChange={(v) => cambiarPerfil("ingresos", v)}
                    invalido={!!erroresPerfil.ingresos}
                    describedBy={erroresPerfil.ingresos ? "perfil-ingresos-error" : undefined}
                    disabled={ocupado}
                    className={CAMPO_DATOS}
                  />
                </CampoPerfilUI>
                <div className="space-y-2">
                  <CampoPerfilUI id="tipo_contribuyente" etiqueta="Tipo de contribuyente" error={erroresPerfil.tipo_contribuyente} lista>
                    <ListaDesplegable
                      id="perfil-tipo_contribuyente"
                      labelledBy="perfil-tipo_contribuyente-etiqueta"
                      opciones={TIPOS_CONTRIBUYENTE.map((t) => ({ valor: t, texto: t === OTRO_TIPO ? "Otros (especificar)" : t }))}
                      value={perfil.tipo_contribuyente}
                      onChange={(v) => cambiarPerfil("tipo_contribuyente", v)}
                      invalido={!!erroresPerfil.tipo_contribuyente}
                      describedBy={erroresPerfil.tipo_contribuyente ? "perfil-tipo_contribuyente-error" : undefined}
                      disabled={ocupado}
                      className={CAMPO_DATOS}
                    />
                  </CampoPerfilUI>
                  {perfil.tipo_contribuyente === OTRO_TIPO && (
                    <CampoEspecificar
                      id="tipo_contribuyente_otro"
                      etiqueta="Especifique el tipo de contribuyente"
                      valor={perfil.tipo_contribuyente_otro}
                      error={erroresPerfil.tipo_contribuyente_otro}
                      disabled={ocupado}
                      onChange={(v) => cambiarPerfil("tipo_contribuyente_otro", v)}
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <CampoPerfilUI id="regimen_tributario" etiqueta="Régimen tributario" error={erroresPerfil.regimen_tributario} lista>
                    <ListaDesplegable
                      id="perfil-regimen_tributario"
                      labelledBy="perfil-regimen_tributario-etiqueta"
                      opciones={REGIMENES.map((r) => ({ valor: r, texto: r === OTRO_REGIMEN ? `${r} (especificar)` : r }))}
                      value={perfil.regimen_tributario}
                      onChange={(v) => cambiarPerfil("regimen_tributario", v)}
                      invalido={!!erroresPerfil.regimen_tributario}
                      describedBy={erroresPerfil.regimen_tributario ? "perfil-regimen_tributario-error" : undefined}
                      disabled={ocupado}
                      className={CAMPO_DATOS}
                    />
                  </CampoPerfilUI>
                  {perfil.regimen_tributario === OTRO_REGIMEN && (
                    <CampoEspecificar
                      id="regimen_otro"
                      etiqueta="Especifique el régimen"
                      valor={perfil.regimen_otro}
                      error={erroresPerfil.regimen_otro}
                      disabled={ocupado}
                      onChange={(v) => cambiarPerfil("regimen_otro", v)}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div role="group" aria-labelledby="perfil-titulo" aria-describedby="perfil-condiciones-ayuda">
                  <p id="perfil-condiciones-ayuda" ref={condicionesRef} tabIndex={-1} className="mb-2 text-xs text-slate-500 outline-none">
                    Marque todas las que correspondan. Si ninguna aplica, continúe sin marcar.
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {CONDICIONES.map((c) => {
                      const marcada = perfil.condiciones.includes(c);
                      return (
                        <li key={c}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={marcada}
                            disabled={ocupado}
                            onClick={() => alternarCondicion(c)}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-left text-[13px] font-medium leading-tight transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                              marcada
                                ? "border-brand-600 bg-brand-50 text-brand-700"
                                : "border-slate-200 bg-white text-navy-800 hover:border-brand-500 hover:text-brand-700"
                            }`}
                          >
                            <span
                              aria-hidden
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                marcada ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"
                              }`}
                            >
                              {marcada && <Check size={11} strokeWidth={3} />}
                            </span>
                            {c}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div>
                  <label htmlFor="perfil-info_adicional" className="mb-1.5 block text-xs font-semibold text-navy-800">
                    Otra información de su empresa <span className="font-normal text-slate-400">· opcional</span>
                  </label>
                  <textarea
                    id="perfil-info_adicional"
                    rows={2}
                    maxLength={1000}
                    value={perfil.info_adicional}
                    disabled={ocupado}
                    onChange={(e) => cambiarPerfil("info_adicional", e.target.value)}
                    placeholder="Sucursales, operaciones con partes relacionadas u otro dato que ayude a responderle."
                    className={`${CAMPO_DATOS} min-h-24 resize-y sm:min-h-0`}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
                <Lock size={12} className="mt-px shrink-0" />
                Se guarda en su membresía y se usa en todas sus consultas.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {pasoPerfil === 1 ? (
                  <button type="button" onClick={() => setPasoPerfil(0)} disabled={bloqueado} className={claseSecundario}>
                    <ArrowLeft size={15} /> Atrás
                  </button>
                ) : (
                  modoDatos === "actualizar" && (
                    <button type="button" onClick={cancelarDatos} disabled={bloqueado} className={claseSecundario}>
                      Cancelar
                    </button>
                  )
                )}
                <BotonPrincipal type="submit" disabled={bloqueado}>
                  {ocupado ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" /> Guardando…
                    </>
                  ) : pasoPerfil === 0 ? (
                    <>
                      Continuar <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      {modoDatos === "primera" ? "Guardar y continuar" : "Guardar cambios"} <ArrowRight size={16} />
                    </>
                  )}
                </BotonPrincipal>
              </div>
            </div>
          </form>
        )}

        {/* La consulta, como respuesta en el chat */}
        {fase === "consulta" && (
          <div className="space-y-3">
            <button type="button" onClick={abrirDatos} disabled={bloqueado}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50">
                <Building2 size={14} /> Actualizar el perfil de su empresa
            </button>
            <div>
              <p id="tipo-chat" className="mb-1.5 text-xs font-semibold text-navy-800">
                Tema de la consulta <span className="font-normal text-slate-400">· obligatorio</span>
              </p>
              <div role="radiogroup" aria-labelledby="tipo-chat" className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.6fr]">
                {TIPOS.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={tipo === t.id}
                    disabled={ocupado}
                    onClick={() => {
                      setTipo(t.id);
                      setConfirmar(false);
                      if (error === FALTA_TIPO) setError(null);
                    }}
                    className={`${claseOpcion(tipo === t.id)} text-center ${i === 2 ? 'col-span-2 sm:col-span-1' : ''}`}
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
                  if (confirmar) setConfirmar(false);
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
                className="block max-h-56 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-base leading-relaxed text-navy-900 outline-none transition field-sizing-content placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 sm:text-sm"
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
                    <span className="max-w-37.5 truncate font-medium sm:max-w-50">{a.name}</span>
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

            {confirmar && (
              <div
                role="alertdialog"
                aria-labelledby="aviso-envio"
                className="flex flex-col gap-3 rounded-xl border border-brand-500/30 bg-brand-50 p-3.5 animate-[aparecer_.25s_ease-out] sm:flex-row sm:items-center"
              >
                <p id="aviso-envio" className="flex flex-1 items-start gap-2 text-[13px] leading-relaxed text-navy-900">
                  <Info size={16} className="mt-0.5 shrink-0 text-brand-600" />
                  Antes de enviar su consulta, revise si incluye cualquier otra información que nos permita tener mayor precisión en nuestra respuesta.
                </p>
                <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
                  <button type="button" onClick={volverAConsulta} className={`${claseSecundario} py-2.5`}>
                    Revisar mi consulta
                  </button>
                  <BotonPrincipal onClick={enviarConsulta} disabled={bloqueado} className="py-2.5">
                    Enviar consulta <SendHorizontal size={16} />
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
                ? `Le quedan ${prueba.restantes} de ${prueba.limite} consultas${prueba.vence ? `, hasta el ${fechaLarga(prueba.vence)}` : ""}.`
                : "Usó todas las consultas de este período."}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              {prueba && prueba.restantes > 0 ? (
                <>
                  <Link to="/intranetClientes" className={claseSecundario}>
                    Ver mis consultas
                  </Link>
                  <BotonPrincipal onClick={otraConsulta} disabled={bloqueado}>
                    <RotateCcw size={16} /> Hacer otra consulta
                  </BotonPrincipal>
                </>
              ) : (
                <a
                  href="/soluciones/membresia#planes"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
                >
                  Conocer la Membresía <ArrowRight size={16} />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
