<?php

namespace App\Services;

use App\Models\Usuario;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

// Acceso al Portal Cliente de quien tiene membresía. Los miembros (rol 4) entran al mismo portal que los clientes
// con servicios (rol 2): ven Mis consultas, Informativos y Configuración.
// Nunca se cambia la contraseña ni los datos de una cuenta que ya existe.
class CuentaMiembro
{
    public const ROL_CLIENTE = 2;
    public const ROL_MIEMBRO = 4;

    /**
     * creada: usuario nuevo de rol 4 (con la contraseña que eligió o, si la crea el equipo, una al azar que nadie conoce)
     * existente: ya era miembro (rol 4); se reactiva si estaba dado de baja
     * conflicto: con ese correo ya ingresa alguien del equipo de MHORIZON o un cliente; no se vincula
     *
     * El correo de contacto de un cliente (rol 2) no cuenta: quien se registra con él recibe su propia cuenta, aparte.
     * Para dar la membresía a un cliente, el equipo lo elige en la intranet o usa "Convertir en cliente".
     *
     * $hash: la contraseña ya cifrada, cuando la persona la eligió antes de que el equipo aceptara su solicitud.
     *
     * @return array{0: string, 1: ?Usuario}
     */
    public static function asegurar(string $nombre, string $correo, ?string $cargo, ?string $password = null, ?string $hash = null): array
    {
        $correo = mb_strtolower(trim($correo));
        $existente = Usuario::withTrashed()->conCorreoDeAcceso($correo)->first();

        if ($existente) {
            if ((int) $existente->rol_id !== self::ROL_MIEMBRO) {
                return ['conflicto', null];
            }
            if ($existente->trashed()) {
                $existente->restore();
            }
            $existente->update(['activo' => true]);
            return ['existente', $existente];
        }

        $partes = preg_split('/\s+/', trim($nombre), 2);
        try {
            $usuario = Usuario::create([
                'rol_id'        => self::ROL_MIEMBRO,
                'cliente_id'    => null,
                'nombre'        => $partes[0],
                'apellido'      => $partes[1] ?? '',
                'correo'        => $correo,
                // Sin contraseña elegida (la crea el equipo), el cliente crea la suya con "Recuperar credenciales"
                'password_hash' => $hash ?? Hash::make($password ?? Str::random(40)),
                'cargo'         => $cargo,
                'activo'        => true,
            ]);
        } catch (UniqueConstraintViolationException) {
            // Falta correr la migración que separa los correos: el correo de contacto de un cliente todavía ocupa el lugar
            return ['conflicto', null];
        }

        return ['creada', $usuario];
    }
}
