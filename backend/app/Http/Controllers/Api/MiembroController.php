<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PagoMembresia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class MiembroController extends Controller
{
    public function perfil(Request $request)
    {
        $usuario = $request->user();
        $pago = PagoMembresia::where('usuario_id', $usuario->id)
            ->where('estado', 'aprobado')
            ->latest('pagado_at')
            ->first();

        return response()->json([
            'nombre'        => $usuario->nombre,
            'apellido'      => $usuario->apellido,
            'correo'        => $usuario->correo,
            'cargo'         => $usuario->cargo,
            'empresa'       => $pago?->empresa,
            'telefono'      => $pago?->telefono,
            'miembro_desde' => $pago?->pagado_at?->format('d/m/Y'),
        ]);
    }

    public function actualizarPerfil(Request $request)
    {
        $data = $request->validate([
            'nombre'   => 'required|string|max:100',
            'apellido' => 'nullable|string|max:100',
            'cargo'    => 'nullable|string|max:100',
        ]);

        $request->user()->update([
            'nombre'   => $data['nombre'],
            'apellido' => $data['apellido'] ?? '',
            'cargo'    => $data['cargo'] ?? null,
        ]);

        return $this->perfil($request);
    }

    public function cambiarPassword(Request $request)
    {
        $data = $request->validate([
            'password_actual' => 'required|string',
            'password'        => 'required|string|min:8|confirmed',
        ], [
            'password.min'       => 'La nueva contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'Las contraseñas nuevas no coinciden.',
        ]);

        $usuario = $request->user();
        if (!Hash::check($data['password_actual'], $usuario->password_hash)) {
            return response()->json(['message' => 'La contraseña actual no es correcta.'], 422);
        }

        $usuario->update(['password_hash' => Hash::make($data['password'])]);

        // Cierra las sesiones abiertas en otros equipos
        $usuario->tokens()->where('id', '!=', $usuario->currentAccessToken()->id)->delete();

        return response()->json(['message' => 'Contraseña actualizada.']);
    }
}