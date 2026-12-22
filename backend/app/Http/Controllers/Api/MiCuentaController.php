<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consultante;
use App\Models\Membresia;
use App\Models\Usuario;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

// Portal Cliente → Ajustes de cuenta: el cliente (rol 2) o el miembro (rol 4) cambia solo su correo y su contraseña.
// Siempre confirma con su contraseña actual. Nada más de la cuenta (empresa, RUC, rol) se puede cambiar desde aquí.
class MiCuentaController extends Controller
{
    public function actualizar(Request $request)
    {
        $usuario = $request->user();
        $request->merge(['correo' => $request->filled('correo') ? mb_strtolower(trim($request->input('correo'))) : null]);

        $data = $request->validate([
            'password_actual' => 'required|string',
            'correo'          => ['nullable', 'email', 'max:150', $usuario->ingresaConCorreo()
                ? Usuario::correoDeAccesoLibre($usuario->id)
                : Rule::unique('usuarios', 'correo')->ignore($usuario->id)],
            'password'        => 'nullable|string|min:8|max:100|confirmed',
        ], [
            'password_actual.required' => 'Escriba su contraseña actual para confirmar el cambio.',
            'correo.email'             => 'Escriba un correo válido.',
            'correo.unique'            => 'Ese correo ya lo usa otra cuenta.',
            'password.min'             => 'La nueva contraseña debe tener al menos 8 caracteres.',
            'password.confirmed'       => 'Las contraseñas nuevas no coinciden.',
        ]);

        if (!Hash::check($data['password_actual'], $usuario->password_hash)) {
            return response()->json([
                'message' => 'La contraseña actual no es correcta.',
                'errors'  => ['password_actual' => ['La contraseña actual no es correcta.']],
            ], 422);
        }

        $correoNuevo = $data['correo'] && $data['correo'] !== mb_strtolower((string) $usuario->correo) ? $data['correo'] : null;
        if (!$correoNuevo && empty($data['password'])) {
            return response()->json(['message' => 'Escriba un correo nuevo o una contraseña nueva.'], 422);
        }

        // Una membresía por correo: el correo nuevo no puede ser el de otra membresía
        if ($correoNuevo && Membresia::where('correo', $correoNuevo)->where(fn ($q) => $q->whereNull('usuario_id')->orWhere('usuario_id', '!=', $usuario->id))->exists()) {
            return response()->json([
                'message' => 'Ese correo ya está registrado en otra membresía.',
                'errors'  => ['correo' => ['Ese correo ya está registrado en otra membresía.']],
            ], 422);
        }

        // Tampoco uno con el que otra persona ya envió consultas: el portal se las mostraría
        $suyas = Membresia::where('usuario_id', $usuario->id)->pluck('id');
        if ($correoNuevo && Consultante::where('correo', $correoNuevo)
            ->whereHas('consultas', fn ($q) => $q->whereNull('membresia_id')->orWhereNotIn('membresia_id', $suyas))->exists()) {
            return response()->json([
                'message' => 'Ese correo ya tiene consultas registradas. Escríbanos y lo actualizamos con usted.',
                'errors'  => ['correo' => ['Ese correo ya tiene consultas registradas. Escríbanos y lo actualizamos con usted.']],
            ], 422);
        }

        DB::transaction(function () use ($usuario, $correoNuevo, $data) {
            $cambios = [];
            if ($correoNuevo) {
                $cambios['correo'] = $correoNuevo;
                // Los avisos de su membresía llegan al correo nuevo
                Membresia::where('usuario_id', $usuario->id)->update(['correo' => $correoNuevo]);
            }
            if (!empty($data['password'])) {
                $cambios['password_hash'] = Hash::make($data['password']);
            }
            $usuario->forceFill($cambios)->save();
        });

        return response()->json([
            'message' => 'Datos actualizados.',
            'usuario' => ['id' => $usuario->id, 'correo' => $usuario->correo],
        ]);
    }
}
