<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pagos_membresia', function (Blueprint $table){
            $table->id();
            $table->string('client_transaction_id', 50)->unique();
            // Datos del formulario
            $table->string('nombre');
            $table->string('empresa');
            $table->string('correo');
            $table->string('telefono', 50);
            $table->string('ciudad', 100);
            $table->string('perfil', 100);
            $table->text('mensaje')->nullable();
            // Montos en centavos
            $table->unsignedInteger('monto_base');
            $table->unsignedInteger('iva');
            $table->unsignedInteger('monto');
            // pendiente | aprobado | cancelado | rechazado | revisar | error
            $table->string('estado', 20)->default('pendiente')->index();
            // Lo que devuelve PayPhone
            $table->unsignedBigInteger('payphone_transaction_id')->nullable();
            $table->string('codigo_autorizacion', 50)->nullable();
            $table->string('tarjeta', 50)->nullable();
            $table->string('ultimos_digitos', 10)->nullable();
            $table->json('respuesta_payphone')->nullable();
            $table->timestamp('pagado_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos_membresia');
    }
};