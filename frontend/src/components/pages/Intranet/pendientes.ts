import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../api/axios';

const CADA = 60_000;

// Lista de lo que espera a una persona del equipo (aclaraciones, solicitudes de membresía), al día mientras la intranet
// está abierta. "nueva" es la que acaba de llegar, para avisar en pantalla
export const usePendientes = <T extends { id: number }>(ruta: string) => {
  const [pendientes, setPendientes] = useState<T[] | null>(null);
  const [nueva, setNueva] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const vistas = useRef<Set<number> | null>(null);

  const actualizar = useCallback(async () => {
    try {
      const { data } = await api.get(ruta);
      const lista = data as T[];
      const recien = vistas.current ? lista.filter((x) => !vistas.current!.has(x.id)) : [];
      vistas.current = new Set([...(vistas.current ?? []), ...lista.map((x) => x.id)]);
      setPendientes(lista);
      setNueva((n) => recien.at(-1) ?? (n && lista.some((x) => x.id === n.id) ? n : null));
      setError(false);
    } catch {
      setError(true);
    }
  }, [ruta]);

  useEffect(() => {
    const siSeVe = () => document.visibilityState === 'visible' && void actualizar();
    siSeVe();
    const cada = setInterval(siSeVe, CADA);
    document.addEventListener('visibilitychange', siSeVe);
    return () => {
      clearInterval(cada);
      document.removeEventListener('visibilitychange', siSeVe);
    };
  }, [actualizar]);

  const cerrarNueva = useCallback(() => setNueva(null), []);

  return { pendientes, error, actualizar, nueva, cerrarNueva };
};
