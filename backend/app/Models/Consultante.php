<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consultante extends Model
{
    public const LIMITE_GRATIS = 2;

    protected $table = 'consultantes';

    protected $fillable = [
        'nombres',
        'correo',
        'telefono',
        'cargo',
        'empresa',
        'limite_consultas',
    ];

    public function consultas()
    {
        return $this->hasMany(ConsultaTributaria::class);
    }

    public function restantes(): int
    {
        return max(0, (int) $this->limite_consultas - $this->consultas()->count());
    }
}