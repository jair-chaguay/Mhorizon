/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import api from '../../../../api/axios';
import { ScrollReveal } from '../../../ScrollReveal';
import { Aviso } from '../Dialogo';
import { Campo } from '../PiezasFormulario';
import { CabeceraVista, Seccion } from '../PiezasVista';
import { BOTON_PRIMARIO, CAMPO } from '../estilos';

const Configuracion: React.FC = () => {
    const [userId, setUserId] = useState<number | null>(null);
    
    const [userInfo, setUserInfo] = useState({
        nombreCompleto: 'Cargando...',
        correo: 'Cargando...',
        correoPersonal: 'Cargando...',
        cargo: 'Cargando...'
    });

    const [passwords, setPasswords] = useState({
        actual: '',
        nueva: '',
        confirmar: ''
    });

    const [showPassword, setShowPassword] = useState({
        actual: false,
        nueva: false,
        confirmar: false
    });

    const [loading, setLoading] = useState(false);
    const [mensaje, setMensaje] = useState({ texto: '', tipo: '' }); 

    useEffect(() => {
        const fetchInformacionUsuario = async () => {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const userLocal = JSON.parse(userStr);
                setUserId(userLocal.id); 
                
                setUserInfo({
                    nombreCompleto: `${userLocal.nombre} ${userLocal.apellido}`,
                    correo: userLocal.correo || 'No registrado',
                    correoPersonal: userLocal.correo_personal || 'No registrado',
                    cargo: userLocal.cargo || 'No asignado'
                });

                try {
                    const res = await api.get(`/usuario/${userLocal.id}`);
                    if (res.data && res.data.usuario) {
                        const u = res.data.usuario;
                        setUserInfo({
                            nombreCompleto: `${u.nombre} ${u.apellido}`,
                            correo: u.correo || 'No registrado',
                            correoPersonal: u.correo_personal || 'No registrado',
                            cargo: u.cargo || 'No asignado'
                        });
                        
                        localStorage.setItem('user', JSON.stringify(u));
                    }
                } catch (error) {
                    console.error("Error al obtener datos frescos del usuario", error);
                }
            }
        };
        fetchInformacionUsuario();
    }, []);

    const handleActualizarPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setMensaje({ texto: '', tipo: '' });

        if (passwords.nueva.length < 8) {
            setMensaje({ texto: 'La nueva contraseña debe tener al menos 8 caracteres.', tipo: 'error' });
            return;
        }
        if (passwords.nueva !== passwords.confirmar) {
            setMensaje({ texto: 'Las contraseñas nuevas no coinciden.', tipo: 'error' });
            return;
        }
        if (!userId) {
            setMensaje({ texto: 'Error de sesión. Por favor inicie sesión nuevamente.', tipo: 'error' });
            return;
        }

        try {
            setLoading(true);
            const response = await api.put(`/usuario/${userId}/password`, {
                password_actual: passwords.actual,
                password: passwords.nueva
            });

            if (response.status === 200) {
                setMensaje({ texto: 'Contraseña actualizada correctamente.', tipo: 'exito' });
                setPasswords({ actual: '', nueva: '', confirmar: '' });
            }
        } catch (error: any) {
            console.error("Error al actualizar contraseña:", error);
            const errorText = error.response?.data?.message || 'Ocurrió un error al actualizar la contraseña.';
            setMensaje({ texto: errorText, tipo: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordChange = (field: keyof typeof passwords, value: string) => {
        setPasswords(prev => ({ ...prev, [field]: value }));
    };

    const toggleShowPassword = (field: keyof typeof showPassword) => {
        setShowPassword(prev => ({ ...prev, [field]: !prev[field] }));
    };

    const campoClave = (campo: keyof typeof passwords, etiqueta: string, autoComplete: string) => (
        <Campo etiqueta={etiqueta} htmlFor={`config-clave-${campo}`}>
            <div className="relative">
                <input
                    id={`config-clave-${campo}`}
                    type={showPassword[campo] ? 'text' : 'password'}
                    value={passwords[campo]}
                    onChange={(e) => handlePasswordChange(campo, e.target.value)}
                    className={`${CAMPO} pr-11`}
                    autoComplete={autoComplete}
                    required
                />
                <button
                    type="button"
                    onClick={() => toggleShowPassword(campo)}
                    aria-label={showPassword[campo] ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={showPassword[campo]}
                    className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 transition hover:text-slate-700"
                >
                    {showPassword[campo] ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
        </Campo>
    );

    const dato = (etiqueta: string, valor: string) => (
        <div>
            <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
            <dd className="mt-0.5 break-words text-sm font-medium text-slate-900">{valor}</dd>
        </div>
    );

    return (
        <ScrollReveal>
            <div className="max-w-350 mx-auto space-y-5 reveal-element">
                <CabeceraVista titulo="Ajustes de cuenta" descripcion="Sus datos en la intranet y el cambio de contraseña." />

                <div className="grid items-start gap-5 lg:grid-cols-3">
                    <Seccion titulo="Contraseña" descripcion="Use al menos 8 caracteres. Le pediremos la actual para confirmar el cambio." className="lg:col-span-2">
                        <form onSubmit={handleActualizarPassword} className="space-y-4">
                            {mensaje.texto && <Aviso tono={mensaje.tipo === 'error' ? 'error' : 'ok'}>{mensaje.texto}</Aviso>}
                            <div className="sm:max-w-[calc(50%-0.5rem)]">{campoClave('actual', 'Contraseña actual', 'current-password')}</div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {campoClave('nueva', 'Contraseña nueva', 'new-password')}
                                {campoClave('confirmar', 'Repita la contraseña nueva', 'new-password')}
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={loading || !passwords.actual || !passwords.nueva || !passwords.confirmar} className={BOTON_PRIMARIO}>
                                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                    {loading ? 'Guardando…' : 'Cambiar contraseña'}
                                </button>
                            </div>
                        </form>
                    </Seccion>

                    <Seccion titulo="Su perfil">
                        <dl className="space-y-4">
                            {dato('Nombre', userInfo.nombreCompleto)}
                            {dato('Correo corporativo', userInfo.correo)}
                            {dato('Correo personal', userInfo.correoPersonal)}
                            {dato('Cargo', userInfo.cargo)}
                        </dl>
                        <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                            Para cambiar estos datos, pídaselo a un administrador del sistema desde el Gestor de usuarios.
                        </p>
                    </Seccion>
                </div>
            </div>
        </ScrollReveal>
    );
};

export default Configuracion;
