<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Quien hace la consulta. El límite se lleva por correo.
        Schema::create('consultantes', function (Blueprint $table) {
            $table->id();
            $table->string('nombres');
            $table->string('correo')->unique();
            $table->string('telefono', 20);
            $table->string('cargo', 150);
            $table->string('empresa');
            // 2 gratis. Se puede subir a mano para un cliente puntual.
            $table->unsignedSmallInteger('limite_consultas')->default(2);
            $table->timestamps();
        });

        // Cada consulta. La IA podrá leer las 'pendiente' y guardar la respuesta.
        Schema::create('consultas_tributarias', function (Blueprint $table) {
            $table->id();
            $table->foreignId('consultante_id')->constrained('consultantes')->cascadeOnDelete();
            $table->text('consulta');
            $table->json('archivos')->nullable();   // [{nombre, ruta, tamano}]
            $table->string('estado', 20)->default('pendiente')->index(); // pendiente | procesando | respondida
            $table->longText('respuesta')->nullable();
            $table->timestamp('respondida_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consultas_tributarias');
        Schema::dropIfExists('consultantes');
    }
};