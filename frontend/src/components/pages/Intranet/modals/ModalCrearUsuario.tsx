/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Check, Loader2 } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Campo, Interruptor } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';

interface ModalCrearUsuarioProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    usuarioAEditar?: any;
}

const ROLES = [
    { valor: '1', texto: 'Colaborador' },
    { valor: '3', texto: 'Administrador del sistema' },
];

const ModalCrearUsuario: React.FC<ModalCrearUsuarioProps> = ({ isOpen, onClose, onSuccess, usuarioAEditar }) => {
    const [formData, setFormData] = useState({
        nombre: '',
        apellido: '',
        correo: '',
        correo_personal: '',
        password: '',
        cargo: '',
        activo: true,
        rol_id: 1
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setError(null);
            if (usuarioAEditar) {
                setFormData({
                    nombre: usuarioAEditar.nombre || '',
                    apellido: usuarioAEditar.apellido || '',
                    correo: usuarioAEditar.correo || '',
                    correo_personal: usuarioAEditar.correo_personal || '',
                    password: '',
                    cargo: usuarioAEditar.cargo || '',
                    activo: usuarioAEditar.activo !== undefined ? usuarioAEditar.activo : true,
                    rol_id: usuarioAEditar.rol_id || 1
                });
            } else {
                setFormData({ nombre: '', apellido: '', correo: '', correo_personal: '', password: '', cargo: '', activo: true, rol_id:1 });
            }
        }
    }, [isOpen, usuarioAEditar]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);
        try {
            const payload: any = {
                ...formData,
                rol_id: Number(formData.rol_id)
            };

            if (usuarioAEditar && !payload.password) {
                delete payload.password;
            }

            if (usuarioAEditar) {
                await api.put(`/usuario/${usuarioAEditar.id}`, payload);
            } else {
                await api.post('/usuario', payload);
            }

            onSuccess();
            onClose();
        } catch (error: any) {
            setError(error.response?.data?.message || "No se pudo guardar el usuario. Intente de nuevo.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const set = (campo: keyof typeof formData) => (e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, [campo]: e.target.value });

    return (
        <Dialogo
            id="modal-usuario"
            etiqueta="Gestor de usuarios"
            titulo={usuarioAEditar ? 'Editar usuario' : 'Añadir usuario'}
            descripcion={usuarioAEditar ? undefined : 'Acceso a la intranet para una persona del equipo de MHORIZON.'}
            onClose={onClose}
            onSubmit={handleSubmit}
            ocupado={isSubmitting}
            pie={
                <>
                    <button type="button" onClick={onClose} disabled={isSubmitting} className={BOTON_SECUNDARIO}>Cancelar</button>
                    <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
                        {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                        {isSubmitting ? 'Guardando…' : (usuarioAEditar ? 'Guardar cambios' : 'Añadir usuario')}
                    </button>
                </>
            }
        >
            {error && <Aviso>{error}</Aviso>}

            <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Nombre" htmlFor="usuario-nombre">
                    <input id="usuario-nombre" type="text" required value={formData.nombre} onChange={set('nombre')} className={CAMPO} autoComplete="given-name" />
                </Campo>
                <Campo etiqueta="Apellido" htmlFor="usuario-apellido">
                    <input id="usuario-apellido" type="text" required value={formData.apellido} onChange={set('apellido')} className={CAMPO} autoComplete="family-name" />
                </Campo>
                <Campo etiqueta="Correo corporativo" htmlFor="usuario-correo" ayuda="Con este correo ingresa a la intranet.">
                    <input id="usuario-correo" type="email" required value={formData.correo} onChange={set('correo')} className={CAMPO} autoComplete="off" />
                </Campo>
                <Campo etiqueta="Correo personal" htmlFor="usuario-correo-personal" opcional ayuda="Solo recibe avisos. No sirve para ingresar.">
                    <input id="usuario-correo-personal" type="email" value={formData.correo_personal} onChange={set('correo_personal')} className={CAMPO} autoComplete="off" />
                </Campo>
                <Campo etiqueta="Cargo" htmlFor="usuario-cargo" opcional>
                    <input id="usuario-cargo" type="text" value={formData.cargo} onChange={set('cargo')} className={CAMPO} />
                </Campo>
                <Campo etiqueta="Rol" id="usuario-rol-etiqueta">
                    <ListaDesplegable
                        labelledBy="usuario-rol-etiqueta"
                        opciones={ROLES}
                        value={String(formData.rol_id)}
                        onChange={(v) => setFormData({ ...formData, rol_id: Number(v) })}
                        className={CAMPO}
                    />
                </Campo>
            </div>

            <Campo
                etiqueta="Contraseña"
                htmlFor="usuario-password"
                opcional={!!usuarioAEditar}
                ayuda={usuarioAEditar ? 'Déjela en blanco para mantener la actual.' : 'Mínimo 8 caracteres.'}
            >
                <input id="usuario-password" type="password" required={!usuarioAEditar} minLength={8} value={formData.password} onChange={set('password')} className={CAMPO} autoComplete="new-password" />
            </Campo>

            {usuarioAEditar && (
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
                    <span>
                        <span className="block text-sm font-medium text-slate-900">Acceso activo</span>
                        <span className="block text-xs text-slate-500">Si lo desactiva, la persona no podrá ingresar a la intranet.</span>
                    </span>
                    <Interruptor checked={formData.activo} onChange={(e) => setFormData({ ...formData, activo: e.target.checked })} />
                </label>
            )}
        </Dialogo>
    );
};

export default ModalCrearUsuario;
