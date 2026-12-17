import { useEffect, useState } from 'react';
import api from './api/axios';
import type { EstadoRuc } from './components/Membresia/membresiaApi';

// Sesión iniciada en el sitio público (todos los roles). Con ella:
//  - el menú muestra quién entró, con un punto verde (IndicadorSesion);
//  - "Portal Cliente" lleva directo al portal, sin volver a iniciar sesión;
//  - el chat de consultoría reconoce la membresía y no vuelve a pedir el RUC.
// El token es el mismo que guarda el inicio de sesión (localStorage "token" y "user").

export interface Sesion {
    usuario: { nombre: string; correo: string; rol_id: number };
    tipo: 'equipo' | 'cliente' | 'miembro';
    empresa: string | null;
    portal: string;
    membresia: (EstadoRuc & { ruc: string }) | null;
}

export const EVENTO_SESION = 'mh-sesion';

const leerToken = (): string | null => {
    try {
        return localStorage.getItem('token');
    } catch {
        return null;
    }
};

const avisar = () => window.dispatchEvent(new Event(EVENTO_SESION));

// Una sola consulta al servidor por token, aunque varios componentes la pidan a la vez
let cache: { token: string; promesa: Promise<Sesion | null> } | null = null;

export const leerSesion = (forzar = false): Promise<Sesion | null> => {
    const token = leerToken();
    if (!token) {
        cache = null;
        return Promise.resolve(null);
    }
    if (!cache || cache.token !== token || forzar) {
        const promesa = api
            .get<Sesion>('/sesion')
            .then((r) => r.data)
            .catch((e) => {
                // Token vencido o revocado: se limpia para no mostrar una sesión que ya no existe
                if (e?.response?.status === 401) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    cache = null;
                }
                return null;
            });
        cache = { token, promesa };
    }
    return cache.promesa;
};

// Al crear su usuario desde la consultoría queda con la sesión iniciada (mismas claves que el inicio de sesión)
export const guardarSesion = (token: string, usuario: unknown) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(usuario));
    cache = null;
    avisar();
};

// Vuelve a pedir el estado (consultas usadas, membresía renovada...) y avisa a quien lo muestra
export const actualizarSesion = () => {
    cache = null;
    avisar();
};

export const cerrarSesion = async () => {
    try {
        await api.post('/logout');
    } catch {
        // Aunque el servidor no responda, la sesión se cierra en este navegador
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    cache = null;
    avisar();
};

// undefined = todavía no se sabe · null = sin sesión
export const useSesion = (): Sesion | null | undefined => {
    const [sesion, setSesion] = useState<Sesion | null | undefined>(() => (leerToken() ? undefined : null));

    useEffect(() => {
        let vivo = true;
        const cargar = () => leerSesion().then((s) => vivo && setSesion(s));
        cargar();
        const alCambiar = () => cargar();
        // Otra pestaña inició o cerró sesión
        const alAlmacenar = (e: StorageEvent) => e.key === 'token' && cargar();
        window.addEventListener(EVENTO_SESION, alCambiar);
        window.addEventListener('storage', alAlmacenar);
        return () => {
            vivo = false;
            window.removeEventListener(EVENTO_SESION, alCambiar);
            window.removeEventListener('storage', alAlmacenar);
        };
    }, []);

    return sesion;
};
