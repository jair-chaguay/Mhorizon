<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MembresiaClienteMail;
use App\Models\Cliente;
use App\Models\Membresia;
use App\Models\Usuario;
use App\Services\CuentaMiembro;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

class MembresiaClienteController extends Controller {
    public function convertir (Request $request, int $id){
        $m = Membresia::findOrFail($id);
        $usuario = $m->usuario_id ? Usuario::find($m->usuario_id) : null;
        if(!$usuario){
            return response()->json(['message' => 'Esta membresía no tiene un usuario del Portal Cliente'], 422);
        }
        if((int) $usuario->rol_id !== CuentaMiembro::ROL_MIEMBRO){
            return response()->json(['message' => 'Este usuario ya es cliente'], 409);
        }
        $cliente = Cliente::withTrashed()->where('identificacion', $m->ruc)->first();
        if ($cliente?->trashed()) {
            return response()->json(['message' => 'Este RUC es de un cliente que está en la papelera. Pida a un administrador que lo revise antes de continuar.'], 409);
        }
        if ($cliente && !$request->boolean('vincular')) {
            return response()->json([
                'message' => 'Este RUC ya está en el Directorio como ' . $cliente->razon_social_nombres . '.',
                'codigo'  => 'CLIENTE_EXISTE',
                'cliente' => $cliente->razon_social_nombres,
            ], 409);
        }

         $data = $cliente ? [] : $request->validate([
            'razon_social'        => 'required|string|max:255',
            'tipo_contribuyente'  => 'required|in:Persona Natural,Sociedad',
            'regimen_tributario'  => 'nullable|string|max:255',
            'agente_retencion'    => 'required|boolean',
            'sector'              => 'nullable|string|max:255',
            'actividad_economica' => 'nullable|string|max:1000',
            'tipo_servicio'       => 'nullable|array',
            'tipo_servicio.*'     => 'string|max:100',
            'gestores'            => 'required|array|min:1',
            'gestores.*'          => ['integer', Rule::exists('usuarios', 'id')->whereIn('rol_id', [1, 3])],
        ], [
            'razon_social.required' => 'Escriba la razón social.',
            'gestores.required'     => 'Elija al menos un gestor.',
            'gestores.*.exists'     => 'Uno de los gestores elegidos no es del equipo de MHORIZON.',
        ]);

        $cliente = DB::transaction(function () use ($m, $usuario, $data, $cliente, $request) {
            $vinculado = (bool) $cliente;

            if (!$cliente) {
                $cliente = Cliente::create([
                    'razon_social_nombres' => trim($data['razon_social']),
                    'identificacion'       => $m->ruc,
                    'score_tributario'     => 100,
                    'tipo_servicio'        => $data['tipo_servicio'] ?? [],
                    'tipo_contribuyente'   => $data['tipo_contribuyente'],
                    'regimen_tributario'   => $data['regimen_tributario'] ?? null,
                    'agente_retencion'     => $data['agente_retencion'],
                    'actividad_economica'  => $data['actividad_economica'] ?? null,
                    'sector'               => $data['sector'] ?? null,
                    'telefono_contacto'    => $m->telefono,
                ]);
                $cliente->gestores()->sync($data['gestores']);
                $cliente->representantes()->create([
                    'nombre'   => $m->nombre,
                    'correo'   => $m->correo,
                    'cargo'    => $m->perfil,
                    'telefono' => $m->telefono,
                ]);
            }

            $usuario->update(['rol_id' => CuentaMiembro::ROL_CLIENTE, 'cliente_id' => $cliente->id]);
            $m->registrar(
                'cliente',
                $vinculado ? 'Vinculado a un cliente que ya estaba en el Directorio' : 'Añadido al Directorio de clientes',
                $request->user()->id
            );

            return $cliente;
        });

        if ($request->boolean('avisar', true)) {
            try {
                Mail::to($m->correo)->send(new MembresiaClienteMail($m));
            } catch (\Throwable $e) {
                Log::error('No se pudo avisar al miembro que ya es cliente', ['membresia' => $m->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json(['success' => true, 'cliente_id' => $cliente->id], 201);


    }
}