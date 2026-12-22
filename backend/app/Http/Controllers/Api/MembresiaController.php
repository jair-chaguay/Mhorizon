<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Mail\NotificacionMembresia;
use App\Services\CorreoMilton;

class MembresiaController extends Controller
{
    public function solicitar(Request $request)
    {
        $validated = $request->validate([
            'nombre'   => 'required|string|max:255',
            'empresa'  => 'required|string|max:255',
            'correo'   => 'required|email|max:255',
            'telefono' => 'required|string|max:50',
            'ciudad'   => 'required|string',
            'perfil'   => 'required|string',
            'mensaje'  => 'nullable|string'
        ]);

        CorreoMilton::avisarMembresia(new NotificacionMembresia($validated));

        return response()->json([
            'success' => true,
            'message' => 'Solicitud enviada correctamente.'
        ]);
    }
}