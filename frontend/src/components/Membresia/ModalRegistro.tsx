import { useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowRight, Check, CircleAlert, CircleCheck, Eye, EyeOff, LoaderCircle, X } from 'lucide-react';
import { sugerirCorreo } from '../ConsultaTributaria/datos';
import { ListaDesplegable } from '../ListaDesplegable';
import { guardarSesion } from '../../sesion';
import { DetallePago, ElegirPlazo } from './ElegirPlazo';
import {
    CIUDADES, DIAS_PRUEBA, LIMITE_CONSULTAS, PERFILES, avisarRegistro, contratarMembresia, enlaceAsesor, guardarRuc, errorCorreo, errorEmpresa,
    errorNombre, errorPassword, errorRuc, errorTelefono, fechaLarga, formatearRuc, registrarMembresia, soloDigitos,
    type DatosRegistro, type RegistroOk, type SolicitudCompra,
} from './membresiaApi';
import { calcularPrecio, dinero, textoPlazo } from './plazo';

// Registro previo de la consultoría: un diálogo corto, de una columna y en 3 pasos (empresa, contacto y acceso).
// Solo pide lo indispensable y no repite la publicidad de la página: quien lo abre ya decidió probar.
// En el último paso crea su contraseña (con ella entra al Portal Cliente) y acepta los términos.
//
// compra: contratar la membresía sin la prueba. Pide los mismos datos, con un paso antes para elegir los meses y ver el total.
// No crea el usuario: envía la solicitud y el usuario nace cuando el equipo la acepta en la intranet.

interface Props {
    isOpen: boolean;
    onClose: () => void;
    // Se llama cuando termina el registro y la persona elige seguir con su primera consulta
    onRegistrado?: (r: RegistroOk) => void;
    // Para quien ya tiene usuario: lleva a "Ingresar" (correo y contraseña)
    onYaTengoCuenta?: () => void;
    compra?: boolean;
}

type Campo = keyof DatosRegistro;
type Errores = Partial<Record<Campo, string>>;

const VACIO: DatosRegistro = { ruc: '', empresa: '', ciudad: '', nombre: '', perfil: '', correo: '', telefono: '', password: '', acepta: false };
const PASOS_PRUEBA = [
    { titulo: 'Su empresa', campos: ['ruc', 'empresa', 'ciudad'] as Campo[] },
    { titulo: 'Sus datos de contacto', campos: ['nombre', 'perfil', 'correo', 'telefono'] as Campo[] },
    { titulo: 'Su acceso al Portal Cliente', campos: ['password', 'acepta'] as Campo[] },
];
const PASOS_COMPRA = [{ titulo: 'Plazo y total a pagar', campos: [] as Campo[] }, ...PASOS_PRUEBA];

const validar = (c: Campo, d: DatosRegistro): string | null => {
    switch (c) {
        case 'ruc': return errorRuc(d.ruc);
        case 'empresa': return errorEmpresa(d.empresa);
        case 'ciudad': return d.ciudad ? null : 'Elija la ciudad.';
        case 'nombre': return errorNombre(d.nombre);
        case 'perfil': return d.perfil ? null : 'Elija su cargo.';
        case 'correo': return errorCorreo(d.correo);
        case 'telefono': return errorTelefono(d.telefono);
        case 'password': return errorPassword(d.password);
        case 'acepta': return d.acepta ? null : 'Acepte los términos y condiciones y el aviso de privacidad para continuar.';
    }
};

const CLASE_CAMPO =
    'block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-base text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 disabled:bg-slate-50 aria-invalid:border-rose-400 sm:text-[0.94rem]';

const MensajeError = ({ id, texto, children }: { id: string; texto?: string; children?: React.ReactNode }) =>
    texto ? (
        <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[0.8rem] leading-snug text-rose-700">
            <CircleAlert size={14} className="mt-px shrink-0" aria-hidden />
            <span>{texto} {children}</span>
        </p>
    ) : null;

const Contenido = ({ onClose, onRegistrado, onYaTengoCuenta, compra = false }: Omit<Props, 'isOpen'>) => {
    const PASOS = compra ? PASOS_COMPRA : PASOS_PRUEBA;
    const ULTIMO = PASOS.length - 1;
    const idBase = useId();
    const id = (c: Campo) => `${idBase}-${c}`;
    const [paso, setPaso] = useState(0);
    const [d, setD] = useState<DatosRegistro>(VACIO);
    const [errores, setErrores] = useState<Errores>({});
    const [rucConUsuario, setRucConUsuario] = useState(false);
    const [aviso, setAviso] = useState<string | null>(null);
    const [sugerencia, setSugerencia] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [verClave, setVerClave] = useState(false);
    const [hecho, setHecho] = useState<RegistroOk | null>(null);
    const [meses, setMeses] = useState(1);
    const [solicitada, setSolicitada] = useState<SolicitudCompra | null>(null);
    const sugerenciaVista = useRef(false);
    const devolverFoco = useRef<HTMLElement | null>(null);

    // Esc cierra, el fondo no se desplaza y el foco vuelve a donde estaba al cerrar
    useEffect(() => {
        devolverFoco.current = document.activeElement as HTMLElement | null;
        const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', alTeclear);
        const antes = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', alTeclear);
            document.body.style.overflow = antes;
            devolverFoco.current?.focus?.();
        };
    }, [onClose]);

    // Al cambiar de paso, el foco va al primer campo
    useEffect(() => {
        if (!hecho && !solicitada) document.getElementById(PASOS[paso].campos.length ? id(PASOS[paso].campos[0]) : 'plazo-primero')?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paso, hecho, solicitada]);

    const cambiar = <K extends Campo>(campo: K, valor: DatosRegistro[K]) => {
        setD((x) => ({ ...x, [campo]: valor }));
        // El error se quita apenas se corrige, sin esperar a que salga del campo
        if (errores[campo]) setErrores((e) => ({ ...e, [campo]: undefined }));
        if (campo === 'ruc') setRucConUsuario(false);
        if (aviso) setAviso(null);
        if (campo === 'correo') {
            setSugerencia(null);
            sugerenciaVista.current = false;
        }
    };

    // Valida al salir del campo (no mientras escribe) y solo si ya escribió algo
    const alSalir = (campo: Campo) => {
        if (campo === 'acepta' || !String(d[campo]).trim()) return;
        setErrores((e) => ({ ...e, [campo]: validar(campo, d) ?? undefined }));
        if (campo === 'correo' && !sugerenciaVista.current && !errorCorreo(d.correo)) {
            const s = sugerirCorreo(d.correo);
            if (s) {
                sugerenciaVista.current = true;
                setSugerencia(s);
            }
        }
    };

    const revisarPaso = (n: number): boolean => {
        const nuevos: Errores = {};
        PASOS[n].campos.forEach((c) => {
            const err = validar(c, d);
            if (err) nuevos[c] = err;
        });
        setErrores((e) => ({ ...e, ...nuevos }));
        const primero = PASOS[n].campos.find((c) => nuevos[c]);
        if (primero) document.getElementById(id(primero))?.focus();
        return !primero;
    };

    const enviar = async () => {
        if (enviando) return;
        for (let n = 0; n < ULTIMO; n++) if (!revisarPaso(n)) return setPaso(n);
        if (!revisarPaso(ULTIMO)) return;
        setEnviando(true);
        setAviso(null);
        try {
            if (compra) return setSolicitada(await contratarMembresia(d, meses));
            const r = await registrarMembresia({ ...d, ruc: soloDigitos(d.ruc) });
            guardarRuc(r.ruc); // aunque cierre ahora, el chat le recuerda su RUC
            // Cuenta nueva: queda con la sesión iniciada; el sitio la reconoce y no le vuelve a pedir el RUC
            if (r.sesion?.token) guardarSesion(r.sesion.token, r.sesion.usuario);
            setHecho(r);
        } catch (e) {
            if (axios.isAxiosError(e) && e.response) {
                const { status, data } = e.response as { status: number; data: { codigo?: string; message?: string; errors?: Record<string, string[]> } };
                if (status === 422 && data.errors) {
                    const nuevos: Errores = {};
                    Object.entries(data.errors).forEach(([k, v]) => (nuevos[k as Campo] = v[0]));
                    setErrores(nuevos);
                    const campo = Object.keys(nuevos)[0] as Campo;
                    if (!PASOS.some((p) => p.campos.includes(campo))) setAviso(Object.values(nuevos)[0] ?? null);
                    setPaso(Math.max(0, PASOS.findIndex((p) => p.campos.includes(campo))));
                } else if (status === 409) {
                    const campo: Campo = data.codigo === 'RUC_REGISTRADO' || data.codigo === 'SOLICITUD_PENDIENTE' ? 'ruc' : data.codigo === 'CELULAR_REGISTRADO' ? 'telefono' : 'correo';
                    setErrores({ [campo]: data.codigo === 'RUC_REGISTRADO' && !compra ? 'Esta empresa ya tiene un usuario.' : data.message });
                    setRucConUsuario(data.codigo === 'RUC_REGISTRADO');
                    setPaso(PASOS.findIndex((p) => p.campos.includes(campo)));
                } else if (status === 429) {
                    setAviso('Hubo varios intentos seguidos. Espere un minuto y vuelva a intentar; sus datos siguen aquí.');
                } else {
                    setAviso(`No pudimos ${compra ? 'enviar su solicitud' : 'crear su usuario'} por un problema de nuestro lado. Intente de nuevo; sus datos siguen aquí.`);
                }
            } else {
                setAviso('No hay conexión. Revise su internet e intente de nuevo; sus datos siguen aquí.');
            }
        } finally {
            setEnviando(false);
        }
    };

    const continuarConsulta = () => {
        if (!hecho) return;
        avisarRegistro(hecho);
        onRegistrado?.(hecho);
        onClose();
    };

    const ayudaId = (c: Campo) => `${id(c)}-ayuda`;
    const errorId = (c: Campo) => `${id(c)}-error`;
    const describe = (c: Campo, ayuda?: boolean) => [errores[c] ? errorId(c) : '', ayuda ? ayudaId(c) : ''].filter(Boolean).join(' ') || undefined;
    const valido = (c: Campo) => !errores[c] && !!String(d[c]).trim() && !validar(c, d);

    const etiqueta = (c: Campo, texto: string) => (
        <label id={`${id(c)}-etiqueta`} htmlFor={id(c)} className="mb-1.5 block text-[0.84rem] font-semibold text-navy-900">{texto}</label>
    );

    // Marca discreta dentro del campo cuando el dato ya está bien
    const marcaOk = (c: Campo) =>
        valido(c) ? <Check size={16} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600" /> : null;

    const texto = (c: Campo, nombre: string, opciones: React.InputHTMLAttributes<HTMLInputElement> = {}, ayuda?: string) => (
        <div>
            {etiqueta(c, nombre)}
            <div className="relative">
                <input
                    id={id(c)}
                    name={c}
                    value={String(d[c])}
                    onChange={(e) => cambiar(c, (c === 'ruc' ? formatearRuc(e.target.value) : e.target.value) as DatosRegistro[typeof c])}
                    onBlur={() => alSalir(c)}
                    aria-invalid={!!errores[c]}
                    aria-describedby={describe(c, !!ayuda)}
                    disabled={enviando}
                    className={CLASE_CAMPO}
                    {...opciones}
                />
                {marcaOk(c)}
            </div>
            {ayuda && !errores[c] && <p id={ayudaId(c)} className="mt-1.5 text-[0.78rem] text-slate-500">{ayuda}</p>}
            <MensajeError id={errorId(c)} texto={errores[c]}>
                {c === 'ruc' && rucConUsuario && onYaTengoCuenta && (
                    <button type="button" onClick={() => { onClose(); onYaTengoCuenta(); }} className="cursor-pointer font-semibold text-navy-900 underline underline-offset-2">
                        Ingresar con mi usuario
                    </button>
                )}
            </MensajeError>
        </div>
    );

    const lista = (c: 'ciudad' | 'perfil', nombre: string, opciones: { valor: string; texto: string }[]) => (
        <div>
            {etiqueta(c, nombre)}
            <ListaDesplegable
                id={id(c)}
                labelledBy={`${id(c)}-etiqueta`}
                opciones={opciones}
                value={d[c]}
                onChange={(v) => cambiar(c, v)}
                invalido={!!errores[c]}
                describedBy={describe(c)}
                disabled={enviando}
                className={CLASE_CAMPO.replace('pr-9', 'pr-3')}
            />
            <MensajeError id={errorId(c)} texto={errores[c]} />
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-900/60 font-intranet sm:items-center sm:p-4" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${idBase}-titulo`}
                aria-describedby={`${idBase}-desc`}
                onClick={(e) => e.stopPropagation()}
                className="relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl animate-fade-in-up sm:max-w-[440px] sm:rounded-2xl"
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar"
                    className="absolute right-3 top-3 z-10 cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-navy-900"
                >
                    <X size={18} />
                </button>

                {solicitada ? (
                    <div className="overflow-y-auto px-6 pb-6 pt-9 text-center sm:px-8" role="status">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <CircleCheck size={26} />
                        </span>
                        <h2 id={`${idBase}-titulo`} className="mt-4 text-xl font-bold leading-snug text-navy-900">Recibimos su solicitud</h2>
                        <p id={`${idBase}-desc`} className="mx-auto mt-2 max-w-[22rem] text-[0.92rem] leading-relaxed text-slate-600">
                            Un asesor revisará sus datos y le enviará la factura a <span className="font-semibold text-navy-900 [overflow-wrap:anywhere]">{solicitada.correo}</span>.
                        </p>
                        <div className="mt-5 text-left"><DetallePago precio={solicitada.precio} /></div>
                        <p className="mx-auto mt-4 max-w-[23rem] text-[0.86rem] leading-relaxed text-slate-600">
                            Su usuario se crea cuando activemos la membresía. Le avisaremos por correo y podrá ingresar con la contraseña que eligió.
                        </p>
                        <div className="mt-6 flex flex-col-reverse items-center justify-center gap-2 sm:flex-row">
                            <a
                                href={enlaceAsesor(`Hola, solicité activar la Membresía MHORIZON. RUC ${soloDigitos(d.ruc)}`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:text-navy-900"
                            >
                                Hablar con un asesor
                            </a>
                            <button
                                type="button"
                                onClick={onClose}
                                autoFocus
                                className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                ) : hecho ? (
                    <div className="px-6 pb-6 pt-9 text-center sm:px-8" role="status">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <CircleCheck size={26} />
                        </span>
                        <h2 id={`${idBase}-titulo`} className="mx-auto mt-4 max-w-[20rem] text-xl font-bold leading-snug text-navy-900">
                            {hecho.cuenta === 'creada' ? 'Su usuario está creado y su prueba está activa' : 'Su prueba está activa'}
                        </h2>
                        <p id={`${idBase}-desc`} className="mx-auto mt-2 max-w-[22rem] text-[0.92rem] leading-relaxed text-slate-600">
                            Tiene {hecho.limite} consultas hasta el {fechaLarga(hecho.vence)}. Le enviamos los detalles a <span className="font-semibold text-navy-900">{hecho.correo}</span>.
                        </p>
                        <p className="mx-auto mt-3 max-w-[22rem] rounded-lg bg-slate-50 px-4 py-3 text-[0.86rem] leading-relaxed text-slate-600">
                            {hecho.cuenta === 'creada'
                                ? 'Su sesión quedó iniciada en este navegador: sus consultas e informes están en el Portal Cliente. En otro equipo, entre con su correo y la contraseña que acaba de crear.'
                                : 'Su correo ya tenía un usuario: entre al Portal Cliente con su contraseña de siempre. Ahí verá también estas consultas.'}
                        </p>
                        <div className="mt-6 flex flex-col-reverse items-center justify-center gap-2 sm:flex-row">
                            <button type="button" onClick={onClose} className="cursor-pointer rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 transition hover:text-navy-900">
                                Cerrar
                            </button>
                            <button
                                type="button"
                                onClick={continuarConsulta}
                                autoFocus
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                            >
                                Realizar consulta <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                ) : (
                    <form
                        noValidate
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (paso < ULTIMO) {
                                if (revisarPaso(paso)) setPaso(paso + 1);
                            } else enviar();
                        }}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        <header className="px-6 pb-4 pt-6 sm:px-7">
                            <h2 id={`${idBase}-titulo`} className="pr-8 text-xl font-bold text-navy-900">{compra ? 'Contrate su membresía' : 'Cree su usuario'}</h2>
                            <p id={`${idBase}-desc`} className="mt-1 text-[0.88rem] text-slate-500">
                                {!compra
                                    ? `Prueba de ${DIAS_PRUEBA} días con ${LIMITE_CONSULTAS} consultas.`
                                    : paso === 0
                                        ? `Hasta ${LIMITE_CONSULTAS} consultas al mes, sin período de prueba.`
                                        : <>{textoPlazo(meses)} · Total a pagar: <span className="font-semibold text-navy-900">{dinero(calcularPrecio(meses).total)}</span></>}
                            </p>
                            <div className="mt-4 flex gap-1.5" aria-hidden>
                                {PASOS.map((p, i) => (
                                    <span key={p.titulo} className={`h-1 flex-1 rounded-full transition-colors ${i <= paso ? 'bg-brand-600' : 'bg-slate-200'}`} />
                                ))}
                            </div>
                            <p className="mt-2 text-[0.78rem] font-medium text-slate-500" aria-live="polite">
                                Paso {paso + 1} de {PASOS.length} · {PASOS[paso].titulo}
                            </p>
                        </header>

                        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-2 sm:px-7">
                            {PASOS[paso].campos.length === 0 && <ElegirPlazo meses={meses} onMeses={setMeses} />}
                            {PASOS[paso].campos[0] === 'ruc' && (
                                <>
                                    {texto('ruc', 'RUC de la empresa', { inputMode: 'numeric', autoComplete: 'off', maxLength: 16 }, 'Una membresía por empresa.')}
                                    {texto('empresa', 'Razón social', { autoComplete: 'organization' })}
                                    {lista('ciudad', 'Ciudad', CIUDADES.map((c) => ({ valor: c === 'Otra ciudad' ? 'Otra' : c, texto: c })))}
                                </>
                            )}
                            {PASOS[paso].campos[0] === 'nombre' && (
                                <>
                                    {texto('nombre', 'Nombre y apellido', { autoComplete: 'name' })}
                                    {lista('perfil', 'Cargo', PERFILES)}
                                    <div>
                                        {texto('correo', 'Correo', { type: 'email', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false }, sugerencia ? undefined : 'Aquí recibirá las respuestas. También es su usuario del Portal Cliente.')}
                                        {sugerencia && (
                                            <p className="mt-1.5 text-[0.8rem] text-amber-800">
                                                ¿Quiso decir <strong>{sugerencia}</strong>?{' '}
                                                <button type="button" onClick={() => { cambiar('correo', sugerencia); sugerenciaVista.current = true; }} className="cursor-pointer font-semibold underline underline-offset-2">
                                                    Corregir
                                                </button>
                                            </p>
                                        )}
                                    </div>
                                    {texto('telefono', 'Celular', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
                                </>
                            )}
                            {PASOS[paso].campos[0] === 'password' && (
                                <>
                                    {/* El usuario es el correo: se muestra para que sepa con qué entrar (y lo guarde el gestor de contraseñas) */}
                                    <div>
                                        <p className="mb-1.5 text-[0.84rem] font-semibold text-navy-900">Usuario</p>
                                        <p className="truncate rounded-lg bg-slate-50 px-3.5 py-2.5 text-[0.94rem] text-slate-700">{d.correo.trim().toLowerCase()}</p>
                                        <input type="email" name="username" autoComplete="username" value={d.correo.trim().toLowerCase()} readOnly hidden />
                                    </div>
                                    <div>
                                        {etiqueta('password', 'Cree su contraseña')}
                                        <div className="relative">
                                            <input
                                                id={id('password')}
                                                name="password"
                                                type={verClave ? 'text' : 'password'}
                                                value={d.password}
                                                onChange={(e) => cambiar('password', e.target.value)}
                                                onBlur={() => alSalir('password')}
                                                aria-invalid={!!errores.password}
                                                aria-describedby={describe('password', true)}
                                                autoComplete="new-password"
                                                maxLength={72}
                                                disabled={enviando}
                                                className={CLASE_CAMPO.replace('pr-9', 'pr-11')}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setVerClave((v) => !v)}
                                                aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                aria-pressed={verClave}
                                                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-navy-900"
                                            >
                                                {verClave ? <EyeOff size={17} /> : <Eye size={17} />}
                                            </button>
                                        </div>
                                        {!errores.password && (
                                            <ul id={ayudaId('password')} className="mt-2 space-y-1 text-[0.78rem]">
                                                {[
                                                    { ok: d.password.length >= 8, texto: '8 caracteres o más' },
                                                    { ok: /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(d.password) && /\d/.test(d.password), texto: 'Letras y números' },
                                                ].map((r) => (
                                                    <li key={r.texto} className={`flex items-center gap-1.5 ${r.ok ? 'text-emerald-700' : 'text-slate-500'}`}>
                                                        {r.ok ? <Check size={13} aria-hidden /> : <span className="mx-[3px] h-[7px] w-[7px] rounded-full border border-current" aria-hidden />}
                                                        {r.texto}
                                                        <span className="sr-only">{r.ok ? ' (cumple)' : ' (falta)'}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <MensajeError id={errorId('password')} texto={errores.password} />
                                    </div>
                                    <div className="pt-1">
                                        <label className="flex cursor-pointer items-start gap-2.5 text-[0.84rem] leading-snug text-slate-600">
                                            <input
                                                id={id('acepta')}
                                                type="checkbox"
                                                checked={d.acepta}
                                                onChange={(e) => cambiar('acepta', e.target.checked)}
                                                aria-invalid={!!errores.acepta}
                                                aria-describedby={describe('acepta')}
                                                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-brand-600"
                                            />
                                            <span>
                                                Acepto los{' '}
                                                <a href="/terminos-de-uso#membresia" target="_blank" rel="noopener noreferrer" className="font-medium text-navy-900 underline underline-offset-2">términos y condiciones</a>{' '}
                                                y el{' '}
                                                <a href="/politicas-de-privacidad" target="_blank" rel="noopener noreferrer" className="font-medium text-navy-900 underline underline-offset-2">aviso de privacidad</a>.
                                            </span>
                                        </label>
                                        <MensajeError id={errorId('acepta')} texto={errores.acepta} />
                                    </div>
                                </>
                            )}

                            {compra && paso === ULTIMO && (
                                <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-[0.82rem] leading-relaxed text-slate-600">
                                    Todavía no paga nada. Un asesor le enviará la factura y, con el pago confirmado, activaremos su membresía.
                                </p>
                            )}

                            {aviso && (
                                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2.5 text-[0.84rem] text-rose-800">{aviso}</p>
                            )}
                        </div>

                        <footer className="flex items-center gap-3 border-t border-slate-100 px-6 py-4 sm:px-7">
                            {paso > 0 && (
                                <button
                                    type="button"
                                    onClick={() => { setAviso(null); setPaso(paso - 1); }}
                                    disabled={enviando}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-2.5 text-sm font-medium text-slate-600 transition hover:text-navy-900 disabled:opacity-50"
                                >
                                    <ArrowLeft size={16} /> Atrás
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={enviando}
                                className="ml-auto inline-flex min-w-40 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-[0.94rem] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                                {enviando ? (
                                    <><LoaderCircle size={17} className="animate-spin" /> {compra ? 'Enviando…' : 'Creando…'}</>
                                ) : paso < ULTIMO ? (
                                    <>Continuar <ArrowRight size={17} /></>
                                ) : compra ? (
                                    'Solicitar activación'
                                ) : (
                                    'Crear mi usuario'
                                )}
                            </button>
                        </footer>
                    </form>
                )}
            </div>
        </div>
    );
};

export const ModalRegistro = ({ isOpen, ...resto }: Props) => (isOpen ? <Contenido {...resto} /> : null);
