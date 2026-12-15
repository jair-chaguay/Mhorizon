<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Pregunta puntual del cliente sobre una respuesta ya enviada. La IA prepara la respuesta y un revisor la envía.
class ConsultaAclaracion extends Model
{
    protected $table = 'consulta_aclaraciones';

    protected $fillable = [
        'consulta_id',
        'pregunta',
        'estado',
        'respuesta_ia',
        'respuesta',
        'fuera_de_tema',
        'resumen_ia',
        'enviada_por',
        'respondida_at',
    ];

    protected $casts = [
        'fuera_de_tema' => 'boolean',
        'respondida_at' => 'datetime',
    ];

    public function consulta()
    {
        return $this->belongsTo(ConsultaTributaria::class, 'consulta_id');
    }

    public function enviadaPor()
    {
        return $this->belongsTo(Usuario::class, 'enviada_por');
    }
}
