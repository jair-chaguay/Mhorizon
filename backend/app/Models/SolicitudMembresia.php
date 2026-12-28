<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Alguien quiere contratar la membresía sin pasar por la prueba. No crea nada por sí sola: el usuario y la membresía
// nacen cuando el equipo la acepta en la intranet (SolicitudMembresiaController::aceptar).
class SolicitudMembresia extends Model
{
    protected $table = 'solicitudes_membresia';

    protected $fillable = [
        'ruc', 'empresa', 'ciudad', 'nombre', 'perfil', 'correo', 'telefono', 'telefono_normalizado', 'password_hash', 'meses', 'precio',
        'estado', 'motivo', 'membresia_id', 'atendida_por', 'atendida_at',
    ];

    protected $hidden = ['password_hash'];

    protected $casts = [
        'meses'       => 'integer',
        'precio'      => 'array',
        'atendida_at' => 'datetime',
    ];

    public function atendidaPor()
    {
        return $this->belongsTo(Usuario::class, 'atendida_por');
    }

    public function atender(string $estado, int $porUsuarioId, array $datos = []): void
    {
        $this->forceFill($datos + [
            'estado'        => $estado,
            'atendida_por'  => $porUsuarioId,
            'atendida_at'   => now(),
            'password_hash' => null,
        ])->save();
    }
}
