import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CircleAlert,
  CircleCheck,
  CloudUpload,
  FileText,
  Hash,
  KeyRound,
  LoaderCircle,
  Lock,
  Paperclip,
  Pencil,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  UserPlus,
  X,
} from "lucide-react";
import api from "../../api/axios";
import { Isotipo } from "./Isotipo";
import { ModalRegistro } from "../Membresia/ModalRegistro";
import { cerrarSesion, leerSesion, type Sesion } from "../../sesion";
import {
  EVENTO_REGISTRO,
  errorRuc,
  formatearRuc,
  guardarDatosEmpresa,
  guardarRuc,
  leerRuc,
  olvidarRuc,
  soloDigitos,
  solicitarMembresia,
  verificarRuc,
  type EstadoRuc,
  type RegistroOk,
  type TipoSolicitud,
} from "../Membresia/membresiaApi";
import {
  CONSEJOS,
  EJEMPLOS_CONSULTA,
  INGRESOS,
  MAX_ARCHIVOS,
  MAX_CONSULTA,
  MAX_MB,
  MIN_CONSULTA,
  TIPOS,
  fechaCorta,
  fechaLarga,
  numeroConsulta,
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

// datos = actividad, ingresos y otra información de la empresa
// acceso = ¿tiene usuario? · retorno = RUC recordado · ruc = escribe su RUC · espera = el asistente está respondiendo
type Fase = "acceso" | "retorno" | "ruc" | "datos" | "cuenta" | "espera" | "consulta" | "fin";

const CAMPO_DATOS =
  "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 sm:text-sm";
  
type Prueba = { restantes: number; limite: number; vence: string | null; esPrueba: boolean };

let contador = 0;
const nuevoId = () => ++contador;

const sinMovimiento = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const ETAPAS = ["Su acceso", "Su consulta", "Enviada"];

const SALUDO =
  "Hola, soy el asistente de MHORIZON. Antes de recibir su consulta necesito saber si ya tiene su usuario de la Membresía tributaria. " +
  "¿Ya tiene una cuenta activa?";

const PREGUNTA_CONSULTA =
  "¿Cuál es su consulta? Elija el tema y cuéntenos con el mayor detalle posible: qué pasó, fechas, montos y qué necesita decidir. " +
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



// ------------------------------------------------------------------ Elegir cómo entrar (en la zona de respuesta)

const OpcionAcceso = ({
  icono: Icono,
  titulo,
  texto,
  principal,
  ...props
}: { icono: typeof UserPlus; titulo: string; texto: string; principal?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    {...props}
    className={`group flex flex-1 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
      principal
        ? "border-brand-600 bg-brand-600 text-white shadow-sm hover:bg-brand-700"
        : "border-slate-200 bg-white text-navy-900 hover:border-brand-500 hover:bg-brand-50"
    }`}
  >
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${principal ? "bg-white/15" : "bg-brand-50 text-brand-600"}`}>
      <Icono size={18} />
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold leading-tight">{titulo}</span>
      <span className={`block text-xs leading-snug ${principal ? "text-white/80" : "text-slate-500"}`}>{texto}</span>
    </span>
    <ArrowRight size={16} className="ml-auto shrink-0 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
  </button>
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

const hayToken = () => {
  try {
    return !!localStorage.getItem("token");
  } catch {
    return false;
  }
};

const saludoInicial = (ruc: string | null): Mensaje[] =>
  ruc
    ? [{ id: nuevoId(), de: "bot", texto: `Hola de nuevo. Tenemos guardado el RUC ${formatearRuc(ruc)}. ¿Continuamos con él?` }]
    : [{ id: nuevoId(), de: "bot", texto: SALUDO }];

export const ChatConsulta = () => {
  const guardado = useRef<string | null>(leerRuc());
  const esperaSesion = useRef(hayToken());

  const [mensajes, setMensajes] = useState<Mensaje[]>(() =>
    esperaSesion.current
      ? []
      : guardado.current
      ? [
          {
            id: nuevoId(),
            de: "bot",
            texto: `Hola de nuevo. Tenemos guardado el RUC ${formatearRuc(guardado.current)}. ¿Continuamos con él?`,
          },
        ]
      : [{ id: nuevoId(), de: "bot", texto: SALUDO }],
  );
  const [fase, setFase] = useState<Fase>(esperaSesion.current ? "espera" : guardado.current ? "retorno" : "acceso");
  const [registroAbierto, setRegistroAbierto] = useState(false);
  // Activar, renovar o más consultas (pago manual): por tarjeta del chat, enviando · hecha (con el correo) · error
  const [solicitudes, setSolicitudes] = useState<Record<number, "enviando" | { correo: string } | { error: string }>>({});
  // Con la sesión iniciada no se pide el RUC: se espera a saber quién es antes de saludar
  const [conSesion, setConSesion] = useState(false);
  const [cuenta, setCuenta] = useState<Sesion | null>(null);


  // Membresía con la que se está consultando
  const [ruc, setRuc] = useState<string | null>(null);
  const [miembro, setMiembro] = useState<EstadoRuc | null>(null);
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [agotado, setAgotado] = useState(false);
  const [rucEscrito, setRucEscrito] = useState("");
  const [errorRucCampo, setErrorRucCampo] = useState<string | null>(null);
  const [modoDatos, setModoDatos] = useState<"primera" | "actualizar">("primera");
  const [actividad, setActividad] = useState("");
  const [ingresos, setIngresos] = useState("");
  const [infoAdicional, setInfoAdicional] = useState("");
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [entrada, setEntrada] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escribiendo, setEscribiendo] = useState(() => esperaSesion.current);
  const [progresoEnvio, setProgresoEnvio] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  // Confirmación antes de enviar: 1) ¿está completa? 2) aviso de que una consulta incompleta se repite y descuenta
  const [confirmar, setConfirmar] = useState<null | "completa" | "uso">(null);

  const raiz = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const consultaRef = useRef<HTMLTextAreaElement | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const rucRef = useRef<HTMLInputElement>(null);
  const actividadRef = useRef<HTMLInputElement>(null);
  const interactuo = useRef(false);
  // El modal ya avisó que la persona se registró y siguió con su consulta: al cerrarse no debe decir "sin problema"
  const registrado = useRef(false);

  const bloqueado = ocupado || escribiendo;
  const ultimo = mensajes[mensajes.length - 1];

  // Baja el chat (solo el chat, no la página)
  useEffect(() => {
    const el = chatRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: sinMovimiento() ? "auto" : "smooth" });
  }, [mensajes, escribiendo, ultimo]);

  // Lleva el foco a la consulta o al RUC cuando el asistente lo pide (no al cargar, para no abrir el teclado del celular)
  useEffect(() => {
    if (!interactuo.current || bloqueado) return;
    if (fase === "consulta") consultaRef.current?.focus({ preventScroll: true });
    if (fase === "ruc") rucRef.current?.focus({ preventScroll: true });
    if (fase === "datos") actividadRef.current?.focus( {preventScroll: true });
  }, [bloqueado, fase]);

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

  // ---------------------------------------------------------------- Entrar a la consulta con un RUC

  const entrarConMembresia = async (rucOk: string, e: EstadoRuc, sesionIniciada = false) => {
    setRuc(rucOk);
    setMiembro(e);
    guardarRuc(rucOk);
    guardado.current = rucOk;
    setFase("espera");

    if (!e.puede_consultar) {
      setPrueba({ restantes: 0, limite: e.limite, vence: e.vence, esPrueba: !!e.es_prueba });
      return mostrarLimite(variantePara(e), e.vence);
    }

    setAgotado(false);
    setPrueba({ restantes: e.restantes, limite: e.limite, vence: e.vence, esPrueba: !!e.es_prueba });
    const que = e.es_prueba ? "Su prueba gratis" : "Su membresía";
    await decir(
      // "S.A." ya termina en punto: no se repite
      (sesionIniciada
        ? `Hola de nuevo, ${e.nombre ?? ""}. Su sesión está iniciada con ${e.empresa?.replace(/\.$/, "")}. `
        : `Hola, ${e.nombre ?? ""}. Encontré la membresía de ${e.empresa?.replace(/\.$/, "")}. `) +
        `${que} está activa: le quedan ${e.restantes} de ${e.limite} consultas` +
        `${e.vence ? `, hasta el ${fechaLarga(e.vence)}` : ""}. Enviaremos la respuesta por escrito a ${e.correo_registrado}.`,
    );
    if (e.estado === "por_renovar" && e.acceso_hasta) {
      await decir(`Su período terminó. Mantiene el acceso hasta el ${fechaLarga(e.acceso_hasta)} mientras se confirma el pago de su renovación.`);
    }
    await pedirConsulta(e);
  };

  // ---------------------------------------------------------------- Sesión iniciada: sin pedir el RUC

  const iniciarConSesion = useEffectEvent(async () => {
    const s = await leerSesion(true);
    const m = s?.membresia;
    if (m && m.estado !== "no_registrado") {
      setConSesion(true);
      await entrarConMembresia(m.ruc, m, true);
      return;
    }
    // Sin sesión válida, o es del equipo / un cliente sin membresía: el chat empieza como siempre
    esperaSesion.current = false;
    if (s) {
      setCuenta(s);
      setConSesion(true);
      setEscribiendo(false);
      setMensajes([]);
      const nombre = s.usuario.nombre.split(" ")[0];
      await decir(
        s.tipo === "equipo"
          ? `Hola, ${nombre}. Inició sesión con su usuario de MHORIZON. Sus consultas, sin límite, se hacen desde la intranet, en Mis Consultorías.`
          : `Hola, ${nombre}. Su usuario${s.empresa ? ` de ${s.empresa.replace(/\.$/, "")}` : ""} no tiene activa la membresía de consultoría, así que desde aquí no puede enviar consultas. Un asesor puede activarla para su empresa.`,
      );
      setFase("cuenta");
      return;
    }
    setEscribiendo(false);
    setMensajes(saludoInicial(guardado.current));
    setFase(guardado.current ? "retorno" : "acceso");
  });

  useEffect(() => {
    if (esperaSesion.current) iniciarConSesion();
  }, []);

  const salirDeCuenta = async () => {
    interactuo.current = true;
    if (bloqueado) return;
    agregar({ id: nuevoId(), de: "usuario", texto: "Cerrar sesión y continuar" });
    setFase("espera");
    setOcupado(true);
    await cerrarSesion();
    setOcupado(false);
    setCuenta(null);
    setConSesion(false);
    await decir("Listo, cerré su sesión. ¿Ya tiene una cuenta con membresía o prefiere crear su usuario?");
    setFase("acceso");
  }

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

  // ---------------------------------------------------------------- Crear usuario (modal)

  const elegirCrear = () => {
    interactuo.current = true;
    if (bloqueado) return;
    agregar({ id: nuevoId(), de: "usuario", texto: "Quiero crear mi usuario" });
    setRegistroAbierto(true);
  };

  const cerrarRegistro = async () => {
    setRegistroAbierto(false);
    if (registrado.current) {
      registrado.current = false;
      return;
    }
    if (fase !== "acceso" && fase !== "retorno") return;
    // Se registró pero dejó la primera consulta para después: su RUC ya quedó guardado
    const nuevo = leerRuc();
    if (nuevo && nuevo !== guardado.current) {
      guardado.current = nuevo;
      setFase("retorno");
      await decir(`Su usuario ya está creado. Cuando quiera, continúe con su RUC ${formatearRuc(nuevo)} para hacer su primera consulta.`);
      return;
    }
    await decir("Sin problema. Cuando quiera puede crear su usuario o ingresar su RUC.");
  };

  // El modal avisa (con un evento) cuando se registró y la persona eligió hacer su primera consulta
  const alRegistrarse = useEffectEvent(async (r: RegistroOk) => {
    interactuo.current = true;
    registrado.current = true;
    setRegistroAbierto(false);
    raiz.current?.scrollIntoView({ behavior: sinMovimiento() ? "auto" : "smooth", block: "center" });
    if (fase !== "acceso" && fase !== "retorno" && fase !== "ruc") return;
    setError(null);
    await entrarTrasRegistro(r);
  });

  useEffect(() => {
    const oyente = (e: Event) => alRegistrarse((e as CustomEvent<RegistroOk>).detail);
    window.addEventListener(EVENTO_REGISTRO, oyente);
    return () => window.removeEventListener(EVENTO_REGISTRO, oyente);
  }, []);

  const entrarTrasRegistro = async (r: RegistroOk) => {
    if (r.sesion?.token) setConSesion(true);
    setRuc(r.ruc);
    setMiembro(r);
    guardado.current = r.ruc;
    setAgotado(false);
    setPrueba({ restantes: r.restantes, limite: r.limite, vence: r.vence, esPrueba: true });
    setFase("espera");
    await decir(
      `¡Listo, ${r.nombre ?? ""}! Su prueba gratis de 30 días está activa${r.vence ? ` hasta el ${fechaLarga(r.vence)}` : ""} y tiene ${r.restantes} consultas. ` +
        `Le enviamos un correo a ${r.correo} con estos datos. Sus consultas e informes quedan en el Portal Cliente.`,
    );
    await pedirConsulta(r);
  };

  // ---------------------------------------------------------------- Ingresar mi RUC

  const elegirRuc = () => {
    interactuo.current = true;
    if (bloqueado) return;
    setError(null);
    setErrorRucCampo(null);
    setRucEscrito("");
    agregar({ id: nuevoId(), de: "usuario", texto: "Ya tengo mi usuario: ingresaré mi RUC" });
    decir("Perfecto. Escriba el RUC de su empresa (13 dígitos).").then(() => setFase("ruc"));
    setFase("espera");
  };

  const usarGuardado = async () => {
    const r = guardado.current;
    if (!r) return;
    interactuo.current = true;
    await comprobarRuc(r, `Sí, continuar con ${formatearRuc(r)}`);
  };

  const comprobarRuc = async (valor: string, texto?: string) => {
    interactuo.current = true;
    if (bloqueado) return;
    const problema = errorRuc(valor);
    if (problema) {
      setErrorRucCampo(problema);
      rucRef.current?.focus();
      return;
    }
    setErrorRucCampo(null);
    const limpio = soloDigitos(valor);
    agregar({ id: nuevoId(), de: "usuario", texto: texto ?? `RUC ${formatearRuc(limpio)}` });
    setOcupado(true);
    setFase("espera");
    try {
      const e = await verificarRuc(limpio);
      if (e.estado === "no_registrado") {
        olvidarRuc();
        guardado.current = null;
        await decir(
          `No encontré una membresía con el RUC ${formatearRuc(limpio)}. Revise el número o cree su usuario para activar su prueba de 30 días.`,
        );
        setFase("acceso");
        return;
      }
      await entrarConMembresia(limpio, e);
    } catch (e) {
      const limite = axios.isAxiosError(e) && e.response?.status === 429;
      await decir(
        limite
          ? "Hubo demasiados intentos seguidos. Espere un minuto y vuelva a escribir su RUC."
          : "No pude comprobar su RUC por un problema de conexión. Intente de nuevo en un momento.",
      );
      setFase("ruc");
    } finally {
      setOcupado(false);
    }
  };

  const cambiarDeRuc = () => {
    olvidarRuc();
    guardado.current = null;
    setFase("acceso");
    interactuo.current = true;
    decir("Claro. ¿Ya tiene una cuenta activa o prefiere crear su usuario?");
  };

  const pedirConsulta = async (e: EstadoRuc) => {
    if (e.datos_completos === false) {
      setModoDatos("primera");
      await decir(
        "Antes de su consulta, cuéntenos a qué se dedica su empresa y cuánto factura al año: cambian la respuesta. Se lo pedimos una sola vez.",
      );
      setFase("datos");
      return;
    }
    await decir(PREGUNTA_CONSULTA);
    setFase("consulta");
  }

  const abrirDatos = async () => {
    interactuo.current = true;
    if (bloqueado) return;
    setConfirmar(null);
    setError(null);
    setModoDatos("actualizar");
    agregar({ id: nuevoId(), de: "usuario", texto: "Quiero agregar o actualizar la información" });
    setFase("espera");
    await decir("Claro. Escriba solo lo que quiera agregar o cambiar. Su consulta sigue guardada");
    setFase("datos");
  }

  const limpiarDatos = () => {
    setActividad("");
    setIngresos("");
    setInfoAdicional("");
  };

  const cancelarDatos = () => {
    limpiarDatos();
    setError(null);
    setFase("consulta");
  }

  const datosListos = modoDatos === "primera" ? actividad.trim().length >= 3 && !!ingresos
    : actividad.trim().length >= 3 || !ingresos || !!infoAdicional.trim();

  const guardarDatos = async () => {
    interactuo.current = true;
    if (bloqueado || !ruc || !datosListos) return;
    const d = { actividad_economica: actividad.trim(), ingresos, info_adicional: infoAdicional.trim() };
    setError(null);
    setOcupado(true);
    try {
      const e = await guardarDatosEmpresa(ruc, d);
      setMiembro((m) => (m ? { ...m, ...e } : e));
      agregar({
        id: nuevoId(),
        de: "usuario",
        texto: [
          d.actividad_economica && `Actividad: ${d.actividad_economica}`,
          d.ingresos && `Ingresos: ${d.ingresos}`,
          d.info_adicional && `Otra información: ${d.info_adicional}`,
        ]
          .filter(Boolean)
          .join("\n"),
      });
      limpiarDatos();
      setFase("espera");
      if (modoDatos === "primera") {
        await decir("Gracias, guardé la información de su empresa.");
        await decir(PREGUNTA_CONSULTA);
      } else {
        await decir("Listo, actualicé la información de su empresa. La usaremos desde esta consulta.");
      }
      setFase("consulta");
    } catch (err) {
      const r = axios.isAxiosError(err) ? err.response : undefined;
      if (r?.status === 422) {
        setError(r.data?.errors ? String(Object.values(r.data.errors).flat()[0]) : String(r.data?.message ?? "Revise los datos."));
      } else if (r?.status === 429) {
        setError("Hubo demasiados intentos seguidos. Espere un minuto y vuelva a intentar.");
      } else {
        setError("No pudimos guardar la información. Intente de nuevo en un momento.");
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
    if (bloqueado || !ruc) return;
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
        if (status === 404) {
          setOcupado(false);
          setFase("acceso");
          return decir("No encontré una membresía con ese RUC. Ingrese su RUC otra vez o cree su usuario; su texto sigue guardado.");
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
    await decir("Claro, usaremos el mismo RUC. ¿Cuál es su nueva consulta? Elija el tipo y cuéntenos el caso.");
    setFase("consulta");
  };

  // ---------------------------------------------------------------- Progreso

  const etapa = fase === "fin" ? 2 : ruc && fase !== "acceso" && fase !== "ruc" && fase !== "retorno" ? 1 : 0;
  const avance = fase === "fin" ? 100 : etapa === 1 ? 70 : fase === "ruc" ? 30 : 8;
  const largo = entrada.trim().length;
  const sinCaja = fase === "espera" || (fase === "fin" && agotado);
  const rucListo = soloDigitos(rucEscrito).length === 13 && !errorRuc(rucEscrito);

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
        className="relative h-[min(56vh,600px)] min-h-95 sm:h-[min(68vh,600px)] space-y-3 overflow-y-auto bg-slate-50/70 px-3 py-5 sm:px-5"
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

        {/* ¿Ya tiene una cuenta activa? */}
        {fase === "acceso" && (
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <OpcionAcceso
                principal
                icono={UserPlus}
                titulo="Crear mi usuario"
                texto="Prueba gratis de 30 días"
                onClick={elegirCrear}
                disabled={bloqueado}
              />
              <OpcionAcceso icono={KeyRound} titulo="Ingresar mi RUC" texto="Ya tengo mi usuario" onClick={elegirRuc} disabled={bloqueado} />
            </div>
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
              <Lock size={12} className="mt-px shrink-0" />
              Una membresía por RUC. Sus datos son confidenciales y solo los ve nuestro equipo.
            </p>
          </div>
        )}

        {/* Persona que vuelve con su RUC guardado */}
        {fase === "retorno" && guardado.current && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <BotonPrincipal onClick={usarGuardado} disabled={bloqueado} className="flex-1">
              Sí, continuar con {formatearRuc(guardado.current)}
            </BotonPrincipal>
            <button type="button" onClick={cambiarDeRuc} disabled={bloqueado} className={`${claseSecundario} flex-1`}>
              Usar otro RUC o crear usuario
            </button>
          </div>
        )}

        {/* Escribe su RUC */}
        {fase === "ruc" && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              comprobarRuc(rucEscrito);
            }}
            className="space-y-2"
          >
            <label htmlFor="ruc-chat" className="block text-xs font-semibold text-navy-800">
              RUC de su empresa <span className="font-normal text-slate-400">· 13 dígitos</span>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Hash size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="ruc-chat"
                  ref={rucRef}
                  value={rucEscrito}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={16}
                  placeholder="0992 345 678 001"
                  disabled={ocupado}
                  aria-invalid={!!errorRucCampo}
                  aria-describedby={errorRucCampo ? "error-ruc" : undefined}
                  onChange={(e) => {
                    setRucEscrito(formatearRuc(e.target.value));
                    if (errorRucCampo) setErrorRucCampo(null);
                  }}
                  className="block w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3.5 text-base tracking-wide text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 aria-invalid:border-rose-400 aria-invalid:bg-rose-50/40 sm:text-sm"
                />
              </div>
              <BotonPrincipal type="submit" disabled={bloqueado || !rucListo} className="sm:w-auto">
                {ocupado ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" /> Buscando…
                  </>
                ) : (
                  <>
                    Continuar <ArrowRight size={16} />
                  </>
                )}
              </BotonPrincipal>
            </div>
            {errorRucCampo && (
              <p id="error-ruc" role="alert" className="flex items-start gap-1.5 text-xs text-rose-700">
                <CircleAlert size={13} className="mt-px shrink-0" /> {errorRucCampo}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>La respuesta llega al correo con el que se registró.</span>
              <button type="button" onClick={elegirCrear} className="cursor-pointer font-semibold text-brand-700 underline hover:text-brand-600">
                ¿No tiene usuario? Créelo gratis
              </button>
            </div>
          </form>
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
              ¿Consulta por otra empresa? Cerrar sesión y continuar
            </button>
          </div>
        )}
        
        {/* Datos de la empresa: la primera vez (si faltan) o cuando quiere agregar o actualizar */}
        {fase === "datos" && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              guardarDatos();
            }}
            className="space-y-3"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="actividad-chat" className="mb-1.5 block text-xs font-semibold text-navy-800">
                  Actividad económica <span className="font-normal text-slate-400">· {modoDatos === "primera" ? "obligatorio" : "opcional"}</span>
                </label>
                <input
                  id="actividad-chat"
                  ref={actividadRef}
                  value={actividad}
                  maxLength={255}
                  autoComplete="off"
                  placeholder="Ej.: venta de repuestos automotrices"
                  disabled={ocupado}
                  onChange={(e) => {
                    setActividad(e.target.value);
                    if (error) setError(null);
                  }}
                  className={CAMPO_DATOS}
                />
              </div>
              <div>
                <label htmlFor="ingresos-chat" className="mb-1.5 block text-xs font-semibold text-navy-800">
                  Ingresos anuales <span className="font-normal text-slate-400">· {modoDatos === "primera" ? "obligatorio" : "opcional"}</span>
                </label>
                <select
                  id="ingresos-chat"
                  value={ingresos}
                  disabled={ocupado}
                  onChange={(e) => {
                    setIngresos(e.target.value);
                    if (error) setError(null);
                  }}
                  className={CAMPO_DATOS}
                >
                  <option value="">{modoDatos === "primera" ? "Seleccione..." : "Sin cambios"}</option>
                  {INGRESOS.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="info-chat" className="mb-1.5 block text-xs font-semibold text-navy-800">
                Otra información de su empresa <span className="font-normal text-slate-400">· opcional</span>
              </label>
              <textarea
                id="info-chat"
                rows={2}
                maxLength={1000}
                value={infoAdicional}
                disabled={ocupado}
                onChange={(e) => setInfoAdicional(e.target.value)}
                placeholder="Ej.: somos exportadores, contribuyente especial, régimen RIMPE, tenemos sucursales…"
                className={`${CAMPO_DATOS} resize-y`}
              />
            </div>
            <p className="text-[11px] leading-snug text-slate-400">
              Se guarda en su membresía y se usa en sus próximas consultas.{modoDatos === "actualizar" && " Lo que deje en blanco no cambia."}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {modoDatos === "actualizar" && (
                <button type="button" onClick={cancelarDatos} disabled={bloqueado} className={claseSecundario}>
                  Cancelar
                </button>
              )}
              <BotonPrincipal type="submit" disabled={bloqueado || !datosListos}>
                {ocupado ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" /> Guardando…
                  </>
                ) : (
                  <>
                    Guardar y continuar <ArrowRight size={16} />
                  </>
                )}
              </BotonPrincipal>
            </div>
          </form>
        )}

        {/* La consulta, como respuesta en el chat */}
        {fase === "consulta" && (
          <div className="space-y-3">
            <button type="button" onClick={abrirDatos} disabled={bloqueado}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50">
                <Building2 size={14} /> Agregar o actualizar información de su empresa
            </button>
            <div>
              <p id="tipo-chat" className="mb-1.5 text-xs font-semibold text-navy-800">
                Tema de la consulta <span className="font-normal text-slate-400">(obligatorio)</span>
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
                      setConfirmar(null);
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
                ? `Le quedan ${prueba.restantes} de ${prueba.limite} consultas${prueba.vence ? `, hasta el ${fechaLarga(prueba.vence)}` : ""}.`
                : "Usó todas las consultas de este período."}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              {prueba && prueba.restantes > 0 ? (
                <>
                  <Link to="/loginPage" className={claseSecundario}>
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

      <ModalRegistro isOpen={registroAbierto} onClose={cerrarRegistro} onYaTengoCuenta={elegirRuc} />
    </div>
  );
};
