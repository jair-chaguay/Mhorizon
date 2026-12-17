<?php

namespace Tests\Feature;

use Tests\TestCase;

// Iniciar un pago de PayPhone: la renovación lleva su propia referencia y no cambia el resto del flujo
class PagoRenovacionTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('migrate:fresh', ['--path' => ['database/migrations/2026_12_08_100001_create_pagos_membresia_table.php']]);
        config(['services.payphone.token' => 'token-prueba', 'services.payphone.store_id' => 'tienda-prueba']);
    }

    private function datos(array $extra = []): array
    {
        return $extra + [
            'nombre' => 'María Fernanda Loor', 'empresa' => 'Constructora Andina S.A.', 'correo' => 'mf@andina.ec',
            'telefono' => '0991234567', 'ciudad' => 'Guayaquil', 'perfil' => 'Gerente',
        ];
    }

    public function test_primer_pago_y_renovacion_tienen_su_referencia(): void
    {
        $this->postJson('/api/membresia/pago/iniciar', $this->datos())
            ->assertOk()->assertJsonPath('reference', 'Membresía MHORIZON - primer mes');

        $this->postJson('/api/membresia/pago/iniciar', $this->datos(['renovacion' => true, 'mensaje' => 'Renovación · RUC 0992345678001']))
            ->assertOk()->assertJsonPath('reference', 'Membresía MHORIZON - renovación');

        $this->assertDatabaseCount('pagos_membresia', 2);
        $this->assertDatabaseHas('pagos_membresia', ['mensaje' => 'Renovación · RUC 0992345678001', 'estado' => 'pendiente']);
    }
}
