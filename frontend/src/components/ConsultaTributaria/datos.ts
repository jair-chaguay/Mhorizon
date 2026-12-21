// Datos y reglas del chat de consultoría tributaria y contable (/consulta-tributaria).
// Los límites y listas coinciden con ConsultaTributariaController.php y Consultante.php: si cambian allá, cambiarlos aquí.

export type Campo = "nombres" | "titulo" | "correo" | "telefono" | "empresa" | "ciudad" | "cargo" | "actividad_economica" | "ingresos";
export type Datos = Record<Campo, string>;
// "tributaria_contable" ya no se ofrece, pero se conserva para las consultas anteriores
export type Tipo = "tributaria" | "contable" | "otros" | "tributaria_contable";

export type DefCampo = {
  campo: Campo;
  etiqueta: string;
  pregunta: string; // lo que pregunta el asistente ({nombre} = primer nombre)
  falta: string; // mensaje cuando la respuesta está vacía
  tipo?: "text" | "email" | "tel" | "select";
  autoComplete?: string;
  inputMode?: "text" | "email" | "tel";
  placeholder?: string;
  opciones?: string[];
  sugerencias?: string[];
  validar?: (v: string) => string | null; // formato, cuando no está vacío
};

// Prueba gratis de la membresía: 10 consultas durante 30 días desde el registro (igual que Membresia.php)
export const LIMITE = 10;
export const DIAS_PRUEBA = 30;

export const MAX_ARCHIVOS = 5;
export const MAX_MB = 10;
export const MIN_CONSULTA = 30;
export const MAX_CONSULTA = 5000;
export const MEMBRESIA = "/soluciones/membresia";
export const WHATSAPP =
  "https://wa.me/593983643310?text=" +
  encodeURIComponent("Hola, quisiera hablar con un especialista sobre una consultoría tributaria.");
// Para pedir consultas sueltas cuando se acabaron las del período (el equipo las agrega desde la intranet)
export const WHATSAPP_MAS_CONSULTAS =
  "https://wa.me/593983643310?text=" +
  encodeURIComponent("Hola, usé todas las consultas de mi membresía y quisiera agregar más a este período.");

export const VACIO: Datos = {
  nombres: "",
  titulo: "",
  correo: "",
  telefono: "",
  empresa: "",
  cargo: "",
  ciudad: "",
  actividad_economica: "",
  ingresos: "",
};

export const INGRESOS = ["Hasta USD 20.000", "USD 20.001 a 300.000", "USD 300.001 a 1.000.000", "Más de USD 1.000.000"];

// Perfil tributario de la empresa (se pide una vez en el chat). Mismas listas que el servidor (Membresia.php).
export const OTRO_TIPO = "Otros";
export const OTRO_REGIMEN = "Otros regímenes especiales";

export const TIPOS_CONTRIBUYENTE = [
  "Persona natural obligada a llevar contabilidad",
  "Persona natural no obligada a llevar contabilidad",
  "Sociedad nacional",
  "Sucursal de sociedad extranjera",
  "Entidad del sector público",
  "Institución privada sin fines de lucro",
  "Fideicomiso mercantil",
  "Consorcio o asociación de empresas",
  OTRO_TIPO,
];

export const REGIMENES = [
  "Régimen general",
  "RIMPE – Emprendedor",
  "RIMPE – Negocio Popular",
  "Régimen de impuesto a la renta único",
  OTRO_REGIMEN,
];

export const CONDICIONES = [
  "Contribuyente especial",
  "Gran contribuyente",
  "Agente de retención designado por el SRI",
  "Artesano calificado",
  "Exportador habitual",
  "Realiza importaciones",
  "Realiza pagos al exterior",
  "Acogido al régimen de zonas francas",
  "Sujeto al ICE",
  "Aplica NIIF completas",
  "Aplica NIIF para PYMES",
];

// "Otros: cooperativa" se guarda así; para editarlo se separa en la opción y lo que escribió
export const separarOtro = (valor: string | null | undefined, otro: string): { opcion: string; texto: string } => {
  const v = valor ?? "";
  return v.startsWith(`${otro}: `) ? { opcion: otro, texto: v.slice(otro.length + 2) } : { opcion: v, texto: "" };
};

export const TIPOS: { id: Tipo; texto: string }[] = [
  { id: "tributaria", texto: "Tributaria" },
  { id: "contable", texto: "Contable" },
  { id: "otros", texto: "Otros relacionados" },
];

const digitos = (v: string) => v.replace(/\D/g, "");

export const CAMPOS: DefCampo[] = [
  {
    campo: "nombres",
    etiqueta: "Nombres y apellidos",
    pregunta:
      "Hola, soy el asistente de MHORIZON. Le haré unas preguntas para preparar su consultoría; todas son necesarias para analizar su caso. Para empezar, ¿cuáles son sus nombres y apellidos?",
    falta: "Debe ingresar sus nombres y apellidos para continuar.",
    autoComplete: "name",
    placeholder: "María Fernanda López Pérez",
    validar: (v) =>
      v.split(/\s+/).length < 2
        ? "Escriba al menos un nombre y un apellido."
        : /\d/.test(v)
          ? "El nombre no debe llevar números."
          : v.length > 255
            ? "El nombre es demasiado largo."
            : null,
  },
  {
    campo: "titulo",
    etiqueta: "Titulo o tratamiento",
    pregunta: "¿Con qué título o tratamiento nos dirigimos a usted? (Ing., CPA., Lcda., Sr., Sra.)",
    falta: "Debe indicar su título o tratamiento para ocntinuar",
    autoComplete: "honorific-prefix",
    placeholder: "CPA",
    sugerencias: ["Sr.", "Sra.", "Ing.", "CPA.", "Econ.", "Lcdo.", "Lcda.", "Abg.", "Dr.", "Dra.", "MBA."],
    validar: (v) => (/\d/.test(v) ? "El título no debe llevar números." : v.length > 30 ? "Escriba solo la abreviatura, como Ing. o CPA." : null),
  },
  {
    campo: "correo",
    etiqueta: "Correo electrónico",
    pregunta: "Gracias, {nombre}. ¿A qué correo le enviamos la respuesta?",
    falta: "Debe ingresar su correo para continuar: ahí le enviamos la respuesta.",
    tipo: "email",
    autoComplete: "email",
    inputMode: "email",
    placeholder: "nombre@empresa.com",
    validar: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : "Revise el correo: debe tener la forma nombre@empresa.com."),
  },
  {
    campo: "telefono",
    etiqueta: "Celular",
    pregunta: "¿Cuál es su número de celular? Lo usamos si necesitamos aclarar algo de su caso.",
    falta: "Debe ingresar su celular para continuar.",
    tipo: "tel",
    autoComplete: "tel",
    inputMode: "tel",
    placeholder: "099 123 4567",
    validar: (v) => {
      if (!/^[0-9+\s()-]+$/.test(v)) return "Use solo números (puede incluir +, espacios o guiones).";
      return digitos(v).length < 7 || v.length > 20 ? "Escriba un número de celular válido, como 099 123 4567." : null;
    },
  },
  {
    campo: "empresa",
    etiqueta: "Empresa o nombre comercial",
    pregunta: "¿Cuál es el nombre de su empresa o su nombre comercial?",
    falta: "Debe ingresar el nombre de su empresa para continuar.",
    autoComplete: "organization",
    placeholder: "Comercial Andina S.A.",
    validar: (v) => (v.length < 2 ? "Escriba el nombre completo de la empresa." : v.length > 255 ? "El nombre es demasiado largo." : null),
  },
  {
    campo: "cargo",
    etiqueta: "Cargo",
    pregunta: "¿Qué cargo ocupa en la empresa?",
    falta: "Debe ingresar su cargo para continuar.",
    autoComplete: "organization-title",
    placeholder: "Gerente financiero",
    sugerencias: ["Gerente general", "Propietario/a", "Contador/a", "Gerente financiero", "Asistente contable"],
    validar: (v) => (v.length < 2 ? "Escriba su cargo." : v.length > 150 ? "El cargo es demasiado largo." : null),
  },
  {
    campo: "ciudad",
    etiqueta: "Ciudad",
    pregunta: "¿En qué ciudad está la empresa?",
    falta: "Debe ingresar la ciudad para continuar.",
    autoComplete: "address-level2",
    placeholder: "Guayaquil",
    sugerencias: ["Guayaquil", "Quito", "Cuenca", "Manta", "Machala", "Ambato", "Loja", "Santo Domingo"],
    validar: (v) =>
      v.length < 3 ? "Escriba el nombre de la ciudad." : /\d/.test(v) ? "La ciudad no debe llevar números." : v.length > 100 ? "Es demasiado largo." : null,
  },
  {
    campo: "actividad_economica",
    etiqueta: "Actividad económica",
    pregunta: "¿A qué se dedica la empresa? Describa brevemente su actividad económica.",
    falta: "Debe ingresar la actividad de su empresa para continuar: cambia el criterio tributario.",
    placeholder: "Venta al por mayor de alimentos",
    validar: (v) => (v.length < 4 ? "Describa la actividad con un poco más de detalle." : v.length > 255 ? "Es demasiado largo." : null),
  },
  {
    campo: "ingresos",
    etiqueta: "Ingresos anuales",
    pregunta: "Por último, ¿cuáles son los ingresos anuales aproximados de la empresa? Esto define su régimen tributario.",
    falta: "Debe elegir un rango de ingresos para continuar.",
    tipo: "select",
    opciones: INGRESOS,
  },
];

// Devuelve el error de un campo, o null si está bien
export const errorDe = (def: DefCampo, valor: string): string | null => {
  const v = valor.trim();
  if (!v) return def.falta;
  if (def.opciones && !def.opciones.includes(v)) return def.falta;
  return def.validar ? def.validar(v) : null;
};

export const limpiar = (d: Datos): Datos => {
  const r = { ...d };
  (Object.keys(r) as Campo[]).forEach((k) => {
    r[k] = r[k].trim().replace(/\s+/g, " ");
  });
  r.correo = r.correo.toLowerCase();
  return r;
};

export const CONSEJOS = ["Qué ocurrió y desde cuándo", "Montos, fechas y documentos", "Qué necesita decidir o presentar"];

const EJEMPLOS_TRIBUTARIA = [
  "El período o la fecha de la operación (facturas de marzo de 2026, ejercicio fiscal 2025).",
  "Los montos involucrados (pago de USD 15.000 por servicios, dividendos por USD 200.000).",
  "Quién es la otra parte y dónde reside (persona natural residente en España, sociedad en Panamá).",
  "Su condición tributaria (contribuyente especial, RIMPE, agente de retención, sin fines de lucro).",
  "Qué necesita decidir o presentar (qué retención aplicar, si el gasto es deducible, si debe declarar).",
];

const EJEMPLOS_CONTABLE = [
  "El marco contable que aplica la empresa (NIIF completas o NIIF para las PYMES).",
  "La transacción y su fecha (compra de maquinaria en enero de 2026, préstamo de un accionista).",
  "Los montos y cómo está registrado hoy (se registró como gasto y no como activo).",
  "Las condiciones relevantes (plazos, intereses, garantías, cláusulas del contrato).",
  "Qué necesita resolver (cómo reconocerlo, medirlo o presentarlo en los estados financieros).",
];

export const EJEMPLOS_CONSULTA: Record<Tipo, string[]> = {
  tributaria: EJEMPLOS_TRIBUTARIA,
  contable: EJEMPLOS_CONTABLE,
  otros: [
    "Qué ocurrió y desde cuándo (una notificación, un trámite pendiente, un cambio en la empresa).",
    "Los montos o valores involucrados, si los hay.",
    "Quiénes intervienen (la empresa, sus socios, empleados, proveedores o una entidad de control).",
    "Qué necesita decidir, presentar o responder, y para cuándo.",
  ],
  tributaria_contable: [
    EJEMPLOS_TRIBUTARIA[0],
    EJEMPLOS_TRIBUTARIA[1],
    EJEMPLOS_TRIBUTARIA[2],
    EJEMPLOS_TRIBUTARIA[3],
    EJEMPLOS_CONTABLE[0],
    "Qué necesita resolver en lo tributario y en lo contable (retención aplicable y cómo registrarla).",
  ],
};


export const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? "";

export const textoRestantes = (r: number) =>
  r === 1 ? "1 consulta de prueba disponible" : `${r} consultas de prueba disponibles`;

export const numeroConsulta = (id: number | string) => `CT-${id}`;

export const fechaLarga = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" }) : "";

export const fechaCorta = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-EC", { day: "numeric", month: "short" }).replace(".", "") : "";

// Sugerencia para errores comunes de dominio (gmial.com → gmail.com)
const DOMINIOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "yahoo.con": "yahoo.com",
  "yaho.com": "yahoo.com",
};

export const sugerirCorreo = (correo: string): string | null => {
  const [usuario, dominio] = correo.trim().toLowerCase().split("@");
  if (!usuario || !dominio) return null;
  const arreglo = DOMINIOS[dominio];
  return arreglo ? `${usuario}@${arreglo}` : null;
};

export const tamanoLegible = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Los datos de contacto se recuerdan solo en este navegador, para no pedirlos en cada consulta
const CLAVE = "mh_consulta_datos";

export const leerGuardados = (): Datos | null => {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || "null");
    return d && CAMPOS.every((c) => typeof d[c.campo] === "string" && !errorDe(c, d[c.campo])) ? (d as Datos) : null;
  } catch {
    return null;
  }
};

export const guardarDatos = (d: Datos) => {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(d));
  } catch {
    /* sin almacenamiento disponible: no pasa nada */
  }
};
