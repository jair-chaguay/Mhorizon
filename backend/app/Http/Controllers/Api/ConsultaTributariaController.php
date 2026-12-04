<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consultante;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ConsultaTributariaController extends Controller
{
    // El chat la llama apenas la persona escribe su correo, para avisarle cuántas le quedan.
    public function verificar(Request $request)
    {
        $data = $request->validate([
            'correo' => 'required|email|max:255',
        ]);

        $consultante = Consultante::where('correo', mb_strtolower(trim($data['correo'])))->first();

        return response()->json([
            'restantes' => $consultante ? $consultante->restantes() : Consultante::LIMITE_GRATIS,
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'nombres'    => 'required|string|max:255',
            'correo'     => 'required|email|max:255',
            'telefono'   => ['required', 'string', 'max:20', 'regex:/^[0-9+\s()\-]{7,20}$/'],
            'cargo'      => 'required|string|max:150',
            'empresa'    => 'required|string|max:255',
            'consulta'   => 'required|string|min:10|max:5000',
            'archivos'   => 'nullable|array|max:5',
            'archivos.*' => 'file|mimes:pdf|max:10240', // 10 MB por archivo
        ], [
            'required'          => 'Falta el campo :attribute.',
            'email'             => 'El correo no es válido.',
            'telefono.regex'    => 'El teléfono no es válido.',
            'consulta.min'      => 'Describa su consulta con un poco más de detalle.',
            'archivos.max'      => 'Puede adjuntar máximo 5 archivos.',
            'archivos.*.mimes'  => 'Solo se aceptan archivos PDF.',
            'archivos.*.max'    => 'Cada PDF puede pesar máximo 10 MB.',
        ]);

        $correo = mb_strtolower(trim($data['correo']));

        $resultado = DB::transaction(function () use ($data, $correo, $request) {
            $consultante = Consultante::where('correo', $correo)->lockForUpdate()->first()
                ?? new Consultante([
                    'correo'           => $correo,
                    'limite_consultas' => Consultante::LIMITE_GRATIS,
                ]);

            if ($consultante->exists && $consultante->restantes() <= 0) {
                return null;
            }

            // Se guardan los datos más recientes que dio la persona
            $consultante->fill([
                'nombres'  => $data['nombres'],
                'telefono' => $data['telefono'],
                'cargo'    => $data['cargo'],
                'empresa'  => $data['empresa'],
            ])->save();

            $consulta = $consultante->consultas()->create([
                'consulta' => $data['consulta'],
                'estado'   => 'pendiente',
            ]);

            // Disco 'local' = privado (storage/app/private), no se puede abrir desde la web
            $archivos = [];
            foreach ($request->file('archivos', []) as $archivo) {
                $archivos[] = [
                    'nombre' => $archivo->getClientOriginalName(),
                    'ruta'   => $archivo->store("consultas-tributarias/{$consulta->id}", 'local'),
                    'tamano' => $archivo->getSize(),
                ];
            }
            if ($archivos) {
                $consulta->update(['archivos' => $archivos]);
            }

            return [
                'consulta_id' => $consulta->id,
                'restantes'   => $consultante->restantes(),
            ];
        });

        if ($resultado === null) {
            return response()->json([
                'success' => false,
                'codigo'  => 'LIMITE_ALCANZADO',
                'message' => 'Este correo ya usó sus ' . Consultante::LIMITE_GRATIS . ' consultas gratuitas.',
            ], 403);
        }

        return response()->json(['success' => true] + $resultado, 201);
    }
}