import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, KeyRound, LoaderCircle, Lock, UserPlus } from "lucide-react";
import api from "../../api/axios";
import { Isotipo } from "./Isotipo";
import { ChatConsulta } from "./ChatConsulta";
import { ModalRegistro } from "../Membresia/ModalRegistro";
import { errorCorreo, type RegistroOk } from "../Membresia/membresiaApi";
import { guardarSesion } from "../../sesion";
import { DIAS_PRUEBA, LIMITE } from "./datos";

// Consultoría tributaria y contable: el chat no se abre solo. Primero la persona elige
//  - "Crear mi usuario" (prueba gratis): abre el registro y, al terminar, "Realizar consulta" la lleva al chat;
//  - "Ingresar": con su correo y contraseña (el mismo inicio de sesión del Portal Cliente).
// Con la sesión ya iniciada en este navegador, el chat se abre directamente.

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
    <div ref={raiz} className="scroll-mt-24">
      {vista.tipo === "chat" ? (
        <ChatConsulta
          key={vista.clave}
          registro={vista.registro}
          desdeAcceso={vista.desdeAcceso}
          onSalir={() => {
            setModo("elegir");
            setVista({ tipo: "acceso" });
          }}
        />
      ) : (
        <AccesoConsulta
          modo={modo}
          onModo={setModo}
          onCrear={() => setRegistroAbierto(true)}
          onIngreso={() => abrirChat()}
        />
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
    </div>
  );
};

// ------------------------------------------------------------------ Pantalla de acceso

const Marco = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-[34rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_-12px_rgba(23,30,39,0.18)]">
    <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900">
        <Isotipo className="h-6 w-6" abajo="#ffffff" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-tight text-navy-900">Asistente MHORIZON</p>
        <p className="truncate text-xs text-slate-500">Consultoría tributaria y contable</p>
      </div>
    </div>
    <div className="flex flex-1 flex-col justify-center bg-slate-50/70 px-5 py-8 sm:px-10">{children}</div>
  </div>
);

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
    className={`group flex cursor-pointer flex-col items-start gap-5 rounded-2xl border p-5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:p-6 ${
      principal
        ? "border-brand-600 bg-brand-600 text-white shadow-[0_10px_24px_-12px_rgba(212,104,28,0.7)] hover:bg-brand-700"
        : "border-slate-200 bg-white text-navy-900 hover:border-brand-500"
    }`}
  >
    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${principal ? "bg-white/15" : "bg-navy-900 text-white"}`}>
      <Icono size={20} />
    </span>
    <span className="w-full">
      <span className="flex items-center justify-between gap-3 text-[1.05rem] font-bold leading-tight">
        {titulo}
        <ArrowRight size={18} className="shrink-0 opacity-70 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
      </span>
      <span className={`mt-1.5 block text-sm leading-snug ${principal ? "text-white/85" : "text-slate-500"}`}>{texto}</span>
    </span>
  </button>
);

const AccesoConsulta = ({
  modo,
  onModo,
  onCrear,
  onIngreso,
}: {
  modo: "elegir" | "ingresar";
  onModo: (m: "elegir" | "ingresar") => void;
  onCrear: () => void;
  onIngreso: () => void;
}) => (
  <Marco>
    {modo === "elegir" ? (
      <div className="mx-auto w-full max-w-xl animate-[aparecer_.25s_ease-out]">
        <h2 className="text-[1.35rem] font-bold leading-snug text-navy-900 sm:text-[1.5rem]">¿Cómo desea continuar?</h2>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-slate-600">
          Para enviar su consulta necesita su usuario de MHORIZON. Si todavía no lo tiene, créelo y empiece su prueba gratis.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Opcion
            principal
            icono={UserPlus}
            titulo="Crear mi usuario"
            texto={`Prueba gratis de ${DIAS_PRUEBA} días con ${LIMITE} consultas.`}
            onClick={onCrear}
          />
          <Opcion icono={KeyRound} titulo="Ingresar" texto="Con el correo y la contraseña de su usuario." onClick={() => onModo("ingresar")} />
        </div>
        <p className="mt-6 flex items-start gap-1.5 text-xs leading-snug text-slate-500">
          <Lock size={13} className="mt-px shrink-0" />
          Una membresía por RUC. Sus datos son confidenciales y solo los ve nuestro equipo.
        </p>
      </div>
    ) : (
      <FormIngreso onVolver={() => onModo("elegir")} onCrear={onCrear} onIngreso={onIngreso} />
    )}
  </Marco>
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
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">Use el correo y la contraseña con los que creó su usuario.</p>

      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${id}-correo`} className="mb-1.5 block text-xs font-semibold text-navy-800">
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
            <label htmlFor={`${id}-clave`} className="text-xs font-semibold text-navy-800">
              Contraseña
            </label>
            <Link to="/login/recover-credentials" className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-brand-700 hover:underline">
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
