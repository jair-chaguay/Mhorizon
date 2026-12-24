<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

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

    // Las aclaraciones de la misma consulta que ya recibió el cliente, de la más antigua a la más reciente
    public function enviadasAntes(): Collection
    {
        return $this->consulta->aclaraciones
            ->filter(fn ($a) => $a->estado === 'enviada' && $a->id !== $this->id)
            ->sortBy([['respondida_at', 'asc'], ['id', 'asc']])
            ->values();
    }

    // Identificador (Message-ID) del correo de esta aclaración, para que la siguiente continúe el mismo correo
    public function idCorreo(): string
    {
        return "ctc-{$this->consulta_id}-{$this->id}." . substr(hash('sha256', "aclaracion-{$this->id}-{$this->consulta->token}"), 0, 20) . '@mhorizon.com.ec';
    }
}
