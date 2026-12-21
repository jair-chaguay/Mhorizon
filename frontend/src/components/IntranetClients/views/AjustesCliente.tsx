/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { ScrollReveal } from '../../ScrollReveal';
import api from '../../../api/axios';
import { actualizarSesion } from '../../../sesion';
import { esMiembro } from '../type';
import { Aviso } from '../../pages/Intranet/Dialogo';
import { Campo } from '../../pages/Intranet/PiezasFormulario';
import { CabeceraVista, Seccion } from '../../pages/Intranet/PiezasVista';
import { BOTON_PRIMARIO, CAMPO } from '../../pages/Intranet/estilos';

type Mensaje = { texto: string; tipo: 'error' | 'ok' } | null;

// Primer mensaje de error que devuelve el servidor (validación de Laravel o mensaje general)
const errorDe = (e: any, porDefecto: string) => {
    const errores = e?.response?.data?.errors;
    if (errores) {
        const primero = Object.values(errores)[0];
        if (Array.isArray(primero) && primero[0]) return String(primero[0]);
    }
    return e?.response?.data?.message || porDefecto;
};

// Campo de contraseña con botón para mostrarla
const CampoClave = ({ id, etiqueta, value, onChange, autoComplete, ayuda }: { id: string; etiqueta: string; value: string; onChange: (v: string) => void; autoComplete: string; ayuda?: string }) => {
    const [ver, setVer] = useState(false);
    return (
        <Campo etiqueta={etiqueta} htmlFor={id} ayuda={ayuda}>
            <div className="relative">
                <input id={id} type={ver ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} pr-11`} autoComplete={autoComplete} required />
                <button
                    type="button"
                    onClick={() => setVer(!ver)}
                    aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={ver}
                    className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 transition hover:text-slate-700"
                >
                    {ver ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
        </Campo>
    );
};

const Dato = ({ etiqueta, valor }: { etiqueta: string; valor: string }) => (
    <div>
        <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
        <dd className="mt-0.5 break-words text-sm font-medium text-slate-900">{valor || '—'}</dd>
    </div>
);

const AjustesCliente: React.FC = () => {
    const miembro = esMiembro();
    const [correoActual, setCorreoActual] = useState('');
    const [razonSocial, setRazonSocial] = useState('');
    const [identificacion, setIdentificacion] = useState('');
    const [tipoPersona, setTipoPersona] = useState('');

    // Cambio de correo
    const [correo, setCorreo] = useState({ nuevo: '', actual: '' });
    const [guardandoCorreo, setGuardandoCorreo] = useState(false);
    const [msgCorreo, setMsgCorreo] = useState<Mensaje>(null);

    // Cambio de contraseña
    const [passwords, setPasswords] = useState({ actual: '', nueva: '', confirmar: '' });
    const [guardandoClave, setGuardandoClave] = useState(false);
    const [msgClave, setMsgClave] = useState<Mensaje>(null);

    useEffect(() => {
        const fetchInformacionUsuario = async () => {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                setCorreoActual(user.correo || '');

                if (user.cliente_id) {
                    try {
                        const res = await api.get(`/cliente/${user.cliente_id}`);
                        if (res.data && res.data.cliente) {
                            setRazonSocial(res.data.cliente.razon_social_nombres);
                            setIdentificacion(res.data.cliente.identificacion);
                            setTipoPersona(res.data.cliente.tipo_persona);
                        }
                    } catch (error) {
                        console.error("Error al obtener datos", error);
                    }
                } else {
                    // Miembro de la membresía: empresa y RUC de su membresía
                    try {
                        const res = await api.get('/mi-membresia');
                        const m = res.data?.membresia;
                        setRazonSocial(m?.empresa || user.nombre || '');
                        setIdentificacion(m?.ruc || '');
                    } catch {
                        setRazonSocial(user.nombre || '');
                    }
                }
            }
        }
        fetchInformacionUsuario();
    }, []);

    const handleCambiarCorreo = async (e: React.FormEvent) => {
        e.preventDefault();
        setMsgCorreo(null);
        const nuevo = correo.nuevo.trim().toLowerCase();
        if (nuevo === correoActual.toLowerCase()) {
            setMsgCorreo({ texto: 'Ese ya es el correo de su cuenta.', tipo: 'error' });
            return;
        }
        try {
            setGuardandoCorreo(true);
            const { data } = await api.put('/mi-cuenta', { correo: nuevo, password_actual: correo.actual });
            const guardado = data?.usuario?.correo || nuevo;
            try {
                const user = JSON.parse(localStorage.getItem('user') || '{}');
                localStorage.setItem('user', JSON.stringify({ ...user, correo: guardado }));
            } catch {
                // Si no se puede leer el usuario guardado, el correo nuevo aparece al volver a ingresar
            }
            setCorreoActual(guardado);
            setCorreo({ nuevo: '', actual: '' });
            setMsgCorreo({ texto: `Listo. El correo de su cuenta ahora es ${guardado}.`, tipo: 'ok' });
            actualizarSesion();
        } catch (error) {
            setMsgCorreo({ texto: errorDe(error, 'No se pudo cambiar el correo. Intente de nuevo.'), tipo: 'error' });
        } finally {
            setGuardandoCorreo(false);
        }
    };

    const handleActualizarPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setMsgClave(null);

        if (passwords.nueva.length < 8) {
            setMsgClave({ texto: 'La nueva contraseña debe tener al menos 8 caracteres.', tipo: 'error' });
            return;
        }
        if (passwords.nueva !== passwords.confirmar) {
            setMsgClave({ texto: 'Las contraseñas nuevas no coinciden.', tipo: 'error' });
            return;
        }

        try {
            setGuardandoClave(true);
            await api.put('/mi-cuenta', {
                password_actual: passwords.actual,
                password: passwords.nueva,
                password_confirmation: passwords.confirmar,
            });
            setMsgClave({ texto: 'Listo. Su contraseña se cambió. Úsela la próxima vez que ingrese.', tipo: 'ok' });
            setPasswords({ actual: '', nueva: '', confirmar: '' });
        } catch (error) {
            setMsgClave({ texto: errorDe(error, 'No se pudo cambiar la contraseña. Intente de nuevo.'), tipo: 'error' });
        } finally {
            setGuardandoClave(false);
        }
    };

    const setClave = (campo: keyof typeof passwords) => (v: string) => setPasswords((p) => ({ ...p, [campo]: v }));

    return (
        <ScrollReveal>
            <div className="max-w-350 mx-auto space-y-5 reveal-element">
                <CabeceraVista titulo="Ajustes de cuenta" descripcion="Aquí puede cambiar el correo de su cuenta y su contraseña." />

                <div className="grid items-start gap-5 lg:grid-cols-3">
                    <div className="space-y-5 lg:col-span-2">
                        <Seccion
                            titulo="Correo de la cuenta"
                            descripcion={miembro ? 'Con este correo ingresa al portal y recibe los avisos de su membresía.' : 'A este correo llegan los avisos del Portal Cliente. Usted sigue ingresando con su RUC.'}
                        >
                            <form onSubmit={handleCambiarCorreo} className="space-y-4">
                                {msgCorreo && <Aviso tono={msgCorreo.tipo}>{msgCorreo.texto}</Aviso>}
                                <Dato etiqueta="Correo actual" valor={correoActual} />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Campo etiqueta="Correo nuevo" htmlFor="ajustes-correo">
                                        <input id="ajustes-correo" type="email" value={correo.nuevo} onChange={(e) => setCorreo({ ...correo, nuevo: e.target.value })} className={CAMPO} autoComplete="email" required />
                                    </Campo>
                                    <CampoClave id="ajustes-correo-clave" etiqueta="Contraseña actual" value={correo.actual} onChange={(v) => setCorreo({ ...correo, actual: v })} autoComplete="current-password" ayuda="Para confirmar que es usted." />
                                </div>
                                <div className="flex justify-end">
                                    <button type="submit" disabled={guardandoCorreo || !correo.nuevo.trim() || !correo.actual} className={BOTON_PRIMARIO}>
                                        {guardandoCorreo ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                        {guardandoCorreo ? 'Guardando…' : 'Cambiar correo'}
                                    </button>
                                </div>
                            </form>
                        </Seccion>

                        <Seccion titulo="Contraseña" descripcion="Use al menos 8 caracteres. Le pediremos la actual para confirmar el cambio.">
                            <form onSubmit={handleActualizarPassword} className="space-y-4">
                                {msgClave && <Aviso tono={msgClave.tipo}>{msgClave.texto}</Aviso>}
                                <div className="sm:max-w-[calc(50%-0.5rem)]">
                                    <CampoClave id="ajustes-clave-actual" etiqueta="Contraseña actual" value={passwords.actual} onChange={setClave('actual')} autoComplete="current-password" />
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <CampoClave id="ajustes-clave-nueva" etiqueta="Contraseña nueva" value={passwords.nueva} onChange={setClave('nueva')} autoComplete="new-password" />
                                    <CampoClave id="ajustes-clave-confirmar" etiqueta="Repita la contraseña nueva" value={passwords.confirmar} onChange={setClave('confirmar')} autoComplete="new-password" />
                                </div>
                                <div className="flex justify-end">
                                    <button type="submit" disabled={guardandoClave || !passwords.actual || !passwords.nueva || !passwords.confirmar} className={BOTON_PRIMARIO}>
                                        {guardandoClave ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                        {guardandoClave ? 'Guardando…' : 'Cambiar contraseña'}
                                    </button>
                                </div>
                            </form>
                        </Seccion>
                    </div>

                    <Seccion titulo="Datos de la empresa">
                        <dl className="space-y-4">
                            <Dato etiqueta="Razón social" valor={razonSocial} />
                            <Dato etiqueta="RUC" valor={identificacion} />
                            {tipoPersona && <Dato etiqueta="Tipo de contribuyente" valor={tipoPersona} />}
                        </dl>
                        <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                            Estos datos no se cambian desde el portal. Si necesita corregirlos, comuníquese con su asesor de MHORIZON.
                        </p>
                    </Seccion>
                </div>
            </div>
        </ScrollReveal>
    );
};

export default AjustesCliente;
