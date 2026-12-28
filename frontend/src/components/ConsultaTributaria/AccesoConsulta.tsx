import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, KeyRound, LoaderCircle, Sparkles, UserPlus } from "lucide-react";
import api from "../../api/axios";
import { ChatConsulta } from "./ChatConsulta";
import { ComoFunciona, TarjetaContacto, TarjetaMembresia } from "./PanelConsulta";
import { ModalRegistro } from "../Membresia/ModalRegistro";
import { errorCorreo, type RegistroOk } from "../Membresia/membresiaApi";
import { guardarSesion } from "../../sesion";
import { DIAS_PRUEBA, LIMITE } from "./datos";

// Consulta tributaria y contable: el chat no se abre solo. Primero la persona elige
//  - "Crear mi usuario" (prueba gratis): abre el registro y, al terminar, "Realizar consulta" la lleva al chat;
//  - "Ingresar": con su correo y contraseña (el mismo inicio de sesión del Portal Cliente).
// Con la sesión ya iniciada en este navegador, el chat se abre directamente.
// La información (cómo funciona, membresía y contacto) va debajo de las tarjetas o, con el chat abierto, a su lado.

const hayToken = () => {
  try {
    return !!localStorage.getItem("token");
  } catch {
    return false;
  }
};

type Vista = { tipo: "acceso" } | { tipo: "chat"; registro?: RegistroOk; desdeAcceso: boolean; clave: number };

export const Consultoria = () => {
  const [vista, setVista] = useState<Vista>(() => (hayToken() ? { tipo: "chat", desdeAcceso: false, clave: 0 } : { tipo: "acceso" }));
  const [modo, setModo] = useState<"elegir" | "ingresar">("elegir");
  const [registroAbierto, setRegistroAbierto] = useState(false);
  const [compraAbierta, setCompraAbierta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  const abrirChat = (registro?: RegistroOk) => {
    setVista((v) => ({ tipo: "chat", registro, desdeAcceso: true, clave: (v.tipo === "chat" ? v.clave : 0) + 1 }));
    // El chat aparece en el mismo lugar: se asegura de que se vea entero
    requestAnimationFrame(() => raiz.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const cerrarRegistro = () => {
    setRegistroAbierto(false);
    // Creó su usuario y cerró sin "Realizar consulta": ya tiene la sesión iniciada, así que el chat lo recibe
    if (hayToken()) abrirChat();
  };

  return (
    <div id="chat" ref={raiz} className="scroll-mt-24">
      {vista.tipo === "chat" ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ChatConsulta
            key={vista.clave}
            registro={vista.registro}
            desdeAcceso={vista.desdeAcceso}
            onSalir={() => {
              setModo("elegir");
              setVista({ tipo: "acceso" });
            }}
          />
          <aside className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1">
            <ComoFunciona />
            <TarjetaMembresia />
            <div className="md:col-span-2 lg:col-span-1">
              <TarjetaContacto />
            </div>
          </aside>
        </div>
      ) : (
        <div className="space-y-4">
          <AccesoConsulta
            modo={modo}
            onModo={setModo}
            onCrear={() => setRegistroAbierto(true)}
            onContratar={() => setCompraAbierta(true)}
            onIngreso={() => abrirChat()}
          />
          <ComoFunciona enFila />
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TarjetaMembresia />
            <TarjetaContacto />
          </div>
        </div>
      )}
      <ModalRegistro
        isOpen={registroAbierto}
        onClose={cerrarRegistro}
        onRegistrado={(r) => {
          setRegistroAbierto(false);
          abrirChat(r);
        }}
        onYaTengoCuenta={() => {
          setRegistroAbierto(false);
          setModo("ingresar");
        }}
      />
      <ModalRegistro compra isOpen={compraAbierta} onClose={() => setCompraAbierta(false)} onYaTengoCuenta={() => setModo("ingresar")} />
    </div>
  );
};

// ------------------------------------------------------------------ Pantalla de acceso

const Opcion = ({
  icono: Icono,
  titulo,
  texto,
  principal,
  onClick,
}: {
  icono: typeof UserPlus;
  titulo: string;
  texto: string;
  principal?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`group flex cursor-pointer items-start gap-4 rounded-2xl border p-5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:gap-5 sm:p-7 ${
      principal
        ? "border-brand-600 bg-brand-600 text-white hover:border-brand-700 hover:bg-brand-700"
        : "border-slate-300 bg-white text-navy-900 hover:border-brand-500"
    }`}
  >
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${principal ? "bg-white/15" : "bg-navy-900 text-white"}`}>
      <Icono size={22} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-center justify-between gap-3 text-lg font-bold leading-tight sm:text-xl">
        {titulo}
        <ArrowRight size={20} className="shrink-0 transition group-hover:translate-x-0.5" />
      </span>
      <span className={`mt-2 block text-[0.95rem] leading-relaxed ${principal ? "text-white" : "text-slate-600"}`}>{texto}</span>
    </span>
  </button>
);

const AccesoConsulta = ({
  modo,
  onModo,
  onCrear,
  onContratar,
  onIngreso,
}: {
  modo: "elegir" | "ingresar";
  onModo: (m: "elegir" | "ingresar") => void;
  onCrear: () => void;
  onContratar: () => void;
  onIngreso: () => void;
}) => (
  <section
    aria-label="Crear su usuario o ingresar"
    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_-12px_rgba(23,30,39,0.18)]"
  >
    <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
        <Sparkles size={19} />
      </span>
      <p className="text-base leading-snug text-navy-900 sm:text-lg">
        <span className="font-bold">Prueba gratis:</span> {DIAS_PRUEBA} días y hasta {LIMITE} consultas.
      </p>
    </div>
    {modo === "elegir" ? (
      <div className="grid gap-3 p-4 animate-[aparecer_.25s_ease-out] sm:gap-4 sm:p-6 md:grid-cols-2">
        <Opcion
          principal
          icono={UserPlus}
          titulo="Crear mi usuario"
          texto="Si es su primera vez. Regístrese con el RUC de su empresa y active su prueba gratis."
          onClick={onCrear}
        />
        <Opcion
          icono={KeyRound}
          titulo="Ingresar"
          texto="Si ya tiene un usuario registrado y no es su primera vez. Entre con su correo y su contraseña."
          onClick={() => onModo("ingresar")}
        />
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:pt-5 md:col-span-2">
          <p className="text-[0.95rem] leading-relaxed text-slate-600">
            <span className="font-semibold text-navy-900">¿Prefiere contratar sin hacer la prueba?</span> Elija los meses y vea el total a pagar.
          </p>
          <button
            type="button"
            onClick={onContratar}
            className="shrink-0 cursor-pointer rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            Contratar la membresía
          </button>
        </div>
      </div>
    ) : (
      <div className="px-5 py-8 sm:px-10">
        <FormIngreso onVolver={() => onModo("elegir")} onCrear={onCrear} onIngreso={onIngreso} />
      </div>
    )}
  </section>
);

// ------------------------------------------------------------------ Ingresar con correo y contraseña

const FormIngreso = ({ onVolver, onCrear, onIngreso }: { onVolver: () => void; onCrear: () => void; onIngreso: () => void }) => {
  const id = useId();
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [errores, setErrores] = useState<{ correo?: string; clave?: string }>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const correoRef = useRef<HTMLInputElement>(null);

  useEffect(() => correoRef.current?.focus(), []);

  const ingresar = async () => {
    if (enviando) return;
    const nuevos = {
      correo: errorCorreo(correo) ?? undefined,
      clave: clave ? undefined : "Escriba su contraseña.",
    };
    setErrores(nuevos);
    if (nuevos.correo || nuevos.clave) {
      document.getElementById(`${id}-${nuevos.correo ? "correo" : "clave"}`)?.focus();
      return;
    }
    setAviso(null);
    setEnviando(true);
    try {
      const { data } = await api.post("/login", { usuario: correo.trim().toLowerCase(), password: clave });
      guardarSesion(data.token, data.usuario);
      onIngreso();
    } catch (e) {
      const r = axios.isAxiosError(e) ? e.response : undefined;
      if (r?.status === 401) setAviso("El correo o la contraseña no coinciden. Revíselos e intente de nuevo.");
      else if (r?.status === 403) setAviso(String(r.data?.message ?? "Esta cuenta está desactivada."));
      else if (r?.status === 429) setAviso("Hubo varios intentos seguidos. Espere un minuto y vuelva a intentar.");
      else if (r) setAviso("No pudimos iniciar su sesión por un problema de nuestro lado. Intente de nuevo en un momento.");
      else setAviso("No hay conexión. Revise su internet e intente de nuevo.");
      setEnviando(false);
    }
  };

  const campo =
    "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 aria-invalid:border-rose-400 disabled:bg-slate-50 sm:text-sm";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        ingresar();
      }}
      className="mx-auto w-full max-w-sm animate-[aparecer_.25s_ease-out]"
      aria-labelledby={`${id}-titulo`}
    >
      <button
        type="button"
        onClick={onVolver}
        className="-ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-500 transition hover:text-navy-900"
      >
        <ArrowLeft size={16} /> Volver
      </button>
      <h2 id={`${id}-titulo`} className="mt-3 text-[1.35rem] font-bold leading-snug text-navy-900">
        Ingrese con su usuario
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">Para quienes ya tienen un usuario registrado. Use el correo y la contraseña con los que lo creó.</p>

      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${id}-correo`} className="mb-1.5 block text-sm font-semibold text-navy-900">
            Correo
          </label>
          <input
            id={`${id}-correo`}
            ref={correoRef}
            type="email"
            name="username"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={correo}
            disabled={enviando}
            aria-invalid={!!errores.correo}
            aria-describedby={errores.correo ? `${id}-correo-error` : undefined}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (errores.correo) setErrores((x) => ({ ...x, correo: undefined }));
              if (aviso) setAviso(null);
            }}
            onBlur={() => correo.trim() && setErrores((x) => ({ ...x, correo: errorCorreo(correo) ?? undefined }))}
            className={campo}
          />
          {errores.correo && <Error id={`${id}-correo-error`} texto={errores.correo} />}
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor={`${id}-clave`} className="text-sm font-semibold text-navy-900">
              Contraseña
            </label>
            <Link to="/login/recover-credentials" className="text-[13px] font-medium text-slate-600 underline-offset-2 hover:text-brand-700 hover:underline">
              ¿Olvidó su contraseña?
            </Link>
          </div>
          <div className="relative">
            <input
              id={`${id}-clave`}
              type={verClave ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              value={clave}
              disabled={enviando}
              aria-invalid={!!errores.clave}
              aria-describedby={errores.clave ? `${id}-clave-error` : undefined}
              onChange={(e) => {
                setClave(e.target.value);
                if (errores.clave) setErrores((x) => ({ ...x, clave: undefined }));
                if (aviso) setAviso(null);
              }}
              className={`${campo} pr-12`}
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={verClave}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy-900"
            >
              {verClave ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {errores.clave && <Error id={`${id}-clave-error`} texto={errores.clave} />}
        </div>
      </div>

      {aviso && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
          <CircleAlert size={16} className="mt-0.5 shrink-0" /> {aviso}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-wait disabled:opacity-70"
      >
        {enviando ? (
          <>
            <LoaderCircle size={16} className="animate-spin" /> Ingresando…
          </>
        ) : (
          <>
            Ingresar a la consulta <ArrowRight size={16} />
          </>
        )}
      </button>
      <p className="mt-4 text-center text-sm text-slate-500">
        ¿Aún no tiene usuario?{" "}
        <button type="button" onClick={onCrear} className="cursor-pointer font-semibold text-brand-700 underline-offset-2 hover:underline">
          Créelo gratis
        </button>
      </p>
    </form>
  );
};

const Error = ({ id, texto }: { id: string; texto: string }) => (
  <p id={id} className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-700">
    <CircleAlert size={13} className="mt-px shrink-0" /> {texto}
  </p>
);
