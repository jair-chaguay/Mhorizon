<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PagoMembresia extends Model
{
    protected $table = 'pagos_membresia';

    protected $fillable = [
        'client_transaction_id', 'nombre', 'empresa', 'correo', 'telefono', 'ciudad', 'perfil', 'mensaje',
        'monto_base', 'iva', 'monto', 'estado', 'usuario_id', 'payphone_transaction_id', 'codigo_autorizacion',
        'tarjeta', 'ultimos_digitos', 'respuesta_payphone', 'pagado_at',
    ];

    protected $casts = [
        'respuesta_payphone' => 'array',
        'pagado_at' => 'datetime',
    ];

    public function montoTexto(?int $centavos = null): string
    {
        return 'USD ' . number_format(($centavos ?? $this->monto) / 100, 2, ',', '.'); 
    }
}