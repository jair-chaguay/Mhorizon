<?php

namespace App\Services;

use App\Models\Usuario;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

// Acceso al Portal de Miembros (rol 4) de quien se registra en la membresía.
// Misma regla que el pago con PayPhone: nunca se toca una cuenta de personal o de cliente.
class CuentaMiembro
{
    public const ROL_MIEMBRO = 4;

    /** @return array{0: string, 1: ?Usuario}  creada | existente | conflicto */
    public static function asegurar(string $nombre, string $correo, ?string $cargo): array
    {
        $correo = mb_strtolower(trim($correo));
        $existente = Usuario::withTrashed()->where('correo', $correo)->first();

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
        $usuario = Usuario::create([
            'rol_id'        => self::ROL_MIEMBRO,
            'cliente_id'    => null,
            'nombre'        => $partes[0],
            'apellido'      => $partes[1] ?? '',
            'correo'        => $correo,
            // Contraseña aleatoria que nadie conoce: el cliente crea la suya con "Recuperar credenciales"
            'password_hash' => Hash::make(Str::random(40)),
            'cargo'         => $cargo,
            'activo'        => true,
        ]);

        return ['creada', $usuario];
    }
}
