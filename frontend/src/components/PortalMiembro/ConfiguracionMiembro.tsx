import { useEffect, useState } from 'react';
import axios from 'axios';
import api from '../../api/axios';

interface Perfil {
    nombre: string;
    apellido: string;
    correo: string;
    cargo: string | null;
    empresa: string | null;
    telefono: string | null;
    miembro_desde: string | null;
}

const mensajeError = (e: unknown, porDefecto: string) => {
    if (axios.isAxiosError(e) && e.response?.data) {
        const d = e.response.data;
        if (d.errors) return String(Object.values(d.errors).flat()[0]);
        if (d.message) return String(d.message);
    }
    return porDefecto;
};

const campo = 'w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 disabled:bg-slate-50 disabled:text-slate-500';

export const ConfiguracionMiembro = () => {
    const [perfil, setPerfil] = useState<Perfil | null>(null);
    const [form, setForm] = useState({ nombre: '', apellido: '', cargo: '' });
    const [claves, setClaves] = useState({ actual: '', nueva: '', confirmar: '' });
    const [avisoPerfil, setAvisoPerfil] = useState<{ ok: boolean; texto: string } | null>(null);
    const [avisoClave, setAvisoClave] = useState<{ ok: boolean; texto: string } | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [cambiando, setCambiando] = useState(false);

    useEffect(() => {
        api.get('/miembro/perfil')
            .then(({ data }) => {
                setPerfil(data);
                setForm({ nombre: data.nombre ?? '', apellido: data.apellido ?? '', cargo: data.cargo ?? '' });
            })
            .catch((e) => setAvisoPerfil({ ok: false, texto: mensajeError(e, 'No se pudieron cargar sus datos.') }));
    }, []);

    const guardarPerfil = async (e: React.FormEvent) => {
        e.preventDefault();
        setGuardando(true);
        setAvisoPerfil(null);
        try {
            const { data } = await api.put('/miembro/perfil', form);
            setPerfil(data);
            // Actualiza el nombre que se muestra en el menú
            const usuario = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...usuario, nombre: data.nombre, apellido: data.apellido }));
            setAvisoPerfil({ ok: true, texto: 'Datos guardados.' });
        } catch (e) {
            setAvisoPerfil({ ok: false, texto: mensajeError(e, 'No se pudieron guardar sus datos.') });
        } finally {
            setGuardando(false);
        }
    };

    const cambiarClave = async (e: React.FormEvent) => {
        e.preventDefault();
        setAvisoClave(null);
        if (claves.nueva.length < 8) return setAvisoClave({ ok: false, texto: 'La nueva contraseña debe tener al menos 8 caracteres.' });
        if (claves.nueva !== claves.confirmar) return setAvisoClave({ ok: false, texto: 'Las contraseñas nuevas no coinciden.' });

        setCambiando(true);
        try {
            await api.put('/miembro/password', {
                password_actual: claves.actual,
                password: claves.nueva,
                password_confirmation: claves.confirmar,
            });
            setClaves({ actual: '', nueva: '', confirmar: '' });
            setAvisoClave({ ok: true, texto: 'Contraseña actualizada.' });
        } catch (e) {
            setAvisoClave({ ok: false, texto: mensajeError(e, 'No se pudo cambiar la contraseña.') });
        } finally {
            setCambiando(false);
        }
    };

    const Aviso = ({ aviso }: { aviso: { ok: boolean; texto: string } | null }) =>
        aviso && (
            <p className={`rounded-lg px-3 py-2 text-sm ${aviso.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{aviso.texto}</p>
        );

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <form onSubmit={guardarPerfil} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-800">Mis datos</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm text-slate-600">Nombres
                        <input className={`${campo} mt-1`} required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
                    </label>
                    <label className="text-sm text-slate-600">Apellidos
                        <input className={`${campo} mt-1`} value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} />
                    </label>
                    <label className="text-sm text-slate-600">Cargo
                        <input className={`${campo} mt-1`} value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
                    </label>
                    <label className="text-sm text-slate-600">Correo (usuario)
                        <input className={`${campo} mt-1`} disabled value={perfil?.correo ?? ''} />
                    </label>
                    <label className="text-sm text-slate-600">Empresa
                        <input className={`${campo} mt-1`} disabled value={perfil?.empresa ?? '—'} />
                    </label>
                    <label className="text-sm text-slate-600">Miembro desde
                        <input className={`${campo} mt-1`} disabled value={perfil?.miembro_desde ?? '—'} />
                    </label>
                </div>
                <Aviso aviso={avisoPerfil} />
                <button type="submit" disabled={guardando || !perfil} className="cursor-pointer rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                    {guardando ? 'Guardando...' : 'Guardar datos'}
                </button>
            </form>

            <form onSubmit={cambiarClave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-800">Cambiar contraseña</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                    <label className="text-sm text-slate-600">Contraseña actual
                        <input type="password" className={`${campo} mt-1`} required value={claves.actual} onChange={(e) => setClaves({ ...claves, actual: e.target.value })} />
                    </label>
                    <label className="text-sm text-slate-600">Nueva contraseña
                        <input type="password" className={`${campo} mt-1`} required value={claves.nueva} onChange={(e) => setClaves({ ...claves, nueva: e.target.value })} />
                    </label>
                    <label className="text-sm text-slate-600">Confirmar nueva
                        <input type="password" className={`${campo} mt-1`} required value={claves.confirmar} onChange={(e) => setClaves({ ...claves, confirmar: e.target.value })} />
                    </label>
                </div>
                <Aviso aviso={avisoClave} />
                <button type="submit" disabled={cambiando} className="cursor-pointer rounded-lg bg-navy-900 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50">
                    {cambiando ? 'Cambiando...' : 'Cambiar contraseña'}
                </button>
                <p className="text-xs text-slate-400">¿Olvidó su contraseña? Cierre sesión y use “Recuperar credenciales” en la página de inicio de sesión.</p>
            </form>
        </div>
    );
};