<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MembresiaEvento extends Model
{
    protected $table = 'membresia_eventos';
    public $timestamps = false;

    protected $fillable = ['membresia_id', 'tipo', 'detalle', 'usuario_id', 'vence_at', 'created_at'];

    protected $casts = ['vence_at' => 'datetime', 'created_at' => 'datetime'];

    public function autor()
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }
}
