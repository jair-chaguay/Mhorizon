<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ConsultaTributaria extends Model
{
    protected $table = 'consultas_tributarias';

    protected $fillable = [
        'consultante_id',
        'consulta',
        'tipo',
        'asunto',
        'archivos',
        'estado',
        'respuesta_ia',
        'respuesta',
        'resumen_ia',
        'requiere_especialista',
        'documento',
        'enviada_por',
        'respondida_at',
    ];

    protected $casts = [
        'archivos'      => 'array',
        'requiere_especialista' => 'boolean',
        'respondida_at' => 'datetime',
    ];

    public function consultante()
    {
        return $this->belongsTo(Consultante::class);
    }
    public function enviadaPor()
    {
        return $this->belongsTo(Usuario::class, 'enviada_por');
    }

    public function tipoTexto(): string
    {
        return match ($this->tipo){
            'contable' => 'contable',
            'tributaria_contable' => 'tributaria_contable',
            default => 'tributaria'
        };
    }
}